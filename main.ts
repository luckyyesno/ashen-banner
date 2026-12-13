// Ashen Banner — entry hand-in program (Node 22, standard library only).
// The game is game/index.html plus four modules under game/src/: data.js holds
// the classes, terrain and chapters; rules.js the movement ranges, combat
// forecast and damage resolution; ai.js the enemy planner; render.js the
// canvas board; main.js the turn controller. This program copies game/ and
// screenshots/ beside it into the output directory and writes dossier.json
// with the vendored make.fun library, so the judge reads exactly the files
// that were play-tested.
// Local run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps for this bounty: at most 4 screenshots of 256 KiB each,
// the game tree bounded well above what five small modules need.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
console.log('Ashen Banner handed in: game, screenshots, dossier.');
