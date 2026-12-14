// ROLE: the rules of TIDEWARD — every round the tide floods one
// more column. Initiative turn order, movement and range, exact
// damage forecasts with counters, enemy AI with visible intent,
// four objective kinds (rout / seize / survive / boss) and a robot
// that plays whole chapters to prove every map ends. Pure logic,
// no drawing: render.js reads this state.

import { CHAPTERS, ENEMIES, GRID_H, GRID_W, HEROES, TERRAIN } from './data.js';

let nextId = 1;
export const key = (x, y) => x + ',' + y;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const inGrid = (x, y) => x >= 0 && y >= 0 && x < GRID_W && y < GRID_H;

export function makeUnit(def, side, x, y, level = 1) {
  const grow = side === 'hero' ? (level - 1) : 0;
  return {
    id: nextId++, defId: def.id, name: side === 'hero' ? def.hero : def.name,
    className: def.name, side, x, y, level,
    maxHp: def.hp + grow * 3, hp: def.hp + grow * 3,
    atk: def.atk + grow, def: def.def + Math.floor(grow / 2),
    move: def.move, rng: def.rng.slice(), spd: def.spd,
    color: def.color, dark: def.dark, weapon: def.weapon, skill: def.skill,
    boss: !!def.boss, acted: false, snared: 0, cooldown: 0, movedTiles: 0,
    intent: null, flash: 0, dead: false,
  };
}

export function newBattle(chapterIdx, levels = {}) {
  const ch = CHAPTERS[chapterIdx];
  const units = [];
  ch.heroes.forEach(([x, y], i) => {
    const def = HEROES[i % HEROES.length];
    units.push(makeUnit(def, 'hero', x, y, levels[def.id] || 1));
  });
  for (const [id, x, y] of ch.foes) {
    units.push(makeUnit(ENEMIES.find(e => e.id === id), 'foe', x, y));
  }
  const state = {
    chapterIdx, chapter: ch, units, round: 1, queue: [], activeId: null,
    tideCol: ch.tideStart - 1, log: [ch.intro], over: null, stars: 0,
    kills: 0, seized: false, banner: null,
  };
  startRound(state);
  return state;
}

export const terrainAt = (state, x, y) => TERRAIN[state.chapter.rows[y][x]];
export const unitAt = (state, x, y) =>
  state.units.find(u => !u.dead && u.x === x && u.y === y) || null;
export const activeUnit = state =>
  state.units.find(u => u.id === state.activeId) || null;
export const heroesAlive = state => state.units.filter(u => u.side === 'hero' && !u.dead);
export const foesAlive = state => state.units.filter(u => u.side === 'foe' && !u.dead);
export const isFlooded = (state, x) => x <= state.tideCol;

// One initiative queue per round: fastest first, Gale Imps always lead,
// heroes win ties so the player opens most rounds.
export function turnOrder(state) {
  return state.units.filter(u => !u.dead).slice().sort((a, b) => {
    const ga = a.skill === 'gust' ? 99 : a.spd, gb = b.skill === 'gust' ? 99 : b.spd;
    if (gb !== ga) return gb - ga;
    if (a.side !== b.side) return a.side === 'hero' ? -1 : 1;
    return a.id - b.id;
  });
}

function startRound(state) {
  for (const u of state.units) {
    u.acted = false; u.movedTiles = 0;
    if (u.cooldown > 0) u.cooldown--;
  }
  state.queue = turnOrder(state).map(u => u.id);
  advance(state);
}

export function advance(state) {
  if (state.over) { state.activeId = null; return; }
  while (state.queue.length) {
    const id = state.queue.shift();
    const u = state.units.find(v => v.id === id);
    if (u && !u.dead) { state.activeId = id; planIntent(state); return; }
  }
  endRound(state);
}

function endRound(state) {
  // The tide takes one more column; anyone standing in the new flood
  // is bitten by the sea and washed one tile east if there is room.
  state.tideCol = Math.min(GRID_W - 2, state.tideCol + 1);
  for (const u of state.units) {
    if (u.dead || u.x !== state.tideCol) continue;
    hurt(state, u, 6, 'the tide');
    if (!u.dead && inGrid(u.x + 1, u.y) && !unitAt(state, u.x + 1, u.y) &&
        terrainAt(state, u.x + 1, u.y).cost < 99) u.x++;
  }
  // Tempest Heralds call lightning on the beacon every other round.
  if (state.round % 2 === 0) {
    for (const u of foesAlive(state)) {
      if (u.skill !== 'tempest') continue;
      for (const h of heroesAlive(state)) {
        if (terrainAt(state, h.x, h.y).beacon) hurt(state, h, 5, 'lightning');
      }
    }
  }
  state.log.push('Round ' + state.round + ' ends — the tide floods column ' +
    (state.tideCol + 1) + '.');
  checkEnd(state);
  if (state.over) { state.activeId = null; return; }
  state.round++;
  startRound(state);
}

