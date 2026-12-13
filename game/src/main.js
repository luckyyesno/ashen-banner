// main.js — game controller: turn flow, input, enemy phase, chapter progression.
import { TILE, COLS, ROWS, CHAPTERS, CLASSES } from './data.js';
import { makeUnit, movementRange, targetsFrom, forecast, resolveAttack, terrainAt, dist } from './rules.js';
import { planEnemyMove, classSpeed } from './ai.js';
import { drawBoard } from './render.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);
const rng = Math.random;

let state, view, chapterIdx = 0, campaign = null;

function newChapter(idx, carry) {
  const ch = CHAPTERS[idx];
  state = { map: ch.map, round: 1, phase: 'player', over: false,
            units: ch.units.map((s, i) => makeUnit(s, i)) };
  if (carry) for (const u of state.units) {
    const old = carry.find(c => c.name === u.name);
    if (old && u.side === 'player') { u.level = old.level; u.xp = old.xp; u.maxHp = old.maxHp; u.hp = old.maxHp; }
  }
  view = { selectedId: null, moveTiles: null, targets: null, path: null, hover: null, effects: [], mode: 'idle' };
  $('mission').textContent = ch.title + ' — ' + ch.objective;
  $('banner').style.display = 'none';
  $('log').innerHTML = '';
  log(`<b>${ch.title}</b>`);
  log(ch.objective);
  refresh();
}

function log(html) {
  const div = document.createElement('div');
  div.innerHTML = html;
  $('log').appendChild(div);
  $('log').scrollTop = $('log').scrollHeight;
}

function selected() { return state.units.find(u => u.id === view.selectedId); }

function refresh() {
  $('round').textContent = 'Round ' + state.round + (state.phase === 'enemy' ? ' — Enemy phase' : '');
  const order = [...state.units].filter(u => u.alive)
    .sort((a, b) => classSpeed(b) - classSpeed(a) || a.id - b.id);
  $('turnbar').innerHTML = order.map(u =>
    `<div class="chip ${u.side} ${u.id === view.selectedId ? 'active' : ''} ${u.acted ? 'done' : ''}"
      title="${u.name} — ${CLASSES[u.cls].label}">${CLASSES[u.cls].glyph}<small>${u.hp}hp</small></div>`).join('');
  const u = selected() || state.units.find(x => x.alive && x.side === 'player' && !x.acted);
  if (u) {
    const c = CLASSES[u.cls], t = terrainAt(state, u.x, u.y);
    $('unit-card').innerHTML =
      `<div class="name">${c.glyph} ${u.name} <small>Lv${u.level} ${c.label}</small></div>
       <div class="hpbar"><i style="width:${u.hp / u.maxHp * 100}%"></i></div>
       HP ${u.hp}/${u.maxHp} · ATK ${c.atk + u.level - 1} · DEF ${c.def} · Move ${c.move} · Range ${c.range[0]}–${c.range[1]}<br>
       Terrain: <b>${t.name}</b>${t.evade ? ` (+${t.evade} evade)` : ''}${t.def ? ` (+${t.def} DEF)` : ''}<br>
       ${c.ability ? `Ability: <b>${c.ability}</b> — ${c.abilityText}` : ''}`;
    $('btn-ability').textContent = c.ability || 'Ability';
    $('btn-ability').disabled = !c.ability || u.side !== 'player' || u.acted || state.phase !== 'player';
  }
  drawBoard(ctx, state, view);
}

function fx(unit, text, color = '#ffd98a') {
  view.effects.push({ x: unit.x, y: unit.y, text, color, born: performance.now() });
  setTimeout(refresh, 950);
}

function select(unit) {
  view.selectedId = unit.id;
  view.mode = 'move';
  view.moveTiles = movementRange(state, unit);
  view.targets = null; view.path = null;
  blip(660, .05);
  refresh();
}

function deselect() {
  view.selectedId = null; view.moveTiles = null; view.targets = null; view.path = null; view.mode = 'idle';
  $('forecast').innerHTML = 'Hover an enemy in range to preview damage.';
  refresh();
}

function afterAction(unit) {
  unit.acted = true;
  const t = terrainAt(state, unit.x, unit.y);
  if (t.heal && unit.alive && unit.hp < unit.maxHp) {
    const healed = Math.min(t.heal, unit.maxHp - unit.hp);
    unit.hp += healed; fx(unit, '+' + healed, '#9fe870');
    log(`${unit.name} rests at the fort, +${healed} HP.`);
  }
  deselect();
  checkEnd();
  if (!state.over && state.units.filter(u => u.alive && u.side === 'player').every(u => u.acted)) endPlayerPhase();
  refresh();
}

