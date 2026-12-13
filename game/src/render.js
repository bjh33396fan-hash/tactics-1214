// ROLE: draws TIDEWARD — a bright dawn shore where big modelled units
// stand on a readable grid, the tide visibly floods one column a round,
// move tiles glow blue, attack range glows red, the turn order rides as
// portrait chips, and the forecast panel shows exact damage before you
// commit. No text is ever drawn across a unit.

import { CHAPTERS, COUNTS, ENEMIES, GRID_H, GRID_W, HEROES, SKILLS, TERRAIN } from './data.js';
import { activeUnit, forecast, isFlooded, key, moveTiles, rangeTiles, targetsFrom, terrainAt, turnOrder, unitAt } from './engine.js';

export const BOARD = { x: 16, y: 98, cell: 70 };
export const PANEL = { x: 872, y: 98, w: 392, h: 560 };
export const BUTTONS = [
  { id: 'attack', label: '⚔ ATTACK', x: PANEL.x + 16, y: 512, w: 172, h: 52 },
  { id: 'skill', label: '✦ SKILL', x: PANEL.x + 204, y: 512, w: 172, h: 52 },
  { id: 'wait', label: 'WAIT', x: PANEL.x + 16, y: 574, w: 172, h: 52 },
  { id: 'undo', label: '↩ UNDO MOVE', x: PANEL.x + 204, y: 574, w: 172, h: 52 },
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
  text(ctx, 'TIDEWARD', 20, 32, 46, '#7a3b12');
  text(ctx, COUNTS.chapters + ' chapters · ' + COUNTS.heroes + ' heroes · ' +
    COUNTS.enemies + ' enemy kinds · ' + COUNTS.skills + ' skills',
    22, 68, 19, '#9a5a1e');
  const b = ui.battle;
  if (b && ui.screen === 'battle') {
    text(ctx, 'Chapter ' + (b.chapterIdx + 1) + ' — ' + b.chapter.name, 668, 28, 25, '#5c2e0c', 'center');
    text(ctx, '★ ' + b.chapter.goal + '  ·  foes left ' +
      b.units.filter(u => u.side === 'foe' && !u.dead).length,
      668, 62, 19, '#8a4d16', 'center');
    // Round + tide gauge: twelve pips, flooded ones blue.
    panel(ctx, 1006, 8, 258, 70, '#fffdf4', '#e0b62e');
    text(ctx, 'ROUND ' + b.round, 1022, 28, 24, '#7a3b12');
    text(ctx, '🌊 tide floods →', 1022, 58, 17, '#22739f');
    for (let i = 0; i < GRID_W; i++) {
      ctx.fillStyle = i <= b.tideCol ? '#2e8fc7' : (i === b.tideCol + 1 ? '#a8dcf2' : '#e8dcc0');
      rr(ctx, 1136 + i * 10, 50, 8, 16, 2); ctx.fill();
    }
  } else {
    text(ctx, 'Hold the beacon. The sea is coming up the beach.', 640, 44, 26, '#5c2e0c', 'center');
  }
}

