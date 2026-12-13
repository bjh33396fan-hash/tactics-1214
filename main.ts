// TIDEWARD — hold the beacon, the sea is coming. A complete
// turn-based tactics game on a bright dawn shore: the storm has
// drowned the coast road and things built from wreckage are walking
// out of the surf to put the lighthouse out. Six wardens hold it —
// Mara the Warden, Theo the Lancer, Ilsa the Archer, Sef the
// Tidecaller, June the Mender, Odo the Bulwark — against 8 enemy
// kinds (Rust Husks, Gale Imps, Brine Brutes, Kelp Stalkers, Storm
// Spitters, Iron Revenants, Tempest Heralds and THE DROWNED BELL)
// across a 12-chapter campaign up the drowning coast, with 18 named
// skills and 9 terrains. Units act one by one in a visible initiative
// turn order, fastest first, portrait chips across the side panel;
// blue tiles are movement, red tiles are attack range, and the
// forecast panel shows exact damage, the counter, and a KO call
// before you commit — no dice, what it says is what happens. Enemy
// intent rides as a red sword badge over each foe that means to hit
// you. The map itself is the clock: every round the tide floods one
// more column of the grid (striped column floods next), flooded
// tiles bite for 6 and wash you east, pinewood is cover, high rock
// gives +2 damage and longer bow range. Four objective kinds — rout
// the foe, seize the beacon, survive the dark, destroy the Bell —
// and every map ends in victory stars or the flame going out; heroes
// level up between chapters and progress is saved. Keyboard and
// mouse, fully offline, synthesized sound with a mute key. A robot
// self-test plays all 12 chapters hero-AI against enemy-AI and
// asserts every map ends and the tide really rises.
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
