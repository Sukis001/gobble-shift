// GOBBLE SHIFT: The Great Turkey Escape — handover program for the
// make.fun turkey-run-game-01 bounty (Node 22, standard library only).
//
// What this program does, in order:
//   1. works out where it lives and where the result belongs
//      (MAKEFUN_OUTPUT_DIR when set, otherwise the grader's /output);
//   2. mirrors the static game in game/ and the captures in
//      screenshots/ into that place, using its own recursive copier;
//   3. asks the vendored make.fun library to summarise the result as
//      dossier.json, checked against this bounty's gate limits;
//   4. logs a short manifest of the finished handover.
// If step 3 refuses, the program explains the refusal in its own
// words (see diagnose below) and exits non-zero, because the grader
// keeps a run's output from you — a local run is where you read it.
//
// Play it locally:  node serve.ts, then open http://localhost:8080
// Dry run by hand:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import * as fs from 'node:fs';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath as urlToPath } from 'node:url';
import { buildDossier, DossierError, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

// This bounty's gate limits (its gate.json), in the shape buildDossier
// consumes. Of these, text_max_bytes is the one that shapes the
// dossier's bytes; the rest are tripwires that refuse a handover the
// scorer would refuse anyway: too many captures or one too heavy,
// too many game files or too many game bytes in all, an over-long
// path under game/.
const GATE: DossierCaps = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files:     993,
  game_max_bytes:     48 * 1024 * 1024,
  game_path_max_bytes: 1_000,
};

/** The folder this program sits in; game/ and screenshots/ live beside it. */
function homeDir(): string {
  return urlToPath(new URL('.', import.meta.url));
}

/** Where the finished entry goes: the override, else the grader's /output. */
function targetDir(): string {
  return process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
}

interface TreeListing {
  files: string[];
  folders: string[];
}

/**
 * Survey a folder recursively: every file and folder inside it, as
 * paths relative to the folder itself ('src/main.js' style, '/'
 * separators). Entries are visited in name order so the walk is
 * deterministic from machine to machine.
 */
function survey(rootAbs: string): TreeListing {
  const files: string[] = [];
  const folders: string[] = [];
  const descend = (rel: string): void => {
    const hereAbs = rel === '' ? rootAbs : path.join(rootAbs, rel);
    const entries = fs.readdirSync(hereAbs, { withFileTypes: true });
    entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const entry of entries) {
      const childRel = rel === '' ? entry.name : `${rel}/${entry.name}`;
      if (entry.isDirectory()) {
        folders.push(childRel);
        descend(childRel);
      } else if (entry.isFile()) {
        files.push(childRel);
      }
    }
  };
  descend('');
  return { files, folders };
}

/** Recreate the tree at fromAbs under toAbs, file contents byte for byte. */
function mirror(fromAbs: string, toAbs: string): void {
  const listing = survey(fromAbs);
  fs.mkdirSync(toAbs, { recursive: true });
  for (const folder of listing.folders) {
    fs.mkdirSync(path.join(toAbs, folder), { recursive: true });
  }
  for (const file of listing.files) {
    fs.copyFileSync(path.join(fromAbs, file), path.join(toAbs, file));
  }
}

const fmt = (n: number): string => n.toLocaleString('en-US');

/**
 * Explain, in this program's own terms, why the handover assembled at
 * rootAbs breaks the gate limits: one line per problem, across the
 * game tree and the screenshots. buildDossier stops at the first
 * problem it meets; this walk keeps going so a local run shows all
 * of them at once. It reads directory listings, file sizes, and each
 * capture's first eight bytes (the PNG/JPEG signature check).
 */
