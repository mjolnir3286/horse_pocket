/**
 * The speech model on the device (#154). The first time Voice is used, the app downloads the pack's pieces
 * from this site (`models/<pack>/`), joins them, checks each file's SHA-256 and keeps the files in IndexedDB
 * (`bleat_model`), under the pack name. A new pack replaces the old one, which is deleted then.
 * The model is never backed up. Reset app data deletes it (see `deleteModelStore`).
 * Used by the app and by the speech worker.
 */

/** Set at build time from models.lock.json. */
export const MODEL_PACK: string = __BLEAT_MODEL_PACK__;
export const MODEL_DB = 'bleat_model';
const FILES = 'files';
const PACKS = 'packs';

export interface PackFile {
  key: string;
  size: number;
  sha256: string;
  parts: string[];
}
export interface PackManifest {
  pack: string;
  files: PackFile[];
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('aborted'));
  });
}

export function openModelStore(): Promise<IDBDatabase> {
  const req = indexedDB.open(MODEL_DB, 1);
  req.onupgradeneeded = () => {
    req.result.createObjectStore(FILES);
    req.result.createObjectStore(PACKS);
  };
  return request(req);
}

const fileId = (pack: string, key: string) => `${pack}/${key}`;

/** True once every file of the current pack is stored and checked. */
export async function isPackReady(pack = MODEL_PACK): Promise<boolean> {
  try {
    const db = await openModelStore();
    try {
      return (await request(db.transaction(PACKS).objectStore(PACKS).get(pack))) === 'ready';
    } finally {
      db.close();
    }
  } catch {
    return false;
  }
}

/** A stored file of the current pack, or null. */
export async function readPackFile(key: string, pack = MODEL_PACK): Promise<Blob | null> {
  const db = await openModelStore();
  try {
    const value = await request(db.transaction(FILES).objectStore(FILES).get(fileId(pack, key)));
    return value instanceof Blob ? value : null;
  } finally {
    db.close();
  }
}

/** Thrown when a stored model file can't be read from this device's storage. */
export class StoredModelReadError extends Error {
  constructor(key: string, cause: unknown) {
    super('File couldn’t be read.', { cause });
    console.warn(`Stored model file couldn’t be read: ${key}`, cause);
    this.name = 'StoredModelReadError';
  }
}

/**
 * A stored file's bytes, read fully into memory, or null if it isn't stored. Large values in IndexedDB live in
 * separate files on disk, and reading such a Blob later can fail (low memory, for example). Reading it right
 * away, and again on a failure, keeps that from reaching the speech engine as a bare "Failed to fetch".
 */
export async function readPackBytes(key: string, pack = MODEL_PACK): Promise<ArrayBuffer | null> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    const blob = await readPackFile(key, pack);
    if (!blob) return null;
    try {
      return await blob.arrayBuffer();
    } catch (err) {
      lastError = err;
      await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
    }
  }
  throw new StoredModelReadError(key, lastError);
}

export async function sha256Hex(data: BufferSource): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Network failures (TypeError "Failed to fetch") are retried this many times per piece, continuing with a Range request. */
const RETRIES = 4;

const isNetworkError = (err: unknown) => err instanceof TypeError;

/**
 * Fetches one piece, retrying a dropped connection and asking only for the bytes still missing (Range),
 * so a failure partway through a big file doesn't start it over. A server that ignores Range answers 200
 * with the whole piece, and the piece starts again.
 */