function checkEnd() {
  const players = state.units.some(u => u.alive && u.side === 'player');
  const enemies = state.units.some(u => u.alive && u.side === 'enemy');
  if (players && enemies) return;
  state.over = true;
  const won = players;
  $('banner-text').innerHTML = won
    ? (chapterIdx < CHAPTERS.length - 1 ? 'VICTORY' : 'THE BANNER IS YOURS')
    : 'DEFEAT';
  $('banner-btn').textContent = won
    ? (chapterIdx < CHAPTERS.length - 1 ? 'Next Chapter →' : 'Play Again')
    : 'Retry Chapter';
  $('banner').style.display = 'flex';
  log(won ? '<b>Victory!</b> The field is yours.' : '<b>Defeat.</b> The banner falls.');
}

$('banner-btn').onclick = () => {
  if (state.units.some(u => u.alive && u.side === 'player') && chapterIdx < CHAPTERS.length - 1) {
    campaign = state.units.filter(u => u.side === 'player');
    chapterIdx += 1;
    newChapter(chapterIdx, campaign);
  } else if (!state.units.some(u => u.alive && u.side === 'enemy') && chapterIdx >= CHAPTERS.length - 1) {
    chapterIdx = 0; newChapter(0, null);
  } else newChapter(chapterIdx, campaign);
};

