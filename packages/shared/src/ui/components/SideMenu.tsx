import { useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type ReactNode, type RefObject } from 'react';
import { ChevronLeft, CircleHelp, Download, FileDown, FileUp, Info, RotateCcw, Share2, X } from 'lucide-react';
import { backupFilename, buildBackup, readBackup, type ReadBackupResult } from '../../core/backup/format.ts';
import { decryptBackup, encryptBackup, isEncryptedBackup } from '../../core/backup/crypto.ts';
import {
  NO_EXPORT_PROTECTION,
  PASSWORD_RECOVERY_WARNING,
  setProtect,
  type PasswordField,
  type ExportProtection,
} from '../../core/backup/exportProtection.ts';
import { resetAppData, type ResetPlan } from '../../core/reset.ts';
import { formatStorageSize, isStorageNearlyFull } from '../../core/saveStatus.ts';
import { estimateStorage, type AppDatabase, type StorageEstimate } from '../../core/appDatabase.ts';
import { downloadTextFile, readBackupFile } from '../../web/download.ts';
import {
  afterShare,
  canShareFile,
  exportStep,
  shareFile,
  showSharePasswordNote,
  SHARE_UNPROTECTED_NOTE,
} from '../../web/shareFile.ts';
import { useFocusTrap } from '../hooks/useFocusTrap.ts';

/** A backup file ready to save or share, waiting in the Export chooser. */
interface PreparedExport {
  file: File;
  text: string;
  filename: string;
  encrypted: boolean;
  /** Where Export was tapped, so the chooser opens right under that button. */
  from: 'data' | 'reset';
}

export const DEFAULT_DATA_NOTE =
  'Data you enter while using this app is saved on your device only. Clearing browser data erases it. Export a backup to keep or share your data between devices.';

type ExportPasswordProblem = { message: string; invalid: PasswordField[] };

/** Backups bigger than this show their size, because an older copy of an app may refuse to import them. */
const LARGE_BACKUP_CHARS = 5 * 1024 * 1024;

export interface PendingImport {
  /** What will be replaced, in plain words. Shown before the person confirms. */
  summary: string;
  apply: () => void;
}

export type ValidBackup = Extract<ReadBackupResult, { ok: true }>;

export interface SideMenuProps {
  id: string;
  open: boolean;
  onClose: () => void;
  restoreFocusRef: RefObject<HTMLElement | null>;
  appId: string;
  appName: string;
  /** The app's database. The menu reads how much of it is used. */
  database: AppDatabase;
  /** The app's logo, shown beside the name. */
  brand?: ReactNode;
  portalName: string;
  portalUrl: string;
  onOpenHelp: () => void;
  onOpenAbout: () => void;
  onInstall: () => void;
  installed: boolean;
  /**
   * Name in the menu's Install entry ("Install <installName>"). Defaults to `appName`.
   * Pass the full name, for example "Couch from Horse Pocket" (#160).
   * The menu title, storage line and reset text keep using `appName`.
   */
  installName?: string;
  /** Extra entries after About, for example `<AchievementsMenuEntry>`. */
  extraItems?: ReactNode;
  /** Short note under the "Data" heading: what is saved here. */
  dataNote?: ReactNode;
  /** Sentence in the reset box listing what will be erased. */
  resetDescription: ReactNode;
  resetPlan: ResetPlan;
  /** Called when exporting. Returns the app's data and the app's own data version. */
  exportData: () => { version: number; data: unknown };
  /**
   * Called with a backup that passed the shared checks (size, JSON, unsafe keys, right app).
   * Rebuild the data from known fields only. Return `{ ok: false }` for a version or shape the app can't use.
   */
  prepareImport: (backup: ValidBackup) => { ok: true; pending: PendingImport } | { ok: false; error: string };
}

