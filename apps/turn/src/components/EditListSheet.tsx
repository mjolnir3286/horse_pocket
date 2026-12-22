import { useState, type RefObject } from 'react';
import { Eraser, ListPlus, Save } from 'lucide-react';
import { FullScreenView, TrashDeleteButton, type ToastOptions } from '@hp/shared';
import { ENTRY_MAX_LENGTH, NAME_MAX_LENGTH, cleanEntries, suggestEntries, type AppData, type SavedList } from '../lib/data';
import { MAX_ENTRIES, MIN_ENTRIES } from '../lib/spinner';

type ShowToast = (message: string, options?: ToastOptions) => void;

export interface EditListSheetProps {
  open: boolean;
  onClose: () => void;
  data: AppData;
  onWheelChange: (entries: string[]) => void;
  onSaveList: (name: string, entries: string[]) => string | null;
  onRenameList: (id: string, name: string) => string | null;
  onDeleteList: (id: string) => void;
  /** Called after a saved list is deleted, so the app can offer Undo. */
  onDeletedList?: (id: string) => void;
  /** The app's toast, used for the Undo toast on Clear entries. */
  showToast?: ShowToast;
  restoreFocusRef?: RefObject<HTMLElement | null>;
}

/** Edit (#158): a full-screen view (#404) with a Saved lists dropdown, a list name, the entries on the wheel, and a pinned bottom bar. */
export function EditListSheet(props: EditListSheetProps) {
  if (!props.open) return null;
  return <EditListBody {...props} />;
}

function EditListBody({ onClose, data, onWheelChange, onSaveList, onRenameList, onDeleteList, onDeletedList, showToast, restoreFocusRef }: EditListSheetProps) {
  // The fields, blanks included. The wheel gets the cleaned list on every change.
  const [drafts, setDrafts] = useState<string[]>(() => (data.wheel.length < MAX_ENTRIES ? [...data.wheel, ''] : [...data.wheel]));
  const [focused, setFocused] = useState<number | null>(null);
  // The saved list picked in the dropdown, if any. Delete removes it.
  const [selectedId, setSelectedId] = useState('');
  const [saveName, setSaveName] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  const entries = cleanEntries(drafts);
  const selected = data.lists.find((list) => list.id === selectedId) ?? null;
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
    window.requestAnimationFrame(() => document.getElementById('entry-' + drafts.length)?.focus());
  };
  const removeField = (i: number) => {
    const next = drafts.filter((_, j) => j !== i);
    update(next.length === 0 ? [''] : next);
  };
  /** Picking a saved list fills the list name and the entries. */
  const pick = (id: string) => {
    setSelectedId(id);
    const list = data.lists.find((l) => l.id === id);
    if (!list) return;
    load(list);
  };
  const load = (list: SavedList) => {
    update(list.entries.length < MAX_ENTRIES ? [...list.entries, ''] : [...list.entries]);
    setSaveName(list.name);
    setMessage('Loaded “' + list.name + '”.');
  };
  const save = () => {
    if (entries.length < MIN_ENTRIES) {
      setMessage('Add at least ' + MIN_ENTRIES + ' entries first.');
      return;
    }
    const name = saveName || selected?.name || '';
    // A picked list whose name changed is renamed, so editing the name doesn't leave a duplicate behind.
    if (selected && name.trim() && name.trim() !== selected.name) {
      const error = onRenameList(selected.id, name);
      if (error) {
        setMessage(error);
        return;
      }
    }
    const error = onSaveList(name, entries);
    setMessage(error ?? 'Saved “' + name.trim() + '”.');
  };
  const deleteSelected = () => {
    if (!selected) return;
    onDeleteList(selected.id);
    setSelectedId('');
    setMessage(null);
    onDeletedList?.(selected.id);
  };
  const clearEntries = () => {
    const before = { drafts, wheel: data.wheel };
    update(['']);
    setFocused(null);
    // The shared toast sits above full-screen views, so the app's toast shows over this one.
    showToast?.('Cleared entries.', {
        action: {
          label: 'Undo',
          onAction: () => {
            setDrafts(before.drafts);
            onWheelChange(before.wheel);
          },
        },
      });
  };

  const suggestions = focused !== null ? suggestEntries(drafts[focused] ?? '', data, entries) : [];

  // Done stays off until the wheel has at least 2 entries (#246).
  const canFinish = entries.length >= MIN_ENTRIES;
  const canSave = entries.length >= MIN_ENTRIES && (saveName.trim() !== '' || selected !== null);

  return (
    <FullScreenView
      open
      onClose={onClose}
      kicker="Spinner"
      title="Edit the wheel"
      className="edit-view"
      restoreFocusRef={restoreFocusRef}
      footer={
        <div className="hp-form-actions edit-footer">
          <button
            type="button"
            className="secondary-btn icon-btn"
            aria-label="Save list"
            title="Save list"
            disabled={!canSave}
            onClick={save}
          >
            <Save size={18} aria-hidden="true" />
          </button>
          <TrashDeleteButton
            label={selected ? 'Delete ' + selected.name : 'Delete saved list'}
            disabled={!selected}
            onClick={deleteSelected}
          />
          <button
            type="button"
            className="secondary-btn icon-btn"
            aria-label="Clear entries"
            title="Clear entries"
            disabled={entries.length === 0 && drafts.every((d) => d === '')}
            onClick={clearEntries}
          >
            <Eraser size={18} aria-hidden="true" />
          </button>
          <span className="hp-form-spacer" />
          <button type="button" className="primary-btn" disabled={!canFinish} onClick={onClose}>
            Done
          </button>
        </div>
      }
    >
      <section className="edit-section" aria-label="Saved lists">
        <select
          className="text-field saved-lists-select"
          aria-label="Saved lists"
          value={selected ? selected.id : ''}
          disabled={data.lists.length === 0}
          onChange={(e) => pick(e.target.value)}
        >
          <option value="">{data.lists.length === 0 ? 'No saved lists yet' : 'Saved lists'}</option>
          {data.lists.map((list) => (
            <option key={list.id} value={list.id}>
              {list.name} ({list.entries.length})
            </option>
          ))}
        </select>
        <input
          className="text-field"
          aria-label="List name"
          placeholder="List name"
          value={saveName}
          maxLength={NAME_MAX_LENGTH}
          onChange={(e) => {
            setSaveName(e.target.value);
            setMessage(null);
          }}
        />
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
                  id={'entry-' + i}
                  className="text-field"
                  aria-label={'Entry ' + (i + 1)}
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
                    else document.getElementById('entry-' + (i + 1))?.focus();
                  }}
                />
                <TrashDeleteButton label={'Remove entry ' + (i + 1)} onClick={() => removeField(i)} />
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
        <p className="muted small edit-message" aria-live="polite">
          {message ?? '\u00a0'}
        </p>
      </section>
    </FullScreenView>
  );
}
