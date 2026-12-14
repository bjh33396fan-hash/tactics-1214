// TIDEWARD — every round the tide floods one more column of the
// grid, so outrun the sea and hold the beacon. A complete
// turn-based tactics game: 12 chapters, 6 heroes, 8 enemy kinds,
// 18 skills, 9 terrains, on a bright dawn shore where wreckage
// husks walk out of the surf to put the lighthouse out.
// Core loop: units act one by one in visible initiative order,
// fastest first; blue tiles are movement, red tiles attack range;
// the forecast shows exact damage, the counter, the target's HP
// before-and-after and a KO verdict before you commit — no dice.
// Enemy intent and threat ride on the board, the striped column
// floods next, flooded tiles bite and wash you east, pinewood is
// cover and high rock boosts damage and bow range. Four objective
// kinds — rout, seize the beacon, survive, destroy THE DROWNED
// BELL — and every map ends in victory stars or the flame going
// out; heroes level up between chapters, progress saves, keyboard
// and mouse, fully offline with synthesized sound. A robot
// self-test plays all 12 chapters and asserts every map ends.
// This program hands the game in: it copies game/ and screenshots/ to
// the output directory and writes dossier.json with the kit's
// buildDossier, byte for byte the same on every run.
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

mkdirSync(outDir, { recursive: true });
cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log('dossier.json written:', dossier.length, 'bytes');
