/**
 * The "Protect with a password" choice in the Your Data menu. Plain logic with no React, so it is
 * tested on its own. The password is off by default and never stored. The encrypted file format is
 * unchanged (see crypto.ts).
 */
export interface ExportProtection {
  /** The "Protect with a password" checkbox. */
  protect: boolean;
  password: string;
  confirm: string;
}

export const NO_EXPORT_PROTECTION: ExportProtection = { protect: false, password: '', confirm: '' };

export const PASSWORD_RECOVERY_WARNING = 'There is no way to recover a forgotten password, so keep it somewhere safe.';
export const PASSWORD_EMPTY_MESSAGE = 'Enter a password, or untick “Protect with a password” to download a normal backup.';
export const PASSWORD_MISMATCH_MESSAGE = 'The two passwords don’t match. Type them again.';

/** Ticking shows the fields. Unticking clears both, so nothing typed is kept or used. */
export function setProtect(state: ExportProtection, protect: boolean): ExportProtection {
  return protect ? { ...state, protect: true } : NO_EXPORT_PROTECTION;
}

/** Which password field is at fault. */
export type PasswordField = 'password' | 'confirm';

export type ExportPasswordCheck =
  | { ok: true; password: string | null }
  | { ok: false; message: string; field: PasswordField; invalid: PasswordField[] };

/** Decides what Download does: no password (plain file), a password to encrypt with, or a plain message why not. */
export function checkExportProtection(state: ExportProtection): ExportPasswordCheck {
  if (!state.protect) return { ok: true, password: null };
  if (state.password.length === 0) return { ok: false, message: PASSWORD_EMPTY_MESSAGE, field: 'password', invalid: ['password'] };
  if (state.password !== state.confirm) {
    return { ok: false, message: PASSWORD_MISMATCH_MESSAGE, field: 'confirm', invalid: ['password', 'confirm'] };
  }
  return { ok: true, password: state.password };
}