function diagnose(rootAbs: string): string[] {
  const problems: string[] = [];

  const gameAbs = path.join(rootAbs, 'game');
  if (!fs.existsSync(gameAbs)) {
    problems.push('game/ is absent: the static game, its index.html at its root, must be assembled here');
  } else {
    const tree = survey(gameAbs);
    const entryCount = tree.files.length + tree.folders.length;
    if (entryCount > GATE.game_max_files!) {
      problems.push(`game/ holds ${fmt(entryCount)} files and folders, over the ${fmt(GATE.game_max_files!)} allowed`);
    }
    let gameBytes = 0;
    for (const file of tree.files) gameBytes += fs.statSync(path.join(gameAbs, file)).size;
    if (gameBytes > GATE.game_max_bytes!) {
      problems.push(`game/ weighs ${fmt(gameBytes)} bytes in all, over the ${fmt(GATE.game_max_bytes!)} allowed`);
    }
    for (const rel of [...tree.folders, ...tree.files]) {
      const pathBytes = Buffer.byteLength(rel);
      if (pathBytes > GATE.game_path_max_bytes!) {
        problems.push(`game/${rel} is a path of ${fmt(pathBytes)} bytes, over the ${fmt(GATE.game_path_max_bytes!)} allowed`);
      }
    }
    if (!tree.files.includes('index.html')) {
      problems.push('game/index.html is missing: it is the page a browser opens, at game/\'s root');
    } else {
      const indexBytes = fs.statSync(path.join(gameAbs, 'index.html')).size;
      if (indexBytes > INDEX_HTML_MAX_BYTES) {
        problems.push(`game/index.html is ${fmt(indexBytes)} bytes, over the ${fmt(INDEX_HTML_MAX_BYTES)} allowed`);
      }
    }
  }

  const shotsAbs = path.join(rootAbs, 'screenshots');
  if (!fs.existsSync(shotsAbs)) {
    problems.push('screenshots/ is absent: it holds the PNG or JPEG captures, the first by name the cover');
  } else {
    const names = fs.readdirSync(shotsAbs)
      .filter((name) => !name.startsWith('.') && fs.statSync(path.join(shotsAbs, name)).isFile())
      .sort();
    if (names.length === 0) problems.push('screenshots/ holds no capture at all');
    if (names.length > GATE.screenshots!.max) {
      problems.push(`screenshots/ holds ${names.length} captures, over the ${GATE.screenshots!.max} allowed: ${names.join(', ')}`);
    }
    const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    for (const name of names) {
      const shotAbs = path.join(shotsAbs, name);
      const shotBytes = fs.statSync(shotAbs).size;
      if (shotBytes > GATE.screenshots!.max_bytes) {
        problems.push(`screenshots/${name} is ${fmt(shotBytes)} bytes, over the ${fmt(GATE.screenshots!.max_bytes)} allowed`);
      }
      const head = fs.readFileSync(shotAbs).subarray(0, 8);
      const looksPng = pngSignature.every((byte, i) => head[i] === byte);
      const looksJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!looksPng && !looksJpeg) {
        problems.push(`screenshots/${name} is neither a PNG nor a JPEG, whatever its name says`);
      }
    }
  }
  return problems;
}

function main(): void {
  const home = homeDir();
  const target = targetDir();

  fs.mkdirSync(target, { recursive: true });
  mirror(path.join(home, 'game'), path.join(target, 'game'));
  fs.mkdirSync(path.join(target, 'screenshots'), { recursive: true });
  const shotsHome = path.join(home, 'screenshots');
  if (fs.existsSync(shotsHome)) mirror(shotsHome, path.join(target, 'screenshots'));

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(target, GATE);
  } catch (err) {
    if (err instanceof DossierError) {
      let problems: string[] = [];
      try {
        problems = diagnose(target);
      } catch {
        problems = [];
      }
      if (problems.length === 0) {
        console.error(`gobble-shift: handover refused, no dossier.json written: ${err.message}`);
      } else {
        console.error('gobble-shift: handover refused, no dossier.json written:');
        for (const problem of problems) console.error(`  - ${problem}`);
        console.error(`  (the library stopped at the first of these: ${err.message})`);
      }
      process.exitCode = 1;
      return;
    }
    throw err;
  }
  fs.writeFileSync(path.join(target, 'dossier.json'), dossier);

  // Manifest of the finished handover, for the local log: how much
  // went over, and the dossier's fingerprint to compare between runs.
  const listing = survey(target);
  let totalBytes = 0;
  for (const file of listing.files) totalBytes += fs.statSync(path.join(target, file)).size;
  const digest = createHash('sha256').update(dossier).digest('hex');
  console.log(`gobble-shift: handed over ${listing.files.length} files, ${fmt(totalBytes)} bytes in all`);
  console.log(`gobble-shift: dossier.json sha256 ${digest}`);
}

main();
