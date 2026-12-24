// Emberfall Vale — Open World Courier: hand-in program.
//
// The game itself is the static site under game/ (index.html plus ES modules,
// no build step, no network). This program copies game/ and screenshots/
// into the output directory and writes dossier.json there with the vendored
// make.fun library, which is the summary the judge reads.
//
// Local check:
//   mkdir -p /tmp/emberfall-out
//   MAKEFUN_OUTPUT_DIR=/tmp/emberfall-out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty. Only text_max_bytes shapes the dossier
// bytes; the rest refuse an entry the scorer would refuse anyway.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

// A short, readable account of what is about to be handed in, printed for
// local runs. The grader ignores stdout; the dossier is the real summary.
function describeEntry(): string {
  const lines: string[] = [];
  const gameDir = join(repoDir, 'game');
  const walk = (dir: string, prefix: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(join(dir, entry.name), rel);
      else lines.push(`  game/${rel} (${statSync(join(dir, entry.name)).size} bytes)`);
    }
  };
  if (existsSync(gameDir)) walk(gameDir, '');
  const shotsDir = join(repoDir, 'screenshots');
  if (existsSync(shotsDir)) {
    for (const name of readdirSync(shotsDir).sort()) {
      lines.push(`  screenshots/${name} (${statSync(join(shotsDir, name)).size} bytes)`);
    }
  }
  return lines.join('\n');
}

mkdirSync(outputDir, { recursive: true });
copyTree(join(repoDir, 'game'), join(outputDir, 'game'));
copyTree(join(repoDir, 'screenshots'), join(outputDir, 'screenshots'));

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log('Emberfall Vale — Open World Courier');
  console.log(describeEntry());
  console.log(`dossier.json written (${dossier.length} bytes) to ${outputDir}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    console.error('Entry contents at refusal time:');
    console.error(describeEntry());
    process.exitCode = 1;
  } else {
    throw err;
  }
}
