// Coral Cove Angler — entry point for the make.fun best-fishing-game bounty.
//
// The game itself is the static site in game/: one HTML page and six classic
// scripts, no libraries, no network requests, playable straight from disk.
// This program hands it in: it copies game/ and screenshots/ next to itself
// into the output directory and writes dossier.json — the summary the judge
// reads — using the vendored make.fun library in vendor/makefun-game.ts.
//
// Run it locally with `node serve.ts` and open http://localhost:8080.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps for this competition: the dossier text budget, at most
// four screenshots of 256 KiB each, and generous ceilings on the game tree
// itself (993 files, 48 MiB, paths up to 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`Coral Cove Angler: dossier.json written to ${join(out, 'dossier.json')} (${dossier.length} bytes)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // A refusal names the file and the cap it broke; surface it verbatim so a
  // local run shows exactly what to fix before submitting.
  console.error(`Coral Cove Angler: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
