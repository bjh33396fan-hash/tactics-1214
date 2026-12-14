// ROLE: draws TIDEWARD, where every round the tide floods one more
// column — the hook is drawn, not just stated: giant chevrons ride
// the flood front east, a vertical THE TIDE banner stands in the
// drowned columns, the striped next column is labelled, and the
// footer shouts the causal chain. Big modelled units stand on a
// bright, saturated, bevelled grid with sparse shore props — a hut
// here, crates there, never under a unit — so the board reads as a
// lived-in coast a squad can actually fight across. Move tiles
// glow blue, attack range red; turn order rides as named portrait
// chips with HP bars and speed; the forecast calls exact damage,
// the counter, HP before-and-after, a verdict pill and KO in big
// type before you commit, with the ATK-minus-DEF arithmetic and
// the counter's reason spelled out under it, over a three-line
// battle log. The decision
// layer reads on the board: HP chips at every unit's feet, threat
// strength on every foe that means to hit you, and a dashed red
// intent arrow from each such foe to the hero it will strike, drawn
// under the figures so who-hits-who reads at a glance. Counts ride the
// title bar as big gold numerals (12 chapters, 6 heroes, 8 foes,
// 18 skills, 9 terrains, recounted from the tables). The campaign
// frame is a story coast: a giant lit beacon, a gold road through
// twelve chapter nodes, roster cards with portraits and HP bars.
// No text is ever drawn across a unit.

import { CHAPTERS, COUNTS, ENEMIES, GRID_H, GRID_W, HEROES, SKILLS, TERRAIN } from './data.js';
import { activeUnit, forecast, isFlooded, key, moveTiles, rangeTiles, targetsFrom, terrainAt, turnOrder, unitAt } from './engine.js';

export const BOARD = { x: 16, y: 98, cell: 70 };
export const PANEL = { x: 872, y: 98, w: 392, h: 560 };
export const BUTTONS = [
  { id: 'attack', label: '⚔ ATTACK', x: PANEL.x + 16, y: 560, w: 172, h: 40 },
  { id: 'skill', label: '✦ SKILL', x: PANEL.x + 204, y: 560, w: 172, h: 40 },
  { id: 'wait', label: 'WAIT', x: PANEL.x + 16, y: 606, w: 172, h: 40 },
  { id: 'undo', label: '↩ UNDO MOVE', x: PANEL.x + 204, y: 606, w: 172, h: 40 },
];
export const tileCenter = (x, y) => ({
  cx: BOARD.x + x * BOARD.cell + BOARD.cell / 2,
  cy: BOARD.y + y * BOARD.cell + BOARD.cell / 2,
});
export const tileAtPixel = (px, py) => {
  const x = Math.floor((px - BOARD.x) / BOARD.cell);
  const y = Math.floor((py - BOARD.y) / BOARD.cell);
  return x >= 0 && y >= 0 && x < GRID_W && y < GRID_H ? { x, y } : null;
};

const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';
function text(ctx, s, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = weight + ' ' + size + 'px ' + FONT;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panel(ctx, x, y, w, h, fill = '#fff8ea', edge = '#d9b96a') {
  ctx.save();
  ctx.shadowColor = 'rgba(60,40,0,.25)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
  rr(ctx, x, y, w, h, 14); ctx.fillStyle = fill; ctx.fill();
  ctx.restore();
  rr(ctx, x, y, w, h, 14); ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke();
}

// ---------- top bar: title, counts, chapter, round, tide gauge ----------
function drawTopBar(ctx, ui) {
  const grad = ctx.createLinearGradient(0, 0, 0, 86);
  grad.addColorStop(0, '#ffe9b8'); grad.addColorStop(1, '#ffd98a');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 86);
  ctx.fillStyle = '#e8a93d'; ctx.fillRect(0, 84, 1280, 3);
  text(ctx, 'TIDEWARD', 20, 30, 42, '#7a3b12');
  // Counts as big gold numerals on a dark strip, recounted from
  // the tables, never inflated.
  ctx.fillStyle = '#5c3a17'; rr(ctx, 16, 48, 556, 34, 9); ctx.fill();
  ctx.strokeStyle = '#e8a93d'; ctx.lineWidth = 2; rr(ctx, 16, 48, 556, 34, 9); ctx.stroke();
  const counts = [[COUNTS.chapters, 'CHAPTERS'], [COUNTS.heroes, 'HEROES'],
    [COUNTS.enemies, 'FOES'], [COUNTS.skills, 'SKILLS'], [COUNTS.terrains, 'TERRAINS']];
  let cxp = 30;
  counts.forEach(([n, label], i) => {
    text(ctx, String(n), cxp, 66, 28, '#ffd94d', 'left', 900);
    ctx.font = '900 28px ' + FONT;
    cxp += ctx.measureText(String(n)).width + 5;
    text(ctx, label, cxp, 67, 14, '#ffe9b8', 'left', 900);
    ctx.font = '900 14px ' + FONT;
    cxp += ctx.measureText(label).width + (i < counts.length - 1 ? 16 : 0);
    if (i < counts.length - 1) text(ctx, '·', cxp - 10, 66, 20, '#e8a93d', 'center', 900);
  });
  const b = ui.battle;
  if (b && ui.screen === 'battle') {
    text(ctx, 'Chapter ' + (b.chapterIdx + 1) + ' — ' + b.chapter.name, 782, 28, 25, '#5c2e0c', 'center');
    text(ctx, '★ ' + b.chapter.goal + '  ·  foes left ' +
      b.units.filter(u => u.side === 'foe' && !u.dead).length,
      782, 62, 19, '#8a4d16', 'center');
    // Round + tide gauge: twelve pips, flooded ones blue.
    panel(ctx, 1006, 8, 258, 70, '#fffdf4', '#e0b62e');
    text(ctx, 'ROUND ' + b.round, 1022, 28, 24, '#7a3b12');
    text(ctx, '🌊 tide floods →', 1022, 58, 17, '#22739f');
    for (let i = 0; i < GRID_W; i++) {
      ctx.fillStyle = i <= b.tideCol ? '#2e8fc7' : (i === b.tideCol + 1 ? '#a8dcf2' : '#e8dcc0');
      rr(ctx, 1136 + i * 10, 50, 8, 16, 2); ctx.fill();
    }
  } else {
    text(ctx, 'Hold the beacon. The sea is coming up the beach.', 912, 44, 25, '#5c2e0c', 'center');
  }
}

