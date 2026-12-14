// ROLE: TIDEWARD's conductor — outrun the flooding tide through
// mouse and keyboard input, the move → attack/skill/wait flow with
// undo, enemy turns played out one by one, campaign progress saved
// between chapters, and the four deterministic screenshot scenes
// (?shot=1..4) rendered by the game's own code.

import { CHAPTERS, COUNTS, HEROES, SKILLS } from './data.js';
import {
  activeUnit, doAction, doMove, enemyTurn, forecast, moveTiles, newBattle,
  planIntent, rangeTiles, selfTest, targetsFrom, turnOrder, unitAt,
} from './engine.js';
import { BUTTONS, draw, tileAtPixel } from './render.js';
import { sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

const save = (() => {
  try {
    return JSON.parse(localStorage.getItem('tideward-save')) ||
      { unlocked: 0, stars: {}, wins: {}, levels: {} };
  } catch (e) { return { unlocked: 0, stars: {}, wins: {}, levels: {} }; }
})();
const persist = () => {
  try { localStorage.setItem('tideward-save', JSON.stringify(save)); } catch (e) {}
};

const ui = {
  screen: 'campaign', battle: null, phase: 'move', cursor: { x: 5, y: 4 },
  previewTile: null, focusUnit: null, forecast: null, forecastTarget: null,
  hint: '', footer: null, help: false, buttonsEnabled: {}, skillLabel: null,
  campaign: { unlocked: save.unlocked, stars: save.stars, levels: save.levels, selected: Math.min(save.unlocked, 11) },
  undoPos: null, busy: false,
};

function startChapter(idx) {
  ui.battle = newBattle(idx, save.levels);
  ui.screen = 'battle';
  ui.phase = 'move'; ui.undoPos = null; ui.forecast = null; ui.forecastTarget = null;
  const a = activeUnit(ui.battle);
  if (a) ui.cursor = { x: a.x, y: a.y };
  ui.hint = ui.battle.chapter.intro;
  maybeEnemyTurn();
}

function refreshButtons() {
  const b = ui.battle, a = b && activeUnit(b);
  const heroTurn = a && a.side === 'hero' && !b.over && !ui.busy;
  const targets = heroTurn ? targetsFrom(b, a) : [];
  ui.buttonsEnabled = {
    attack: heroTurn && ui.phase !== 'move' && targets.length > 0,
    skill: heroTurn && ui.phase !== 'move' && skillUsable(a, targets),
    wait: heroTurn,
    undo: heroTurn && ui.phase !== 'move' && !!ui.undoPos,
  };
  ui.skillLabel = a && a.side === 'hero'
    ? SKILLS.find(s => s.id === a.skill).name.toUpperCase() : null;
}

function skillUsable(a, targets) {
  if (!a) return false;
  if (a.skill === 'volley') return a.cooldown === 0 && targets.length > 0;
  if (a.skill === 'surge') return targets.length > 0;
  if (a.skill === 'mend') return ui.battle.units.some(u =>
    !u.dead && u.side === 'hero' && u.hp < u.maxHp &&
    Math.abs(u.x - a.x) + Math.abs(u.y - a.y) <= 2);
  return false; // riposte / charge / aegis are always on
}

function afterAction() {
  ui.phase = 'move'; ui.undoPos = null;
  ui.forecast = null; ui.forecastTarget = null; ui.previewTile = null;
  const b = ui.battle;
  if (b.over === 'victory') {
    sfx.victory();
    save.stars[b.chapterIdx] = Math.max(save.stars[b.chapterIdx] || 0, b.stars);
    save.unlocked = Math.max(save.unlocked, Math.min(11, b.chapterIdx + 1));
    for (const h of HEROES) {
      save.wins[h.id] = (save.wins[h.id] || 0) + 1;
      save.levels[h.id] = 1 + Math.floor(save.wins[h.id] / 2);
    }
    persist();
    ui.campaign = { unlocked: save.unlocked, stars: save.stars, levels: save.levels, selected: b.chapterIdx };
  } else if (b.over === 'defeat') sfx.defeat();
  const a = activeUnit(b);
  if (a) ui.cursor = { x: a.x, y: a.y };
  maybeEnemyTurn();
}

function maybeEnemyTurn() {
  const b = ui.battle;
  if (!b || b.over) return;
  const a = activeUnit(b);
  if (!a || a.side !== 'foe') return;
  ui.busy = true;
  ui.hint = a.name + ' moves…';
  setTimeout(() => {
    const before = b.round;
    enemyTurn(b, a);
    if (a.boss) sfx.bell(); else sfx.sword();
    if (b.round !== before) sfx.tide();
    ui.busy = false;
    afterAction();
  }, 620);
}

function clickTile(tile) {
  const b = ui.battle;
  if (!b || b.over || ui.busy) return;
  const a = activeUnit(b);
  if (!a || a.side !== 'hero') return;
  ui.cursor = tile;
  const clicked = unitAt(b, tile.x, tile.y);
  if (ui.phase === 'move') {
    if (moveTiles(b, a).some(t => t.x === tile.x && t.y === tile.y)) {
      ui.undoPos = { x: a.x, y: a.y };
      doMove(b, a, tile.x, tile.y);
      ui.phase = 'action';
      sfx.move();
      ui.hint = a.name + ': attack, use ' + SKILLS.find(s => s.id === a.skill).name + ', or wait.';
    } else if (clicked) {
      ui.focusUnit = clicked; sfx.select();
    }
    return;
  }
  if (ui.phase === 'target') {
    if (clicked && ui.targetIds && ui.targetIds.includes(clicked.id)) {
      const action = ui.pendingAction;
      if (action === 'mend') sfx.heal();
      else if (a.weapon === 'bow') sfx.bow();
      else if (a.weapon === 'staff') sfx.magic();
      else sfx.sword();
      doAction(b, a, action, clicked);
      afterAction();
    } else {
      ui.phase = 'action'; ui.forecast = null; ui.forecastTarget = null;
    }
    return;
  }
  // action phase: clicking a foe in range attacks it directly
  if (clicked && clicked.side === 'foe' &&
      targetsFrom(b, a).some(t => t.id === clicked.id)) {
    if (a.weapon === 'bow') sfx.bow(); else sfx.sword();
    doAction(b, a, 'attack', clicked);
    afterAction();
  } else if (clicked) ui.focusUnit = clicked;
}

function clickButton(id) {
  const b = ui.battle, a = b && activeUnit(b);
  if (!a || a.side !== 'hero' || ui.busy || b.over) return;
  if (id === 'wait') { doAction(b, a, 'wait'); afterAction(); return; }
  if (id === 'undo' && ui.undoPos) {
    a.x = ui.undoPos.x; a.y = ui.undoPos.y; a.movedTiles = 0;
    ui.undoPos = null; ui.phase = 'move'; ui.cursor = { x: a.x, y: a.y };
    sfx.select(); return;
  }
  if (id === 'attack') {
    ui.phase = 'target'; ui.pendingAction = 'attack';
    ui.targetIds = targetsFrom(b, a).map(t => t.id);
    ui.hint = 'Choose a target — the forecast is exact.';
    sfx.select(); return;
  }
  if (id === 'skill') {
    if (a.skill === 'volley') {
      sfx.bow(); doAction(b, a, 'volley'); afterAction(); return;
    }
    if (a.skill === 'surge') {
      ui.phase = 'target'; ui.pendingAction = 'surge';
      ui.targetIds = targetsFrom(b, a).map(t => t.id);
      ui.hint = 'Surge: shove a foe 2 tiles — into the flood, ideally.';
      return;
    }
    if (a.skill === 'mend') {
      ui.phase = 'target'; ui.pendingAction = 'mend';
      ui.targetIds = b.units.filter(u => !u.dead && u.side === 'hero' &&
        Math.abs(u.x - a.x) + Math.abs(u.y - a.y) <= 2).map(u => u.id);
      ui.hint = 'Mend: choose an ally to restore 14 HP.';
    }
  }
}

function hover(px, py) {
  if (ui.screen !== 'battle' || !ui.battle) return;
  const tile = tileAtPixel(px, py);
  const b = ui.battle, a = activeUnit(b);
  if (!tile) return;
  ui.cursor = tile;
  const u = unitAt(b, tile.x, tile.y);
  ui.focusUnit = u || a;
  ui.forecast = null; ui.forecastTarget = null; ui.previewTile = null;
  if (!a || a.side !== 'hero' || b.over) return;
  if (ui.phase === 'move' && moveTiles(b, a).some(t => t.x === tile.x && t.y === tile.y)) {
    ui.previewTile = tile;
    const targets = targetsFrom(b, a, tile.x, tile.y);
    if (targets.length) {
      ui.forecastTarget = targets[0];
      ui.forecast = forecast(b, a, targets[0], tile.x, tile.y);
      ui.focusUnit = a;
    }
  }
  if ((ui.phase === 'action' || ui.phase === 'target') && u && u.side === 'foe' &&
      targetsFrom(b, a).some(t => t.id === u.id)) {
    ui.forecastTarget = u;
    ui.forecast = forecast(b, a, u);
    ui.focusUnit = a;
  }
}

canvas.addEventListener('mousemove', e => {
  const r = canvas.getBoundingClientRect();
  hover((e.clientX - r.left) * 1280 / r.width, (e.clientY - r.top) * 720 / r.height);
});
canvas.addEventListener('click', e => {
  const r = canvas.getBoundingClientRect();
  const px = (e.clientX - r.left) * 1280 / r.width;
  const py = (e.clientY - r.top) * 720 / r.height;
  if (ui.help) { ui.help = false; return; }
  if (ui.screen === 'campaign') {
    for (const n of ui.campaignNodes || []) {
      if (Math.hypot(px - n.x, py - n.y) <= 34 && n.i <= ui.campaign.unlocked) {
        ui.campaign.selected = n.i; sfx.select(); return;
      }
    }
    const bb = ui.battleButton;
    if (bb && px >= bb.x && px <= bb.x + bb.w && py >= bb.y && py <= bb.y + bb.h) {
      startChapter(ui.campaign.selected);
    }
    return;
  }
  for (const btn of BUTTONS) {
    if (px >= btn.x && px <= btn.x + btn.w && py >= btn.y && py <= btn.y + btn.h) {
      if (ui.buttonsEnabled[btn.id]) clickButton(btn.id);
      return;
    }
  }
  const tile = tileAtPixel(px, py);
  if (tile) clickTile(tile);
});

window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'h') { ui.help = !ui.help; return; }
  if (k === 'm') { toggleMute(); return; }
  if (k === 'c' && ui.screen === 'battle') {
    ui.screen = 'campaign';
    ui.campaign = { unlocked: save.unlocked, stars: save.stars, levels: save.levels, selected: ui.battle.chapterIdx };
    return;
  }
  if (ui.screen === 'campaign') {
    if (k === 'enter') startChapter(ui.campaign.selected);
    if (k === 'arrowright' || k === 'd') ui.campaign.selected = Math.min(save.unlocked, ui.campaign.selected + 1);
    if (k === 'arrowleft' || k === 'a') ui.campaign.selected = Math.max(0, ui.campaign.selected - 1);
    return;
  }
  const b = ui.battle;
  if (!b) return;
  if (b.over) {
    if (k === 'enter') {
      startChapter(b.over === 'victory' ? Math.min(11, b.chapterIdx + 1) : b.chapterIdx);
    }
    return;
  }
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k]) {
    const [dx, dy] = moves[k];
    const nx = Math.max(0, Math.min(11, ui.cursor.x + dx));
    const ny = Math.max(0, Math.min(7, ui.cursor.y + dy));
    hover(16 + nx * 70 + 35, 98 + ny * 70 + 35);
    e.preventDefault();
  } else if (k === 'enter') clickTile(ui.cursor);
  else if (k === ' ') { if (ui.buttonsEnabled.wait) clickButton('wait'); e.preventDefault(); }
  else if (k === 'u') clickButton('undo');
  else if (k === 'escape') { ui.phase = ui.undoPos ? 'action' : 'move'; ui.forecast = null; }
});

