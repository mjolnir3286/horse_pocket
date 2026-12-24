import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FileDown, FileUp } from 'lucide-react';
import { LIST_FILE_UNREADABLE } from '../../core/listFile.ts';
import { MAX_IMPORT_BYTES } from '../../core/backup/safety.ts';
import { downloadTextFile } from '../../web/download.ts';
import { afterShare, canShareFile, shareFile } from '../../web/shareFile.ts';
import { SaveShareChooser } from './SaveShareChooser.tsx';

export interface ListFile {
  filename: string;
  text: string;
  /** Shown by the share sheet, such as the list's name. */
  title: string;
}

/**
 * Export for a list file: the Save file / Share chooser where files can be shared, else a download.
 * If the browser refuses the share, the file is saved instead (0.31.0).
 * Since 0.33.3, lists, meals, and banks share directly with shareOrDownloadTextFile and save with
 * saveTextFile instead; this stays for older callers.
 */
export function useSaveOrShare() {
  const [prepared, setPrepared] = useState<(ListFile & { file: File; key: string }) | null>(null);
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const saveRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (prepared) window.requestAnimationFrame(() => saveRef.current?.focus());
  }, [prepared]);

  const start = (make: () => ListFile, key = '') => {
    setError(null);
    setPrepared(null);
    try {
      const next = make();
      const file = new File([next.text], next.filename, { type: 'application/json' });
      if (canShareFile(file)) setPrepared({ ...next, file, key });
      else downloadTextFile(next.filename, next.text);
    } catch {
      setError('The file couldn’t be created.');
    }
  };

  /** Draws the chooser for the export started with this `key`. */
  const chooser = (key = ''): ReactNode =>
    prepared && prepared.key === key ? (
      <SaveShareChooser
        label={`Export ${prepared.title}`}
        sharing={sharing}
        saveRef={saveRef}
        onSave={() => {
          downloadTextFile(prepared.filename, prepared.text);
          setPrepared(null);
        }}
        onShare={() => {
          setError(null);
          setSharing(true);
          void shareFile(prepared.file, prepared.title).then((result) => {
            setSharing(false);
            // A share the browser refuses still hands over the file, by saving it.
            if (result === 'failed') downloadTextFile(prepared.filename, prepared.text);
            const outcome = afterShare(result === 'failed' ? 'shared' : result);
            setError(outcome.error);
            if (outcome.close) setPrepared(null);
          });
        }}
        onCancel={() => setPrepared(null)}
      />
    ) : null;

  /** Closes the chooser and clears its error, for example when the sheet showing it closes (0.33.3). */
  const reset = () => {
    setPrepared(null);
    setError(null);
    setSharing(false);
  };

  return { start, chooser, error, reset };
}

/** An **Export** button for one list file, such as Shed's whole saved foods list (`buildCatalogFile`). */
export function ListExportButton({ getFile }: { getFile: () => ListFile }) {
  const { start, chooser, error } = useSaveOrShare();
  return (
    <>
      <button type="button" className="secondary-btn drawer-data-btn" onClick={() => start(getFile)}>
        <FileDown size={15} aria-hidden="true" />
        Export
      </button>
      {chooser()}
      {error && (
        <p className="hp-form-error" role="status">
          {error}
        </p>
      )}
    </>
  );
}

export interface ListImportResult {
  ok: boolean;
  /** A short message to show, such as a parser's error or "List imported." */
  message?: string;
}

/** An **Import** button that reads one chosen file as text and hands it to the app's parser. */
export function ListImportButton({ onText }: { onText: (text: string) => ListImportResult }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<ListImportResult | null>(null);

  const read = async (file: File) => {
    try {
      if (file.size > MAX_IMPORT_BYTES) throw new Error('too large');
      setResult(onText(await file.text()));
    } catch {
      setResult({ ok: false, message: LIST_FILE_UNREADABLE });
    }
  };

  return (
    <>
      <button
        type="button"
        className="secondary-btn drawer-data-btn"
        onClick={() => {
          setResult(null);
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
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void read(file);
        }}
      />
      <p className={result?.ok === false ? 'hp-form-error' : 'muted small'} role="status">
        {result?.message}
      </p>
    </>
  );
}
