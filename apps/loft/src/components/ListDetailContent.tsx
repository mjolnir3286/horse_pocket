import { useEffect } from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import { SelectionActionBar, useMultiSelect, visibleItemsForList, type NamedList } from '@hp/shared';
import type { Book, LibraryItem } from '../lib/books';
import { BookRow } from './BookItems';
import type { BookListActions } from './BookActionsMenu';

interface ListDetailContentProps {
  list: NamedList;
  library: readonly LibraryItem[];
  lists: readonly NamedList[];
  byKey: ReadonlyMap<string, LibraryItem>;
  actions: BookListActions;
  /** Opens "Add to…" for the selected books. */
  onAddSelectedToLists: (keys: string[]) => void;
  /** Bulk remove of selected books from this list, with Undo. */
  onRemoveSelected: (keys: string[]) => void;
  onOpen: (b: Book) => void;
  onToggleFinished: (b: Book) => void;
  /** Bulk Finished for the selected books, in one save. */
  onSetFinishedSelected: (books: readonly Book[]) => void;
  /** Reports whether multi-select is active here, so the picker can end it. */
  onSelectingChange?: (selecting: boolean, exit: () => void) => void;
}

/** The books in one custom list, shown in the full-screen list view from Lists (#444). Rows match the Readlist, with tap-and-hold multi-select. */
export function ListDetailContent({
  list,
  library,
  lists,
  byKey,
  actions,
  onAddSelectedToLists,
  onRemoveSelected,
  onOpen,
  onToggleFinished,
  onSetFinishedSelected,
  onSelectingChange,
}: ListDetailContentProps) {
  const select = useMultiSelect();
  const items = visibleItemsForList(library, lists, list.id, (b) => b.key);
  const { prune, exit, active } = select;
  useEffect(() => prune(items.map((b) => b.key)), [items, prune]);
  useEffect(() => {
    onSelectingChange?.(active, exit);
  }, [active, exit, onSelectingChange]);
  useEffect(() => () => onSelectingChange?.(false, () => undefined), [onSelectingChange]);

  const selected = items.filter((b) => select.selectedIds.includes(b.key));
  const allFinished = selected.length > 0 && selected.every((b) => b.finished);
  const toggleSelectedFinished = () => onSetFinishedSelected(selected);

  return (
    <>
      {items.length === 0 ? (
        <div className="panel empty-panel">No books in this list yet.</div>
      ) : (
        <div className="book-list" role="list" aria-label={`Books in ${list.name}`}>
          {items.map((b) => (
            <BookRow key={b.key} book={b} onOpen={onOpen} selectProps={select.itemProps(b.key)} byKey={byKey} actions={actions} onToggleFinished={onToggleFinished} />
          ))}
        </div>
      )}
      <SelectionActionBar
        count={select.count}
        onExit={exit}
        primaryLabel="Add to..."
        onPrimary={() => onAddSelectedToLists(select.selectedIds)}
        removeLabel="Remove from this list"
        onRemove={() => {
          onRemoveSelected(select.selectedIds);
          exit();
        }}
        extraActions={
          <button
            type="button"
            className="secondary-btn icon-btn"
            aria-label={allFinished ? 'Mark unfinished' : 'Mark finished'}
            title={allFinished ? 'Mark unfinished' : 'Mark finished'}
            onClick={toggleSelectedFinished}
          >
            {allFinished ? <Circle size={18} aria-hidden="true" /> : <CheckCircle2 size={18} aria-hidden="true" />}
          </button>
        }
      />
    </>
  );
}
