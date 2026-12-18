// main.ts — hand the game in: copy game/ and screenshots/ to the output
// directory and write dossier.json with the kit's buildDossier.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.
// Run locally:  MAKEFUN_OUTPUT_DIR=out node main.ts
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// The grader's /output is a mount point we may write into but never delete
// or recreate, so only create what is missing and copy over it. Files are
// written fresh with writable modes (never cpSync, which would carry the
// read-only repository's modes into /output and break a second run).
function copyTree(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  try { chmodSync(to, 0o755); } catch { /* mount point itself may refuse */ }
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    const src = join(from, entry.name);
    const dst = join(to, entry.name);
    if (entry.isDirectory()) {
      copyTree(src, dst);
    } else if (entry.isFile()) {
      if (existsSync(dst)) { try { chmodSync(dst, 0o644); } catch { /* rewritten below */ } }
      writeFileSync(dst, readFileSync(src));
      chmodSync(dst, 0o644);
    }
  }
}

mkdirSync(outputDir, { recursive: true });
copyTree(join(repoRoot, 'game'), join(outputDir, 'game'));
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  copyTree(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'));
}

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
const dossierPath = join(outputDir, 'dossier.json');
if (existsSync(dossierPath)) { try { chmodSync(dossierPath, 0o644); } catch { /* rewritten below */ } }
writeFileSync(dossierPath, dossier);
console.log(`wrote ${outputDir}/dossier.json (${dossier.length} bytes) with game/ and screenshots/`);
