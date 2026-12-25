import { FilePlus2, Save, Trash2 } from 'lucide-react';
import { ActionMenu, newId } from '@hp/shared';
import { cleanCode, codeError, SAVED_MAX } from '../lib/data';
import type { ShowToast } from './types';

interface Saved {
  id: string;
  name: string;
  code: string;
}

/** The compact saved row: a list, a code box that fills the form on an exact match, and save and ⋯ buttons. */
export function SavedPicker<T extends Saved>(props: {
  /** Singular, lowercase: "site", "satellite", "setup". */
  noun: string;
  items: readonly T[];
  selectedId: string;
  onApply: (item: T) => void;
  /** Leave out to make a pick-only row. */
  save?: {
    /** The form as an item without an id, or an error to show. */
    draft: () => Omit<T, 'id'> | string;
    onSaved: (items: T[], saved: T) => void;
    onDeleted: (item: T) => void;
  };
  showToast: ShowToast;
}) {
  const { noun, items, selectedId, save, showToast } = props;
  const selected = items.find((i) => i.id === selectedId) ?? null;
  const Noun = noun[0].toUpperCase() + noun.slice(1);

  const store = (asNew: boolean) => {
    if (!save) return;
    const draft = save.draft();
    if (typeof draft === 'string') return showToast(draft);
    const id = !asNew && selected ? selected.id : newId();
    if (!draft.name.trim()) return showToast(`Name the ${noun} first.`);
    const error = codeError(draft.code, id, items);
    if (error) return showToast(error);
    const exists = items.some((i) => i.id === id);
    if (!exists && items.length >= SAVED_MAX) return showToast('Saved list is full.');
    const item = { ...draft, name: draft.name.trim(), id } as T;
    save.onSaved(exists ? items.map((i) => (i.id === id ? item : i)) : [...items, item], item);
    showToast(`Saved ${noun}.`);
  };

  return (
    <div className="saved-row">
      <select
        className="hp-input saved-select"
        aria-label={`Saved ${noun}s`}
        value={selected ? selected.id : ''}
        onChange={(e) => {
          const item = items.find((i) => i.id === e.target.value);
          if (item) props.onApply(item);
        }}
      >
        <option value="">{items.length ? `Saved ${noun}s` : `No saved ${noun}s`}</option>
        {items.map((i) => (
          <option key={i.id} value={i.id}>
            {i.code ? `${i.code} · ${i.name}` : i.name}
          </option>
        ))}
      </select>
      <input
        key={selectedId}
        className="hp-input saved-code"
        aria-label={`Fill ${noun} by code`}
        placeholder="Code"
        autoCapitalize="characters"
        autoComplete="off"
        maxLength={5}
        defaultValue={selected?.code ?? ''}
        onChange={(e) => {
          const code = cleanCode(e.target.value);
          e.target.value = code;
          const item = code.length >= 3 ? items.find((i) => i.code === code) : undefined;
          // Wait for the fifth letter when a longer code starts the same way.
          if (item && !items.some((i) => i.code !== code && i.code.startsWith(code))) props.onApply(item);
        }}
        onBlur={(e) => {
          const item = items.find((i) => i.code && i.code === e.target.value);
          if (item && item.id !== selectedId) props.onApply(item);
        }}
      />
      {save && (
        <button
          type="button"
          className="secondary-btn icon-btn"
          aria-label={selected ? `Update ${noun}` : `Save ${noun}`}
          title={selected ? `Update ${noun}` : `Save ${noun}`}
          onClick={() => store(false)}
        >
          <Save size={17} aria-hidden="true" />
        </button>
      )}
      {save && selected && (
        <ActionMenu
          label={`${Noun} options`}
          items={[
            { label: 'Save as new', icon: FilePlus2, onSelect: () => store(true) },
            { label: 'Delete', icon: Trash2, danger: true, onSelect: () => save.onDeleted(selected) },
          ]}
        />
      )}
    </div>
  );
}