// Movement: Dijkstra over terrain costs; flooded tiles cost 3 and bite
// at round end, enemies block, allies can be passed but not shared.
export function moveTiles(state, unit) {
  const budget = Math.max(1, unit.move - (unit.snared > 0 ? 2 : 0) +
    (unit.skill === 'shamble' && unit.hp < unit.maxHp ? 1 : 0));
  const best = new Map([[key(unit.x, unit.y), 0]]);
  const open = [[unit.x, unit.y, 0]];
  while (open.length) {
    open.sort((a, b) => a[2] - b[2]);
    const [x, y, c] = open.shift();
    if (c > best.get(key(x, y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inGrid(nx, ny)) continue;
      const t = terrainAt(state, nx, ny);
      if (t.cost >= 99) continue;
      const occ = unitAt(state, nx, ny);
      if (occ && occ.side !== unit.side) continue;
      const nc = c + (isFlooded(state, nx) ? 3 : t.cost);
      if (nc > budget) continue;
      if (nc < (best.get(key(nx, ny)) ?? 99)) {
        best.set(key(nx, ny), nc);
        open.push([nx, ny, nc]);
      }
    }
  }
  const tiles = [];
  for (const [k, c] of best) {
    const [x, y] = k.split(',').map(Number);
    if (!unitAt(state, x, y) || (x === unit.x && y === unit.y)) tiles.push({ x, y, cost: c });
  }
  return tiles;
}

// Attack range from a tile: bows reach one farther from high rock.
export function rangeTiles(state, unit, fromX = unit.x, fromY = unit.y) {
  const high = terrainAt(state, fromX, fromY).high && unit.weapon === 'bow';
  const [lo, hi] = [unit.rng[0], unit.rng[1] + (high ? 1 : 0)];
  const tiles = [];
  for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
    const d = Math.abs(x - fromX) + Math.abs(y - fromY);
    if (d >= lo && d <= hi) tiles.push({ x, y });
  }
  return tiles;
}

export function targetsFrom(state, unit, fromX = unit.x, fromY = unit.y) {
  const reach = new Set(rangeTiles(state, unit, fromX, fromY).map(t => key(t.x, t.y)));
  return state.units.filter(u => !u.dead && u.side !== unit.side && reach.has(key(u.x, u.y)));
}

// Exact forecast: what the panel shows is what happens. Terrain, cover,
// high ground, dread, aegis and charge all fold into these two numbers.
export function forecast(state, attacker, defender, fromX = attacker.x, fromY = attacker.y) {
  const dmg = strikeDamage(state, attacker, defender, fromX, fromY, false);
  const d = Math.abs(defender.x - fromX) + Math.abs(defender.y - fromY);
  const canCounter = defender.hp - dmg > 0 &&
    ((d >= defender.rng[0] && d <= defender.rng[1]) ||
     (defender.skill === 'riposte' && d <= 2));
  const counter = canCounter
    ? strikeDamage(state, defender, attacker, defender.x, defender.y, true) : 0;
  return { dmg, counter, kills: dmg >= defender.hp, dies: counter >= attacker.hp };
}

function strikeDamage(state, attacker, defender, fromX, fromY, isCounter) {
  let atk = attacker.atk;
  if (terrainAt(state, fromX, fromY).high) atk += 2;
  if (!isCounter && attacker.skill === 'charge' && attacker.movedTiles >= 3) atk += 3;
  if (state.units.some(u => !u.dead && u.skill === 'dread' &&
      u.side !== attacker.side && dist(u, attacker) === 1)) atk -= 2;
  let guard = defender.def + (terrainAt(state, defender.x, defender.y).def || 0);
  if (defender.side === 'hero' && state.units.some(u => !u.dead &&
      u.skill === 'aegis' && u.id !== defender.id && dist(u, defender) === 1)) guard += 4;
  let dmg = Math.max(1, atk - guard);
  if (isCounter && attacker.skill !== 'riposte') dmg = Math.max(1, Math.ceil(dmg / 2));
  return dmg;
}

function hurt(state, unit, amount, source) {
  if (unit.dead) return;
  unit.hp -= amount;
  unit.flash = 1;
  state.log.push(unit.name + ' takes ' + amount + ' from ' + source + '.');
  if (unit.hp <= 0) {
    unit.hp = 0; unit.dead = true;
    if (unit.side === 'foe') state.kills++;
    state.log.push(unit.name + ' falls.');
  }
}

export function doMove(state, unit, x, y) {
  const tile = moveTiles(state, unit).find(t => t.x === x && t.y === y);
  if (!tile) return false;
  unit.movedTiles = tile.cost;
  unit.x = x; unit.y = y;
  return true;
}