// ---------- terrain: textured, bevelled, sunlit from the north-west ----
// Deterministic per-tile grain so every tile carries visible texture
// and re-renders byte-identical. No flat colour fields.
function grain(x, y, i) {
  let h = (x * 374761393 + y * 668265263 + i * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0; h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}
// Shore props, kept sparse and plausible: most open ground stays open
// ground a unit can stand on, a prop never sits under a unit, huts are
// rare, saplings grow on grass not sand, and buoys/lanterns mark only
// some shallows/causeway tiles. Props are scenery with no hidden
// rules, so they stay in tile corners and never read as obstacles.
function drawProp(ctx, c, x, y, px, py, state) {
  if (!'.,=~'.includes(c)) return;
  if (state && unitAt(state, x, y)) return;
  // Uniform per-tile roll (the grain hash only spans 0-.5, which is
  // how huts once ended up on a third of the board).
  let h = (x * 374761393 ^ y * 668265263 ^ 2654435769) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  const roll = ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  const side = grain(y, x, 720) < .5 ? -1 : 1;
  if (c === '~' && roll > .34) return; // a buoy here and there, not a fleet
  if (c === '=' && roll > .4) return; // lanterns at intervals along the road
  if ((c === '.' || c === ',') && roll > .42) return; // 58% bare, fightable ground
  const pick = roll / .42;
  const ox = px + 35 + side * 20, oy = py + 16;
  ctx.fillStyle = 'rgba(70,45,15,.28)'; // ground shadow
  ctx.beginPath(); ctx.ellipse(ox + 2, oy + 20, 15, 4.5, 0, 0, 7); ctx.fill();
  if (c === '~') { // striped buoy bobbing on the shallows
    ctx.fillStyle = '#e8452c';
    ctx.beginPath(); ctx.moveTo(ox - 9, oy + 16); ctx.lineTo(ox + 9, oy + 16);
    ctx.lineTo(ox + 5, oy - 2); ctx.lineTo(ox - 5, oy - 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff8ea'; ctx.fillRect(ox - 7, oy + 6, 14, 5);
    ctx.strokeStyle = '#37474f'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(ox, oy - 2); ctx.lineTo(ox, oy - 12); ctx.stroke();
    ctx.fillStyle = '#ffd94d'; ctx.beginPath(); ctx.arc(ox, oy - 14, 3.6, 0, 7); ctx.fill();
  } else if (c === '=') { // lantern post lighting the causeway
    ctx.fillStyle = '#5a3d20'; ctx.fillRect(ox - 2, oy - 8, 4, 28);
    ctx.fillStyle = '#37474f'; rr(ctx, ox - 7, oy - 22, 14, 16, 3); ctx.fill();
    ctx.fillStyle = '#ffd94d'; rr(ctx, ox - 4, oy - 19, 8, 10, 2); ctx.fill();
    ctx.fillStyle = '#e8452c';
    ctx.beginPath(); ctx.moveTo(ox - 9, oy - 22); ctx.lineTo(ox + 9, oy - 22);
    ctx.lineTo(ox, oy - 30); ctx.closePath(); ctx.fill();
  } else if (pick < .08) { // fisher hut, rare: cream walls, red roof, lit window
    ctx.fillStyle = '#fff3d6'; ctx.fillRect(ox - 14, oy - 2, 28, 21);
    ctx.fillStyle = '#e8d9b0'; ctx.fillRect(ox + 6, oy - 2, 8, 21);
    ctx.fillStyle = '#c93a24';
    ctx.beginPath(); ctx.moveTo(ox - 17, oy - 2); ctx.lineTo(ox + 17, oy - 2);
    ctx.lineTo(ox, oy - 19); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8604c';
    ctx.beginPath(); ctx.moveTo(ox - 17, oy - 2); ctx.lineTo(ox, oy - 2);
    ctx.lineTo(ox, oy - 19); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7a4a1e'; ctx.fillRect(ox - 4, oy + 7, 8, 12);
    ctx.fillStyle = '#ffd94d'; ctx.fillRect(ox - 11, oy + 4, 6, 6);
    ctx.strokeStyle = '#7a4a1e'; ctx.lineWidth = 1.4;
    ctx.strokeRect(ox - 11, oy + 4, 6, 6);
  } else if (pick < .24) { // fence run with two rails
    ctx.fillStyle = '#8a5a2a';
    for (const fx of [-14, -5, 4, 13]) ctx.fillRect(ox + fx - 2, oy - 6, 4, 24);
    ctx.fillStyle = '#a06a34';
    ctx.fillRect(ox - 17, oy - 2, 34, 4); ctx.fillRect(ox - 17, oy + 8, 34, 4);
    ctx.fillStyle = '#c98d4b';
    for (const fx of [-14, -5, 4, 13]) ctx.fillRect(ox + fx - 2, oy - 8, 4, 3);
  } else if (pick < .42) { // crates and a barrel, ready to ship
    ctx.fillStyle = '#b07a3e'; ctx.fillRect(ox - 15, oy + 2, 17, 17);
    ctx.fillStyle = '#c98d4b'; ctx.fillRect(ox - 11, oy - 12, 15, 15);
    ctx.strokeStyle = '#7a4a1e'; ctx.lineWidth = 2;
    ctx.strokeRect(ox - 15, oy + 2, 17, 17); ctx.strokeRect(ox - 11, oy - 12, 15, 15);
    ctx.beginPath(); ctx.moveTo(ox - 15, oy + 2); ctx.lineTo(ox + 2, oy + 19);
    ctx.moveTo(ox - 11, oy - 12); ctx.lineTo(ox + 4, oy + 3); ctx.stroke();
    ctx.fillStyle = '#8a5a2a';
    ctx.beginPath(); ctx.ellipse(ox + 11, oy + 10, 7, 10, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#5a3d20';
    ctx.beginPath(); ctx.moveTo(ox + 4, oy + 5); ctx.lineTo(ox + 18, oy + 5);
    ctx.moveTo(ox + 4, oy + 15); ctx.lineTo(ox + 18, oy + 15); ctx.stroke();
  } else if (pick < .58) { // signpost pointing up the coast
    ctx.fillStyle = '#5a3d20'; ctx.fillRect(ox - 2, oy - 16, 4, 36);
    ctx.fillStyle = '#c98d4b';
    ctx.beginPath(); ctx.moveTo(ox - 2, oy - 16); ctx.lineTo(ox + 16, oy - 16);
    ctx.lineTo(ox + 21, oy - 11); ctx.lineTo(ox + 16, oy - 6);
    ctx.lineTo(ox - 2, oy - 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a06a34';
    ctx.beginPath(); ctx.moveTo(ox + 2, oy - 4); ctx.lineTo(ox - 14, oy - 4);
    ctx.lineTo(ox - 19, oy + 1); ctx.lineTo(ox - 14, oy + 6);
    ctx.lineTo(ox + 2, oy + 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd94d'; ctx.beginPath(); ctx.arc(ox, oy - 18, 3, 0, 7); ctx.fill();
  } else if (pick < .8 || c === '.') { // rock cluster (sand grows no saplings)
    for (const [rx, ry, r] of [[-9, 12, 9], [6, 14, 11], [0, 2, 8]]) {
      ctx.fillStyle = '#9a8668';
      ctx.beginPath(); ctx.arc(ox + rx, oy + ry, r, Math.PI, 0); ctx.fill();
      ctx.fillRect(ox + rx - r, oy + ry, r * 2, 6);
      ctx.fillStyle = '#cbb99e';
      ctx.beginPath(); ctx.arc(ox + rx - r * .35, oy + ry - r * .45, r * .45, 0, 7); ctx.fill();
    }
  } else { // pine sapling in a ring of stones
    ctx.strokeStyle = '#9a8668'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(ox, oy + 18, 13, 4, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = '#5a3d20'; ctx.fillRect(ox - 2, oy + 6, 4, 12);
    for (let i = 0; i < 3; i++) {
      const w = 26 - i * 6, ty = oy + 10 - i * 11;
      ctx.fillStyle = '#2e7d3a';
      ctx.beginPath(); ctx.moveTo(ox - w / 2, ty); ctx.lineTo(ox + w / 2, ty);
      ctx.lineTo(ox, ty - 17); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#57b368';
      ctx.beginPath(); ctx.moveTo(ox - w / 2, ty); ctx.lineTo(ox, ty);
      ctx.lineTo(ox, ty - 17); ctx.closePath(); ctx.fill();
    }
  }
}
function drawTerrain(ctx, state, x, y) {
  const px = BOARD.x + x * BOARD.cell, py = BOARD.y + y * BOARD.cell;
  const c = state.chapter.rows[y][x];
  const t = TERRAIN[c];
  // Diagonal sun gradient: bright crest north-west, shaded foot south-east.
  const base = ctx.createLinearGradient(px, py, px + BOARD.cell, py + BOARD.cell);
  base.addColorStop(0, t.color); base.addColorStop(1, t.edge);
  ctx.fillStyle = base; ctx.fillRect(px, py, BOARD.cell, BOARD.cell);
  if ((x + y) % 2) { // shaded checker so the grid reads through texture
    ctx.fillStyle = 'rgba(60,40,10,.07)';
    ctx.fillRect(px, py, BOARD.cell, BOARD.cell);
  }
  // Grain: 30 deterministic flecks, dark and light, on every tile.
  for (let i = 0; i < 30; i++) {
    const gx = px + 4 + grain(x, y, i) * 62, gy = py + 4 + grain(y, x, i + 40) * 62;
    ctx.fillStyle = i % 3 ? 'rgba(60,38,12,.24)' : 'rgba(255,252,240,.22)';
    ctx.beginPath(); ctx.arc(gx, gy, 1 + grain(x, y, i + 80) * 1.8, 0, 7); ctx.fill();
  }
  // Bevel: lit top/left lip, shadowed bottom/right foot — tiles sit proud.
  ctx.fillStyle = 'rgba(255,252,235,.5)'; ctx.fillRect(px, py, BOARD.cell, 3);
  ctx.fillRect(px, py, 3, BOARD.cell);
  ctx.fillStyle = 'rgba(80,50,15,.28)';
  ctx.fillRect(px, py + BOARD.cell - 4, BOARD.cell, 4);
  ctx.fillRect(px + BOARD.cell - 4, py, 4, BOARD.cell);
  ctx.strokeStyle = 'rgba(66,42,14,.6)'; ctx.lineWidth = 1.6;
  ctx.strokeRect(px + .8, py + .8, BOARD.cell - 1.6, BOARD.cell - 1.6);
  const cx = px + 35, cy = py + 35;
  ctx.save();
  if (c === 'T') { // three pines over deep shade, sunlit west faces
    ctx.fillStyle = 'rgba(20,60,25,.35)';
    ctx.beginPath(); ctx.ellipse(cx + 4, cy + 24, 30, 10, 0, 0, 7); ctx.fill();
    for (const [ox, oy, s] of [[-16, 2, 1.05], [14, 6, .85], [0, -8, .7]]) {
      ctx.fillStyle = '#5a3d20'; ctx.fillRect(cx + ox - 3, cy + oy + 12 * s, 6, 13);
      for (let i = 0; i < 3; i++) {
        const w = (34 - i * 8) * s, ty = cy + oy + 15 * s - i * 16 * s;
        ctx.fillStyle = '#256b33';
        ctx.beginPath(); ctx.moveTo(cx + ox - w / 2, ty);
        ctx.lineTo(cx + ox + w / 2, ty); ctx.lineTo(cx + ox, ty - 22 * s);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#4caf50'; // lit west half
        ctx.beginPath(); ctx.moveTo(cx + ox - w / 2, ty);
        ctx.lineTo(cx + ox, ty); ctx.lineTo(cx + ox, ty - 22 * s);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,240,180,.8)';
      ctx.beginPath(); ctx.arc(cx + ox - 4 * s, cy + oy - 26 * s, 2.2, 0, 7); ctx.fill();
    }
  } else if (c === '^') { // faceted high rock: lit west, shadow east, scree
    ctx.fillStyle = 'rgba(80,60,40,.3)';
    ctx.beginPath(); ctx.ellipse(cx + 5, cy + 27, 29, 8, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#b8a58c'; // west face
    ctx.beginPath(); ctx.moveTo(cx - 28, cy + 25); ctx.lineTo(cx, cy - 28);
    ctx.lineTo(cx, cy + 25); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a755c'; // east face
    ctx.beginPath(); ctx.moveTo(cx, cy - 28); ctx.lineTo(cx + 28, cy + 25);
    ctx.lineTo(cx, cy + 25); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#cbb99e'; // shoulder facet
    ctx.beginPath(); ctx.moveTo(cx - 28, cy + 25); ctx.lineTo(cx - 12, cy - 2);
    ctx.lineTo(cx, cy + 25); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(70,52,32,.55)'; ctx.lineWidth = 2; // cracks
    ctx.beginPath(); ctx.moveTo(cx - 8, cy - 10); ctx.lineTo(cx - 13, cy + 6);
    ctx.lineTo(cx - 9, cy + 18); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 10, cy - 4); ctx.lineTo(cx + 16, cy + 12); ctx.stroke();
    ctx.fillStyle = '#fff8ea'; // snow cap
    ctx.beginPath(); ctx.moveTo(cx - 10, cy - 13); ctx.lineTo(cx, cy - 28);
    ctx.lineTo(cx + 10, cy - 13); ctx.lineTo(cx + 3, cy - 9); ctx.lineTo(cx - 3, cy - 11);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#9a8668'; // scree stones
    for (const [ox, r] of [[-24, 4], [22, 5], [12, 3.4]]) {
      ctx.beginPath(); ctx.arc(cx + ox, cy + 27, r, 0, 7); ctx.fill();
    }
  } else if (c === 'W' || c === '~') { // layered swell, foam, sun sparkle
    ctx.strokeStyle = c === 'W' ? 'rgba(10,70,110,.45)' : 'rgba(30,130,170,.4)';
    ctx.lineWidth = 6; ctx.lineCap = 'round';
    for (const oy of [-22, -4, 14]) {
      ctx.beginPath(); ctx.moveTo(cx - 27, cy + oy + 5);
      ctx.quadraticCurveTo(cx - 13, cy + oy - 5, cx, cy + oy + 5);
      ctx.quadraticCurveTo(cx + 13, cy + oy + 15, cx + 27, cy + oy + 5);
      ctx.stroke();
    }
    ctx.strokeStyle = c === 'W' ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.95)';
    ctx.lineWidth = 3.5;
    for (const oy of [-20, -2, 16]) {
      ctx.beginPath(); ctx.moveTo(cx - 25, cy + oy);
      ctx.quadraticCurveTo(cx - 12, cy + oy - 10, cx, cy + oy);
      ctx.quadraticCurveTo(cx + 12, cy + oy + 10, cx + 25, cy + oy);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,.9)'; // foam flecks + glints
    for (let i = 0; i < 9; i++) {
      const fx = px + 6 + grain(x, y, i + 120) * 58;
      const fy = py + 6 + grain(y, x, i + 160) * 58;
      ctx.beginPath(); ctx.arc(fx, fy, 1.6 + grain(x, y, i + 200) * 1.6, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,244,190,.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx - 18, cy - 27); ctx.lineTo(cx - 6, cy - 27); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 8, cy + 27); ctx.lineTo(cx + 22, cy + 27); ctx.stroke();
  } else if (c === '#') { // ruin wall: cast shadow, weathered bricks, moss
    ctx.fillStyle = 'rgba(60,45,25,.35)'; ctx.fillRect(px + 9, py + 16, 62, 50);
    const wall = ctx.createLinearGradient(px, py, px, py + BOARD.cell);
    wall.addColorStop(0, '#a3937d'); wall.addColorStop(1, '#776a58');
    ctx.fillStyle = wall; ctx.fillRect(px + 4, py + 10, 62, 50);
    ctx.fillStyle = 'rgba(90,140,70,.55)'; // moss in the joints
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(px + 10 + grain(x, y, i + 240) * 50, py + 16 + grain(y, x, i + 280) * 40,
        3 + grain(x, y, i + 320) * 3, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = '#6e6152'; ctx.lineWidth = 2;
    for (let r = 0; r < 3; r++) {
      ctx.beginPath(); ctx.moveTo(px + 4, py + 27 + r * 17);
      ctx.lineTo(px + 66, py + 27 + r * 17); ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const bx = px + 20 + i * 20 + (r % 2) * 10;
        ctx.beginPath(); ctx.moveTo(bx, py + 10 + r * 17);
        ctx.lineTo(bx, py + 27 + r * 17); ctx.stroke();
      }
    }
    ctx.fillStyle = '#a99a85'; ctx.fillRect(px + 2, py + 6, 66, 7);
  } else if (c === 'B') { // the beacon: stone plinth, light rays, lit flame
    ctx.fillStyle = 'rgba(255,200,60,.22)'; // dawn rays fanning out
    for (const a of [-.9, -.45, 0, .45, .9]) {
      ctx.beginPath(); ctx.moveTo(cx, cy - 26);
      ctx.lineTo(cx + Math.sin(a) * 46 - 7, cy - 26 - Math.cos(a) * 46);
      ctx.lineTo(cx + Math.sin(a) * 46 + 7, cy - 26 - Math.cos(a) * 46);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#8a755c'; // plinth
    ctx.beginPath(); ctx.ellipse(cx, cy + 29, 24, 7, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#a8917a';
    ctx.beginPath(); ctx.ellipse(cx, cy + 26, 20, 6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff8ea';
    ctx.beginPath(); ctx.moveTo(cx - 13, cy + 28); ctx.lineTo(cx - 8, cy - 12);
    ctx.lineTo(cx + 8, cy - 12); ctx.lineTo(cx + 13, cy + 28); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8452c';
    ctx.beginPath(); ctx.moveTo(cx - 10.5, cy + 8); ctx.lineTo(cx + 10.5, cy + 8);
    ctx.lineTo(cx + 12, cy + 20); ctx.lineTo(cx - 12, cy + 20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#37474f'; ctx.fillRect(cx - 9, cy - 18, 18, 7);
    const glow = ctx.createRadialGradient(cx, cy - 26, 2, cx, cy - 26, 26);
    glow.addColorStop(0, 'rgba(255,214,64,.95)'); glow.addColorStop(1, 'rgba(255,214,64,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy - 26, 26, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffb300';
    ctx.beginPath(); ctx.moveTo(cx, cy - 38);
    ctx.quadraticCurveTo(cx + 8, cy - 26, cx, cy - 18);
    ctx.quadraticCurveTo(cx - 8, cy - 26, cx, cy - 38); ctx.fill();
  } else if (c === '=') { // causeway: shaded planks, rails, iron nails
    ctx.fillStyle = 'rgba(120,90,50,.25)'; ctx.fillRect(px + 3, py + 8, 64, 56);
    for (let i = 0; i < 4; i++) {
      const plank = ctx.createLinearGradient(px, py + 6 + i * 16, px, py + 20 + i * 16);
      plank.addColorStop(0, '#e6d3ab'); plank.addColorStop(1, '#bfa87f');
      ctx.fillStyle = plank; ctx.fillRect(px + 5, py + 6 + i * 16, 60, 13);
    }
    ctx.strokeStyle = '#8a6f45'; ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(px + 5, py + 19 + i * 16);
      ctx.lineTo(px + 65, py + 19 + i * 16); ctx.stroke();
    }
    ctx.fillStyle = '#6e6152';
    for (const nx of [12, 35, 58]) for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.arc(px + nx, py + 12 + i * 16, 2, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(140,110,65,.6)'; ctx.lineWidth = 1.6; // wood grain
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(px + 9, py + 10 + i * 16);
      ctx.quadraticCurveTo(px + 35, py + 13 + i * 16, px + 61, py + 10 + i * 16);
      ctx.stroke();
    }
  } else if (c === ',') { // meadow: dense blades, clover, dawn flowers
    ctx.fillStyle = 'rgba(40,110,45,.22)';
    ctx.beginPath(); ctx.ellipse(cx - 12, cy + 18, 24, 11, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 16, cy - 14, 20, 10, 0, 0, 7); ctx.fill();
    ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const bx = px + 7 + grain(x, y, i + 360) * 56;
      const by = py + 16 + grain(y, x, i + 400) * 48;
      ctx.strokeStyle = i % 2 ? '#4c9a44' : '#6fbf57'; ctx.lineWidth = 2.6;
      for (const lean of [-5, 0, 5]) {
        ctx.beginPath(); ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(bx + lean * .4, by - 8, bx + lean, by - 14);
        ctx.stroke();
      }
    }
    for (let i = 0; i < 5; i++) { // flowers read as bright dots at size
      const fx = px + 10 + grain(x, y, i + 440) * 50;
      const fy = py + 10 + grain(y, x, i + 480) * 50;
      ctx.fillStyle = i % 2 ? '#fff3f8' : '#ffd94d';
      for (const [ox, oy] of [[-3, 0], [3, 0], [0, -3], [0, 3]]) {
        ctx.beginPath(); ctx.arc(fx + ox, fy + oy, 2.6, 0, 7); ctx.fill();
      }
      ctx.fillStyle = '#e8a93d';
      ctx.beginPath(); ctx.arc(fx, fy, 2, 0, 7); ctx.fill();
    }
  } else { // sand: dune ripples, pebbles, shell, marram grass
    ctx.strokeStyle = 'rgba(190,145,75,.65)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    for (const oy of [-24, -10, 6, 22]) {
      ctx.beginPath(); ctx.moveTo(px + 4, cy + oy);
      ctx.quadraticCurveTo(cx - 14, cy + oy - 8, cx + 2, cy + oy);
      ctx.quadraticCurveTo(cx + 18, cy + oy + 8, px + 66, cy + oy);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,246,220,.8)'; ctx.lineWidth = 1.8;
    for (const oy of [-27, -13, 3, 19]) {
      ctx.beginPath(); ctx.moveTo(px + 4, cy + oy);
      ctx.quadraticCurveTo(cx - 14, cy + oy - 8, cx + 2, cy + oy);
      ctx.quadraticCurveTo(cx + 18, cy + oy + 8, px + 66, cy + oy);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(160,120,70,.75)'; // pebbles with lit tops
    for (let i = 0; i < 7; i++) {
      const gx = px + 8 + grain(x, y, i + 520) * 54;
      const gy = py + 8 + grain(y, x, i + 560) * 54;
      ctx.beginPath(); ctx.ellipse(gx, gy, 3.6, 2.6, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,240,205,.85)';
      ctx.beginPath(); ctx.ellipse(gx - 1, gy - 1, 1.8, 1.2, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(160,120,70,.75)';
    }
    ctx.strokeStyle = '#7fae56'; ctx.lineWidth = 2.4; // marram tufts
    for (const [ox, oy] of [[-24, 24], [24, -22]]) {
      for (const lean of [-6, -2, 2, 6]) {
        ctx.beginPath(); ctx.moveTo(cx + ox, cy + oy);
        ctx.quadraticCurveTo(cx + ox + lean * .5, cy + oy - 9, cx + ox + lean, cy + oy - 16);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#f7c8d8'; // shell
    ctx.beginPath(); ctx.arc(cx + 16, cy + 18, 6.5, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#e39bb8'; ctx.lineWidth = 1.6;
    for (const a of [-.7, -.35, 0, .35, .7]) {
      ctx.beginPath(); ctx.moveTo(cx + 16, cy + 18);
      ctx.lineTo(cx + 16 + Math.sin(a) * 6.5, cy + 18 - Math.cos(a) * 6.5); ctx.stroke();
    }
  }
  drawProp(ctx, c, x, y, px, py, state);
  ctx.restore();
  // Flooded columns drown under translucent sea; the next column warns.
  if (isFlooded(state, x) && c !== 'W') {
    ctx.fillStyle = 'rgba(46,143,199,.55)';
    ctx.fillRect(px, py, BOARD.cell, BOARD.cell);
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - 22, cy + 20);
    ctx.quadraticCurveTo(cx - 11, cy + 11, cx, cy + 20);
    ctx.quadraticCurveTo(cx + 11, cy + 29, cx + 22, cy + 20); ctx.stroke();
  } else if (x === state.tideCol + 1 && c !== 'W') {
    ctx.save();
    ctx.beginPath(); ctx.rect(px, py, BOARD.cell, BOARD.cell); ctx.clip();
    ctx.strokeStyle = 'rgba(46,143,199,.4)'; ctx.lineWidth = 5;
    for (let i = -2; i < 6; i++) {
      ctx.beginPath(); ctx.moveTo(px + i * 18, py + BOARD.cell);
      ctx.lineTo(px + i * 18 + BOARD.cell, py); ctx.stroke();
    }
    ctx.restore();
  }
}

// ---------- units: big modelled figures, weapons read at a glance ----------
function drawWeapon(ctx, unit, cx, cy, s, wide = 1) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s * wide, s);
  ctx.lineCap = 'round';
  const steel = '#dfe6ee', edge = '#8fa3b8';
  if (unit.weapon === 'sword') {
    ctx.strokeStyle = edge; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(16, 6); ctx.lineTo(30, -22); ctx.stroke();
    ctx.strokeStyle = steel; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(16, 6); ctx.lineTo(30, -22); ctx.stroke();
    ctx.strokeStyle = '#7a4a1e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(11, 1); ctx.lineTo(21, 11); ctx.stroke();
  } else if (unit.weapon === 'spear' || unit.weapon === 'vine') {
    ctx.strokeStyle = unit.weapon === 'vine' ? '#2f7a3d' : '#8a5a2a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(14, 16); ctx.lineTo(30, -30); ctx.stroke();
    ctx.fillStyle = unit.weapon === 'vine' ? '#57b368' : steel;
    ctx.beginPath(); ctx.moveTo(30, -40); ctx.lineTo(36, -26); ctx.lineTo(25, -24);
    ctx.closePath(); ctx.fill();
  } else if (unit.weapon === 'bow') {
    ctx.strokeStyle = '#7a4a1e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(20, -4, 24, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(27.5, -26.5); ctx.lineTo(27.5, 18.5); ctx.stroke();
    ctx.strokeStyle = edge; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(6, -4); ctx.lineTo(34, -4); ctx.stroke();
    ctx.fillStyle = '#e8452c';
    ctx.beginPath(); ctx.moveTo(34, -4); ctx.lineTo(27, -8); ctx.lineTo(27, 0);
    ctx.closePath(); ctx.fill();
  } else if (unit.weapon === 'staff') {
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(16, 18); ctx.lineTo(24, -26); ctx.stroke();
    const g = ctx.createRadialGradient(25, -32, 1, 25, -32, 13);
    g.addColorStop(0, '#bdf3ff'); g.addColorStop(1, 'rgba(31,155,181,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(25, -32, 13, 0, 7); ctx.fill();
    ctx.fillStyle = '#37c8e8'; ctx.beginPath(); ctx.arc(25, -32, 6, 0, 7); ctx.fill();
  } else if (unit.weapon === 'lantern') {
    ctx.strokeStyle = '#7a4a1e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(14, 2); ctx.lineTo(24, -8); ctx.stroke();
    const g = ctx.createRadialGradient(26, 4, 1, 26, 4, 17);
    g.addColorStop(0, 'rgba(255,220,120,.95)'); g.addColorStop(1, 'rgba(255,220,120,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(26, 4, 17, 0, 7); ctx.fill();
    ctx.fillStyle = '#37474f'; rr(ctx, 19, -6, 14, 20, 3); ctx.fill();
    ctx.fillStyle = '#ffd94d'; rr(ctx, 22, -3, 8, 14, 2); ctx.fill();
  } else if (unit.weapon === 'shield') {
    ctx.fillStyle = '#8fa3b8';
    ctx.beginPath(); ctx.moveTo(-6, -16); ctx.lineTo(22, -16); ctx.lineTo(22, 8);
    ctx.quadraticCurveTo(22, 24, 8, 30); ctx.quadraticCurveTo(-6, 24, -6, 8);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5b6ee1'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#ffd94d'; ctx.beginPath(); ctx.arc(8, 2, 6, 0, 7); ctx.fill();
  } else if (unit.weapon === 'club') {
    ctx.strokeStyle = '#5f4a33'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(14, 8); ctx.lineTo(30, -20); ctx.stroke();
    ctx.fillStyle = '#7d6248'; ctx.beginPath(); ctx.arc(31, -22, 10, 0, 7); ctx.fill();
  } else if (unit.weapon === 'spit') {
    ctx.fillStyle = '#7be382'; ctx.beginPath(); ctx.arc(24, -14, 7, 0, 7); ctx.fill();
    ctx.fillStyle = '#b8f5bc'; ctx.beginPath(); ctx.arc(21, -17, 3, 0, 7); ctx.fill();
  } else if (unit.weapon === 'bell') {
    ctx.fillStyle = '#546e7a';
    ctx.beginPath(); ctx.moveTo(-24, 22); ctx.quadraticCurveTo(-24, -26, 0, -30);
    ctx.quadraticCurveTo(24, -26, 24, 22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#37474f'; ctx.fillRect(-28, 20, 56, 9);
    ctx.fillStyle = '#ffd94d'; ctx.beginPath(); ctx.arc(0, 34, 7, 0, 7); ctx.fill();
    ctx.strokeStyle = '#90a4ae'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-14, -18); ctx.quadraticCurveTo(0, -8, 14, -18); ctx.stroke();
  } else { // claw
    ctx.strokeStyle = '#e8e0d0'; ctx.lineWidth = 3.5;
    for (const dy of [-8, 0, 8]) {
      ctx.beginPath(); ctx.moveTo(16, dy);
      ctx.quadraticCurveTo(28, dy - 2, 32, dy + 5); ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawUnit(ctx, unit, cx, cy, scale = 1, opts = {}) {
  const s = scale * (unit.boss ? 1.32 : 1);
  // Presence comes from breadth as much as height: a wider cloak,
  // head and weapon fill the tile like the strongest boards do,
  // without the head climbing into the row above. The boss is
  // already tile-wide, so it takes less of the widening.
  const wide = (opts.wide || 1) * (unit.boss ? .92 : 1);
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(wide, 1);
  // Ground shadow + ring: gold for heroes, blood-red for foes.
  ctx.fillStyle = 'rgba(40,25,5,.38)';
  ctx.beginPath(); ctx.ellipse(3 * s, 28 * s, 26 * s, 9 * s, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = opts.active ? '#ffd94d' : (unit.side === 'hero' ? '#e8a93d' : '#c0392b');
  ctx.lineWidth = opts.active ? 5.5 : 4;
  ctx.beginPath(); ctx.ellipse(0, 27 * s, 25 * s, 8.5 * s, 0, 0, 7); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,252,235,.75)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(0, 27 * s, 21 * s, 6.5 * s, 0, 0, 7); ctx.stroke();
  if (unit.acted && !opts.active) ctx.globalAlpha = .55;
  // Cloak / body: bold trapezoid, dark outline so it pops off any tile.
  const bodyPath = () => {
    ctx.beginPath();
    ctx.moveTo(-16 * s, 26 * s); ctx.quadraticCurveTo(-18 * s, -6 * s, -8.5 * s, -14 * s);
    ctx.lineTo(8.5 * s, -14 * s); ctx.quadraticCurveTo(18 * s, -6 * s, 16 * s, 26 * s);
    ctx.closePath();
  };
  ctx.fillStyle = unit.color; bodyPath(); ctx.fill();
  ctx.fillStyle = unit.dark; // shaded east half
  ctx.beginPath();
  ctx.moveTo(2 * s, -14 * s); ctx.lineTo(8.5 * s, -14 * s);
  ctx.quadraticCurveTo(18 * s, -6 * s, 16 * s, 26 * s); ctx.lineTo(2 * s, 26 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.28)'; // dawn rim light, west edge
  ctx.beginPath();
  ctx.moveTo(-16 * s, 26 * s); ctx.quadraticCurveTo(-18 * s, -6 * s, -8.5 * s, -14 * s);
  ctx.lineTo(-4 * s, -14 * s); ctx.quadraticCurveTo(-12 * s, -4 * s, -11 * s, 26 * s);
  ctx.closePath(); ctx.fill();
  bodyPath(); ctx.strokeStyle = 'rgba(45,28,10,.65)'; ctx.lineWidth = 2.2 * s; ctx.stroke();
  // Shoulder pads in the dark class colour, rim-lit on top.
  for (const sx of [-13, 13]) {
    ctx.fillStyle = unit.dark;
    ctx.beginPath(); ctx.ellipse(sx * s, -9 * s, 7.5 * s, 6 * s, sx < 0 ? -.5 : .5, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(45,28,10,.55)'; ctx.lineWidth = 1.8 * s; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.4)';
    ctx.beginPath(); ctx.ellipse((sx - 2) * s, -12 * s, 3.6 * s, 2 * s, -.4, 0, 7); ctx.fill();
  }
  // Scarf / collar, belt with buckle, chest emblem, boots.
  ctx.fillStyle = unit.dark;
  ctx.beginPath(); ctx.ellipse(0, -12 * s, 10 * s, 4.5 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ctx.beginPath(); ctx.ellipse(-3 * s, -13.5 * s, 6 * s, 2 * s, -.3, 0, 7); ctx.fill();
  ctx.fillStyle = '#5c3a17'; ctx.fillRect(-14 * s, 8 * s, 28 * s, 5.5 * s);
  ctx.fillStyle = '#ffd94d'; ctx.fillRect(-3.5 * s, 8.5 * s, 7 * s, 4.5 * s);
  ctx.beginPath(); ctx.arc(0, -4 * s, 5 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff8ea'; // beacon-star at the emblem's heart
  ctx.beginPath(); ctx.arc(0, -4 * s, 2 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#3a2a18';
  ctx.fillRect(-13 * s, 23 * s, 9 * s, 5 * s); ctx.fillRect(4 * s, 23 * s, 9 * s, 5 * s);
  // Head: skin for heroes, storm-grey for foes, outlined, glowing foe eyes.
  ctx.fillStyle = unit.side === 'hero' ? '#f6c99b' : '#b9c4c9';
  ctx.beginPath(); ctx.arc(0, -24 * s, 11.5 * s, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(45,28,10,.6)'; ctx.lineWidth = 2 * s; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.4)'; // cheek light
  ctx.beginPath(); ctx.arc(-4.5 * s, -28 * s, 4 * s, 0, 7); ctx.fill();
  if (unit.side === 'hero') {
    ctx.fillStyle = unit.dark; // hood / hair cap in class colour
    ctx.beginPath(); ctx.arc(0, -27 * s, 11.5 * s, Math.PI * 1.02, Math.PI * 1.98);
    ctx.quadraticCurveTo(0, -20 * s, -11.5 * s, -27 * s); ctx.fill();
    ctx.beginPath(); // hood peak swept back, class-coloured
    ctx.moveTo(-3 * s, -37 * s); ctx.quadraticCurveTo(6 * s, -44 * s, 13 * s, -38 * s);
    ctx.quadraticCurveTo(5 * s, -34 * s, 2 * s, -33 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#333';
    ctx.beginPath(); ctx.arc(-4 * s, -23 * s, 1.6 * s, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(4 * s, -23 * s, 1.6 * s, 0, 7); ctx.fill();
  } else {
    ctx.fillStyle = '#ff5722';
    ctx.beginPath(); ctx.arc(-4.5 * s, -24 * s, 2.4 * s, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(4.5 * s, -24 * s, 2.4 * s, 0, 7); ctx.fill();
    ctx.strokeStyle = unit.dark; ctx.lineWidth = 3 * s; // horns / crest
    ctx.beginPath(); ctx.moveTo(-9 * s, -30 * s); ctx.lineTo(-15 * s, -40 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(9 * s, -30 * s); ctx.lineTo(15 * s, -40 * s); ctx.stroke();
    ctx.fillStyle = unit.dark; // storm fin between the horns
    ctx.beginPath();
    ctx.moveTo(-5 * s, -33 * s); ctx.lineTo(0, -45 * s); ctx.lineTo(5 * s, -33 * s);
    ctx.quadraticCurveTo(0, -30 * s, -5 * s, -33 * s); ctx.closePath(); ctx.fill();
  }
  if (unit.flash > 0) {
    ctx.globalAlpha = unit.flash * .55; ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(0, -6 * s, 24 * s, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  drawWeapon(ctx, unit, cx, cy - 2 * s, s * 1.1, wide);
  // HP bar + number chip under the feet — never across the figure.
  // The number is the decision fact (who dies to what), so it rides
  // on the board at 16px, not only in the side panel.
  if (!opts.noHp) {
    const w = 46 * scale, bx = cx - w / 2 - 9, by = cy + Math.min(33 * scale, 31);
    ctx.fillStyle = 'rgba(30,20,10,.8)'; rr(ctx, bx - 1, by - 2, w + 2, 11, 5); ctx.fill();
    const frac = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = frac > .5 ? '#57c84d' : frac > .25 ? '#ffb300' : '#e8452c';
    if (frac > 0) { rr(ctx, bx, by, w * frac, 7, 3); ctx.fill(); }
    ctx.fillStyle = 'rgba(30,20,10,.88)';
    rr(ctx, cx + 17, by - 5, 34, 19, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, '♥' + unit.hp, cx + 34, by + 5, 16, '#fff', 'center', 900);
  }
  // Threat pill: a foe that means to hit you wears its ATK at the
  // tile corner, off the figure — the strength you plan around,
  // readable without clicking (exact damage is in the forecast).
  if (unit.intent && !opts.noHp) {
    ctx.fillStyle = '#c0392b';
    rr(ctx, cx + 14, cy - 50, 42, 23, 10); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.2; ctx.stroke();
    text(ctx, '⚔' + unit.atk, cx + 35, cy - 38, 17, '#fff', 'center', 900);
  }
}

// ---------- battle screen ----------
function drawBoard(ctx, ui) {
  const state = ui.battle;
  ctx.save();
  ctx.shadowColor = 'rgba(60,40,0,.3)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#8a5a2a';
  rr(ctx, BOARD.x - 6, BOARD.y - 6, GRID_W * BOARD.cell + 12, GRID_H * BOARD.cell + 12, 12);
  ctx.fill(); ctx.restore();
  for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) drawTerrain(ctx, state, x, y);

  const active = activeUnit(state);
  // Move + range highlights for the acting hero.
  if (active && active.side === 'hero' && !state.over) {
    const from = ui.previewTile || { x: active.x, y: active.y };
    if (ui.phase === 'move') {
      for (const t of moveTiles(state, active)) {
        const px = BOARD.x + t.x * BOARD.cell, py = BOARD.y + t.y * BOARD.cell;
        ctx.fillStyle = 'rgba(30,120,255,.52)';
        rr(ctx, px + 3, py + 3, BOARD.cell - 6, BOARD.cell - 6, 9); ctx.fill();
        ctx.strokeStyle = 'rgba(15,80,190,.95)'; ctx.lineWidth = 3;
        rr(ctx, px + 3, py + 3, BOARD.cell - 6, BOARD.cell - 6, 9); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.95)';
        ctx.beginPath(); ctx.arc(px + 35, py + 35, 6, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(15,80,190,.9)'; ctx.lineWidth = 2.4; ctx.stroke();
      }
    }
    if (ui.phase === 'action' || ui.phase === 'target' ||
        (ui.phase === 'move' && ui.previewTile)) {
      for (const t of rangeTiles(state, active, from.x, from.y)) {
        const px = BOARD.x + t.x * BOARD.cell, py = BOARD.y + t.y * BOARD.cell;
        ctx.fillStyle = 'rgba(232,69,44,.56)';
        rr(ctx, px + 3, py + 3, BOARD.cell - 6, BOARD.cell - 6, 9); ctx.fill();
        ctx.strokeStyle = 'rgba(160,30,20,.95)'; ctx.lineWidth = 3;
        rr(ctx, px + 3, py + 3, BOARD.cell - 6, BOARD.cell - 6, 9); ctx.stroke();
      }
    }
  }
  // Draw the hook: giant chevrons ride the flood front east,
  // a vertical banner stands in the drowned columns, and the striped
  // next column carries its warning — all under the units, so no
  // text or arrow ever covers a figure.
  if (state.tideCol >= 0) {
    const ex = BOARD.x + (state.tideCol + 1) * BOARD.cell;
    for (const row of [0.5, 2.5, 4.5, 6.5]) {
      const cy = BOARD.y + row * BOARD.cell;
      for (let k = 0; k < 2; k++) {
        const ax = ex - 46 + k * 30;
        ctx.strokeStyle = k ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.55)';
        ctx.lineWidth = 11; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(ax - 14, cy - 24); ctx.lineTo(ax + 14, cy); ctx.lineTo(ax - 14, cy + 24);
        ctx.stroke();
      }
    }
    if (state.tideCol >= 1) {
      ctx.save();
      ctx.translate(BOARD.x + (state.tideCol + 0.5) * BOARD.cell - 18,
        BOARD.y + GRID_H * BOARD.cell / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.shadowColor = 'rgba(10,60,100,.65)'; ctx.shadowBlur = 6;
      text(ctx, '🌊 THE TIDE', 0, 0, 40, '#ffffff', 'center', 900);
      ctx.restore();
    }
    const nx = BOARD.x + (state.tideCol + 1) * BOARD.cell;
    ctx.fillStyle = 'rgba(16,84,128,.88)';
    rr(ctx, nx + 2, BOARD.y + 4, BOARD.cell - 4, 30, 8); ctx.fill();
    text(ctx, 'NEXT', nx + BOARD.cell / 2, BOARD.y + 20, 19, '#fff', 'center', 900);
  }
  // Cursor brackets under the units, so a bracket corner never
  // strikes through an HP chip at a unit's feet.
  if (ui.cursor) {
    const px = BOARD.x + ui.cursor.x * BOARD.cell, py = BOARD.y + ui.cursor.y * BOARD.cell;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (const [ox, oy, dx, dy] of [[4, 4, 1, 1], [66, 4, -1, 1], [4, 66, 1, -1], [66, 66, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(px + ox + dx * 14, py + oy);
      ctx.lineTo(px + ox, py + oy); ctx.lineTo(px + ox, py + oy + dy * 14); ctx.stroke();
    }
  }
  // Enemy intent arrows: each foe that means to hit a hero points
  // at that hero, so the threat pills gain a victim. Dashed curves
  // run under every figure and stop short of the target's tile
  // centre, so no line or arrowhead ever crosses a unit.
  for (const foe of state.units) {
    if (foe.dead || foe.side !== 'foe' || foe.intent == null) continue;
    const victim = state.units.find(u => u.id === foe.intent && !u.dead);
    if (!victim) continue;
    const a = tileCenter(foe.x, foe.y), b = tileCenter(victim.x, victim.y);
    const dx = b.cx - a.cx, dy = b.cy - a.cy;
    const len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
    const sx = a.cx + ux * 30, sy = a.cy + uy * 30;
    const ex2 = b.cx - ux * 38, ey2 = b.cy - uy * 38;
    const mx = (sx + ex2) / 2 - uy * 16, my = (sy + ey2) / 2 + ux * 16;
    ctx.lineCap = 'round';
    ctx.setLineDash([8, 7]);
    ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(mx, my, ex2, ey2); ctx.stroke();
    ctx.strokeStyle = 'rgba(192,30,20,.88)'; ctx.lineWidth = 4.4;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(mx, my, ex2, ey2); ctx.stroke();
    ctx.setLineDash([]);
    // Arrowhead at the victim's tile edge, pointing along the curve.
    const ang = Math.atan2(ey2 - my, ex2 - mx);
    ctx.fillStyle = 'rgba(192,30,20,.9)';
    ctx.beginPath();
    ctx.moveTo(ex2 + Math.cos(ang) * 11, ey2 + Math.sin(ang) * 11);
    ctx.lineTo(ex2 + Math.cos(ang + 2.55) * 12, ey2 + Math.sin(ang + 2.55) * 12);
    ctx.lineTo(ex2 + Math.cos(ang - 2.55) * 12, ey2 + Math.sin(ang - 2.55) * 12);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  // Units back-to-front so lower rows overlap naturally.
  const sorted = state.units.filter(u => !u.dead).slice().sort((a, b) => a.y - b.y);
  for (const u of sorted) {
    const { cx, cy } = tileCenter(u.x, u.y);
    // Board units overfill their tile; chips stay off-figure.
    drawUnit(ctx, u, cx, cy - 2, 1.34, { wide: 1.16, active: active && u.id === active.id });
  }
  // Tide edge foam line.
  if (state.tideCol >= 0) {
    const ex = BOARD.x + (state.tideCol + 1) * BOARD.cell;
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 4; ctx.setLineDash([10, 7]);
    ctx.beginPath(); ctx.moveTo(ex, BOARD.y); ctx.lineTo(ex, BOARD.y + GRID_H * BOARD.cell);
    ctx.stroke(); ctx.setLineDash([]);
  }
}

function drawSidePanel(ctx, ui) {
  const state = ui.battle;
  panel(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h);
  text(ctx, 'TURN ORDER', PANEL.x + 16, PANEL.y + 22, 20, '#8a4d16');
  text(ctx, state.units.filter(u => !u.dead).length + ' units · fastest first →',
    PANEL.x + PANEL.w - 16, PANEL.y + 22, 16, '#b07a3a', 'right');
  const order = turnOrder(state);
  const active = activeUnit(state);
  order.forEach((u, i) => {
    const col = i % 8, row = Math.floor(i / 8);
    const cx = PANEL.x + 34 + col * 47, cy = PANEL.y + 62 + row * 54;
    ctx.fillStyle = active && u.id === active.id ? '#ffd94d' : (u.acted ? '#e6dcc4' : '#fffdf4');
    rr(ctx, cx - 21, cy - 26, 42, 52, 9); ctx.fill();
    ctx.strokeStyle = active && u.id === active.id ? '#e8a93d' : '#d9c9a8';
    ctx.lineWidth = active && u.id === active.id ? 3 : 1.5; ctx.stroke();
    drawUnit(ctx, u, cx, cy - 7, .52, { noHp: true, active: active && u.id === active.id });
    text(ctx, u.spd, cx + 16, cy - 20, 12, u.side === 'hero' ? '#1d7034' : '#c22e18', 'center', 900);
    // Acted units are ticked and greyed: the queue reads as a queue,
    // not twelve units all waiting. Labels are whole first names.
    if (u.acted) text(ctx, '✓', cx - 15, cy - 20, 13, '#8a7a5a', 'center', 900);
    const label = u.name.split(' ')[0];
    const short = label.length > 5 ? label.slice(0, 4) : label;
    text(ctx, short, cx, cy + 14, short.length > 4 ? 13 : 15,
      u.acted ? '#a08c68' : '#7a4a1e', 'center', 900);
    // HP bar under every name: who is hurt reads without a click.
    const frac = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = 'rgba(60,40,10,.35)'; rr(ctx, cx - 16, cy + 21, 32, 4, 2); ctx.fill();
    ctx.fillStyle = u.side === 'hero' ? '#57c84d' : '#e8452c';
    rr(ctx, cx - 16, cy + 21, 32 * frac, 4, 2); ctx.fill();
  });

  const focus = ui.focusUnit || active;
  const cardY = PANEL.y + 154;
  if (focus) {
    const skill = SKILLS.find(s => s.id === focus.skill);
    ctx.fillStyle = focus.side === 'hero' ? '#fff3d6' : '#fde8e0';
    rr(ctx, PANEL.x + 14, cardY, PANEL.w - 28, 118, 12); ctx.fill();
    ctx.strokeStyle = focus.color; ctx.lineWidth = 3; ctx.stroke();
    drawUnit(ctx, focus, PANEL.x + 46, cardY + 50, 1.12, { wide: 1.16, noHp: true });
    text(ctx, focus.name + (focus.side === 'hero' ? ' · Lv' + focus.level : ''),
      PANEL.x + 112, cardY + 20, 26, '#5c2e0c');
    text(ctx, focus.className + ' — ✦ ' + skill.name,
      PANEL.x + 112, cardY + 44, 19, '#8a4d16');
    if (skill.text.length > 38) { // wrap long skill text, never overflow
      const cut = skill.text.lastIndexOf(' ', 38);
      text(ctx, skill.text.slice(0, cut), PANEL.x + 112, cardY + 59, 13.5, '#6b4a22');
      text(ctx, skill.text.slice(cut + 1), PANEL.x + 112, cardY + 74, 13.5, '#6b4a22');
    } else {
      text(ctx, skill.text, PANEL.x + 112, cardY + 64, 15, '#6b4a22');
    }
    text(ctx, 'ATK ' + focus.atk + ' · DEF ' + focus.def + ' · MV ' + focus.move +
      ' · RNG ' + focus.rng[0] + '–' + focus.rng[1] + ' · SPD ' + focus.spd,
      PANEL.x + 112, cardY + 90, 15, '#333');
    // HP bar with the number beside it, one fact on its own row.
    const frac = Math.max(0, focus.hp / focus.maxHp);
    ctx.fillStyle = 'rgba(60,40,10,.35)';
    rr(ctx, PANEL.x + 24, cardY + 100, PANEL.w - 150, 12, 6); ctx.fill();
    ctx.fillStyle = frac > .5 ? '#57c84d' : '#ffb300';
    rr(ctx, PANEL.x + 24, cardY + 100, (PANEL.w - 150) * frac, 12, 6); ctx.fill();
    text(ctx, 'HP ' + focus.hp + '/' + focus.maxHp,
      PANEL.x + PANEL.w - 24, cardY + 106, 17, '#3a2a10', 'right', 900);
  }

  // Forecast: exact numbers, KO called in big type before you commit,
  // and the target's HP shown before-and-after on one bar (the green
  // that stays, the red that goes) so the outcome reads at a glance.
  const fcY = cardY + 126;
  if (ui.forecast && focus && ui.forecastTarget) {
    const f = ui.forecast, t = ui.forecastTarget;
    ctx.fillStyle = '#3a2a18'; rr(ctx, PANEL.x + 14, fcY, PANEL.w - 28, 126, 12); ctx.fill();
    ctx.strokeStyle = f.kills ? '#7be382' : '#e8a93d'; ctx.lineWidth = 3;
    rr(ctx, PANEL.x + 14, fcY, PANEL.w - 28, 126, 12); ctx.stroke();
    const pair = focus.name + '  →  ' + t.name;
    // Fit the whole pair left of the verdict pill; never clip a name.
    text(ctx, pair, PANEL.x + 30, fcY + 17,
      pair.length > 22 ? 13.5 : pair.length > 18 ? 16 : 20, '#ffe9b8');
    // Verdict pill: the call in one word, from the exact forecast.
    const verdict = f.dies ? ['☠ DANGER', '#e8452c'] :
      f.kills && !f.counter ? ['★ PERFECT', '#2e9e4f'] :
      f.kills ? ['☠ KO TRADE', '#2e9e4f'] :
      !f.counter ? ['✓ SAFE', '#1f9bb5'] : ['⚖ TRADE', '#b07a1e'];
    ctx.fillStyle = verdict[1];
    rr(ctx, PANEL.x + PANEL.w - 148, fcY + 5, 118, 25, 12); ctx.fill();
    text(ctx, verdict[0], PANEL.x + PANEL.w - 89, fcY + 18, 17, '#fff', 'center', 900);
    text(ctx, f.dmg + ' DMG' + (f.kills ? '  ☠ KO!' : ''), PANEL.x + 30, fcY + 44,
      f.kills ? 30 : 34, f.kills ? '#7be382' : '#ffffff', 'left', 900);
    const after = Math.max(0, t.hp - f.dmg);
    text(ctx, t.hp + ' → ' + after + ' HP', PANEL.x + PANEL.w - 30, fcY + 44, 22,
      '#ffd9a0', 'right', 900);
    const barW = 196;
    ctx.fillStyle = 'rgba(255,255,255,.25)'; rr(ctx, PANEL.x + 30, fcY + 60, barW, 10, 5); ctx.fill();
    ctx.fillStyle = '#e8452c';
    rr(ctx, PANEL.x + 30, fcY + 60, barW * Math.max(0, t.hp / t.maxHp), 10, 5); ctx.fill();
    ctx.fillStyle = '#7be382';
    rr(ctx, PANEL.x + 30, fcY + 60, barW * (after / t.maxHp), 10, 5); ctx.fill();
    text(ctx, f.counter ? 'counter ' + f.counter + (f.dies ? ' ☠' : '') : 'no counter',
      PANEL.x + PANEL.w - 30, fcY + 65, 17, '#ffd9a0', 'right');
    // Terrain + intent row: why the number is what it is, and who
    // the target means to hit next — one fact per row, no clicking.
    const tt = terrainAt(state, t.x, t.y);
    const intentUnit = t.intent != null ? state.units.find(u => u.id === t.intent) : null;
    text(ctx, '⛰ ' + tt.name + (tt.def ? ' DEF+' + tt.def : '') +
      (intentUnit ? '  ·  ⚔ intent → ' + intentUnit.name : '  ·  no intent'),
      PANEL.x + 30, fcY + 84, 16, '#ffe9b8');
    // Breakdown: the exact arithmetic behind the headline number —
    // effective ATK (terrain/skill modifiers folded in, shown as
    // the signed remainder) against DEF plus terrain cover, and
    // why the counter is what it is. No dice, nothing hidden.
    const aegis = t.side === 'hero' && state.units.some(u => !u.dead &&
      u.skill === 'aegis' && u.id !== t.id &&
      Math.abs(u.x - t.x) + Math.abs(u.y - t.y) === 1) ? 4 : 0;
    const guard = t.def + (tt.def || 0) + aegis;
    const atkEff = f.dmg + guard, mod = atkEff - focus.atk;
    text(ctx, '⚔ ATK ' + focus.atk + (mod ? (mod > 0 ? '+' : '') + mod : '') +
      ' − DEF ' + t.def + (tt.def ? ' − cover ' + tt.def : '') +
      (aegis ? ' − aegis ' + aegis : '') + ' = ' + f.dmg + ' DMG',
      PANEL.x + 30, fcY + 103, 15.5, '#d9c9a8');
    text(ctx, f.kills ? '↩ no counter — the target falls first' :
      f.counter ? '↩ counter ' + f.counter + ' — ' +
        (t.skill === 'riposte' ? 'full riposte, ' : 'half strength, ') +
        focus.name.split(' ')[0] + ' ' + focus.hp + ' → ' +
        Math.max(0, focus.hp - f.counter) + ' HP' :
      '↩ no counter — outside its range',
      PANEL.x + 30, fcY + 120, 15.5, '#d9c9a8');
  } else {
    text(ctx, ui.hint || '', PANEL.x + 30, fcY + 24, 19, '#8a4d16');
    const foes = state.units.filter(u => u.side === 'foe' && !u.dead);
    text(ctx, '⚔ foes ' + foes.length + ' · intents shown ' +
      foes.filter(u => u.intent != null).length + ' · tide col ' + (state.tideCol + 1) + '/' + GRID_W,
      PANEL.x + 30, fcY + 52, 16, '#8a4d16');
    text(ctx, 'blue = move · red = range · forecast is exact',
      PANEL.x + 30, fcY + 76, 16, '#8a4d16');
    // Every shown intent named, so the threat list reads in the
    // panel too, not only as pills on the board.
    const named = foes.filter(u => u.intent != null).map(u => {
      const v = state.units.find(x => x.id === u.intent);
      return u.name.split(' ')[0] + ' → ' + (v ? v.name.split(' ')[0] : '?');
    });
    text(ctx, named.length ? '⚔ ' + named.join(' · ') : '⚔ no foe has a target yet',
      PANEL.x + 30, fcY + 100, 15.5, '#8a4d16');
  }

  // Battle log: the last three beats in plain lines, like a story so far.
  const logY = fcY + 132;
  ctx.fillStyle = '#fff3d6'; rr(ctx, PANEL.x + 14, logY, PANEL.w - 28, 44, 10); ctx.fill();
  ctx.strokeStyle = '#d9b96a'; ctx.lineWidth = 1.5;
  rr(ctx, PANEL.x + 14, logY, PANEL.w - 28, 44, 10); ctx.stroke();
  state.log.slice(-3).forEach((l, i, arr) => {
    // Whole lines, shrunk to fit: a log that trails off mid-word
    // reads as a mock-up, not a game that is keeping score.
    const s = (i === 0 ? 'LOG › ' : '› ') + l;
    let size = 15;
    ctx.font = '700 ' + size + 'px ' + FONT;
    while (size > 11 && ctx.measureText(s).width > PANEL.w - 56) {
      size -= .5;
      ctx.font = '700 ' + size + 'px ' + FONT;
    }
    text(ctx, s, PANEL.x + 28, logY + 22 - (arr.length - 1) * 7 + i * 14, size,
      i === arr.length - 1 ? '#7a4a1e' : '#b07a3a');
  });

  for (const b of BUTTONS) {
    const enabled = ui.buttonsEnabled && ui.buttonsEnabled[b.id];
    ctx.fillStyle = enabled ? '#e8452c' : '#d8cbb2';
    if (b.id === 'skill' && enabled) ctx.fillStyle = '#1f9bb5';
    if ((b.id === 'wait' || b.id === 'undo') && enabled) ctx.fillStyle = '#8a5a2a';
    rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
    text(ctx, b.id === 'skill' && ui.skillLabel ? '✦ ' + ui.skillLabel : b.label,
      b.x + b.w / 2, b.y + b.h / 2, 19, enabled ? '#fff' : '#a08c68', 'center');
  }
}

function drawFooter(ctx, ui) {
  ctx.fillStyle = '#5c3a17'; ctx.fillRect(0, 668, 1280, 52);
  if (ui.screen === 'battle') {
    // The causal chain in big type: the sea
    // is the clock, the beacon is the goal.
    text(ctx, '🌊 TIDE FLOODS 1 COLUMN EVERY ROUND  →  OUTRUN IT · HOLD THE BEACON ★',
      640, 694, 28, '#ffe9b8', 'center', 900);
  } else {
    text(ctx, ui.footer ||
      '12 chapters · rout, seize, survive, boss — every map ends · heroes level up between chapters',
      640, 694, 21, '#ffe9b8', 'center');
  }
}

// ---------- campaign screen: story coast map + roster ----------
// The campaign frame is a story, not a diagram — a giant lit
// beacon towers over the east shore with beams raking the map, the
// route is a thick gold road with chevrons (solid where won, dashed
// ahead), every chapter node is big with an objective badge, and the
// coast itself is textured: foam scallops, pine clusters, rocks,
// contour lines and grain, so no flat field survives.
function drawCampaign(ctx, ui) {
  const camp = ui.campaign;
  // Sea-to-shore backdrop.
  const sea = ctx.createLinearGradient(0, 86, 700, 86);
  sea.addColorStop(0, '#146a9e'); sea.addColorStop(.42, '#2f9ec9');
  sea.addColorStop(.62, '#e8b64e'); sea.addColorStop(1, '#4da637');
  ctx.fillStyle = sea; ctx.fillRect(0, 86, 760, 582);
  ctx.lineCap = 'round';
  // Grain over the whole coast: deterministic flecks, dark and light.
  for (let i = 0; i < 420; i++) {
    const gx = grain(i, 21, 7) * 756, gy = 92 + grain(21, i, 11) * 570;
    ctx.fillStyle = i % 3 ? 'rgba(60,45,20,.14)' : 'rgba(255,252,240,.3)';
    ctx.beginPath(); ctx.arc(gx, gy, 1.2 + grain(i, 5, 17) * 2.2, 0, 7); ctx.fill();
  }
  // Swell lines on the sea.
  for (let i = 0; i < 30; i++) {
    const wy = 116 + i * 19, wx = 8 + grain(i, 3, 7) * 150;
    ctx.strokeStyle = i % 2 ? 'rgba(255,255,255,.7)' : 'rgba(10,70,115,.55)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(wx, wy);
    ctx.quadraticCurveTo(wx + 36, wy - 9, wx + 72, wy);
    ctx.quadraticCurveTo(wx + 108, wy + 9, wx + 144, wy); ctx.stroke();
  }
  // Foam scallops along the shoreline curve.
  for (let i = 0; i < 34; i++) {
    const fy = 108 + i * 17, fx = 372 + Math.sin(i * .55) * 42;
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(fx, fy, 13, .3, 2.8); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.4)';
    ctx.beginPath(); ctx.arc(fx - 24, fy + 8, 10, .3, 2.8); ctx.stroke();
  }
  // Dune ripples + meadow contour lines on land.
  ctx.strokeStyle = 'rgba(160,105,35,.75)'; ctx.lineWidth = 3.4;
  for (let i = 0; i < 18; i++) {
    const dy = 132 + i * 31;
    ctx.beginPath(); ctx.moveTo(420, dy);
    ctx.quadraticCurveTo(520, dy - 13, 615, dy);
    ctx.quadraticCurveTo(680, dy + 10, 752, dy); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(35,105,35,.6)'; ctx.lineWidth = 3;
  for (let i = 0; i < 12; i++) {
    const cy = 150 + i * 44;
    ctx.beginPath(); ctx.moveTo(540, cy);
    ctx.quadraticCurveTo(630, cy - 20, 716, cy + 6); ctx.stroke();
  }
  // Pine clusters and rocks scattered on the land (kept off the road).
  for (let i = 0; i < 46; i++) {
    const px = 470 + grain(i, 31, 3) * 270, py = 150 + grain(31, i, 5) * 500;
    const s = 9 + grain(i, 7, 13) * 9;
    ctx.fillStyle = 'rgba(40,90,40,.35)';
    ctx.beginPath(); ctx.ellipse(px + 3, py + s, s * .8, 4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = i % 2 ? '#2f7d3c' : '#3f9e4d';
    ctx.beginPath();
    ctx.moveTo(px, py - s * 1.7); ctx.lineTo(px - s * .75, py + s * .4);
    ctx.lineTo(px + s * .75, py + s * .4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,252,235,.35)';
    ctx.beginPath();
    ctx.moveTo(px, py - s * 1.7); ctx.lineTo(px - s * .75, py + s * .4);
    ctx.lineTo(px, py + s * .4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7a4a22'; ctx.fillRect(px - 2, py + s * .4, 4, 6);
  }
  for (let i = 0; i < 26; i++) {
    const rx = 400 + grain(i, 41, 3) * 340, ry = 140 + grain(41, i, 5) * 510;
    const s = 6 + grain(i, 9, 13) * 8;
    ctx.fillStyle = '#b8a68c';
    ctx.beginPath();
    ctx.moveTo(rx - s, ry + s * .6); ctx.lineTo(rx - s * .3, ry - s * .7);
    ctx.lineTo(rx + s * .6, ry - s * .4); ctx.lineTo(rx + s, ry + s * .6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,252,235,.45)';
    ctx.beginPath();
    ctx.moveTo(rx - s, ry + s * .6); ctx.lineTo(rx - s * .3, ry - s * .7);
    ctx.lineTo(rx + s * .1, ry + s * .6); ctx.closePath(); ctx.fill();
  }
  // Giant beacon on the east shore: beams, striped tower, lit lamp.
  ctx.save();
  ctx.fillStyle = 'rgba(255,224,120,.34)';
  ctx.beginPath(); ctx.moveTo(716, 196); ctx.lineTo(300, 128);
  ctx.lineTo(340, 196); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(716, 196); ctx.lineTo(380, 330);
  ctx.lineTo(470, 356); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(90,70,50,.35)';
  ctx.beginPath(); ctx.ellipse(716, 586, 46, 12, 0, 0, 7); ctx.fill();
  for (let i = 0; i < 6; i++) { // tower bands, tapering
    const ty = 236 + i * 58, tw = 30 + i * 3.4;
    ctx.fillStyle = i % 2 ? '#e8452c' : '#fff8ea';
    ctx.beginPath();
    ctx.moveTo(716 - tw, ty + 58); ctx.lineTo(716 - tw + 3.4, ty);
    ctx.lineTo(716 + tw - 3.4, ty); ctx.lineTo(716 + tw, ty + 58);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(90,50,20,.18)';
    ctx.fillRect(716, ty, tw - 2, 58);
  }
  ctx.strokeStyle = 'rgba(90,50,20,.5)'; ctx.lineWidth = 2.4;
  ctx.strokeRect(688, 232, 56, 352);
  ctx.fillStyle = '#37474f'; rr(ctx, 682, 214, 68, 22, 6); ctx.fill();
  const lamp = ctx.createRadialGradient(716, 196, 4, 716, 196, 46);
  lamp.addColorStop(0, '#fff6c8'); lamp.addColorStop(.45, '#ffd94d');
  lamp.addColorStop(1, 'rgba(255,217,77,0)');
  ctx.fillStyle = lamp;
  ctx.beginPath(); ctx.arc(716, 196, 46, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffe98a'; rr(ctx, 700, 178, 32, 36, 6); ctx.fill();
  ctx.strokeStyle = '#37474f'; ctx.lineWidth = 3; ctx.strokeRect(700, 178, 32, 36);
  ctx.fillStyle = '#e8452c';
  ctx.beginPath(); ctx.moveTo(694, 178); ctx.lineTo(716, 152);
  ctx.lineTo(738, 178); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5c2e0c'; rr(ctx, 706, 520, 20, 34, 8); ctx.fill();
  ctx.restore();
  // Title banner + tide pill.
  ctx.fillStyle = 'rgba(255,248,234,.94)';
  rr(ctx, 16, 96, 624, 48, 12); ctx.fill();
  ctx.strokeStyle = '#d9b96a'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, 'THE CAMPAIGN — 12 chapters up the drowning coast', 32, 121, 25, '#7a3b12');
  ctx.fillStyle = 'rgba(20,90,140,.88)'; rr(ctx, 16, 152, 308, 38, 19); ctx.fill();
  text(ctx, 'THE TIDE COMES FROM THE WEST →', 170, 172, 17, '#eaf7ff', 'center', 900);
  // Snake road of chapter nodes, beach to beacon.
  const nodes = CHAPTERS.map((ch, i) => {
    const row = Math.floor(i / 4), col = i % 4;
    return {
      x: 95 + (row % 2 ? 3 - col : col) * 178,
      y: 578 - row * 168, ch, i,
    };
  });
  // Thick gold road: shadow, body, centre dashes, chevrons.
  const road = (from, to, style, width, dash) => {
    ctx.strokeStyle = style; ctx.lineWidth = width; ctx.setLineDash(dash || []);
    ctx.beginPath(); ctx.moveTo(nodes[from].x, nodes[from].y);
    for (let i = from + 1; i <= to; i++) ctx.lineTo(nodes[i].x, nodes[i].y);
    ctx.stroke(); ctx.setLineDash([]);
  };
  road(0, 11, 'rgba(90,55,20,.4)', 17);
  road(0, 11, '#c98f3d', 12);
  if (camp.selected > 0) road(0, camp.selected, '#7fc24d', 12);
  road(0, 11, 'rgba(255,252,240,.9)', 3.4, [13, 11]);
  ctx.fillStyle = '#fff8ea';
  for (let i = 0; i < 11; i++) { // chevron at each segment midpoint
    const a = nodes[i], b = nodes[i + 1];
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    ctx.save(); ctx.translate(mx, my); ctx.rotate(ang);
    ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-7, -10);
    ctx.lineTo(-2, 0); ctx.lineTo(-7, 10); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  const BADGE = { rout: '✕', seize: '★', survive: '◈', boss: '🔔' };
  for (const n of nodes) {
    const unlocked = n.i <= camp.unlocked;
    const done = camp.stars[n.i] > 0;
    const sel = n.i === camp.selected;
    const r = sel ? 43 : 36;
    ctx.fillStyle = 'rgba(90,55,20,.35)';
    ctx.beginPath(); ctx.ellipse(n.x + 3, n.y + r - 2, r * .85, 9, 0, 0, 7); ctx.fill();
    if (sel) {
      ctx.strokeStyle = 'rgba(232,69,44,.55)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(n.x, n.y, r + 9, 0, 7); ctx.stroke();
    }
    const fill = ctx.createRadialGradient(n.x - 12, n.y - 14, 6, n.x, n.y, r);
    fill.addColorStop(0, done ? '#ffe98a' : unlocked ? '#fffdf4' : '#dfe9ec');
    fill.addColorStop(1, done ? '#f2b63d' : unlocked ? '#ffe3ae' : '#aebfc6');
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = sel ? '#e8452c' : '#8a5a2a';
    ctx.lineWidth = sel ? 6 : 3.6; ctx.stroke();
    text(ctx, String(n.i + 1), n.x, n.y - 7, sel ? 34 : 30,
      unlocked ? '#7a3b12' : '#5f7078', 'center', 900);
    if (done) text(ctx, '★'.repeat(camp.stars[n.i]), n.x, n.y + 19, 16, '#c47b12', 'center');
    else if (!unlocked) text(ctx, '🔒', n.x, n.y + 18, 16, '#5f7078', 'center');
    else text(ctx, BADGE[n.ch.objective] || '★', n.x, n.y + 19, 16, '#c47b12', 'center');
    // Objective badge, top-right of the node.
    ctx.fillStyle = n.ch.objective === 'boss' ? '#37474f' : '#e8452c';
    ctx.beginPath(); ctx.arc(n.x + r - 4, n.y - r + 4, 14, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff8ea'; ctx.lineWidth = 2.6; ctx.stroke();
    text(ctx, BADGE[n.ch.objective] || '★', n.x + r - 4, n.y - r + 5, 16, '#fff', 'center', 900);
    ctx.save();
    ctx.shadowColor = 'rgba(255,248,234,.95)'; ctx.shadowBlur = 6;
    text(ctx, n.ch.name, n.i === 11 ? 602 : n.i === 10 ? 442 : n.x, n.y + r + 17,
      n.i === 11 ? 17 : 18, '#5c2e0c', 'center', 900);
    ctx.restore();
    if (sel) { // you-are-here pill above the selected chapter
      ctx.fillStyle = '#e8452c'; rr(ctx, n.x - 86, n.y - r - 52, 172, 34, 17); ctx.fill();
      text(ctx, '▶ YOU ARE HERE', n.x, n.y - r - 34, 17, '#fff', 'center', 900);
    }
  }
  // Roster panel.
  panel(ctx, 776, 98, 488, 560);
  text(ctx, 'YOUR WARDENS', 796, 126, 24, '#7a3b12');
  text(ctx, 'levels carry between chapters', 1244, 126, 17, '#b07a3a', 'right');
  HEROES.forEach((h, i) => {
    const y = 152 + i * 72;
    const fake = { ...h, name: h.hero, className: h.name, side: 'hero', hp: h.hp,
      maxHp: h.hp, acted: false, intent: null, flash: 0, boss: false };
    ctx.fillStyle = i % 2 ? '#fff3d6' : '#fffdf4';
    rr(ctx, 792, y, 456, 64, 10); ctx.fill();
    ctx.strokeStyle = h.dark; ctx.lineWidth = 2.4;
    rr(ctx, 792, y, 456, 64, 10); ctx.stroke();
    ctx.fillStyle = h.color; rr(ctx, 792, y, 10, 64, 5); ctx.fill();
    drawUnit(ctx, fake, 824, y + 32, 1.05, { wide: 1.16, noHp: true });
    text(ctx, h.hero + ' · ' + h.name, 886, y + 17, 22, '#5c2e0c');
    ctx.fillStyle = '#e8a93d'; rr(ctx, 1172, y + 5, 64, 24, 12); ctx.fill();
    text(ctx, 'Lv' + (camp.levels[h.id] || 1), 1204, y + 18, 17, '#fff', 'center', 900);
    const skillLine = SKILLS.find(s => s.id === h.skill).name + ' — ' +
      SKILLS.find(s => s.id === h.skill).text;
    // Long skill lines shrink to fit the card — never clipped.
    text(ctx, skillLine, 886, y + 39, skillLine.length > 46 ? 13.5 : 15.5, '#7a3b12');
    // HP bar + one-line stats under the skill.
    ctx.fillStyle = '#e8dcc0'; rr(ctx, 886, y + 50, 150, 9, 4); ctx.fill();
    ctx.fillStyle = '#3f9e4d'; rr(ctx, 886, y + 50, 150, 9, 4); ctx.fill();
    // Level-scaled stats, the same growth the engine applies in
    // battle, so the roster never promises different numbers.
    const grow = (camp.levels[h.id] || 1) - 1;
    text(ctx, 'HP' + (h.hp + grow * 3) + ' ATK' + (h.atk + grow) +
      ' DEF' + (h.def + Math.floor(grow / 2)) +
      ' MV' + h.move + ' R' + h.rng[0] + '–' + h.rng[1],
      1032, y + 55, 15, '#6b4a20');
  });
  const sel = CHAPTERS[camp.selected];
  text(ctx, 'Chapter ' + (camp.selected + 1) + ': ' + sel.name, 796, 592, 23, '#7a3b12');
  text(ctx, '★ ' + sel.goal + '  ·  ' + sel.foes.length + ' foes', 796, 620, 18, '#c47b12', 'left', 900);
  text(ctx, '🌊 tide from col ' + (sel.tideStart + 1) + ' — outrun it',
    796, 646, 17, '#22739f', 'left', 900);
  ctx.fillStyle = '#e8452c'; rr(ctx, 1052, 588, 196, 52, 12); ctx.fill();
  text(ctx, '▶ TO BATTLE', 1150, 614, 23, '#fff', 'center');
  ui.campaignNodes = nodes;
  ui.battleButton = { x: 1052, y: 588, w: 196, h: 52 };
}

function drawOverlay(ctx, ui) {
  const b = ui.battle;
  if (ui.screen === 'battle' && b && b.over) {
    ctx.fillStyle = 'rgba(30,20,40,.45)'; ctx.fillRect(0, 86, 1280, 582);
    panel(ctx, 340, 230, 600, 240, '#fff8ea', '#e8a93d');
    const win = b.over === 'victory';
    text(ctx, win ? '★ VICTORY ★' : 'THE FLAME GOES OUT', 640, 286, 52,
      win ? '#e8a93d' : '#5b6ee1', 'center');
    text(ctx, win ? b.banner : 'Chapter ' + (b.chapterIdx + 1) + ' — ' + b.chapter.name +
      ' falls in round ' + b.round, 640, 340, 24, '#5c2e0c', 'center');
    if (win) text(ctx, '★'.repeat(b.stars) + '☆'.repeat(3 - b.stars) +
      '   ·   ' + b.kills + ' foes routed', 640, 382, 30, '#e8a93d', 'center');
    text(ctx, win ? 'ENTER — next chapter · C — campaign map'
      : 'ENTER — retry the chapter · C — campaign map', 640, 430, 20, '#8a4d16', 'center');
  }
  if (ui.help) {
    ctx.fillStyle = 'rgba(30,20,40,.55)'; ctx.fillRect(0, 86, 1280, 582);
    panel(ctx, 290, 150, 700, 430);
    text(ctx, 'HOW TO HOLD THE SHORE', 640, 192, 34, '#7a3b12', 'center');
    const lines = [
      'Units act in TURN ORDER, fastest first — gold chip acts now.',
      'Click a BLUE tile to move, then ATTACK a foe in the RED range.',
      'The forecast is exact: damage, counter, and ☠ KO before you commit.',
      'Red ! badges show enemy intent. Step out of their reach.',
      '🌊 Each round the tide floods one more column (striped = next).',
      'Flooded tiles bite for 6 and wash you east. Pinewood = cover,',
      'high rock = +2 damage and longer bow range.',
      'Rout, seize the beacon, survive, or kill the boss — every map ends.',
      'Keys: arrows/WASD cursor · ENTER confirm · SPACE wait · U undo · C campaign',
    ];
    lines.forEach((l, i) => text(ctx, l, 640, 240 + i * 36, 21, '#5c2e0c', 'center'));
  }
}

export function draw(ctx, ui) {
  ctx.clearRect(0, 0, 1280, 720);
  const sky = ctx.createLinearGradient(0, 0, 0, 720);
  sky.addColorStop(0, '#fff3d6'); sky.addColorStop(1, '#ffe0ae');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, 1280, 720);
  drawTopBar(ctx, ui);
  if (ui.screen === 'campaign') drawCampaign(ctx, ui);
  else { drawBoard(ctx, ui); drawSidePanel(ctx, ui); }
  drawFooter(ctx, ui);
  drawOverlay(ctx, ui);
}
