// render.js — canvas board: terrain, range overlays, units, effects.
import { TILE, COLS, ROWS, TERRAIN, CLASSES } from './data.js';
import { key, terrainAt } from './rules.js';

const seeded = (x, y, n) => {
  let h = (x * 374761393 + y * 668265263 + n * 974634211) % 4294967296;
  h = (h ^ (h >> 13)) * 1274126177 % 4294967296;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
};

export function drawBoard(ctx, state, view) {
  ctx.clearRect(0, 0, COLS * TILE, ROWS * TILE);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, state, x, y);
  drawOverlays(ctx, state, view);
  for (const u of state.units) if (u.alive) drawUnit(ctx, u, view);
  for (const fx of view.effects) drawEffect(ctx, fx);
  if (view.hover) {
    ctx.strokeStyle = '#ffe9bd'; ctx.lineWidth = 2.5;
    ctx.strokeRect(view.hover.x * TILE + 2, view.hover.y * TILE + 2, TILE - 4, TILE - 4);
  }
}

function drawTile(ctx, state, x, y) {
  const t = terrainAt(state, x, y), px = x * TILE, py = y * TILE;
  ctx.fillStyle = (x + y) % 2 ? t.color : t.dark;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = 'rgba(20,14,8,.28)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + .5, py + .5, TILE - 1, TILE - 1);
  const glyph = state.map[y][x];
  if (glyph === 'F') for (let i = 0; i < 3; i++) {
    const tx = px + 14 + seeded(x, y, i) * 50, ty = py + 16 + seeded(y, x, i) * 44;
    ctx.fillStyle = '#2c4a22';
    ctx.beginPath(); ctx.moveTo(tx, ty - 15); ctx.lineTo(tx - 10, ty + 8); ctx.lineTo(tx + 10, ty + 8); ctx.fill();
    ctx.fillStyle = '#4a3520'; ctx.fillRect(tx - 2, ty + 8, 4, 6);
  }
  if (glyph === 'H') {
    ctx.fillStyle = 'rgba(90,64,36,.55)';
    ctx.beginPath(); ctx.moveTo(px + 10, py + 58); ctx.lineTo(px + 39, py + 18); ctx.lineTo(px + 68, py + 58); ctx.fill();
    ctx.fillStyle = '#e8dcc4';
    ctx.beginPath(); ctx.moveTo(px + 31, py + 30); ctx.lineTo(px + 39, py + 18); ctx.lineTo(px + 47, py + 30); ctx.fill();
  }
  if (glyph === 'W') {
    ctx.strokeStyle = 'rgba(210,235,250,.5)'; ctx.lineWidth = 2;
    for (let i = 0; i < 2; i++) {
      const wy = py + 24 + i * 28 + seeded(x, y, i) * 8;
      ctx.beginPath(); ctx.moveTo(px + 8, wy);
      ctx.quadraticCurveTo(px + 26, wy - 6, px + 39, wy);
      ctx.quadraticCurveTo(px + 52, wy + 6, px + 70, wy); ctx.stroke();
    }
  }
  if (glyph === 'B') {
    ctx.fillStyle = '#6e5232';
    for (let i = 0; i < 5; i++) ctx.fillRect(px + 4, py + 6 + i * 14, TILE - 8, 9);
  }
  if (glyph === 'T') {
    ctx.fillStyle = '#6e675c'; ctx.fillRect(px + 14, py + 20, 50, 44);
    ctx.fillStyle = '#575046';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 14 + i * 13, py + 12, 9, 12);
    ctx.fillStyle = '#3a332a'; ctx.fillRect(px + 33, py + 42, 12, 22);
    ctx.fillStyle = '#b5502e';
    ctx.beginPath(); ctx.moveTo(px + 39, py + 12); ctx.lineTo(px + 39, py - 2); ctx.lineTo(px + 52, py + 4); ctx.lineTo(px + 39, py + 10); ctx.fill();
  }
  if (glyph === 'R') {
    ctx.fillStyle = 'rgba(60,54,44,.8)';
    ctx.fillRect(px + 12, py + 30, 10, 34); ctx.fillRect(px + 52, py + 22, 10, 42);
    ctx.fillRect(px + 10, py + 24, 54, 8);
  }
}