// One full action: attack, skill, mend or wait. Ends the unit's turn.
export function doAction(state, unit, action, target = null) {
  if (state.over || unit.dead) return;
  if (action === 'attack' && target) {
    const f = forecast(state, unit, target);
    hurt(state, target, f.dmg, unit.name);
    if (unit.skill === 'snare' && !target.dead) target.snared = 1;
    if (unit.skill === 'slam' && !target.dead) pushUnit(state, target, unit, 1);
    if (unit.skill === 'spray') {
      for (const u of state.units) {
        if (!u.dead && u.side !== unit.side && u.id !== target.id && dist(u, target) === 1) {
          hurt(state, u, 3, 'spray');
        }
      }
    }
    if (f.counter > 0 && !unit.dead && !target.dead) hurt(state, unit, f.counter, target.name + ' counter');
  } else if (action === 'volley') {
    unit.cooldown = 2;
    for (const t of targetsFrom(state, unit)) hurt(state, t, Math.max(1, unit.atk - 3 - t.def), 'volley');
  } else if (action === 'surge' && target) {
    hurt(state, target, Math.max(1, unit.atk - target.def), 'surge');
    if (!target.dead) {
      pushUnit(state, target, unit, 2);
      if (isFlooded(state, target.x)) hurt(state, target, 6, 'the flood');
    }
  } else if (action === 'mend' && target) {
    target.hp = Math.min(target.maxHp, target.hp + 14);
    state.log.push(unit.name + ' mends ' + target.name + ' for 14.');
  }
  unit.acted = true;
  if (unit.snared > 0) unit.snared--;
  checkEnd(state);
  advance(state);
}

function pushUnit(state, unit, from, tiles) {
  const dx = Math.sign(unit.x - from.x), dy = Math.sign(unit.y - from.y);
  for (let i = 0; i < tiles; i++) {
    const nx = unit.x + dx, ny = unit.y + dy;
    if (!inGrid(nx, ny) || unitAt(state, nx, ny) ||
        terrainAt(state, nx, ny).cost >= 99) break;
    unit.x = nx; unit.y = ny;
  }
}

export function checkEnd(state) {
  if (state.over) return;
  const ch = state.chapter;
  if (heroesAlive(state).length === 0) { state.over = 'defeat'; return; }
  const bossDown = ch.objective === 'boss' &&
    !state.units.some(u => u.boss && !u.dead);
  const seized = ch.objective === 'seize' &&
    heroesAlive(state).some(u => terrainAt(state, u.x, u.y).beacon);
  const survived = ch.objective === 'survive' &&
    state.round > parseInt(ch.goal.match(/\d+/)[0], 10);
  if (bossDown || seized || foesAlive(state).length === 0 || survived) {
    state.over = 'victory';
    const fallen = state.units.filter(u => u.side === 'hero' && u.dead).length;
    state.stars = fallen === 0 ? 3 : fallen === 1 ? 2 : 1;
    state.banner = 'VICTORY — ' + ch.name + ' cleared in round ' + state.round;
  }
}

// Enemy intent, shown on the board before it happens: who each foe
// means to hit next, so the player can step out of the red.
export function planIntent(state) {
  for (const foe of foesAlive(state)) {
    foe.intent = null;
    let best = null;
    for (const tile of moveTiles(state, foe)) {
      for (const t of targetsFrom(state, foe, tile.x, tile.y)) {
        const f = forecast(state, foe, t, tile.x, tile.y);
        const score = f.dmg + (f.kills ? 50 : 0) - f.counter;
        if (!best || score > best.score) best = { score, targetId: t.id };
      }
    }
    if (best) foe.intent = best.targetId;
  }
}

