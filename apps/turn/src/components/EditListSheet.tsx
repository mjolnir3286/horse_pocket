import { useEffect, useRef, useState, type RefObject } from 'react';
import { Check, ListPlus, Pencil, Trash2, X } from 'lucide-react';
import { ModalSheet } from '@hp/shared';
import { ENTRY_MAX_LENGTH, NAME_MAX_LENGTH, cleanEntries, suggestEntries, type AppData, type SavedList } from '../lib/data';
import { MAX_ENTRIES, MIN_ENTRIES } from '../lib/spinner';

export interface EditListSheetProps {
  open: boolean;
  onClose: () => void;
  data: AppData;
  onWheelChange: (entries: string[]) => void;
  onSaveList: (name: string, entries: string[]) => string | null;
  onRenameList: (id: string, name: string) => string | null;
  onDeleteList: (id: string) => void;
  restoreFocusRef?: RefObject<HTMLElement | null>;
}

/** Edit (#158): saved lists, the entries on the wheel with suggestions, and Save list. */
export function EditListSheet(props: EditListSheetProps) {
  if (!props.open) return null;
  return <EditListBody {...props} />;
}

function EditListBody({ onClose, data, onWheelChange, onSaveList, onRenameList, onDeleteList, restoreFocusRef }: EditListSheetProps) {
  // The fields, blanks included. The wheel gets the cleaned list on every change.
  const [drafts, setDrafts] = useState<string[]>(() => (data.wheel.length < MAX_ENTRIES ? [...data.wheel, ''] : [...data.wheel]));
  const [focused, setFocused] = useState<number | null>(null);
  const [loadedName, setLoadedName] = useState('');
  const [saveName, setSaveName] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const entries = cleanEntries(drafts);
  const update = (next: string[]) => {
    setDrafts(next);
    setMessage(null);
    onWheelChange(cleanEntries(next));
  };
  const setDraft = (i: number, text: string) => update(drafts.map((d, j) => (j === i ? text : d)));
  const addField = () => {
    if (drafts.length >= MAX_ENTRIES) return;
    setDrafts([...drafts, '']);
    setFocused(drafts.length);
    window.requestAnimationFrame(() => document.getElementById(`entry-${drafts.length}`)?.focus());
  };
  const removeField = (i: number) => {
    const next = drafts.filter((_, j) => j !== i);
    update(next.length === 0 ? [''] : next);
  };
  const load = (list: SavedList) => {
    update(list.entries.length < MAX_ENTRIES ? [...list.entries, ''] : [...list.entries]);
    setLoadedName(list.name);
    setSaveName(list.name);
    setMessage(`Loaded “${list.name}”.`);
  };
  const save = () => {
    if (entries.length < MIN_ENTRIES) {
      setMessage(`Add at least ${MIN_ENTRIES} entries first.`);
      return;
    }
    const error = onSaveList(saveName || loadedName, entries);
    setMessage(error ?? `Saved “${(saveName || loadedName).trim()}”.`);
  };

  const suggestions = focused !== null ? suggestEntries(drafts[focused] ?? '', data, entries) : [];

  // Done stays off until the wheel has at least 2 entries (#246). The shared sheet's bottom button has
  // no disabled option, so it is switched here. The header X still closes the sheet.
  const marker = useRef<HTMLSpanElement>(null);
  const canFinish = entries.length >= MIN_ENTRIES;
  useEffect(() => {
    const done = marker.current?.closest('.modal-sheet')?.querySelector<HTMLButtonElement>('.sheet-actions .primary-btn');
    if (done) done.disabled = !canFinish;
  }, [canFinish]);

  return (
    <ModalSheet
      open
      onClose={onClose}
      kicker="Spinner"
      title="Edit the wheel"
      closeLabel="Close"
      closeButtonText="Done"
      className="edit-sheet"
      restoreFocusRef={restoreFocusRef}
    >
      <span ref={marker} hidden />
      <section className="edit-section" aria-labelledby="saved-lists-title">
        <h3 id="saved-lists-title" className="edit-heading">
          Saved lists
        </h3>
        {data.lists.length === 0 ? (
          <p className="muted small">No saved lists yet.</p>
        ) : (
          <ul className="saved-lists">
            {data.lists.map((list) => (
              <li key={list.id} className="saved-list">
                {renaming?.id === list.id ? (
                  <form
                    className="saved-list-rename"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const error = onRenameList(list.id, renaming.name);
                      if (error) setMessage(error);
                      else setRenaming(null);
                    }}
                  >
                    <input
                      className="text-field"
                      aria-label={`New name for ${list.name}`}
                      value={renaming.name}
                      maxLength={NAME_MAX_LENGTH}
                      autoFocus
                      onChange={(e) => setRenaming({ id: list.id, name: e.target.value })}
                    />
                    <button type="submit" className="secondary-btn icon-btn" aria-label="Save name">
                      <Check size={16} aria-hidden="true" />
                    </button>
                    <button type="button" className="secondary-btn icon-btn" aria-label="Cancel rename" onClick={() => setRenaming(null)}>
                      <X size={16} aria-hidden="true" />
                    </button>
                  </form>
                ) : deleting === list.id ? (
                  <div className="saved-list-confirm">
                    <span>Delete “{list.name}”?</span>
                    <button
                      type="button"
                      className="danger-btn"
                      onClick={() => {
                        onDeleteList(list.id);
                        setDeleting(null);
                      }}
                    >
                      Delete
                    </button>
                    <button type="button" className="secondary-btn" onClick={() => setDeleting(null)}>
                      Cancel
                    </button>
                  </div>
                ) : (
                  <>
                    <button type="button" className="saved-list-load" onClick={() => load(list)}>
                      <span className="saved-list-name">{list.name}</span>
                      <span className="muted small">{list.entries.length} entries</span>
                    </button>
                    <button
                      type="button"
                      className="secondary-btn icon-btn"
                      aria-label={`Rename ${list.name}`}
                      onClick={() => setRenaming({ id: list.id, name: list.name })}
                    >
                      <Pencil size={15} aria-hidden="true" />
                    </button>
                    <button type="button" className="secondary-btn icon-btn" aria-label={`Delete ${list.name}`} onClick={() => setDeleting(list.id)}>
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="edit-section" aria-labelledby="entries-title">
        <h3 id="entries-title" className="edit-heading">
          Entries <span className="muted small">{entries.length} of {MAX_ENTRIES}</span>
        </h3>
        <ol className="entry-fields">
          {drafts.map((text, i) => (
            <li key={i} className="entry-field">
              <div className="entry-row">
                <input
                  id={`entry-${i}`}
                  className="text-field"
                  aria-label={`Entry ${i + 1}`}
                  value={text}
                  maxLength={ENTRY_MAX_LENGTH}
                  autoComplete="off"
                  enterKeyHint="next"
                  onFocus={() => setFocused(i)}
                  onChange={(e) => setDraft(i, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter') return;
                    e.preventDefault();
                    if (i === drafts.length - 1) addField();
                    else document.getElementById(`entry-${i + 1}`)?.focus();
                  }}
                />
                <button type="button" className="secondary-btn icon-btn" aria-label={`Remove entry ${i + 1}`} onClick={() => removeField(i)}>
                  <X size={15} aria-hidden="true" />
                </button>
              </div>
              {focused === i && suggestions.length > 0 && (
                <div className="suggestions" aria-label="Suggestions">
                  {suggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      className="suggestion"
                      // Keep the field focused so the list stays open.
                      onPointerDown={(e) => e.preventDefault()}
                      onClick={() => setDraft(i, s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ol>
        {drafts.length < MAX_ENTRIES && (
          <button type="button" className="secondary-btn add-entry" onClick={addField}>
            <ListPlus size={16} aria-hidden="true" />
            Add entry
          </button>
        )}
      </section>

      <section className="edit-section" aria-labelledby="save-title">
        <h3 id="save-title" className="edit-heading">
          Save list
        </h3>
        <form
          className="save-row"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <input
            className="text-field"
            aria-label="List name"
            placeholder="List name"
            value={saveName}
            maxLength={NAME_MAX_LENGTH}
            onChange={(e) => setSaveName(e.target.value)}
          />
          <button type="submit" className="primary-btn">
            Save list
          </button>
        </form>
        <p className="muted small edit-message" aria-live="polite">
          {message ?? '\u00a0'}
        </p>
      </section>
    </ModalSheet>
  );
}