function drawOverlays(ctx, state, view) {
  if (view.moveTiles) for (const t of view.moveTiles.values()) {
    ctx.fillStyle = 'rgba(70,150,235,.30)';
    ctx.fillRect(t.x * TILE + 2, t.y * TILE + 2, TILE - 4, TILE - 4);
  }
  if (view.path) for (const p of view.path) {
    ctx.fillStyle = 'rgba(255,233,189,.85)';
    ctx.beginPath(); ctx.arc(p.x * TILE + TILE / 2, p.y * TILE + TILE / 2, 6, 0, 7); ctx.fill();
  }
  if (view.targets) for (const u of view.targets) {
    ctx.fillStyle = 'rgba(220,60,40,.38)';
    ctx.fillRect(u.x * TILE + 2, u.y * TILE + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = '#ff6a4d'; ctx.lineWidth = 3;
    const px = u.x * TILE, py = u.y * TILE;
    for (const [cx, cy, sx, sy] of [[6, 6, 1, 1], [TILE - 6, 6, -1, 1], [6, TILE - 6, 1, -1], [TILE - 6, TILE - 6, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(px + cx + 14 * sx, py + cy); ctx.lineTo(px + cx, py + cy); ctx.lineTo(px + cx, py + cy + 14 * sy); ctx.stroke();
    }
  }
}

function drawUnit(ctx, u, view) {
  const cx = u.x * TILE + TILE / 2, cy = u.y * TILE + TILE / 2 - 4;
  const player = u.side === 'player';
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 26, 24, 8, 0, 0, 7); ctx.fill();
  const grad = ctx.createRadialGradient(cx - 8, cy - 12, 6, cx, cy, 30);
  grad.addColorStop(0, player ? '#7db4e8' : '#e88a6a');
  grad.addColorStop(1, player ? '#24507e' : '#7e2a18');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(cx, cy, 27, 0, 7); ctx.fill();
  ctx.lineWidth = view.selectedId === u.id ? 4 : 2.5;
  ctx.strokeStyle = view.selectedId === u.id ? '#ffd98a' : (player ? '#cfe6ff' : '#ffd0c2');
  ctx.stroke();
  ctx.fillStyle = '#fff8ea';
  ctx.font = '30px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(CLASSES[u.cls].glyph, cx, cy + 1);
  if (u.cls === 'warlord') {
    ctx.font = '16px Georgia'; ctx.fillStyle = '#ffd98a'; ctx.fillText('★', cx + 22, cy - 22);
  }
  if (u.acted && player) {
    ctx.fillStyle = 'rgba(10,8,6,.45)';
    ctx.beginPath(); ctx.arc(cx, cy, 27, 0, 7); ctx.fill();
  }
  const w = 56, frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = '#1c1410'; ctx.fillRect(cx - w / 2, cy + 30, w, 8);
  ctx.fillStyle = frac > .5 ? '#7dbb4d' : frac > .25 ? '#e0a83c' : '#d84a30';
  ctx.fillRect(cx - w / 2 + 1, cy + 31, (w - 2) * frac, 6);
  ctx.fillStyle = '#fff8ea'; ctx.font = 'bold 11px Georgia';
  ctx.fillText(u.hp, cx, cy + 34.5);
}

function drawEffect(ctx, fx) {
  const t = Math.min(1, (performance.now() - fx.born) / 900);
  ctx.globalAlpha = 1 - t;
  ctx.font = 'bold 26px Georgia'; ctx.textAlign = 'center';
  ctx.fillStyle = fx.color;
  ctx.strokeStyle = '#14100d'; ctx.lineWidth = 4;
  const y = fx.y * TILE + 26 - t * 34;
  ctx.strokeText(fx.text, fx.x * TILE + TILE / 2, y);
  ctx.fillText(fx.text, fx.x * TILE + TILE / 2, y);
  ctx.globalAlpha = 1;
}
export { key, TERRAIN };