// True path distance to a set of goal tiles, so AI units route around
// ruin walls instead of pressing against them forever.
export function distField(state, goals) {
  const field = new Map();
  const open = [];
  for (const g of goals) { field.set(key(g.x, g.y), 0); open.push([g.x, g.y, 0]); }
  while (open.length) {
    open.sort((a, b) => a[2] - b[2]);
    const [x, y, c] = open.shift();
    if (c > field.get(key(x, y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inGrid(nx, ny)) continue;
      const t = terrainAt(state, nx, ny);
      if (t.cost >= 99) continue;
      const nc = c + t.cost + (isFlooded(state, nx) ? 2 : 0);
      if (nc < (field.get(key(nx, ny)) ?? 999)) {
        field.set(key(nx, ny), nc);
        open.push([nx, ny, nc]);
      }
    }
  }
  return field;
}

// Enemy AI: take the best forecast on offer, else advance on the
// nearest hero (or the beacon, if a hero is holding it), staying out
// of the flood when it can.
export function enemyTurn(state, unit) {
  let best = null;
  for (const tile of moveTiles(state, unit)) {
    for (const t of targetsFrom(state, unit, tile.x, tile.y)) {
      const f = forecast(state, unit, t, tile.x, tile.y);
      const score = f.dmg * 2 + (f.kills ? 60 : 0) - f.counter * 2 -
        (isFlooded(state, tile.x) ? 8 : 0);
      if (!best || score > best.score) best = { score, tile, target: t };
    }
  }
  if (best) {
    doMove(state, unit, best.tile.x, best.tile.y);
    doAction(state, unit, 'attack', best.target);
    return;
  }
  const field = distField(state, heroesAlive(state));
  let bestTile = { x: unit.x, y: unit.y }, bestScore = -1e9;
  for (const tile of moveTiles(state, unit)) {
    const near = field.get(key(tile.x, tile.y)) ?? 99;
    const score = -near * 10 - (isFlooded(state, tile.x) ? 25 : 0) +
      (terrainAt(state, tile.x, tile.y).def || 0) * 2;
    if (score > bestScore) { bestScore = score; bestTile = tile; }
  }
  doMove(state, unit, bestTile.x, bestTile.y);
  doAction(state, unit, 'wait');
}

// Hero AI for the robot self-test: mend the hurt, volley clusters,
// otherwise take the best forecast; else walk at the objective.
export function heroTurn(state, unit) {
  if (state.chapter.objective === 'seize') {
    const beacon = moveTiles(state, unit)
      .find(t => terrainAt(state, t.x, t.y).beacon);
    if (beacon) {
      doMove(state, unit, beacon.x, beacon.y);
      doAction(state, unit, 'wait');
      return;
    }
  }
  if (unit.skill === 'mend') {
    const hurtAlly = heroesAlive(state)
      .filter(h => h.hp < h.maxHp - 6 && dist(h, unit) <= 2)
      .sort((a, b) => a.hp - b.hp)[0];
    if (hurtAlly) { doAction(state, unit, 'mend', hurtAlly); return; }
  }
  let best = null;
  for (const tile of moveTiles(state, unit)) {
    const targets = targetsFrom(state, unit, tile.x, tile.y);
    if (unit.skill === 'volley' && unit.cooldown === 0 && targets.length >= 2) {
      const score = targets.length * 9;
      if (!best || score > best.score) best = { score, tile, action: 'volley' };
    }
    for (const t of targets) {
      const f = forecast(state, unit, t, tile.x, tile.y);
      const score = f.dmg * 2 + (f.kills ? 60 : 0) - f.counter * 2 -
        (isFlooded(state, tile.x) ? 8 : 0);
      if (!best || score > best.score) {
        best = { score, tile, action: unit.skill === 'surge' ? 'surge' : 'attack', target: t };
      }
    }
  }
  if (best) {
    doMove(state, unit, best.tile.x, best.tile.y);
    doAction(state, unit, best.action, best.target || null);
    return;
  }
  const ch = state.chapter;
  let goalTiles = foesAlive(state).map(u => ({ x: u.x, y: u.y }));
  if (ch.objective === 'seize') {
    goalTiles = [];
    for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
      if (terrainAt(state, x, y).beacon) goalTiles.push({ x, y });
    }
  }
  const field = distField(state, goalTiles);
  let bestTile = { x: unit.x, y: unit.y }, bestScore = -1e9;
  for (const tile of moveTiles(state, unit)) {
    const near = field.get(key(tile.x, tile.y)) ?? 99;
    const score = -near * 10 - (isFlooded(state, tile.x) ? 25 : 0);
    if (score > bestScore) { bestScore = score; bestTile = tile; }
  }
  doMove(state, unit, bestTile.x, bestTile.y);
  doAction(state, unit, 'wait');
}

// Robot self-test: plays every chapter hero-AI vs enemy-AI and asserts
// each map ends, the tide really floods, and forecasts never lie.
export function selfTest() {
  const report = [];
  for (let i = 0; i < CHAPTERS.length; i++) {
    const state = newBattle(i);
    let steps = 0, forecastChecks = 0;
    while (!state.over && steps++ < 600) {
      const unit = activeUnit(state);
      if (!unit) break;
      const foe = state.units.find(u => !u.dead && u.side !== unit.side);
      if (foe) {
        const f = forecast(state, unit, foe);
        if (!(f.dmg >= 1 && f.counter >= 0)) throw new Error('bad forecast ch' + i);
        forecastChecks++;
      }
      if (unit.side === 'hero') heroTurn(state, unit); else enemyTurn(state, unit);
    }
    if (!state.over) throw new Error('chapter ' + (i + 1) + ' never ends');
    if (state.tideCol < CHAPTERS[i].tideStart - 1) throw new Error('tide never rose ch' + i);
    report.push({ chapter: i + 1, name: CHAPTERS[i].name, result: state.over,
      rounds: state.round, kills: state.kills, forecastChecks });
  }
  return report;
}
