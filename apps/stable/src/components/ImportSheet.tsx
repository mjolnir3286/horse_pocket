import { useState } from 'react';
import { FullScreenView } from '@hp/shared';
import { additionsSummary, skippedTotal, type ImportCandidate, type ImportPreview } from '../lib/vcard';

interface Props {
  /** Contacts read from a .vcf file or the phone, ready to review. */
  preview: ImportPreview;
  onImport: (chosen: ImportCandidate[]) => void;
  onClose: () => void;
}

/** Review who's offered from a contact import, pick who to bring in, and confirm. */
export function ImportSheet({ preview, onImport, onClose }: Props) {
  const [chosen, setChosen] = useState<Set<string>>(() => new Set(preview.ready.map((c) => c.key)));

  const toggle = (key: string) =>
    setChosen((cur) => {
      const next = new Set(cur);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const count = chosen.size;
  const skipped = skippedTotal(preview);
  const updates = preview.ready.filter((c) => c.merge).length;
  const fresh = preview.ready.length - updates;
  const reasons = [preview.skipped.name && `${preview.skipped.name} without a name`].filter(Boolean);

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
            disabled={count === 0}
            onClick={() => onImport(preview.ready.filter((c) => chosen.has(c.key)))}
          >
            Import{count > 0 ? ` ${count}` : ''}
          </button>
        </div>
      }
    >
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
                        {[c.role, c.first, c.last].filter(Boolean).join(' ')}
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
    </FullScreenView>
  );
}
