/**
 * Optional password protection for a backup file, using the browser's built-in
 * Web Crypto. Nothing leaves the device. PBKDF2 (SHA-256) derives an AES-GCM key
 * from the password. The header fields are authenticated, so tampering with the
 * iteration count or format is detected.
 */
export const ENCRYPTED_BACKUP_FORMAT = 'horse-pocket-backup-encrypted';

const ENCRYPTED_VERSION = 1;
const ITERATIONS = 600_000;
const MIN_ITERATIONS = 100_000;
const MAX_ITERATIONS = 2_000_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;

interface EncryptedBackupFile {
  format: typeof ENCRYPTED_BACKUP_FORMAT;
  version: typeof ENCRYPTED_VERSION;
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  cipher: 'AES-256-GCM';
  salt: string;
  iv: string;
  ciphertext: string;
}

export type DecryptResult = { ok: true; text: string } | { ok: false; reason: 'bad-password' | 'invalid'; message: string };

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function header(iterations: number): Uint8Array<ArrayBuffer> {
  return new TextEncoder().encode(`${ENCRYPTED_BACKUP_FORMAT}:${ENCRYPTED_VERSION}:PBKDF2-SHA256:${iterations}:AES-256-GCM`);
}

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, material, { name: 'AES-GCM', length: 256 }, false, [
    'encrypt',
    'decrypt',
  ]);
}

/** Returns true if the text is a Horse Pocket encrypted backup file. */
export function isEncryptedBackup(text: string): boolean {
  try {
    const parsed: unknown = JSON.parse(text);
    return typeof parsed === 'object' && parsed !== null && (parsed as { format?: unknown }).format === ENCRYPTED_BACKUP_FORMAT;
  } catch {
    return false;
  }
}

/** Encrypts backup text. Returns the encrypted file's JSON text. */
export async function encryptBackup(plainText: string, password: string): Promise<string> {
  if (password.length === 0) throw new Error('A password is required.');
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveKey(password, salt, ITERATIONS);
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: header(ITERATIONS) },
    key,
    new TextEncoder().encode(plainText)
  );
  const file: EncryptedBackupFile = {
    format: ENCRYPTED_BACKUP_FORMAT,
    version: ENCRYPTED_VERSION,
    kdf: 'PBKDF2-SHA256',
    iterations: ITERATIONS,
    cipher: 'AES-256-GCM',
    salt: toBase64(salt),
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(cipher)),
  };
  return JSON.stringify(file, null, 2);
}

/** Decrypts an encrypted backup file. A wrong password and a damaged file are told apart. */
export async function decryptBackup(fileText: string, password: string): Promise<DecryptResult> {
  const invalid: DecryptResult = { ok: false, reason: 'invalid', message: 'That encrypted backup is damaged or not supported.' };
  let file: Partial<EncryptedBackupFile>;
  try {
    file = JSON.parse(fileText) as Partial<EncryptedBackupFile>;
  } catch {
    return invalid;
  }
  if (
    file.format !== ENCRYPTED_BACKUP_FORMAT ||
    file.version !== ENCRYPTED_VERSION ||
    file.kdf !== 'PBKDF2-SHA256' ||
    file.cipher !== 'AES-256-GCM' ||
    typeof file.iterations !== 'number' ||
    !Number.isInteger(file.iterations) ||
    file.iterations < MIN_ITERATIONS ||
    file.iterations > MAX_ITERATIONS ||
    typeof file.salt !== 'string' ||
    typeof file.iv !== 'string' ||
    typeof file.ciphertext !== 'string'
  ) {
    return invalid;
  }
  let salt: Uint8Array<ArrayBuffer>;
  let iv: Uint8Array<ArrayBuffer>;
  let ciphertext: Uint8Array<ArrayBuffer>;
  try {
    salt = fromBase64(file.salt);
    iv = fromBase64(file.iv);
    ciphertext = fromBase64(file.ciphertext);
  } catch {
    return invalid;
  }
  if (salt.length !== SALT_BYTES || iv.length !== IV_BYTES) return invalid;
  try {
    const key = await deriveKey(password, salt, file.iterations);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: header(file.iterations) }, key, ciphertext);
    return { ok: true, text: new TextDecoder().decode(plain) };
  } catch {
    return { ok: false, reason: 'bad-password', message: 'That password didn’t work, or the file was changed.' };
  }
}