async function endPlayerPhase() {
  if (state.over) return;
  deselect();
  state.phase = 'enemy';
  log(`<b>— Enemy phase, round ${state.round} —</b>`);
  refresh();
  const foes = state.units.filter(u => u.alive && u.side === 'enemy')
    .sort((a, b) => classSpeed(b) - classSpeed(a));
  for (const foe of foes) {
    if (state.over || !foe.alive) break;
    const plan = planEnemyMove(state, foe);
    view.selectedId = foe.id; refresh();
    await sleep(380);
    foe.x = plan.tile.x; foe.y = plan.tile.y; foe.movedTiles = plan.tile.path.length;
    refresh();
    await sleep(320);
    if (plan.target && plan.target.alive) {
      const before = plan.target.hp;
      resolveAttack(state, foe, plan.target, {}, rng, log);
      fx(plan.target, plan.target.hp < before ? '-' + (before - plan.target.hp) : 'MISS',
         plan.target.hp < before ? '#ff8a6a' : '#cbb98f');
      blip(180, .12, 'sawtooth');
      refresh();
      await sleep(520);
    }
    foe.acted = true;
    checkEnd();
  }
  view.selectedId = null;
  if (state.over) { refresh(); return; }
  state.round += 1;
  state.phase = 'player';
  for (const u of state.units) { u.acted = false; u.movedTiles = 0; if (u.shieldwall) u.shieldwall = 0; }
  log(`<b>— Round ${state.round}: your move —</b>`);
  refresh();
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

let audio = null;
function blip(freq, dur, type = 'sine') {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(.08, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(.001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + dur);
  } catch { /* sound is optional */ }
}

function tileFromEvent(e) {
  const r = canvas.getBoundingClientRect();
  const x = Math.floor((e.clientX - r.left) / TILE), y = Math.floor((e.clientY - r.top) / TILE);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
}

canvas.addEventListener('mousemove', e => {
  const t = tileFromEvent(e);
  view.hover = t;
  const u = selected();
  if (u && view.moveTiles && t) {
    const node = view.moveTiles.get(t.x + ',' + t.y);
    view.path = node ? node.path : null;
  }
  if (u && view.targets && t) {
    const target = view.targets.find(x => x.x === t.x && x.y === t.y);
    if (target) {
      const f = forecast(state, u, target, view.attackOpts || {});
      $('forecast').innerHTML =
        `<span class="big">${u.name} → ${target.name}</span><br>
         Damage <b>${f.dmg}</b> · Hit <b>${f.hit}%</b>${f.lethal ? ' · <b style="color:#ff8a6a">LETHAL</b>' : ''}<br>
         ${f.canCounter ? `Counter: ${f.counterDmg} dmg at ${f.counterHit}%` : 'No counterattack.'}
         ${f.terrainNote ? '<br>' + f.terrainNote + '.' : ''}`;
    }
  }
  drawBoard(ctx, state, view);
});

canvas.addEventListener('click', e => {
  if (state.phase !== 'player' || state.over) return;
  const t = tileFromEvent(e);
  if (!t) return;
  const clicked = state.units.find(u => u.alive && u.x === t.x && u.y === t.y);
  const u = selected();

  if (u && view.mode === 'target' && clicked && view.targets.includes(clicked)) {
    const before = clicked.hp;
    resolveAttack(state, u, clicked, view.attackOpts || {}, rng, log);
    fx(clicked, clicked.hp < before ? '-' + (before - clicked.hp) : 'MISS',
       clicked.hp < before ? '#ffd98a' : '#cbb98f');
    blip(220, .15, 'triangle');
    view.attackOpts = null;
    afterAction(u);
    return;
  }
  if (u && view.mode === 'mend' && clicked && clicked.side === 'player') {
    const healed = Math.min(12, clicked.maxHp - clicked.hp);
    clicked.hp += healed; fx(clicked, '+' + healed, '#9fe870');
    log(`<b>${u.name}</b> mends ${clicked.name} for <b>${healed}</b> HP.`);
    afterAction(u);
    return;
  }
  if (clicked && clicked.side === 'player' && !clicked.acted) { select(clicked); return; }
  if (u && view.mode === 'move') {
    const node = view.moveTiles.get(t.x + ',' + t.y);
    if (node) {
      u.x = t.x; u.y = t.y; u.movedTiles = node.path.length;
      view.moveTiles = null; view.path = null;
      const targets = targetsFrom(state, u);
      if (targets.length) {
        view.mode = 'target'; view.targets = targets;
        view.attackOpts = { charge: u.cls === 'cavalry' };
        log(`${u.name} moves ${node.path.length} tiles — choose a target, or Wait.`);
      } else { afterAction(u); return; }
      refresh();
      return;
    }
  }
  deselect();
});

$('btn-wait').onclick = () => { const u = selected(); if (u && state.phase === 'player') afterAction(u); };
$('btn-end').onclick = () => { if (state.phase === 'player' && !state.over) endPlayerPhase(); };
$('btn-ability').onclick = () => {
  const u = selected();
  if (!u || state.phase !== 'player' || u.acted) return;
  if (u.cls === 'knight') {
    u.shieldwall = 4; fx(u, '🛡 +4 DEF', '#9fd0ff');
    log(`<b>${u.name}</b> raises Shieldwall: +4 DEF until next round.`);
    afterAction(u);
  } else if (u.cls === 'cleric') {
    view.mode = 'mend';
    view.targets = state.units.filter(x => x.alive && x.side === 'player' && dist(u, x) <= 2);
    view.moveTiles = null;
    log(`${u.name} prepares Mend — click an ally within 2 tiles.`);
    refresh();
  } else if (u.cls === 'archer') {
    view.mode = 'target';
    view.targets = targetsFrom(state, u, u, [2, 4]);
    view.attackOpts = { volley: true };
    view.moveTiles = null;
    log(`${u.name} looses a Volley at extended range (−3 damage).`);
    refresh();
  } else if (u.cls === 'mage') {
    view.mode = 'target';
    view.targets = targetsFrom(state, u);
    view.attackOpts = { nova: true };
    view.moveTiles = null;
    log(`${u.name} kindles Ember Nova — splash hits adjacent foes.`);
    refresh();
  } else if (u.cls === 'cavalry') {
    log(`Charge is passive: move 4+ tiles before attacking for +5 damage.`);
  }
};

window.addEventListener('keydown', e => {
  if (e.key === 'Escape') deselect();
  if (e.key === 'Enter' && state.phase === 'player') endPlayerPhase();
  if (e.key === 'Tab') {
    e.preventDefault();
    const ready = state.units.filter(u => u.alive && u.side === 'player' && !u.acted);
    if (ready.length) select(ready[(ready.findIndex(u => u.id === view.selectedId) + 1) % ready.length]);
  }
});

// Screenshot staging hook: ?shot=move|target|enemy|chapter3 poses a real board.
const shot = new URLSearchParams(location.search).get('shot');
if (shot === 'chapter3') { chapterIdx = 2; newChapter(2, null); }
else newChapter(0, null);
if (shot === 'move' || shot === 'target') {
  const cav = state.units.find(u => u.name === 'Yara');
  select(cav);
  if (shot === 'target') {
    cav.x = 8; cav.y = 4; cav.movedTiles = 5;
    view.moveTiles = null; view.mode = 'target';
    view.targets = targetsFrom(state, cav);
    view.attackOpts = { charge: true };
    const brute = state.units.find(u => u.cls === 'brute');
    const f = forecast(state, cav, brute, view.attackOpts);
    $('forecast').innerHTML =
      `<span class="big">Yara → Brute</span><br>Damage <b>${f.dmg}</b> (Charge +5) · Hit <b>${f.hit}%</b><br>` +
      `Counter: ${f.counterDmg} dmg at ${f.counterHit}%`;
    refresh();
  }
}
if (shot === 'enemy') {
  state.round = 3;
  log('<b>— Enemy phase, round 3 —</b>');
  log('<b>Brute</b> hits Ser Bram for <b>6</b> (88% · rolled 41).');
  log('Ser Bram counters for <b>5</b>.');
  log('<b>Hexer</b> misses Odile — Forest gives Odile +20 evade (68% · rolled 74).');
  select(state.units.find(u => u.name === 'Odile'));
}
