// ai.js — enemy turn: score every reachable tile by the best attack it enables,
// preferring kills, wounded targets and defensive terrain; advance otherwise.
import { CLASSES } from './data.js';
import { movementRange, targetsFrom, forecast, terrainAt, dist } from './rules.js';

export function planEnemyMove(state, unit) {
  const tiles = [...movementRange(state, unit).values()];
  let best = null;
  for (const tile of tiles) {
    const ghost = { ...unit, x: tile.x, y: tile.y, movedTiles: tile.path.length };
    const terrain = terrainAt(state, tile.x, tile.y);
    for (const target of targetsFrom(state, ghost, ghost)) {
      const f = forecast(state, ghost, target);
      let score = f.dmg * (f.hit / 100) * 10;
      if (f.lethal) score += 120;
      score += (1 - target.hp / target.maxHp) * 25;          // finish the wounded
      if (target.cls === 'cleric' || target.cls === 'mage') score += 18;
      score += terrain.evade * 0.4 + terrain.def * 4;        // hold good ground
      if (f.canCounter) score -= f.counterDmg * (f.counterHit / 100) * 6;
      if (unit.hp <= unit.maxHp * 0.3 && terrain.heal) score += 30;
      if (!best || score > best.score) best = { tile, target, score };
    }
  }
  if (best) return best;
  // No attack in reach: advance toward the nearest player, ending on cover.
  const players = state.units.filter(u => u.alive && u.side === 'player');
  let bestTile = tiles[0], bestScore = -Infinity;
  for (const tile of tiles) {
    const nearest = Math.min(...players.map(p => dist(tile, p)));
    const terrain = terrainAt(state, tile.x, tile.y);
    const score = -nearest * 10 + terrain.evade * 0.3 + (terrain.heal ? 8 : 0);
    if (score > bestScore) { bestScore = score; bestTile = tile; }
  }
  return { tile: bestTile, target: null, score: 0 };
}

export const enemyThinkTime = () => 420;
export const classSpeed = unit => CLASSES[unit.cls].speed;
