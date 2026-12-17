// Speech model files for Bleat (#154). Plain Node, no dependencies.
//
//   node scripts/models.mjs fetch   download any missing pinned file from Hugging Face, check every checksum,
//                                   and fail on any mismatch. Files are kept in models-cache/ between builds.
//   node scripts/models.mjs pin     fill in missing sha256 values in models.lock.json (only when changing the pin)
//
// The build (vite.config.ts, bleatModels) then splits large files into pieces under 20 MB and writes them,
// with a manifest, to dist/models/<pack>/. Users' devices only ever fetch from horsepocket.com.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const lockFile = path.join(root, 'models.lock.json');
export const CACHE_DIR = path.join(root, 'models-cache');

export function readLock() {
  return JSON.parse(readFileSync(lockFile, 'utf8'));
}

export function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

/** Where a pinned file is kept locally: models-cache/<dir>/<path>. */
export function cachedPath(model, file) {
  return path.join(CACHE_DIR, model.dir, file.path);
}

async function download(model, file) {
  const url = `https://huggingface.co/${model.repo}/resolve/${model.revision}/${file.path}`;
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

async function fetchAll({ pin = false } = {}) {
  const lock = readLock();
  let changed = false;
  for (const model of lock.models) {
    if (!/^[0-9a-f]{40}$/.test(model.revision)) throw new Error(`${model.repo}: revision must be a full commit hash`);
    for (const file of model.files) {
      const dest = cachedPath(model, file);
      let buf = existsSync(dest) ? readFileSync(dest) : null;
      if (buf && file.sha256 && sha256(buf) !== file.sha256) buf = null; // stale or damaged cache: fetch again
      if (!buf) {
        console.log(`download ${model.repo}@${model.revision.slice(0, 7)} ${file.path}`);
        buf = await download(model, file);
      }
      const hash = sha256(buf);
      if (!file.sha256) {
        if (!pin) throw new Error(`${model.repo} ${file.path} has no sha256 in models.lock.json (run "pin")`);
        file.sha256 = hash;
        file.size = buf.length;
        changed = true;
      } else if (hash !== file.sha256) {
        throw new Error(`Checksum mismatch for ${model.repo} ${file.path}: expected ${file.sha256}, got ${hash}`);
      }
      if (file.size !== undefined && file.size !== buf.length) throw new Error(`Size mismatch for ${model.repo} ${file.path}`);
      mkdirSync(path.dirname(dest), { recursive: true });
      if (!existsSync(dest) || readFileSync(dest).length !== buf.length) writeFileSync(dest, buf);
    }
  }
  if (changed) writeFileSync(lockFile, `${JSON.stringify(lock, null, 2)}\n`);
  console.log(`models verified: ${lock.pack}`);
}

const [command] = process.argv.slice(2);
if (command === 'fetch' || command === 'pin') {
  fetchAll({ pin: command === 'pin' }).catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
