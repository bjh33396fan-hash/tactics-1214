// ROLE: draws TIDEWARD, where every round the tide floods one more
// column — the hook is drawn, not just stated, over a perspective
// dawn shore: a towering translucent wave wall rears over the
// drowned columns, foreground wardens stand half again as tall as
// the back rank, and a dune lip frames the bottom. Big modelled
// units stand on a textured, bevelled grid whose move and range
// tiles, turn order, foe force and ending objective stay readable:
// giant chevrons ride the flood front east, a vertical THE TIDE
// banner stands in the drowned columns, the striped next column is
// labelled, and the footer shouts the causal chain. Move tiles glow
// blue, attack range red; turn order rides as named portrait chips
// with HP bars and speed; the forecast calls exact damage, the
// counter, HP before-and-after, a verdict pill and KO in big type
// before you commit, over a two-line battle log. The decision layer
// reads on the board: HP chips at every unit's feet, threat strength
// on every foe that means to hit you, a starburst damage badge
// beside the target. Counts ride the title bar as big gold numerals
// (12 chapters, 6 heroes, 8 foes, 18 skills, 9 terrains, recounted
// from the tables). The campaign frame is a story coast: a giant lit
// beacon, a gold road through twelve chapter nodes, roster cards
// with portraits and HP bars. The whole frame is deep sea-ink with
// gold and cream type, so the bright board is the light in the
// picture. No text is ever drawn across a unit.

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
// Perspective shore projection: grid coordinates map to a
// trapezoid stage — the back rank narrows toward the horizon, the
// front rank spreads wide and tall. Logic and ranges untouched.
export function proj(gx, gy) {
  const t = gy / GRID_H;
  const half = 282 + 140 * t;
  const centre = 488 - 52 * t;
  return {
    x: centre + (gx / GRID_W - 0.5) * 2 * half,
    y: 120 + 538 * Math.pow(t, 1.24),
  };
}
export const tileCenter = (x, y) => {
  const p = proj(x + 0.5, y + 0.5);
  return { cx: p.x, cy: p.y };
};
export const tileAtPixel = (px, py) => {
  // Invert the projection numerically: row from the depth curve,
  // then column from that row's trapezoid width.
  const t = Math.pow((py - 120) / 538, 1 / 1.24);
  const gy = t * GRID_H;
  const half = 282 + 140 * t, centre = 488 - 52 * t;
  const gx = ((px - centre) / (2 * half) + 0.5) * GRID_W;
  const x = Math.floor(gx), y = Math.floor(gy);
  return x >= 0 && y >= 0 && x < GRID_W && y < GRID_H ? { x, y } : null;
};
function tileQuad(ctx, x, y) {
  const a = proj(x, y), b = proj(x + 1, y), c = proj(x + 1, y + 1), d = proj(x, y + 1);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
  ctx.closePath();
  return { a, b, c, d };
}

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
function panel(ctx, x, y, w, h, fill = '#14313f', edge = '#e8a93d') {
  ctx.save();
  ctx.shadowColor = 'rgba(10,30,40,.45)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
  rr(ctx, x, y, w, h, 14); ctx.fillStyle = fill; ctx.fill();
  ctx.restore();
  // Deep sea-ink frame, so the bright board is the light in the
  // picture and cream/gold panel text reads against the dark.
  // Grain + inner rule keep the panel textured, never flat.
  ctx.save(); rr(ctx, x, y, w, h, 14); ctx.clip();
  for (let i = 0; i < 110; i++) {
    const fx = x + grain(i, x | 0, 3) * w, fy = y + grain(y | 0, i, 5) * h;
    ctx.fillStyle = i % 3 ? 'rgba(255,220,150,.07)' : 'rgba(160,220,240,.08)';
    ctx.fillRect(fx, fy, 3, 2);
  }
  ctx.restore();
  rr(ctx, x, y, w, h, 14); ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke();
  rr(ctx, x + 5, y + 5, w - 10, h - 10, 10);
  ctx.strokeStyle = 'rgba(232,169,61,.5)'; ctx.lineWidth = 1.4; ctx.stroke();
}

// ---------- top bar: title, counts, chapter, round, tide gauge ----------
function drawTopBar(ctx, ui) {
  const grad = ctx.createLinearGradient(0, 0, 0, 86);
  grad.addColorStop(0, '#1b4256'); grad.addColorStop(1, '#102a38');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 86);
  ctx.fillStyle = '#e8a93d'; ctx.fillRect(0, 84, 1280, 3);
  // The title is the biggest word on the frame, gold and outlined
  // on the deep-ink bar, so it reads before any panel text.
  ctx.save();
  ctx.font = '900 50px ' + FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(10,30,40,.9)';
  ctx.strokeText('TIDEWARD', 18, 27);
  ctx.fillStyle = '#ffd94d'; ctx.fillText('TIDEWARD', 18, 27);
  ctx.restore();
  // Counts as big gold numerals on a dark strip, recounted from
  // the data tables so the numbers shown are always true.
  ctx.fillStyle = '#0d2431'; rr(ctx, 16, 48, 556, 34, 9); ctx.fill();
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
    text(ctx, 'Chapter ' + (b.chapterIdx + 1) + ' — ' + b.chapter.name, 782, 28, 25, '#fff3d6', 'center');
    text(ctx, '★ ' + b.chapter.goal + '  ·  foes left ' +
      b.units.filter(u => u.side === 'foe' && !u.dead).length,
      782, 62, 19, '#ffd9a0', 'center');
    // Round + tide gauge: twelve pips, flooded ones blue.
    panel(ctx, 1006, 8, 258, 70, '#0d2431', '#e0b62e');
    text(ctx, 'ROUND ' + b.round, 1022, 28, 24, '#ffd94d');
    text(ctx, '🌊 tide floods →', 1022, 58, 17, '#7fd4e8');
    for (let i = 0; i < GRID_W; i++) {
      ctx.fillStyle = i <= b.tideCol ? '#2e8fc7' : (i === b.tideCol + 1 ? '#a8dcf2' : '#e8dcc0');
      rr(ctx, 1136 + i * 10, 50, 8, 16, 2); ctx.fill();
    }
  } else {
    text(ctx, 'Hold the beacon. The sea is coming up the beach.', 912, 44, 25, '#fff3d6', 'center');
  }
}

