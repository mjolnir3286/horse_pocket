import { useRef, useState } from 'react';
import { Contact, FileUp } from 'lucide-react';
import { FullScreenView } from '@hp/shared';
import { additionsSummary, parseVcf, pickedToCards, previewImport, skippedTotal, type ImportCandidate, type ImportPreview, type PickedContact, type RawCard } from '../lib/vcard';
import type { FieldDef, Person } from '../lib/people';

/** Largest .vcf file read (a phone's whole address book with photos stays well under this). */
const MAX_FILE_BYTES = 20 * 1024 * 1024;

interface ContactsManager {
  select: (properties: string[], options?: { multiple?: boolean }) => Promise<PickedContact[]>;
  getProperties?: () => Promise<string[]>;
}

/** The browser contact picker (Chrome and Edge on Android), when there is one. */
function contactPicker(): ContactsManager | null {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') return null;
  if (!('contacts' in navigator) || !('ContactsManager' in window)) return null;
  return (navigator as unknown as { contacts: ContactsManager }).contacts;
}

interface Props {
  people: readonly Person[];
  /** Tag names a contact's groups can match. */
  tagNames: readonly string[];
  /** Managed custom fields and dates, to see whether a matching person has a Workplace or Anniversary. */
  defs: { fields: readonly FieldDef[]; dateFields: readonly FieldDef[] };
  onImport: (chosen: ImportCandidate[]) => void;
  onClose: () => void;
}

/** Import contacts from a .vcf file (or the phone's contact picker), review who's offered, and pick who to bring in. */
export function ImportSheet({ people, tagNames, defs, onImport, onClose }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const picker = contactPicker();

  const show = (cards: RawCard[]) => {
    if (cards.length === 0) {
      setError('No contacts found.');
      setPreview(null);
      return;
    }
    const next = previewImport(cards, people, tagNames, defs);
    setPreview(next);
    setChosen(new Set(next.ready.map((c) => c.key)));
    setError('');
  };

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setError('File is too large.');
      return;
    }
    setBusy(true);
    try {
      show(parseVcf(await file.text()));
    } catch {
      setError("File couldn't be read.");
    } finally {
      setBusy(false);
    }
  };

  const pick = async () => {
    if (!picker) return;
    try {
      const supported = (await picker.getProperties?.()) ?? ['name', 'email', 'tel'];
      const wanted = ['name', 'email', 'tel', 'address'].filter((p) => supported.includes(p));
      const picked = await picker.select(wanted, { multiple: true });
      if (picked.length > 0) show(pickedToCards(picked));
    } catch {
      setError("Couldn't open your contacts.");
    }
  };

  const toggle = (key: string) =>
    setChosen((cur) => {
      const next = new Set(cur);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const count = chosen.size;
  const skipped = preview ? skippedTotal(preview) : 0;
  const updates = preview ? preview.ready.filter((c) => c.merge).length : 0;
  const fresh = preview ? preview.ready.length - updates : 0;
  const reasons = preview
    ? [
        preview.skipped.name && `${preview.skipped.name} without a first and last name`,
        preview.skipped.contact && `${preview.skipped.contact} with no phone, email or address`,
        preview.skipped.company && `${preview.skipped.company} businesses`,
        preview.skipped.spam && `${preview.skipped.spam} spam or junk`,
      ].filter(Boolean)
    : [];

  return (
    <FullScreenView
      open
      onClose={onClose}
      kicker="People"
      title="Import contacts"
      className="import-view"
      footer={
        <div className="hp-form-actions">
          <span className="hp-form-spacer" />
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="primary-btn"
            disabled={!preview || count === 0}
            onClick={() => preview && onImport(preview.ready.filter((c) => chosen.has(c.key)))}
          >
            Import{count > 0 ? ` ${count}` : ''}
          </button>
        </div>
      }
    >
      <div className="import-pick">
        <p className="muted small">Pick a contacts file (.vcf) exported from your phone, Google Contacts or Outlook. People with a first and last name and a phone, email or address are offered.</p>
        <div className="empty-actions">
          <button type="button" className="secondary-btn" disabled={busy} onClick={() => fileRef.current?.click()}>
            <FileUp size={16} aria-hidden="true" />
            Choose file
          </button>
          {picker && (
            <button type="button" className="secondary-btn" disabled={busy} onClick={() => void pick()}>
              <Contact size={16} aria-hidden="true" />
              Pick from phone
            </button>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".vcf,.vcard,text/vcard,text/x-vcard"
          hidden
          onChange={(e) => {
            void readFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        {error && (
          <p className="hp-form-error" role="alert">
            {error}
          </p>
        )}
      </div>

      {preview && (
        <div className="import-review">
          <p className="import-counts" role="status">
            <strong>{fresh} new</strong>
            {updates > 0 && <> · {updates} to update</>} · {skipped} skipped
            {preview.duplicates > 0 && <> · {preview.duplicates} already up to date</>}
          </p>
          {reasons.length > 0 && <p className="muted small">Skipped: {reasons.join(', ')}.</p>}
          {preview.ready.length > 0 && (
            <>
              <div className="import-tools">
                <button type="button" className="ghost-btn" onClick={() => setChosen(new Set(preview.ready.map((c) => c.key)))}>
                  Select all
                </button>
                <button type="button" className="ghost-btn" onClick={() => setChosen(new Set())}>
                  Clear
                </button>
                <span className="muted small">{count} chosen</span>
              </div>
              <ul className="import-list">
                {preview.ready.map((c) => (
                  <li key={c.key}>
                    <label className="import-row">
                      <input type="checkbox" checked={chosen.has(c.key)} onChange={() => toggle(c.key)} />
                      <span className="import-row-text">
                        <span className="link-name">
                          {c.first} {c.last}
                        </span>
                        {c.merge ? (
                          <span className="import-adds small">Update · {additionsSummary(c.merge)}</span>
                        ) : (
                          <span className="muted small">{c.phones[0]?.value ?? c.emails[0]?.value ?? c.address}</span>
                        )}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </FullScreenView>
  );
}
