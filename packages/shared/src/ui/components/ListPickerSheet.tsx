import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Plus } from 'lucide-react';
import { cleanListName, findListByName, MAX_LIST_NAME, type NamedList } from '../../core/namedLists.ts';
import { FullScreenView } from './FullScreenView.tsx';

export interface ListCategory {
  value: string;
  label: string;
}

export interface ListPickerSheetProps {
  open: boolean;
  /** Cancel, the X, Escape, a backdrop tap, and Back. */
  onClose: () => void;
  /** Called with the checked list ids. Close the sheet and leave selection mode here. */
  onDone: (listIds: string[]) => void;
  lists: readonly NamedList[];
  /** Creates an empty list and returns its id (`createList`), or `null` if it couldn't. */
  onCreate: (name: string, category?: string) => string | null;
  /** Groups the lists (such as meals by time of day) and adds a group choice to the new row. */
  categories?: readonly ListCategory[];
  /** Defaults to "Add to list". */
  title?: string;
  kicker?: ReactNode;
  /** Singular name, such as "list" or "meal". */
  listNoun?: string;
  restoreFocusRef?: RefObject<HTMLElement | null>;
  /** Adds a first choice for everything, such as "Watchlist", returned as `allOptionId` (0.31.0). */
  allOptionLabel?: string;
  /** Id returned for the `allOptionLabel` choice. Defaults to `ALL_OPTION` ("__all__"). */
  allOptionId?: string;
  /** Hides the new-list row, for "Remove from…" (0.31.0). */
  hideNewList?: boolean;
}

/** The id `ListPickerSheet` returns for its `allOptionLabel` choice. Never a list id. */
export const ALL_OPTION = '__all__';

/**
 * Full-screen list of lists with checkboxes, a new-list row, and pinned Cancel / Done (0.30.0, #444).
 * Since 0.31.0 it uses FullScreenView with the pinned back arrow and Cancel / Done in a pinned bottom bar.
 */
export function ListPickerSheet({ open, onClose, title = 'Add to list', kicker = 'Lists', restoreFocusRef, ...body }: ListPickerSheetProps) {
  const doneRef = useRef<() => void>(() => {});
  return (
    <FullScreenView
      open={open}
      onClose={onClose}
      kicker={kicker}
      title={title}
      restoreFocusRef={restoreFocusRef}
      className="hp-list-picker"
      footer={
        <div className="hp-form-actions">
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="primary-btn" onClick={() => doneRef.current()}>
            Done
          </button>
        </div>
      }
    >
      {/* Mounted only while open, so the checks start empty each time. */}
      <PickerBody {...body} doneRef={doneRef} />
    </FullScreenView>
  );
}

function PickerBody({
  lists,
  onCreate,
  onDone,
  categories,
  listNoun = 'list',
  allOptionLabel,
  allOptionId = ALL_OPTION,
  hideNewList = false,
  doneRef,
}: Pick<
  ListPickerSheetProps,
  'lists' | 'onCreate' | 'onDone' | 'categories' | 'listNoun' | 'allOptionLabel' | 'allOptionId' | 'hideNewList'
> & { doneRef: RefObject<() => void> }) {
  const [checked, setChecked] = useState<ReadonlySet<string>>(() => new Set());
  const [name, setName] = useState('');
  const [category, setCategory] = useState(categories?.[0]?.value);
  const clean = cleanListName(name);
  const clash = clean ? findListByName(lists, clean, category) : undefined;

  const add = () => {
    if (!clean || clash) return;
    const id = onCreate(clean, category);
    if (!id) return;
    setChecked((current) => new Set(current).add(id));
    setName('');
  };
  // The pinned Done button in the footer reads the latest checks through this ref.
  useEffect(() => {
    doneRef.current = () =>
      onDone([
        ...(allOptionLabel && checked.has(allOptionId) ? [allOptionId] : []),
        ...lists.filter((list) => checked.has(list.id)).map((list) => list.id),
      ]);
  });

  const set = (id: string, on: boolean) =>
    setChecked((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const rows = (group: readonly NamedList[]) => (
    <ul className="hp-list-picker-list">
      {group.map((list) => (
        <li key={list.id}>
          <label className="hp-list-picker-row">
            <input type="checkbox" checked={checked.has(list.id)} onChange={(e) => set(list.id, e.target.checked)} />
            <span className="hp-list-picker-name">{list.name}</span>
            <span className="muted small">{list.itemIds.length}</span>
          </label>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      {!hideNewList && (
        <div className="hp-item-manager-add">
          <div className="hp-item-manager-line">
            <input
              className="hp-input"
              value={name}
              maxLength={MAX_LIST_NAME}
              placeholder={`New ${listNoun}`}
            aria-label={`New ${listNoun}`}
            autoComplete="off"
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                add();
              }
            }}
          />
          {categories && (
            <select className="hp-input hp-list-picker-category" aria-label={`Group of the new ${listNoun}`} value={category} onChange={(e) => setCategory(e.target.value)}>
              {categories.map((entry) => (
                <option key={entry.value} value={entry.value}>
                  {entry.label}
                </option>
              ))}
            </select>
          )}
          <button type="button" className="secondary-btn hp-item-manager-add-btn" onClick={add} disabled={!clean || !!clash}>
            <Plus size={16} aria-hidden="true" /> New {listNoun}
          </button>
        </div>
          {clash && <p className="hp-form-error">{`There’s already a ${listNoun} with that name.`}</p>}
        </div>
      )}
      {allOptionLabel && (
        <ul className="hp-list-picker-list">
          <li>
            <label className="hp-list-picker-row">
              <input type="checkbox" checked={checked.has(allOptionId)} onChange={(e) => set(allOptionId, e.target.checked)} />
              <span className="hp-list-picker-name">{allOptionLabel}</span>
            </label>
          </li>
        </ul>
      )}
      {lists.length === 0 ? (
        allOptionLabel ? null : <p className="muted">{`No ${listNoun}s yet.`}</p>
      ) : categories ? (
        categories.map((entry) => {
          const group = lists.filter((list) => list.category === entry.value);
          return group.length ? (
            <section key={entry.value} aria-label={entry.label}>
              <h3 className="hp-list-picker-heading">{entry.label}</h3>
              {rows(group)}
            </section>
          ) : null;
        })
      ) : (
        rows(lists)
      )}
    </>
  );
}