async function readWithProgress(url: string, onBytes: (n: number) => void, signal?: AbortSignal): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  let length = 0;
  let failures = 0;
  for (;;) {
    try {
      const headers: Record<string, string> = length > 0 ? { Range: `bytes=${length}-` } : {};
      const res = await fetch(url, { signal, cache: 'no-cache', headers });
      if (length > 0 && res.status === 200) {
        // Range ignored: start this piece over.
        for (const c of chunks) onBytes(-c.length);
        chunks.length = 0;
        length = 0;
      } else if (!(res.ok || res.status === 206) || !res.body) {
        throw new Error(`Download failed (${res.status})`);
      }
      const reader = res.body!.getReader();
      for (;;) {
        const { done: end, value } = await reader.read();
        if (end) break;
        chunks.push(value);
        length += value.length;
        onBytes(value.length);
      }
      break;
    } catch (err) {
      if (signal?.aborted || !isNetworkError(err) || ++failures > RETRIES) {
        if (isNetworkError(err)) throw new Error('The speech model download was interrupted. Check the connection and try again.', { cause: err });
        throw err;
      }
      await new Promise((r) => setTimeout(r, 500 * failures));
    }
  }
  const out = new Uint8Array(length);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

export interface DownloadProgress {
  loaded: number;
  total: number;
}

/**
 * Downloads, joins, checks and stores the current pack. Files already stored are kept. Throws on a failed
 * download or a checksum mismatch, and stores nothing from a file that didn't match.
 */
export async function downloadPack(baseUrl: string, onProgress: (p: DownloadProgress) => void, signal?: AbortSignal): Promise<void> {
  const root = `${baseUrl}models/${MODEL_PACK}/`;
  let res: Response;
  for (let attempt = 0; ; attempt++) {
    try {
      res = await fetch(`${root}manifest.json`, { signal, cache: 'no-cache' });
      break;
    } catch (err) {
      if (signal?.aborted || !isNetworkError(err) || attempt >= RETRIES) {
        if (isNetworkError(err)) throw new Error('The speech model couldn’t be downloaded. Check the connection and try again.', { cause: err });
        throw err;
      }
      await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
    }
  }
  if (!res.ok) throw new Error(`Download failed (${res.status})`);
  const manifest = (await res.json()) as PackManifest;
  if (manifest.pack !== MODEL_PACK) throw new Error('The speech model on the site changed. Reload the app and try again.');
  const total = manifest.files.reduce((n, f) => n + f.size, 0);
  let loaded = 0;
  onProgress({ loaded, total });
  const db = await openModelStore();
  try {
    for (const file of manifest.files) {
      const id = fileId(MODEL_PACK, file.key);
      const existing = await request(db.transaction(FILES).objectStore(FILES).get(id));
      if (existing instanceof Blob && existing.size === file.size) {
        loaded += file.size;
        onProgress({ loaded, total });
        continue;
      }
      const bytes = new Uint8Array(file.size);
      let at = 0;
      for (const part of file.parts) {
        const piece = await readWithProgress(`${root}${part}`, (n) => {
          loaded += n;
          onProgress({ loaded: Math.min(loaded, total), total });
        }, signal);
        if (at + piece.length > file.size) throw new Error('The download was the wrong size.');
        bytes.set(piece, at);
        at += piece.length;
      }
      if (at !== file.size || (await sha256Hex(bytes)) !== file.sha256) throw new Error('The download didn’t pass its check. Try again.');
      const tx = db.transaction(FILES, 'readwrite');
      tx.objectStore(FILES).put(new Blob([bytes]), id);
      await done(tx);
    }
    const tx = db.transaction([FILES, PACKS], 'readwrite');
    tx.objectStore(PACKS).put('ready', MODEL_PACK);
    // Delete any older pack.
    const keys = (await request(tx.objectStore(FILES).getAllKeys())) as string[];
    for (const key of keys) if (!key.startsWith(`${MODEL_PACK}/`)) tx.objectStore(FILES).delete(key);
    const packs = (await request(tx.objectStore(PACKS).getAllKeys())) as string[];
    for (const p of packs) if (p !== MODEL_PACK) tx.objectStore(PACKS).delete(p);
    await done(tx);
  } finally {
    db.close();
  }
}

/** For Reset app data: deletes the downloaded model. */
export function deleteModelStore(): Promise<void> {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.deleteDatabase(MODEL_DB);
      req.onsuccess = req.onerror = req.onblocked = () => resolve();
    } catch {
      resolve();
    }
  });
}