export function SideMenu({
  id,
  open,
  onClose,
  restoreFocusRef,
  appId,
  appName,
  database,
  brand,
  portalName,
  portalUrl,
  onOpenHelp,
  onOpenAbout,
  onInstall,
  installed,
  installName,
  extraItems,
  dataNote = DEFAULT_DATA_NOTE,
  resetDescription,
  resetPlan,
  exportData,
  prepareImport,
}: SideMenuProps) {
  const titleId = useId();
  const dataHeadingId = useId();
  const passwordId = useId();
  const protectId = useId();
  const protectNoteId = useId();
  const passwordErrorId = useId();
  const resetTitleId = useId();
  const resetDescId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const importRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const resetRef = useRef<HTMLButtonElement>(null);
  const resetCancelRef = useRef<HTMLButtonElement>(null);
  const unlockRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<PendingImport | null>(null);
  const [lockedText, setLockedText] = useState<string | null>(null);
  const [unlockPassword, setUnlockPassword] = useState('');
  const [protection, setProtection] = useState<ExportProtection>(NO_EXPORT_PROTECTION);
  const [passwordError, setPasswordError] = useState<ExportPasswordProblem | null>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmPasswordRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preparedExport, setPreparedExport] = useState<PreparedExport | null>(null);
  const [sharing, setSharing] = useState(false);
  const exportRef = useRef<HTMLButtonElement>(null);
  const resetExportRef = useRef<HTMLButtonElement>(null);
  const saveExportRef = useRef<HTMLButtonElement>(null);
  const [estimate, setEstimate] = useState<StorageEstimate | null>(null);
  const appBytes = useMemo(() => (open ? database.approxChars() : 0), [open, database]);

  useEffect(() => {
    if (!open) return;
    let current = true;
    void estimateStorage().then((result) => {
      if (current) setEstimate(result);
    });
    return () => {
      current = false;
    };
  }, [open]);

  useFocusTrap(open, panelRef, onClose, closeRef, restoreFocusRef);

  useEffect(() => {
    if (!open) {
      setConfirmReset(false);
      setPending(null);
      setLockedText(null);
      setUnlockPassword('');
      setProtection(NO_EXPORT_PROTECTION);
      setPasswordError(null);
      setError(null);
      setStatus(null);
      setPreparedExport(null);
    }
  }, [open]);

  useEffect(() => {
    if (preparedExport) window.requestAnimationFrame(() => saveExportRef.current?.focus());
  }, [preparedExport]);

  useEffect(() => {
    if (pending) window.requestAnimationFrame(() => confirmRef.current?.focus());
  }, [pending]);

  useEffect(() => {
    if (lockedText) window.requestAnimationFrame(() => unlockRef.current?.focus());
  }, [lockedText]);

  useEffect(() => {
    if (confirmReset) window.requestAnimationFrame(() => resetCancelRef.current?.focus());
  }, [confirmReset]);

  const clearMessages = () => {
    setError(null);
    setStatus(null);
    setPasswordError(null);
  };

  const exportNow = async (from: PreparedExport['from'] = 'data') => {
    clearMessages();
    setPending(null);
    setLockedText(null);
    setPreparedExport(null);
    const check = exportStep(protection, false);
    if (check.step === 'blocked') {
      setPasswordError({ message: check.message, invalid: check.invalid });
      (check.field === 'password' ? passwordRef : confirmPasswordRef).current?.focus();
      return;
    }
    setBusy(true);
    try {
      const { version, data } = exportData();
      let text = JSON.stringify(buildBackup(appId, version, data), null, 2);
      const encrypted = check.password !== null;
      if (check.password !== null) text = await encryptBackup(text, check.password);
      const filename = backupFilename(appId, new Date(), encrypted);
      const file = new File([text], filename, { type: 'application/json' });
      if (exportStep(protection, canShareFile(file)).step === 'choose') {
        setPreparedExport({ file, text, filename, encrypted, from });
        return;
      }
      downloadTextFile(filename, text);
      setStatus(downloadedMessage(text, encrypted));
    } catch {
      setError('The backup could not be created.');
    } finally {
      setBusy(false);
    }
  };

  const downloadedMessage = (text: string, encrypted: boolean) => {
    const size = text.length > LARGE_BACKUP_CHARS ? ` (${formatStorageSize(text.length)})` : '';
    return encrypted ? `Password-protected backup downloaded${size}.` : `Backup downloaded${size}. It has your personal data, so keep it somewhere private.`;
  };

  const focusExportButton = (from: PreparedExport['from']) => {
    window.requestAnimationFrame(() => (from === 'reset' ? resetExportRef : exportRef).current?.focus());
  };

  const closeExportChooser = () => {
    if (!preparedExport) return;
    const { from } = preparedExport;
    setPreparedExport(null);
    focusExportButton(from);
  };

  const savePreparedExport = () => {
    if (!preparedExport) return;
    downloadTextFile(preparedExport.filename, preparedExport.text);
    clearMessages();
    setStatus(downloadedMessage(preparedExport.text, preparedExport.encrypted));
    closeExportChooser();
  };

  const sharePreparedExport = async () => {
    if (!preparedExport) return;
    const current = preparedExport;
    clearMessages();
    setSharing(true);
    const outcome = afterShare(await shareFile(current.file, `${appName} backup`));
    setSharing(false);
    if (outcome.error) {
      setError(outcome.error);
      return;
    }
    if (outcome.close) {
      setPreparedExport(null);
      focusExportButton(current.from);
    }
  };

  const exportChooser = (from: PreparedExport['from']) =>
    preparedExport && preparedExport.from === from ? (
      <div className="drawer-confirm-box" role="group" aria-label="Export backup">
        {showSharePasswordNote(preparedExport.encrypted) && <p className="drawer-data-note">{SHARE_UNPROTECTED_NOTE}</p>}
        <div className="drawer-data-actions">
          <button ref={saveExportRef} type="button" className="secondary-btn drawer-data-btn" disabled={sharing} onClick={savePreparedExport}>
            <FileDown size={15} aria-hidden="true" />
            Save file
          </button>
          <button type="button" className="secondary-btn drawer-data-btn" disabled={sharing} onClick={() => void sharePreparedExport()}>
            <Share2 size={15} aria-hidden="true" />
            Share
          </button>
        </div>
        <button type="button" className="secondary-btn drawer-data-btn" disabled={sharing} onClick={closeExportChooser}>
          Cancel
        </button>
      </div>
    ) : null;

  const checkText = (text: string) => {
    const result = readBackup(text, appId, appName);
    if (!result.ok) {
      setPending(null);
      setError(result.message);
      return;
    }
    const prepared = prepareImport(result);
    if (prepared.ok) setPending(prepared.pending);
    else {
      setPending(null);
      setError(prepared.error);
    }
  };

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    clearMessages();
    setLockedText(null);
    const read = await readBackupFile(file);
    if (!read.ok) {
      setPending(null);
      setError(read.message);
      return;
    }
    if (isEncryptedBackup(read.text)) {
      setPending(null);
      setUnlockPassword('');
      setLockedText(read.text);
      return;
    }
    checkText(read.text);
  };

  const unlock = async () => {
    if (!lockedText) return;
    clearMessages();
    setBusy(true);
    const result = await decryptBackup(lockedText, unlockPassword);
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setLockedText(null);
    setUnlockPassword('');
    checkText(result.text);
  };

  if (!open) return null;

  return (
    <div className="drawer-backdrop" onClick={onClose} role="presentation">
      <div
        id={id}
        ref={panelRef}
        className="drawer-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-header">
          <div className="brand-identity">
            {brand}
            <h2 id={titleId} className="drawer-title">
              {appName}
            </h2>
          </div>
          <button ref={closeRef} type="button" className="secondary-btn icon-btn" aria-label="Close menu" onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="drawer-body">
          <div className="drawer-section">
            <a href={portalUrl} className="drawer-item drawer-portal-link" aria-label={`Back to ${portalName}`}>
              <ChevronLeft size={17} aria-hidden="true" />
              <span>{portalName}</span>
            </a>
            <button
              type="button"
              className="drawer-item"
              onClick={() => {
                onClose();
                onOpenHelp();
              }}
            >
              <CircleHelp size={17} aria-hidden="true" />
              <span>Help</span>
            </button>
            <button
              type="button"
              className="drawer-item"
              onClick={() => {
                onClose();
                onOpenAbout();
              }}
            >
              <Info size={17} aria-hidden="true" />
              <span>About</span>
            </button>
            {extraItems}
            {!installed && (
              <button
                type="button"
                className="drawer-item"
                onClick={() => {
                  onClose();
                  onInstall();
                }}
              >
                <Download size={17} aria-hidden="true" />
                <span>Install {installName ?? appName}</span>
              </button>
            )}
          </div>

          <section className="drawer-data-section" aria-labelledby={dataHeadingId}>
            <h3 id={dataHeadingId} className="drawer-section-heading">
              Data
            </h3>
            <p className="drawer-data-note">{dataNote}</p>
            <p className="drawer-data-note">
              This app uses approximately {formatStorageSize(appBytes)}.
              {estimate && isStorageNearlyFull(estimate) && (
                <span className="text-danger"> Storage is nearly full. Export a backup soon.</span>
              )}
            </p>
            <label className="drawer-protect" htmlFor={protectId}>
              <input
                id={protectId}
                type="checkbox"
                checked={protection.protect}
                aria-describedby={protection.protect ? protectNoteId : undefined}
                onChange={(e) => {
                  setProtection((current) => setProtect(current, e.target.checked));
                  setPasswordError(null);
                  setPreparedExport(null);
                }}
              />
              <span>Protect with a password</span>
            </label>
            {protection.protect && (
              <div className="drawer-protect-fields">
                <p id={protectNoteId} className="drawer-data-note">
                  {PASSWORD_RECOVERY_WARNING}
                </p>
                <label className="drawer-data-note" htmlFor={passwordId}>
                  Password
                </label>
                <input
                  id={passwordId}
                  ref={passwordRef}
                  type="password"
                  className="drawer-password"
                  autoComplete="new-password"
                  value={protection.password}
                  aria-invalid={passwordError?.invalid.includes('password') || undefined}
                  aria-describedby={passwordError ? passwordErrorId : undefined}
                  onChange={(e) => {
                    setProtection({ ...protection, password: e.target.value });
                    setPasswordError(null);
                    setPreparedExport(null);
                  }}
                />
                <label className="drawer-data-note" htmlFor={`${passwordId}-confirm`}>
                  Confirm password
                </label>
                <input
                  id={`${passwordId}-confirm`}
                  ref={confirmPasswordRef}
                  type="password"
                  className="drawer-password"
                  autoComplete="new-password"
                  value={protection.confirm}
                  aria-invalid={passwordError?.invalid.includes('confirm') || undefined}
                  aria-describedby={passwordError ? passwordErrorId : undefined}
                  onChange={(e) => {
                    setProtection({ ...protection, confirm: e.target.value });
                    setPasswordError(null);
                    setPreparedExport(null);
                  }}
                />
                {passwordError && (
                  <p id={passwordErrorId} className="drawer-protect-error" role="status">
                    {passwordError.message}
                  </p>
                )}
              </div>
            )}
            <div className="drawer-data-actions">
              <button ref={exportRef} type="button" className="secondary-btn drawer-data-btn" disabled={busy} onClick={() => void exportNow()}>
                <FileDown size={15} aria-hidden="true" />
                Export
              </button>
              <button
                ref={importRef}
                type="button"
                className="secondary-btn drawer-data-btn"
                disabled={busy}
                onClick={() => {
                  setPreparedExport(null);
                  fileRef.current?.click();
                }}
              >
                <FileUp size={15} aria-hidden="true" />
                Import
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="visually-hidden"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(e) => void onFile(e)}
              />
            </div>
            {exportChooser('data')}
            {lockedText && (
              <form
                className="drawer-confirm-box"
                onSubmit={(e) => {
                  e.preventDefault();
                  void unlock();
                }}
              >
                <label className="drawer-data-note" htmlFor={`${passwordId}-unlock`}>
                  This backup is password-protected. Enter its password.
                </label>
                <input
                  id={`${passwordId}-unlock`}
                  ref={unlockRef}
                  type="password"
                  className="drawer-password"
                  autoComplete="current-password"
                  value={unlockPassword}
                  onChange={(e) => setUnlockPassword(e.target.value)}
                />
                <div className="drawer-data-actions">
                  <button type="button" className="secondary-btn drawer-data-btn" onClick={() => setLockedText(null)}>
                    Cancel
                  </button>
                  <button type="submit" className="primary-btn drawer-data-btn" disabled={busy || unlockPassword.length === 0}>
                    Unlock
                  </button>
                </div>
              </form>
            )}
            {pending && (
              <div className="drawer-confirm-box" role="alertdialog" aria-label="Confirm import">
                <p className="drawer-data-note">{pending.summary}</p>
                <div className="drawer-data-actions">
                  <button
                    type="button"
                    className="secondary-btn drawer-data-btn"
                    onClick={() => {
                      setPending(null);
                      window.requestAnimationFrame(() => importRef.current?.focus());
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    ref={confirmRef}
                    type="button"
                    className="primary-btn drawer-data-btn"
                    onClick={() => {
                      pending.apply();
                      setPending(null);
                      setStatus('Backup imported.');
                      window.requestAnimationFrame(() => importRef.current?.focus());
                    }}
                  >
                    Replace data
                  </button>
                </div>
              </div>
            )}
            <button
              ref={resetRef}
              type="button"
              className="drawer-item drawer-reset-item"
              aria-expanded={confirmReset}
              onClick={() => {
                setPending(null);
                setLockedText(null);
                clearMessages();
                setConfirmReset(true);
                setPreparedExport(null);
              }}
            >
              <RotateCcw size={17} aria-hidden="true" />
              <span>Reset app data</span>
            </button>
            {confirmReset && (
              <div className="drawer-confirm-box drawer-reset-box" role="alertdialog" aria-labelledby={resetTitleId} aria-describedby={resetDescId}>
                <p id={resetTitleId} className="drawer-confirm-title">
                  Reset {appName}?
                </p>
                <p id={resetDescId} className="drawer-data-note">
                  {resetDescription} It also asks you to agree to the terms again. It can’t be undone, so export a backup first. Other Horse Pocket
                  apps aren’t affected.
                </p>
                <button
                  ref={resetExportRef}
                  type="button"
                  className="secondary-btn drawer-data-btn"
                  disabled={busy}
                  onClick={() => void exportNow('reset')}
                >
                  <FileDown size={15} aria-hidden="true" />
                  Export backup first
                </button>
                {exportChooser('reset')}
                <div className="drawer-data-actions">
                  <button
                    type="button"
                    className="danger-btn drawer-data-btn"
                    disabled={resetting}
                    onClick={async () => {
                      setResetting(true);
                      await resetAppData(resetPlan);
                    }}
                  >
                    {resetting ? 'Resetting…' : 'Reset'}
                  </button>
                  <button
                    ref={resetCancelRef}
                    type="button"
                    className="secondary-btn drawer-data-btn"
                    disabled={resetting}
                    onClick={() => {
                      setConfirmReset(false);
                      window.requestAnimationFrame(() => resetRef.current?.focus());
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
            <p className="drawer-data-status" role="status" aria-live="polite">
              {error ? <span className="text-danger">{error}</span> : status}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