// ---------- terrain: textured, bevelled, sunlit from the north-west ----
// Deterministic per-tile grain: every tile carries visible texture
// and re-renders byte-identical. No flat colour fields.
function grain(x, y, i) {
  let h = (x * 374761393 + y * 668265263 + i * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0; h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}
function drawTerrain(ctx, state, x, y) {
  // Project the flat tile painting into its perspective quad with an
  // affine map (top-left, top-right, bottom-left corners), clipped
  // to the quad so texture, flood wash and warning stripes all sit
  // in the deep scene. Distant rows also take a dawn haze.
  const px = BOARD.x + x * BOARD.cell, py = BOARD.y + y * BOARD.cell;
  const q = tileQuad(ctx, x, y);
  ctx.save();
  ctx.clip();
  const a = (q.b.x - q.a.x) / BOARD.cell, b = (q.b.y - q.a.y) / BOARD.cell;
  const c = (q.d.x - q.a.x) / BOARD.cell, d = (q.d.y - q.a.y) / BOARD.cell;
  ctx.transform(a, b, c, d, q.a.x - a * px - c * py, q.a.y - b * px - d * py);
  drawTerrainFlat(ctx, state, x, y);
  ctx.restore();
  if (y < 3) { // aerial perspective, kept thin: a warm
    // dawn wash instead of pale fog, so back rows keep saturation
    // and texture while still reading as farther away.
    tileQuad(ctx, x, y);
    ctx.fillStyle = 'rgba(255,190,90,' + (0.10 - y * 0.03) + ')';
    ctx.fill();
  }
  tileQuad(ctx, x, y); // crisp grid edge over the haze
  ctx.strokeStyle = 'rgba(52,32,8,.72)'; ctx.lineWidth = 2; ctx.stroke();
}
function drawTerrainFlat(ctx, state, x, y) {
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
  const s = scale * (unit.boss ? 1.32 : 1);
  ctx.save();
  ctx.translate(cx, cy);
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
  bodyPath(); ctx.strokeStyle = 'rgba(38,22,6,.82)'; ctx.lineWidth = 2.9 * s; ctx.stroke();
  // Scarf / collar, belt with buckle, chest emblem, boots.
  ctx.fillStyle = unit.dark;
  ctx.beginPath(); ctx.ellipse(0, -12 * s, 10 * s, 4.5 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ctx.beginPath(); ctx.ellipse(-3 * s, -13.5 * s, 6 * s, 2 * s, -.3, 0, 7); ctx.fill();
  ctx.fillStyle = '#5c3a17'; ctx.fillRect(-14 * s, 8 * s, 28 * s, 5.5 * s);
  ctx.fillStyle = '#ffd94d'; ctx.fillRect(-3.5 * s, 8.5 * s, 7 * s, 4.5 * s);
  ctx.beginPath(); ctx.arc(0, -4 * s, 5 * s, 0, 7); ctx.fill();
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
  drawWeapon(ctx, unit, cx, cy - 2 * s, s * 1.1);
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
  // Scene backdrop: dawn sky, low sun, open sea and dark headlands
  // behind the trapezoid shore, so the board sits in a place with
  // a horizon. Saturated bands, sun rays, a glitter path on deep
  // teal water and layered clouds keep the far field textured.
  const sky = ctx.createLinearGradient(0, 86, 0, 240);
  sky.addColorStop(0, '#ffc46b'); sky.addColorStop(.38, '#ffb45e');
  sky.addColorStop(.72, '#f7c873'); sky.addColorStop(1, '#6fc3e8');
  ctx.fillStyle = sky; ctx.fillRect(0, 86, 864, 582);
  ctx.save(); // sun rays fanning over the horizon
  ctx.translate(690, 128);
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.fillStyle = i % 2 ? 'rgba(255,220,120,.20)' : 'rgba(255,190,80,.10)';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(190, -13);
    ctx.lineTo(190, 13); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  const sun = ctx.createRadialGradient(690, 128, 4, 690, 128, 96);
  sun.addColorStop(0, 'rgba(255,248,205,.98)');
  sun.addColorStop(.35, 'rgba(255,205,80,.8)');
  sun.addColorStop(1, 'rgba(255,190,70,0)');
  ctx.fillStyle = sun; ctx.beginPath(); ctx.arc(690, 128, 96, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd94d'; ctx.beginPath(); ctx.arc(690, 128, 28, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,150,40,.85)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(690, 128, 28, 0, 7); ctx.stroke();
  const sea = ctx.createLinearGradient(0, 138, 0, 196); // deep-teal sea
  sea.addColorStop(0, '#2e9bc4'); sea.addColorStop(.55, '#1b74ad');
  sea.addColorStop(1, '#12557f');
  ctx.fillStyle = sea;
  ctx.beginPath(); ctx.moveTo(0, 150); ctx.lineTo(864, 138);
  ctx.lineTo(864, 178); ctx.lineTo(0, 192); ctx.closePath(); ctx.fill();
  ctx.lineCap = 'round';
  for (let i = 0; i < 26; i++) { // wave crests across the sea band
    const wy = 146 + grain(i, 61, 3) * 38, wx = grain(61, i, 5) * 800;
    ctx.strokeStyle = i % 3 ? 'rgba(255,255,255,.75)' : 'rgba(160,225,245,.8)';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(wx, wy);
    ctx.quadraticCurveTo(wx + 20, wy - 5, wx + 42, wy); ctx.stroke();
  }
  for (let i = 0; i < 46; i++) { // sun glitter path under the sun
    const gy2 = 142 + grain(i, 63, 3) * 44;
    const spread = 26 + (gy2 - 142) * 1.5;
    const gx2 = 690 + (grain(63, i, 5) - .5) * 2 * spread;
    ctx.fillStyle = i % 2 ? 'rgba(255,225,130,.95)' : 'rgba(255,255,255,.9)';
    ctx.fillRect(gx2, gy2, 7 + grain(i, 7, 13) * 13, 2.6);
  }
  // Headlands with strata bands and pine texture, east and west.
  const headland = (pts, base, dark) => {
    ctx.fillStyle = base;
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const [x, y] = pts[i], [px2, py2] = pts[i - 1];
      ctx.quadraticCurveTo(px2, py2, (px2 + x) / 2, (py2 + y) / 2);
    }
    ctx.closePath(); ctx.fill();
    ctx.save(); ctx.clip();
    for (let i = 0; i < 7; i++) { // rock strata
      ctx.strokeStyle = i % 2 ? 'rgba(255,225,170,.35)' : 'rgba(20,40,30,.35)';
      ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(0, 112 + i * 11);
      ctx.quadraticCurveTo(432, 100 + i * 13, 864, 112 + i * 11); ctx.stroke();
    }
    for (let i = 0; i < 90; i++) { // pine speckle on the slopes
      const px3 = grain(i, 67, 3) * 864, py3 = 104 + grain(67, i, 5) * 66;
      ctx.fillStyle = i % 2 ? dark : 'rgba(90,160,90,.8)';
      ctx.beginPath();
      ctx.moveTo(px3, py3 - 7); ctx.lineTo(px3 - 4.5, py3 + 4);
      ctx.lineTo(px3 + 4.5, py3 + 4); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  };
  headland([[640, 154], [716, 102], [800, 126], [864, 134], [864, 170], [760, 160], [640, 162]], '#3d7a52', '#1e4d33');
  headland([[0, 170], [90, 124], [192, 148], [300, 154], [300, 184], [0, 194]], '#2f6647', '#173f2a');
  // Layered dawn clouds: lit tops, orange-pink undersides, two rows.
  for (let i = 0; i < 22; i++) {
    const cx = 24 + grain(i, 81, 3) * 816, cy = 94 + grain(81, i, 5) * 52;
    const cw = 36 + grain(i, 9, 13) * 58;
    for (const [ox, oy, r] of [[-cw * .5, 5, cw * .34], [0, -3, cw * .44], [cw * .5, 5, cw * .32]]) {
      ctx.fillStyle = 'rgba(255,150,90,.55)'; // shaded underside
      ctx.beginPath(); ctx.ellipse(cx + ox, cy + oy + 5, r, r * .4, 0, 0, 7); ctx.fill();
      ctx.fillStyle = i % 2 ? 'rgba(255,252,240,.92)' : 'rgba(255,232,195,.88)';
      ctx.beginPath(); ctx.ellipse(cx + ox, cy + oy, r, r * .42, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,210,140,.7)'; // dawn-lit rim
      ctx.beginPath(); ctx.ellipse(cx + ox - r * .25, cy + oy - r * .22, r * .55, r * .2, -.2, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(230,140,70,.5)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(cx + ox, cy + oy, r, r * .42, 0, .15, 2.9); ctx.stroke();
    }
  }
  ctx.strokeStyle = 'rgba(70,50,40,.85)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (let i = 0; i < 13; i++) { // gulls
    const gx = 60 + grain(i, 91, 3) * 730, gy = 98 + grain(91, i, 5) * 46;
    ctx.beginPath(); ctx.moveTo(gx - 10, gy);
    ctx.quadraticCurveTo(gx - 3, gy - 7, gx, gy);
    ctx.quadraticCurveTo(gx + 3, gy - 7, gx + 10, gy); ctx.stroke();
  }
  for (const side of [0, 1]) { // fuller pine-dark side shores
    ctx.fillStyle = side ? 'rgba(38,92,58,.55)' : 'rgba(30,80,50,.55)';
    ctx.beginPath(); // shore mass behind the pines
    if (side) { ctx.moveTo(864, 190); ctx.quadraticCurveTo(782, 330, 796, 668); ctx.lineTo(864, 668); }
    else { ctx.moveTo(0, 190); ctx.quadraticCurveTo(82, 330, 68, 668); ctx.lineTo(0, 668); }
    ctx.closePath(); ctx.fill();
    for (let i = 0; i < 44; i++) {
      const px = side ? 788 + grain(i, 101, 3) * 70 : 6 + grain(i, 101, 3) * 70;
      const py = 205 + grain(101, i, 5) * 435;
      const s = 13 + grain(i, 7, 13) * 18;
      ctx.fillStyle = 'rgba(30,60,35,.55)';
      ctx.beginPath(); ctx.ellipse(px + 3, py + s, s * .85, 5.5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = i % 2 ? '#256b3e' : '#35854c';
      ctx.beginPath();
      ctx.moveTo(px, py - s * 1.85); ctx.lineTo(px - s * .8, py + s * .5);
      ctx.lineTo(px + s * .8, py + s * .5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,235,180,.5)';
      ctx.beginPath();
      ctx.moveTo(px, py - s * 1.85); ctx.lineTo(px - s * .8, py + s * .5);
      ctx.lineTo(px, py + s * .5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5c3d1e'; ctx.fillRect(px - 2.5, py + s * .5, 5, 8);
    }
    for (let i = 0; i < 26; i++) { // rocks and grass on the shores
      const px = side ? 792 + grain(i, 103, 3) * 66 : 8 + grain(i, 103, 3) * 66;
      const py = 240 + grain(103, i, 5) * 410;
      if (i % 2) {
        ctx.fillStyle = 'rgba(110,95,80,.9)';
        ctx.beginPath(); ctx.ellipse(px, py, 7 + grain(i, 7, 13) * 7, 4.5, .3, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,240,205,.55)';
        ctx.beginPath(); ctx.ellipse(px - 3, py - 2, 5, 2.4, .3, 0, 7); ctx.fill();
      } else {
        ctx.strokeStyle = '#4d8f3a'; ctx.lineWidth = 2.4;
        for (const lean of [-5, 0, 5]) {
          ctx.beginPath(); ctx.moveTo(px, py);
          ctx.quadraticCurveTo(px + lean * .5, py - 8, px + lean, py - 15);
          ctx.stroke();
        }
      }
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,.9)'; // sea sparkle at the horizon
  for (let i = 0; i < 90; i++) {
    const sx = grain(i, 111, 3) * 856, sy = 140 + grain(111, i, 5) * 48;
    ctx.fillRect(sx, sy, 5 + grain(i, 7, 13) * 10, 2.2);
  }
  // Stage plinth under the trapezoid: a dark cliff face so the
  // shore reads as raised ground with a front edge.
  const tl = proj(0, 0), tr = proj(GRID_W, 0), br = proj(GRID_W, GRID_H), bl = proj(0, GRID_H);
  ctx.fillStyle = 'rgba(90,55,25,.4)';
  ctx.beginPath(); ctx.moveTo(bl.x - 4, bl.y + 14); ctx.lineTo(br.x + 4, br.y + 14);
  ctx.lineTo(br.x + 4, br.y); ctx.lineTo(bl.x - 4, bl.y); ctx.closePath(); ctx.fill();
  ctx.save();
  ctx.shadowColor = 'rgba(60,40,0,.35)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 5;
  ctx.fillStyle = '#8a5a2a';
  ctx.beginPath();
  ctx.moveTo(tl.x - 7, tl.y - 5); ctx.lineTo(tr.x + 7, tr.y - 5);
  ctx.lineTo(br.x + 7, br.y + 7); ctx.lineTo(bl.x - 7, bl.y + 7);
  ctx.closePath(); ctx.fill(); ctx.restore();
  for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) drawTerrain(ctx, state, x, y);
  // Board grain: dense deterministic flecks over the whole
  // trapezoid, under highlights and units, far rows included.
  for (let i = 0; i < 1100; i++) {
    const gy3 = grain(i, 121, 3) * GRID_H;
    const left = proj(0, gy3), right = proj(GRID_W, gy3);
    const fx = left.x + grain(121, i, 5) * (right.x - left.x);
    const fy = left.y + (grain(i, 9, 13) - .5) * 9;
    ctx.fillStyle = i % 3 ? 'rgba(52,36,12,.20)' : 'rgba(255,250,230,.34)';
    ctx.fillRect(fx, fy, 3.4, 2.2);
  }
  for (let i = 0; i < 130; i++) { // grass/foam strokes, denser near front
    const gy4 = Math.pow(grain(i, 123, 3), .7) * GRID_H;
    const left = proj(0, gy4), right = proj(GRID_W, gy4);
    const fx = left.x + grain(123, i, 5) * (right.x - left.x);
    ctx.strokeStyle = i % 2 ? 'rgba(46,110,40,.55)' : 'rgba(255,255,255,.6)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(fx, left.y + 4);
    ctx.quadraticCurveTo(fx + 3, left.y - 3, fx + 7, left.y - 8); ctx.stroke();
  }

  const active = activeUnit(state);
  // Move + range highlights for the acting hero.
  if (active && active.side === 'hero' && !state.over) {
    const from = ui.previewTile || { x: active.x, y: active.y };
    if (ui.phase === 'move') {
      for (const t of moveTiles(state, active)) {
        tileQuad(ctx, t.x, t.y);
        ctx.fillStyle = 'rgba(46,140,255,.45)'; ctx.fill();
        ctx.strokeStyle = 'rgba(20,90,200,.9)'; ctx.lineWidth = 2.4; ctx.stroke();
        const c = tileCenter(t.x, t.y);
        ctx.fillStyle = 'rgba(255,255,255,.95)';
        ctx.beginPath(); ctx.arc(c.cx, c.cy, 5, 0, 7); ctx.fill();
      }
    }
    if (ui.phase === 'action' || ui.phase === 'target' ||
        (ui.phase === 'move' && ui.previewTile)) {
      for (const t of rangeTiles(state, active, from.x, from.y)) {
        tileQuad(ctx, t.x, t.y);
        ctx.fillStyle = 'rgba(232,69,44,.5)'; ctx.fill();
        ctx.strokeStyle = 'rgba(160,30,20,.95)'; ctx.lineWidth = 3; ctx.stroke();
      }
    }
  }
  // Draw the hook: giant chevrons ride the flood front east,
  // a vertical banner stands in the drowned columns, and the striped
  // next column carries its warning — all under the units, so no
  // text or arrow ever covers a figure.
  if (state.tideCol >= 0) {
    // The wave wall: a towering translucent breaker rears
    // over the drowned columns, crest curling east, foam at its lip
    // and spray above — the hook as a poster subject, drawn under
    // the units so figures stay uncovered and the grid reads through.
    const frontTop = proj(state.tideCol + 1, 0), frontBot = proj(state.tideCol + 1, GRID_H);
    const backTop = proj(0, 0), backBot = proj(0, GRID_H);
    const wave = ctx.createLinearGradient(0, 96, 0, 658);
    wave.addColorStop(0, 'rgba(80,200,235,.38)');
    wave.addColorStop(.45, 'rgba(20,130,200,.5)');
    wave.addColorStop(1, 'rgba(8,72,130,.62)');
    ctx.fillStyle = wave;
    ctx.beginPath();
    ctx.moveTo(backBot.x - 6, backBot.y);
    ctx.lineTo(backTop.x - 26, 216);
    ctx.quadraticCurveTo(backTop.x - 6, 92, (backTop.x + frontTop.x) / 2 + 18, 100);
    ctx.quadraticCurveTo(frontTop.x + 34, 108, frontTop.x + 62, 188);
    ctx.quadraticCurveTo(frontTop.x + 76, 248, frontTop.x + 22, 306);
    ctx.lineTo(frontBot.x + 12, frontBot.y);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(backTop.x - 22, 212);
    ctx.quadraticCurveTo(backTop.x - 2, 94, (backTop.x + frontTop.x) / 2 + 20, 102);
    ctx.quadraticCurveTo(frontTop.x + 38, 110, frontTop.x + 60, 186);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 4;
    for (let i = 0; i < 9; i++) { // inner swell lines down the face
      const wy = 215 + i * 52;
      ctx.beginPath();
      ctx.moveTo(backBot.x + 8 + i * 4, wy + 46);
      ctx.quadraticCurveTo((backTop.x + frontTop.x) / 2, wy,
        frontBot.x - 6, wy + 34);
      ctx.stroke();
    }
    for (let i = 0; i < 60; i++) { // foam flecks through the wave body
      const fx = backTop.x + grain(i, 73, 3) * (frontBot.x - backTop.x + 30);
      const fy = 150 + grain(73, i, 5) * 470;
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.75)' : 'rgba(170,230,250,.8)';
      ctx.beginPath(); ctx.ellipse(fx, fy, 5 + grain(i, 7, 13) * 8, 2.6, .25, 0, 7); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,.95)'; // spray off the crest
    for (let i = 0; i < 44; i++) {
      const sx = backTop.x + grain(i, 71, 3) * (frontTop.x - backTop.x + 50);
      const sy = 96 + grain(71, i, 5) * 92;
      ctx.beginPath(); ctx.arc(sx, sy, 1.6 + grain(i, 7, 13) * 3.2, 0, 7); ctx.fill();
    }
    for (const row of [0.5, 2.5, 4.5, 6.5]) {
      const c = proj(state.tideCol + 1, row);
      const s = 0.72 + row * 0.09; // chevrons grow toward the viewer
      for (let k = 0; k < 2; k++) {
        const ax = c.x - 52 * s + k * 34 * s;
        ctx.strokeStyle = k ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.55)';
        ctx.lineWidth = 11 * s; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(ax - 15 * s, c.y - 26 * s);
        ctx.lineTo(ax + 15 * s, c.y); ctx.lineTo(ax - 15 * s, c.y + 26 * s);
        ctx.stroke();
      }
    }
    if (state.tideCol >= 1) {
      const mid = proj(state.tideCol + 0.5, GRID_H / 2);
      ctx.save();
      ctx.translate(mid.x - 20, mid.y);
      ctx.rotate(-Math.PI / 2);
      ctx.shadowColor = 'rgba(10,60,100,.7)'; ctx.shadowBlur = 7;
      text(ctx, '🌊 THE TIDE', 0, 0, 44, '#ffffff', 'center', 900);
      ctx.restore();
    }
    const nq = tileQuad(ctx, state.tideCol + 1, 0);
    const nx = (nq.a.x + nq.b.x) / 2;
    ctx.fillStyle = 'rgba(16,84,128,.9)';
    rr(ctx, nx - 30, nq.a.y + 34, 68, 30, 8); ctx.fill();
    text(ctx, 'NEXT', nx + 4, nq.a.y + 50, 19, '#fff', 'center', 900);
  }
  // Units back-to-front so lower rows overlap naturally.
  const sorted = state.units.filter(u => !u.dead).slice().sort((a, b) => a.y - b.y);
  for (const u of sorted) {
    const { cx, cy } = tileCenter(u.x, u.y);
    // Depth scale: rear wardens stand 1.08 tall so every rank
    // reads, foreground poster-tall at ~1.6. Chips stay off-figure.
    const depth = 1.08 + u.y * 0.074;
    drawUnit(ctx, u, cx, cy - 2, depth, { active: active && u.id === active.id });
  }
  // Big-type moment: the forecast lands ON the board as a starburst
  // badge beside the target, never over the figure, so the hit
  // reads before any panel. Same exact number as the panel.
  if (ui.forecast && ui.forecastTarget && !ui.forecastTarget.dead) {
    const t = ui.forecastTarget, f = ui.forecast;
    const tc = tileCenter(t.x, t.y);
    const bx = Math.min(798, Math.max(96, tc.cx + 126));
    const by = Math.max(140, tc.cy - 142);
    ctx.save();
    ctx.shadowColor = 'rgba(90,30,0,.45)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const ang = i * Math.PI / 12, rad = i % 2 ? 35 : 49;
      const px = bx + Math.cos(ang) * rad * 1.18, py = by + Math.sin(ang) * rad * .82;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = f.kills ? '#2e9e4f' : '#e8452c'; ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 4; ctx.strokeStyle = '#fff8dc'; ctx.stroke();
    ctx.restore();
    text(ctx, '-' + f.dmg, bx, by - (f.kills ? 11 : 2), 46, '#ffffff', 'center', 900);
    if (f.kills) text(ctx, '☠ KO!', bx, by + 24, 24, '#ffe94d', 'center', 900);
    else text(ctx, 'DMG', bx, by + 27, 17, '#ffe9b8', 'center', 900);
    // Target ring on the tile, under the figure's feet line.
    tileQuad(ctx, t.x, t.y);
    ctx.strokeStyle = f.kills ? '#2e9e4f' : '#e8452c'; ctx.lineWidth = 5;
    ctx.lineJoin = 'round'; ctx.stroke();
  }
  // Cursor: the projected tile quad, bracketed in scene space.
  if (ui.cursor) {
    tileQuad(ctx, ui.cursor.x, ui.cursor.y);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.lineJoin = 'round';
    ctx.stroke();
    tileQuad(ctx, ui.cursor.x, ui.cursor.y);
    ctx.strokeStyle = 'rgba(232,169,61,.9)'; ctx.lineWidth = 1.8; ctx.stroke();
  }
  // Tide edge foam line follows the projected front.
  if (state.tideCol >= 0) {
    const ft = proj(state.tideCol + 1, 0), fb = proj(state.tideCol + 1, GRID_H);
    ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.lineWidth = 4.5; ctx.setLineDash([11, 8]);
    ctx.beginPath(); ctx.moveTo(ft.x, ft.y); ctx.lineTo(fb.x, fb.y);
    ctx.stroke(); ctx.setLineDash([]);
  }
  // Foreground dune lip: dark grass-topped sand framing the bottom
  // corners, nearest layer of the scene, clear of units and footer.
  ctx.fillStyle = '#c98f3d';
  ctx.beginPath(); ctx.moveTo(0, 668); ctx.quadraticCurveTo(90, 632, 215, 656);
  ctx.quadraticCurveTo(300, 670, 380, 668); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(864, 668); ctx.quadraticCurveTo(790, 634, 690, 654);
  ctx.quadraticCurveTo(610, 668, 540, 668); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#5e8f3e'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < 22; i++) {
    const left = i < 11;
    const gx = left ? 14 + i * 19 : 848 - (i - 11) * 19;
    const gy = 662 - Math.sin(i * 1.7) * 7;
    for (const lean of [-6, 0, 6]) {
      ctx.beginPath(); ctx.moveTo(gx, gy);
      ctx.quadraticCurveTo(gx + lean * .5, gy - 10, gx + lean, gy - 19);
      ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(120,85,45,.85)'; // foreground rocks
  for (const [rx, ry, s] of [[52, 660, 17], [812, 658, 20], [118, 666, 11]]) {
    ctx.beginPath();
    ctx.moveTo(rx - s, ry + 7); ctx.lineTo(rx - s * .35, ry - s * .7);
    ctx.lineTo(rx + s * .55, ry - s * .45); ctx.lineTo(rx + s, ry + 7);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,205,.5)';
    ctx.beginPath();
    ctx.moveTo(rx - s, ry + 7); ctx.lineTo(rx - s * .35, ry - s * .7);
    ctx.lineTo(rx + s * .05, ry + 7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(120,85,45,.85)';
  }
}

function drawSidePanel(ctx, ui) {
  const state = ui.battle;
  panel(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h);
  text(ctx, 'TURN ORDER', PANEL.x + 16, PANEL.y + 22, 20, '#ffd94d');
  text(ctx, state.units.filter(u => !u.dead).length + ' units · fastest first →',
    PANEL.x + PANEL.w - 16, PANEL.y + 22, 16, '#a8c8d8', 'right');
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
    text(ctx, u.name.slice(0, 4), cx, cy + 14, 15, '#7a4a1e', 'center', 900);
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
    drawUnit(ctx, focus, PANEL.x + 54, cardY + 50, 1.05, { noHp: true });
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
    ctx.fillStyle = '#3a2a18'; rr(ctx, PANEL.x + 14, fcY, PANEL.w - 28, 96, 12); ctx.fill();
    ctx.strokeStyle = f.kills ? '#7be382' : '#e8a93d'; ctx.lineWidth = 3;
    rr(ctx, PANEL.x + 14, fcY, PANEL.w - 28, 96, 12); ctx.stroke();
    const pair = focus.name + '  →  ' + t.name;
    text(ctx, pair, PANEL.x + 30, fcY + 17, pair.length > 20 ? 15 : 20, '#ffe9b8');
    // Verdict pill: the call in one word, from the exact forecast.
    const verdict = f.dies ? ['☠ DANGER', '#e8452c'] :
      f.kills && !f.counter ? ['★ PERFECT', '#2e9e4f'] :
      f.kills ? ['☠ KO TRADE', '#2e9e4f'] :
      !f.counter ? ['✓ SAFE', '#1f9bb5'] : ['⚖ TRADE', '#b07a1e'];
    ctx.fillStyle = verdict[1];
    rr(ctx, PANEL.x + PANEL.w - 148, fcY + 5, 118, 25, 12); ctx.fill();
    text(ctx, verdict[0], PANEL.x + PANEL.w - 89, fcY + 18, 17, '#fff', 'center', 900);
    text(ctx, f.dmg + ' DMG' + (f.kills ? '  ☠ KO!' : ''), PANEL.x + 30, fcY + 44,
      f.kills ? 36 : 40, f.kills ? '#7be382' : '#ffffff', 'left', 900);
    const after = Math.max(0, t.hp - f.dmg);
    text(ctx, t.hp + ' → ' + after + ' HP', PANEL.x + PANEL.w - 30, fcY + 44, 24,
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
  } else {
    text(ctx, ui.hint || '', PANEL.x + 30, fcY + 24, 19, '#ffe9b8');
    const foes = state.units.filter(u => u.side === 'foe' && !u.dead);
    text(ctx, '⚔ foes ' + foes.length + ' · intents shown ' +
      foes.filter(u => u.intent != null).length + ' · tide col ' + (state.tideCol + 1) + '/' + GRID_W,
      PANEL.x + 30, fcY + 52, 16, '#a8c8d8');
    text(ctx, 'blue = move · red = range · forecast is exact',
      PANEL.x + 30, fcY + 76, 16, '#a8c8d8');
  }

  // Battle log: the last two beats in plain lines, like a story so far.
  const logY = fcY + 102;
  ctx.fillStyle = '#1d4256'; rr(ctx, PANEL.x + 14, logY, PANEL.w - 28, 30, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(232,169,61,.6)'; ctx.lineWidth = 1.5;
  rr(ctx, PANEL.x + 14, logY, PANEL.w - 28, 30, 10); ctx.stroke();
  state.log.slice(-2).forEach((l, i, arr) => {
    const s = l.length > 36 ? l.slice(0, 36) + '…' : l;
    text(ctx, (i === 0 ? 'LOG › ' : '› ') + s, PANEL.x + 28, logY + 9 + i * 14, 15,
      i === arr.length - 1 ? '#ffe9b8' : '#a8c8d8');
  });

  for (const b of BUTTONS) {
    const enabled = ui.buttonsEnabled && ui.buttonsEnabled[b.id];
    ctx.fillStyle = enabled ? '#e8452c' : '#33505f';
    if (b.id === 'skill' && enabled) ctx.fillStyle = '#1f9bb5';
    if ((b.id === 'wait' || b.id === 'undo') && enabled) ctx.fillStyle = '#8a5a2a';
    rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
    text(ctx, b.id === 'skill' && ui.skillLabel ? '✦ ' + ui.skillLabel : b.label,
      b.x + b.w / 2, b.y + b.h / 2, 21, enabled ? '#fff' : '#8fb0c0', 'center');
  }
}

function drawFooter(ctx, ui) {
  ctx.fillStyle = '#102a38'; ctx.fillRect(0, 668, 1280, 52);
  ctx.fillStyle = '#e8a93d'; ctx.fillRect(0, 668, 1280, 3);
  if (ui.screen === 'battle') {
    // The causal chain in big type: the sea is the clock, the
    // beacon is the goal.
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
  sea.addColorStop(0, '#1468a8'); sea.addColorStop(.42, '#2e9bc4');
  sea.addColorStop(.58, '#7fd4e8'); sea.addColorStop(.7, '#eebd5e');
  sea.addColorStop(1, '#62b83e');
  ctx.fillStyle = sea; ctx.fillRect(0, 86, 760, 582);
  // Same deep-scene language as the battle frame: low sun
  // over the water, a curling breaker on the west horizon, and a
  // foreground dune lip framing the coast from the viewer's side.
  const csun = ctx.createRadialGradient(150, 150, 4, 150, 150, 110);
  csun.addColorStop(0, 'rgba(255,246,200,.95)');
  csun.addColorStop(.4, 'rgba(255,214,100,.55)');
  csun.addColorStop(1, 'rgba(255,214,100,0)');
  ctx.fillStyle = csun; ctx.beginPath(); ctx.arc(150, 150, 110, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(46,143,199,.5)';
  ctx.beginPath(); ctx.moveTo(0, 668); ctx.lineTo(0, 330);
  ctx.quadraticCurveTo(26, 220, 118, 206);
  ctx.quadraticCurveTo(196, 196, 214, 268);
  ctx.quadraticCurveTo(222, 316, 168, 340);
  ctx.lineTo(150, 668); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(4, 326);
  ctx.quadraticCurveTo(30, 222, 120, 208);
  ctx.quadraticCurveTo(194, 198, 212, 266); ctx.stroke();
  ctx.lineCap = 'round';
  // Grain over the whole coast: deterministic flecks, dark and light.
  for (let i = 0; i < 700; i++) {
    const gx = grain(i, 21, 7) * 756, gy = 92 + grain(21, i, 11) * 570;
    ctx.fillStyle = i % 3 ? 'rgba(50,38,16,.2)' : 'rgba(255,252,240,.38)';
    ctx.beginPath(); ctx.arc(gx, gy, 1.2 + grain(i, 5, 17) * 2.2, 0, 7); ctx.fill();
  }
  // Swell lines on the sea.
  for (let i = 0; i < 30; i++) {
    const wy = 116 + i * 19, wx = 8 + grain(i, 3, 7) * 150;
    ctx.strokeStyle = i % 2 ? 'rgba(255,255,255,.55)' : 'rgba(20,100,150,.4)';
    ctx.lineWidth = 3.4;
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
  ctx.strokeStyle = 'rgba(190,145,75,.6)'; ctx.lineWidth = 2.8;
  for (let i = 0; i < 18; i++) {
    const dy = 132 + i * 31;
    ctx.beginPath(); ctx.moveTo(420, dy);
    ctx.quadraticCurveTo(520, dy - 13, 615, dy);
    ctx.quadraticCurveTo(680, dy + 10, 752, dy); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(60,130,60,.45)'; ctx.lineWidth = 2.4;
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
  // Foreground dune lip along the map's near edge.
  ctx.fillStyle = '#c98f3d';
  ctx.beginPath(); ctx.moveTo(0, 668); ctx.quadraticCurveTo(180, 634, 380, 656);
  ctx.quadraticCurveTo(580, 672, 760, 660); ctx.lineTo(760, 668);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#5e8f3e'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < 20; i++) {
    const gx = 24 + i * 37, gy = 664 - Math.sin(i * 1.9) * 6;
    for (const lean of [-6, 0, 6]) {
      ctx.beginPath(); ctx.moveTo(gx, gy);
      ctx.quadraticCurveTo(gx + lean * .5, gy - 10, gx + lean, gy - 18);
      ctx.stroke();
    }
  }
  // Roster panel.
  panel(ctx, 776, 98, 488, 560);
  text(ctx, 'YOUR WARDENS', 796, 126, 24, '#ffd94d');
  text(ctx, 'levels carry between chapters', 1244, 126, 17, '#a8c8d8', 'right');
  HEROES.forEach((h, i) => {
    const y = 152 + i * 72;
    const fake = { ...h, name: h.hero, className: h.name, side: 'hero', hp: h.hp,
      maxHp: h.hp, acted: false, intent: null, flash: 0, boss: false };
    ctx.fillStyle = i % 2 ? '#fff3d6' : '#fffdf4';
    rr(ctx, 792, y, 456, 64, 10); ctx.fill();
    ctx.strokeStyle = h.dark; ctx.lineWidth = 2.4;
    rr(ctx, 792, y, 456, 64, 10); ctx.stroke();
    ctx.fillStyle = h.color; rr(ctx, 792, y, 10, 64, 5); ctx.fill();
    drawUnit(ctx, fake, 832, y + 32, 1.05, { noHp: true });
    text(ctx, h.hero + ' · ' + h.name, 886, y + 17, 22, '#5c2e0c');
    ctx.fillStyle = '#e8a93d'; rr(ctx, 1172, y + 5, 64, 24, 12); ctx.fill();
    text(ctx, 'Lv' + (camp.levels[h.id] || 1), 1204, y + 18, 17, '#fff', 'center', 900);
    text(ctx, SKILLS.find(s => s.id === h.skill).name + ' — ' +
      SKILLS.find(s => s.id === h.skill).text, 886, y + 39, 14, '#8a4d16');
    // HP bar + one-line stats under the skill.
    ctx.fillStyle = '#e8dcc0'; rr(ctx, 886, y + 50, 150, 9, 4); ctx.fill();
    ctx.fillStyle = '#3f9e4d'; rr(ctx, 886, y + 50, 150, 9, 4); ctx.fill();
    text(ctx, 'HP' + h.hp + ' ATK' + h.atk + ' DEF' + h.def +
      ' MV' + h.move + ' R' + h.rng[0] + '–' + h.rng[1],
      1044, y + 55, 14, '#7a5a30');
  });
  const sel = CHAPTERS[camp.selected];
  text(ctx, 'Chapter ' + (camp.selected + 1) + ': ' + sel.name, 796, 592, 23, '#fff3d6');
  text(ctx, '★ ' + sel.goal + '  ·  ' + sel.foes.length + ' foes', 796, 620, 18, '#ffd94d', 'left', 900);
  text(ctx, '🌊 tide from col ' + (sel.tideStart + 1) + ' — outrun it',
    796, 646, 17, '#7fd4e8', 'left', 900);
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
    text(ctx, 'HOW TO HOLD THE SHORE', 640, 192, 34, '#ffd94d', 'center');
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
    lines.forEach((l, i) => text(ctx, l, 640, 240 + i * 36, 21, '#fff3d6', 'center'));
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
