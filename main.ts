// The Last Ferry Bell hand-in (Node 22, standard library only).
// Copies game/ and screenshots/ beside this file to /output (or
// $MAKEFUN_OUTPUT_DIR locally) and writes /output/dossier.json with the
// vendored make.fun library, unchanged from the kit.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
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
// The GitHub copy carries the same screenshots as base64 text (the push route
// is text-only); restore the exact JPEG bytes into the output.
const shotData = join(here, 'screenshots-data');
let restored = 0;
if (existsSync(shotData)) {
  for (const name of readdirSync(shotData).sort()) {
    if (!name.endsWith('.b64')) continue;
    const bytes = Buffer.from(readFileSync(join(shotData, name), 'utf8').trim(), 'base64');
    writeFileSync(join(out, 'screenshots', name.slice(0, -4)), bytes);
    restored += 1;
  }
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
console.log(
  `The Last Ferry Bell handed in: game/, ${restored} screenshots ` +
  `restored from base64 text, and dossier.json written to ${out}`,
);