// ---------- terrain ----------
function drawTerrain(ctx, state, x, y) {
  const px = BOARD.x + x * BOARD.cell, py = BOARD.y + y * BOARD.cell;
  const c = state.chapter.rows[y][x];
  const t = TERRAIN[c];
  ctx.fillStyle = t.color; ctx.fillRect(px, py, BOARD.cell, BOARD.cell);
  ctx.strokeStyle = 'rgba(90,60,20,.18)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + .5, py + .5, BOARD.cell - 1, BOARD.cell - 1);
  const cx = px + 35, cy = py + 35;
  ctx.save();
  if (c === 'T') { // two pines
    for (const [ox, s] of [[-14, 1], [13, .78]]) {
      ctx.fillStyle = '#6b4a2a'; ctx.fillRect(cx + ox - 3, cy + 12 * s, 6, 12);
      ctx.fillStyle = '#2f7a3d';
      for (let i = 0; i < 3; i++) {
        const w = (30 - i * 7) * s, ty = cy + 14 * s - i * 15 * s;
        ctx.beginPath(); ctx.moveTo(cx + ox - w / 2, ty);
        ctx.lineTo(cx + ox + w / 2, ty); ctx.lineTo(cx + ox, ty - 20 * s);
        ctx.closePath(); ctx.fill();
      }
    }
  } else if (c === '^') { // high rock peak with snow cap
    ctx.fillStyle = '#a8917a';
    ctx.beginPath(); ctx.moveTo(cx - 26, cy + 24); ctx.lineTo(cx, cy - 26);
    ctx.lineTo(cx + 26, cy + 24); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff8ea';
    ctx.beginPath(); ctx.moveTo(cx - 9, cy - 12); ctx.lineTo(cx, cy - 26);
    ctx.lineTo(cx + 9, cy - 12); ctx.lineTo(cx + 3, cy - 8); ctx.lineTo(cx - 3, cy - 10);
    ctx.closePath(); ctx.fill();
  } else if (c === 'W' || c === '~') { // wave crests
    ctx.strokeStyle = c === 'W' ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.85)';
    ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    for (const oy of [-16, 2, 20]) {
      ctx.beginPath();
      ctx.moveTo(cx - 24, cy + oy);
      ctx.quadraticCurveTo(cx - 12, cy + oy - 9, cx, cy + oy);
      ctx.quadraticCurveTo(cx + 12, cy + oy + 9, cx + 24, cy + oy);
      ctx.stroke();
    }
  } else if (c === '#') { // ruin wall bricks
    ctx.fillStyle = '#8d7f6c'; ctx.fillRect(px + 4, py + 10, 62, 50);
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
  } else if (c === 'B') { // the beacon: striped tower, lit flame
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
  } else if (c === '=') { // causeway planks
    ctx.strokeStyle = '#a68d5f'; ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(px + 6, py + 12 + i * 16);
      ctx.lineTo(px + 64, py + 12 + i * 16); ctx.stroke();
    }
  } else if (c === ',') { // grass tufts
    ctx.strokeStyle = '#5da653'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    for (const [ox, oy] of [[-18, 14], [10, -8], [18, 18], [-6, 22]]) {
      for (const lean of [-4, 0, 4]) {
        ctx.beginPath(); ctx.moveTo(cx + ox, cy + oy);
        ctx.lineTo(cx + ox + lean, cy + oy - 11); ctx.stroke();
      }
    }
  } else { // sand speckles + a shell
    ctx.fillStyle = 'rgba(180,140,70,.5)';
    for (const [ox, oy] of [[-20, -12], [14, 6], [-8, 20], [22, -18]]) {
      ctx.beginPath(); ctx.arc(cx + ox, cy + oy, 2.4, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#f7c8d8';
    ctx.beginPath(); ctx.arc(cx + 16, cy + 18, 6, Math.PI, 0); ctx.fill();
  }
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
function drawWeapon(ctx, unit, cx, cy, s) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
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
  const s = scale * (unit.boss ? 1.45 : 1);
  ctx.save();
  ctx.translate(cx, cy);
  // Ground ring: gold for heroes, blood-red for foes, bright when active.
  ctx.fillStyle = 'rgba(40,25,5,.28)';
  ctx.beginPath(); ctx.ellipse(0, 27 * s, 24 * s, 8 * s, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = opts.active ? '#ffd94d' : (unit.side === 'hero' ? '#e8a93d' : '#c0392b');
  ctx.lineWidth = opts.active ? 5 : 3.5;
  ctx.beginPath(); ctx.ellipse(0, 27 * s, 24 * s, 8 * s, 0, 0, 7); ctx.stroke();
  if (unit.acted && !opts.active) ctx.globalAlpha = .55;
  // Cloak / body: a bold trapezoid in the class colour.
  ctx.fillStyle = unit.color;
  ctx.beginPath();
  ctx.moveTo(-15 * s, 26 * s); ctx.quadraticCurveTo(-17 * s, -6 * s, -8 * s, -14 * s);
  ctx.lineTo(8 * s, -14 * s); ctx.quadraticCurveTo(17 * s, -6 * s, 15 * s, 26 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = unit.dark;
  ctx.beginPath();
  ctx.moveTo(2 * s, -14 * s); ctx.lineTo(8 * s, -14 * s);
  ctx.quadraticCurveTo(17 * s, -6 * s, 15 * s, 26 * s); ctx.lineTo(2 * s, 26 * s);
  ctx.closePath(); ctx.fill();
  // Belt + chest emblem.
  ctx.fillStyle = '#5c3a17'; ctx.fillRect(-13 * s, 8 * s, 26 * s, 5 * s);
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath(); ctx.arc(0, -4 * s, 4.5 * s, 0, 7); ctx.fill();
  // Head: skin for heroes, storm-grey for foes, glowing eyes on foes.
  ctx.fillStyle = unit.side === 'hero' ? '#f6c99b' : '#b9c4c9';
  ctx.beginPath(); ctx.arc(0, -24 * s, 11 * s, 0, 7); ctx.fill();
  if (unit.side === 'hero') {
    ctx.fillStyle = unit.dark; // hood / hair cap in class colour
    ctx.beginPath(); ctx.arc(0, -27 * s, 11.5 * s, Math.PI * 1.02, Math.PI * 1.98);
    ctx.quadraticCurveTo(0, -20 * s, -11.5 * s, -27 * s); ctx.fill();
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
  }
  if (unit.flash > 0) {
    ctx.globalAlpha = unit.flash * .55; ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(0, -6 * s, 24 * s, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  drawWeapon(ctx, unit, cx, cy - 2 * s, s * 1.22);
  // HP bar under the feet — never across the figure.
  if (!opts.noHp) {
    const w = 46 * scale, bx = cx - w / 2, by = cy + 33 * scale;
    ctx.fillStyle = 'rgba(30,20,10,.75)'; rr(ctx, bx - 1, by - 1, w + 2, 9, 4); ctx.fill();
    const frac = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = frac > .5 ? '#57c84d' : frac > .25 ? '#ffb300' : '#e8452c';
    if (frac > 0) { rr(ctx, bx, by, w * frac, 7, 3); ctx.fill(); }
  }
  // Intent badge: a red sword chip at the tile corner, off the figure.
  if (unit.intent && !opts.noHp) {
    ctx.fillStyle = '#c0392b';
    ctx.beginPath(); ctx.arc(cx + 27, cy - 27, 11, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, '!', cx + 27, cy - 26, 16, '#fff', 'center');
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
        ctx.fillStyle = 'rgba(46,140,255,.42)';
        rr(ctx, px + 3, py + 3, BOARD.cell - 6, BOARD.cell - 6, 9); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.9)';
        ctx.beginPath(); ctx.arc(px + 35, py + 35, 5, 0, 7); ctx.fill();
      }
    }
    if (ui.phase === 'action' || ui.phase === 'target' ||
        (ui.phase === 'move' && ui.previewTile)) {
      for (const t of rangeTiles(state, active, from.x, from.y)) {
        const px = BOARD.x + t.x * BOARD.cell, py = BOARD.y + t.y * BOARD.cell;
        ctx.fillStyle = 'rgba(232,69,44,.48)';
        rr(ctx, px + 3, py + 3, BOARD.cell - 6, BOARD.cell - 6, 9); ctx.fill();
        ctx.strokeStyle = 'rgba(160,30,20,.95)'; ctx.lineWidth = 3;
        rr(ctx, px + 3, py + 3, BOARD.cell - 6, BOARD.cell - 6, 9); ctx.stroke();
      }
    }
  }
  // Units back-to-front so lower rows overlap naturally.
  const sorted = state.units.filter(u => !u.dead).slice().sort((a, b) => a.y - b.y);
  for (const u of sorted) {
    const { cx, cy } = tileCenter(u.x, u.y);
    drawUnit(ctx, u, cx, cy, 1, { active: active && u.id === active.id });
  }
  // Cursor brackets.
  if (ui.cursor) {
    const px = BOARD.x + ui.cursor.x * BOARD.cell, py = BOARD.y + ui.cursor.y * BOARD.cell;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (const [ox, oy, dx, dy] of [[4, 4, 1, 1], [66, 4, -1, 1], [4, 66, 1, -1], [66, 66, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(px + ox + dx * 14, py + oy);
      ctx.lineTo(px + ox, py + oy); ctx.lineTo(px + ox, py + oy + dy * 14); ctx.stroke();
    }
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
  text(ctx, 'TURN ORDER', PANEL.x + 16, PANEL.y + 24, 20, '#8a4d16');
  text(ctx, 'fastest first →', PANEL.x + PANEL.w - 16, PANEL.y + 24, 16, '#b07a3a', 'right');
  const order = turnOrder(state);
  const active = activeUnit(state);
  order.forEach((u, i) => {
    const col = i % 8, row = Math.floor(i / 8);
    const cx = PANEL.x + 34 + col * 47, cy = PANEL.y + 72 + row * 62;
    ctx.fillStyle = active && u.id === active.id ? '#ffd94d' : (u.acted ? '#e6dcc4' : '#fffdf4');
    rr(ctx, cx - 21, cy - 26, 42, 52, 9); ctx.fill();
    ctx.strokeStyle = active && u.id === active.id ? '#e8a93d' : '#d9c9a8';
    ctx.lineWidth = active && u.id === active.id ? 3 : 1.5; ctx.stroke();
    drawUnit(ctx, u, cx, cy - 2, .52, { noHp: true, active: active && u.id === active.id });
    text(ctx, u.name.slice(0, 4), cx, cy + 20, 11, '#7a4a1e', 'center');
  });

  const focus = ui.focusUnit || active;
  const cardY = PANEL.y + 196;
  if (focus) {
    ctx.fillStyle = focus.side === 'hero' ? '#fff3d6' : '#fde8e0';
    rr(ctx, PANEL.x + 14, cardY, PANEL.w - 28, 118, 12); ctx.fill();
    ctx.strokeStyle = focus.color; ctx.lineWidth = 3; ctx.stroke();
    drawUnit(ctx, focus, PANEL.x + 54, cardY + 56, .95, { noHp: true });
    text(ctx, focus.name + (focus.side === 'hero' ? ' · Lv' + focus.level : ''),
      PANEL.x + 118, cardY + 26, 26, '#5c2e0c');
    text(ctx, focus.className + ' — ' + SKILLS.find(s => s.id === focus.skill).name,
      PANEL.x + 118, cardY + 54, 18, '#8a4d16');
    text(ctx, 'HP ' + focus.hp + '/' + focus.maxHp + '   ATK ' + focus.atk +
      '   DEF ' + focus.def, PANEL.x + 118, cardY + 80, 19, '#333');
    text(ctx, 'MOVE ' + focus.move + '  RNG ' + focus.rng[0] + '–' + focus.rng[1] +
      '  SPD ' + focus.spd, PANEL.x + 118, cardY + 104, 19, '#333');
    const w = 150, frac = Math.max(0, focus.hp / focus.maxHp);
    ctx.fillStyle = 'rgba(30,20,10,.7)'; rr(ctx, PANEL.x + 104, cardY + 92, w, 0, 1); ctx.fill();
    ctx.fillStyle = frac > .5 ? '#57c84d' : '#ffb300';
    // (hp numbers above carry the value; bar sits under the portrait)
    rr(ctx, PANEL.x + 24, cardY + 100, 68 * frac, 8, 4); ctx.fill();
  }

  // Forecast: exact numbers, KO called before you commit.
  const fcY = cardY + 130;
  if (ui.forecast && focus && ui.forecastTarget) {
    const f = ui.forecast, t = ui.forecastTarget;
    ctx.fillStyle = '#3a2a18'; rr(ctx, PANEL.x + 14, fcY, PANEL.w - 28, 76, 12); ctx.fill();
    text(ctx, focus.name + '  →  ' + t.name, PANEL.x + 30, fcY + 22, 21, '#ffe9b8');
    text(ctx, 'deals ' + f.dmg + (f.kills ? '  ☠ KO!' : '') +
      (f.counter ? '   ·   counter ' + f.counter + (f.dies ? '  ☠ you fall!' : '') : '   ·   no counter'),
      PANEL.x + 30, fcY + 54, 22, f.kills ? '#7be382' : '#fff');
  } else {
    text(ctx, ui.hint || '', PANEL.x + 30, fcY + 30, 19, '#8a4d16');
    const last = state.log[state.log.length - 1] || '';
    text(ctx, last.length > 44 ? last.slice(0, 44) + '…' : last,
      PANEL.x + 30, fcY + 58, 16, '#b07a3a');
  }

  for (const b of BUTTONS) {
    const enabled = ui.buttonsEnabled && ui.buttonsEnabled[b.id];
    ctx.fillStyle = enabled ? '#e8452c' : '#d8cbb2';
    if (b.id === 'skill' && enabled) ctx.fillStyle = '#1f9bb5';
    if ((b.id === 'wait' || b.id === 'undo') && enabled) ctx.fillStyle = '#8a5a2a';
    rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
    text(ctx, b.id === 'skill' && ui.skillLabel ? '✦ ' + ui.skillLabel : b.label,
      b.x + b.w / 2, b.y + b.h / 2, 21, enabled ? '#fff' : '#a08c68', 'center');
  }
}

function drawFooter(ctx, ui) {
  ctx.fillStyle = '#5c3a17'; ctx.fillRect(0, 668, 1280, 52);
  text(ctx, ui.footer ||
    'Click a blue tile to move · red tiles are attack range · red ! badge = enemy intent · the striped column floods next round · H help · M mute',
    640, 694, 19, '#ffe9b8', 'center');
}

// ---------- campaign screen: coast map + roster ----------
function drawCampaign(ctx, ui) {
  const camp = ui.campaign;
  // Sea-to-shore backdrop.
  const sea = ctx.createLinearGradient(0, 86, 700, 86);
  sea.addColorStop(0, '#2e8fc7'); sea.addColorStop(.55, '#7fd4e8');
  sea.addColorStop(.72, '#f2d492'); sea.addColorStop(1, '#8fce62');
  ctx.fillStyle = sea; ctx.fillRect(0, 86, 760, 582);
  ctx.fillStyle = 'rgba(255,248,234,.92)';
  rr(ctx, 16, 96, 610, 46, 12); ctx.fill();
  text(ctx, 'THE CAMPAIGN — 12 chapters up the drowning coast', 32, 120, 24, '#7a3b12');
  // Snake path of chapter nodes, beach to beacon.
  const nodes = CHAPTERS.map((ch, i) => {
    const row = Math.floor(i / 4), col = i % 4;
    return {
      x: 110 + (row % 2 ? 3 - col : col) * 190,
      y: 575 - row * 168, ch, i,
    };
  });
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 5; ctx.setLineDash([12, 9]);
  ctx.beginPath();
  nodes.forEach((n, i) => i === 0 ? ctx.moveTo(n.x, n.y) : ctx.lineTo(n.x, n.y));
  ctx.stroke(); ctx.setLineDash([]);
  for (const n of nodes) {
    const unlocked = n.i <= camp.unlocked;
    const done = camp.stars[n.i] > 0;
    ctx.fillStyle = done ? '#ffd94d' : unlocked ? '#fff8ea' : 'rgba(255,255,255,.45)';
    ctx.beginPath(); ctx.arc(n.x, n.y, 30, 0, 7); ctx.fill();
    ctx.strokeStyle = n.i === camp.selected ? '#e8452c' : '#8a5a2a';
    ctx.lineWidth = n.i === camp.selected ? 5 : 3; ctx.stroke();
    text(ctx, String(n.i + 1), n.x, n.y - 4, 26, unlocked ? '#7a3b12' : '#7d8a90', 'center');
    if (done) text(ctx, '★'.repeat(camp.stars[n.i]), n.x, n.y + 17, 14, '#e8a93d', 'center');
    else if (!unlocked) text(ctx, '🔒', n.x, n.y + 16, 14, '#7d8a90', 'center');
    ctx.save();
    ctx.shadowColor = 'rgba(255,248,234,.95)'; ctx.shadowBlur = 5;
    text(ctx, n.ch.name, n.x, n.y + 46, 17, '#5c2e0c', 'center');
    ctx.restore();
  }
  // Roster panel.
  panel(ctx, 776, 98, 488, 560);
  text(ctx, 'YOUR WARDENS', 796, 126, 24, '#7a3b12');
  text(ctx, 'levels carry between chapters', 1244, 126, 16, '#b07a3a', 'right');
  HEROES.forEach((h, i) => {
    const y = 152 + i * 72;
    const fake = { ...h, name: h.hero, className: h.name, side: 'hero', hp: h.hp,
      maxHp: h.hp, acted: false, intent: null, flash: 0, boss: false };
    ctx.fillStyle = i % 2 ? '#fff3d6' : '#fffdf4';
    rr(ctx, 792, y, 456, 64, 10); ctx.fill();
    drawUnit(ctx, fake, 828, y + 30, .8, { noHp: true });
    text(ctx, h.hero + ' · ' + h.name + '  Lv' + (camp.levels[h.id] || 1),
      884, y + 20, 21, '#5c2e0c');
    text(ctx, SKILLS.find(s => s.id === h.skill).name + ' — ' +
      SKILLS.find(s => s.id === h.skill).text, 884, y + 46, 15.5, '#8a4d16');
  });
  const sel = CHAPTERS[camp.selected];
  text(ctx, 'Chapter ' + (camp.selected + 1) + ': ' + sel.name, 796, 596, 20, '#7a3b12');
  text(ctx, '★ ' + sel.goal, 796, 624, 17, '#8a4d16');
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