// ---- deterministic screenshot scenes, built with the real engine ----
function place(state, name, x, y, hp = null) {
  const u = state.units.find(v => v.name === name);
  u.x = x; u.y = y;
  if (hp !== null) u.hp = hp;
  return u;
}
function shotScene(n) {
  if (n === 3) {
    ui.screen = 'campaign';
    ui.campaign = { unlocked: 6, stars: { 0: 3, 1: 3, 2: 2, 3: 3, 4: 2, 5: 3 },
      levels: { warden: 4, lancer: 4, archer: 3, caller: 3, mender: 3, bulwark: 4 },
      selected: 6 };
    ui.footer = '12 chapters · rout, seize, survive, boss — every map ends · heroes level up between chapters';
    return;
  }
  const idx = n === 1 ? 6 : n === 2 ? 2 : 11;
  const state = newBattle(idx, { warden: 4, lancer: 4, archer: 3, caller: 3, mender: 3, bulwark: 4 });
  ui.battle = state; ui.screen = 'battle';
  if (n === 1) { // Beacon Hill, round 3: archer lines up the husk
    // Round and tide agree with the engine: tideStart 1 floods one
    // column at each round's end, so round 3 stands at tideCol 2.
    state.round = 3; state.tideCol = 2;
    place(state, 'Mara', 7, 3, 27); place(state, 'Theo', 6, 2, 30);
    const ilsa = place(state, 'Ilsa', 6, 4, 24);
    place(state, 'Sef', 5, 5, 19); place(state, 'June', 6, 5, 26);
    place(state, 'Odo', 7, 4, 38);
    place(state, 'Iron Revenant', 8, 2, 17);
    const rev = place(state, 'Rust Husk', 8, 4, 9);
    state.units.filter(u => u.name === 'Rust Husk')[1].x = 9;
    state.units.filter(u => u.name === 'Rust Husk')[1].y = 5;
    place(state, 'Storm Spitter', 10, 3, 18);
    place(state, 'Gale Imp', 10, 1, 11);
    place(state, 'Kelp Stalker', 8, 6, 20);
    state.activeId = ilsa.id; ui.phase = 'action';
    ui.cursor = { x: 8, y: 4 }; ui.focusUnit = ilsa;
    ui.forecastTarget = rev; ui.forecast = forecast(state, ilsa, rev);
    ui.hint = 'Ilsa lines up the husk below the beacon.';
  } else if (n === 2) { // Pinewood: lancer's blue move + red range preview
    state.round = 2; state.tideCol = 0;
    place(state, 'Mara', 4, 3, 34); const theo = place(state, 'Theo', 4, 4, 30);
    place(state, 'Ilsa', 3, 2, 24); place(state, 'Sef', 3, 5, 25);
    place(state, 'June', 5, 5, 26);
    const kelp = place(state, 'Kelp Stalker', 7, 3, 14);
    state.units.filter(u => u.name === 'Kelp Stalker')[1].x = 8;
    state.units.filter(u => u.name === 'Kelp Stalker')[1].y = 5;
    place(state, 'Gale Imp', 9, 3, 16);
    place(state, 'Rust Husk', 8, 4, 22);
    state.units.filter(u => u.name === 'Rust Husk')[1].x = 10;
    state.units.filter(u => u.name === 'Rust Husk')[1].y = 6;
    state.activeId = theo.id; ui.phase = 'move';
    ui.previewTile = { x: 6, y: 4 };
    ui.cursor = { x: 6, y: 4 }; ui.focusUnit = theo;
    ui.forecastTarget = kelp;
    ui.forecast = forecast(state, theo, kelp, 6, 4);
    ui.hint = 'Blue = move · red = spear range from there.';
  } else { // The Drowned Bell, round 3, Mara steps in
    // tideStart 2, one column per round: round 3 stands at tideCol 3.
    state.round = 3; state.tideCol = 3;
    const mara = place(state, 'Mara', 8, 3, 31);
    place(state, 'Theo', 7, 2, 24); place(state, 'Ilsa', 6, 5, 24);
    place(state, 'Sef', 7, 5, 18); place(state, 'June', 6, 3, 26);
    place(state, 'Odo', 8, 4, 40);
    const bell = place(state, 'THE DROWNED BELL', 9, 3, 46);
    place(state, 'Tempest Herald', 10, 1, 28);
    place(state, 'Iron Revenant', 8, 6, 20);
    place(state, 'Gale Imp', 10, 6, 16);
    place(state, 'Kelp Stalker', 7, 1, 12);
    place(state, 'Storm Spitter', 11, 4, 18);
    state.activeId = mara.id; ui.phase = 'action';
    ui.cursor = { x: 9, y: 3 }; ui.focusUnit = mara;
    ui.forecastTarget = bell; ui.forecast = forecast(state, mara, bell);
    ui.hint = 'Destroy the Bell before the tide takes the shore.';
  }
  planIntent(state);
  state.log.push(ui.hint);
  // Everyone faster than the active unit has already acted this
  // round, exactly as a real queue would leave them.
  for (const u of turnOrder(state)) {
    if (u.id === state.activeId) break;
    u.acted = true;
  }
  // Action-phase scenes arrived by moving, so undo is honestly live.
  if (ui.phase === 'action') {
    const a = activeUnit(state);
    ui.undoPos = { x: a.x, y: a.y };
  }
}

if (params.get('play') === 'selftest') {
  const report = selfTest();
  document.title = 'selftest ok ' + report.length + ' chapters';
  console.log('TIDEWARD selftest', report);
}
const shot = parseInt(params.get('shot') || '0', 10);
if (shot >= 1 && shot <= 4) {
  shotScene(shot);
  refreshButtons();
  draw(ctx, ui);
  document.title = 'TIDEWARD shot ready';
} else {
  ui.footer = 'ENTER / click TO BATTLE · ←→ choose chapter · H help · M mute · ' +
    COUNTS.chapters + ' chapters, every map ends';
  const loop = () => {
    if (ui.battle) for (const u of ui.battle.units) u.flash = Math.max(0, u.flash - .04);
    refreshButtons();
    draw(ctx, ui);
    requestAnimationFrame(loop);
  };
  loop();
}
