// rules.js — movement ranges, combat forecast and damage resolution.
import { CLASSES, TERRAIN, COLS, ROWS } from './data.js';

export const key = (x, y) => x + ',' + y;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const terrainAt = (state, x, y) => TERRAIN[state.map[y][x]];

export function makeUnit(spec, id) {
  const c = CLASSES[spec.cls];
  return { id, ...spec, hp: c.hp, maxHp: c.hp, level: 1, xp: 0,
           acted: false, movedTiles: 0, shieldwall: 0, alive: true };
}

// Dijkstra over terrain costs; occupied tiles block, allies may be passed.
export function movementRange(state, unit) {
  const budget = CLASSES[unit.cls].move;
  const best = new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, path: [] }]]);
  const queue = [best.get(key(unit.x, unit.y))];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
      const t = terrainAt(state, x, y);
      if (t.blocked) continue;
      const occupant = state.units.find(u => u.alive && u.x === x && u.y === y);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + t.cost;
      if (cost > budget) continue;
      const prev = best.get(key(x, y));
      if (!prev || cost < prev.cost) {
        const node = { x, y, cost, path: [...cur.path, { x, y }] };
        best.set(key(x, y), node);
        queue.push(node);
      }
    }
  }
  for (const [k, v] of best) {
    const occupant = state.units.find(u => u.alive && u.x === v.x && u.y === v.y && u.id !== unit.id);
    if (occupant) best.delete(k);
  }
  return best;
}

export function attackRange(unit, state, from = unit) {
  const c = CLASSES[unit.cls];
  const hill = terrainAt(state, from.x, from.y).rangeBonus || 0;
  const max = c.range[1] + (c.range[1] > 1 ? hill : 0);
  return [c.range[0], max];
}

export function targetsFrom(state, unit, from = unit, rangeOverride = null) {
  const [lo, hi] = rangeOverride || attackRange(unit, state, from);
  return state.units.filter(u => u.alive && u.side !== unit.side &&
    dist(from, u) >= lo && dist(from, u) <= hi);
}

// The forecast the player sees before committing: damage, hit chance, counter.
export function forecast(state, attacker, defender, opts = {}) {
  const a = CLASSES[attacker.cls], d = CLASSES[defender.cls];
  const dTerrain = terrainAt(state, defender.x, defender.y);
  const aTerrain = terrainAt(state, attacker.x, attacker.y);
  let dmg = a.atk + (attacker.level - 1) - d.def - dTerrain.def - (defender.shieldwall || 0);
  if (opts.charge && attacker.movedTiles >= 4) dmg += 5;
  if (opts.volley) dmg -= 3;
  dmg = Math.max(1, dmg);
  const hit = Math.max(35, Math.min(98, 88 + (aTerrain.hitBonus || 0) - dTerrain.evade));
  const [lo, hi] = attackRange(defender, state);
  const canCounter = dist(attacker, defender) >= lo && dist(attacker, defender) <= hi;
  const counterDmg = canCounter
    ? Math.max(1, d.atk - a.def - aTerrain.def - (attacker.shieldwall || 0)) : 0;
  const counterHit = canCounter
    ? Math.max(35, Math.min(98, 88 - aTerrain.evade)) : 0;
  return { dmg, hit, lethal: dmg >= defender.hp, canCounter, counterDmg, counterHit,
           terrainNote: dTerrain.evade ? `${dTerrain.name} gives ${defender.name} +${dTerrain.evade} evade` : '' };
}

export function resolveAttack(state, attacker, defender, opts, rng, log) {
  const f = forecast(state, attacker, defender, opts);
  const roll = Math.floor(rng() * 100);
  if (roll < f.hit) {
    defender.hp -= f.dmg;
    log(`<b>${attacker.name}</b> hits ${defender.name} for <b>${f.dmg}</b> (${f.hit}% · rolled ${roll}).`);
    if (opts.nova) {
      for (const splash of state.units.filter(u => u.alive && u.side !== attacker.side &&
          u.id !== defender.id && dist(u, defender) === 1)) {
        const sd = Math.max(1, Math.floor(f.dmg / 2));
        splash.hp -= sd;
        log(`Ember Nova splashes ${splash.name} for <b>${sd}</b>.`);
        if (splash.hp <= 0) kill(state, splash, attacker, log);
      }
    }
    if (defender.hp <= 0) { kill(state, defender, attacker, log); return f; }
  } else {
    log(`<b>${attacker.name}</b> misses ${defender.name} — ${f.terrainNote || 'the blow goes wide'} (${f.hit}% · rolled ${roll}).`);
  }
  if (f.canCounter && defender.alive) {
    const croll = Math.floor(rng() * 100);
    if (croll < f.counterHit) {
      attacker.hp -= f.counterDmg;
      log(`${defender.name} counters for <b>${f.counterDmg}</b>.`);
      if (attacker.hp <= 0) kill(state, attacker, defender, log);
    } else {
      log(`${defender.name}'s counter misses (${f.counterHit}% · rolled ${croll}).`);
    }
  }
  gainXp(attacker, defender.alive ? 12 : 30, log);
  return f;
}

function kill(state, unit, by, log) {
  unit.alive = false; unit.hp = 0;
  log(`☠ <b>${unit.name}</b> falls to ${by.name}.`);
}

function gainXp(unit, amount, log) {
  if (unit.side !== 'player' || !unit.alive) return;
  unit.xp += amount;
  if (unit.xp >= 60) {
    unit.xp -= 60; unit.level += 1; unit.maxHp += 4; unit.hp += 4;
    log(`★ <b>${unit.name}</b> reaches level ${unit.level}! +1 ATK, +4 HP.`);
  }
}
