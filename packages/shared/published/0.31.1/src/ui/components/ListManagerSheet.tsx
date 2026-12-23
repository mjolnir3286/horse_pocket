import { useState, type ReactNode, type RefObject } from 'react';
import { FileDown, ListMusic } from 'lucide-react';
import { createList, deleteList, MAX_LIST_NAME, renameList, type NamedList } from '../../core/namedLists.ts';
import { buildListFile, listFilename, parseSharedListImport, type SharedList } from '../../core/listFile.ts';
import { ConfirmSheet } from './ConfirmSheet.tsx';
import { ItemManagerSheet } from './ItemManagerSheet.tsx';
import { ListImportButton, useSaveOrShare } from './ListFileButtons.tsx';

export interface ListsChange {
  type: 'create' | 'rename' | 'delete';
  /** The list as it now is, or as it was before a delete. */
  list: NamedList;
}

export interface ListManagerSheetProps<T> {
  open: boolean;
  onClose: () => void;
  /** Every list, including other categories. */
  lists: readonly NamedList[];
  /** Save `next`. Keep the old array to offer Undo. */
  onListsChange: (next: NamedList[], change: ListsChange) => void;
  appId: string;
  appName: string;
  /** What the lists hold, such as "watchlist" or "meal". A file only imports into the same type. */
  listType: string;
  /** The list's items as they should be shared. Leave out personal state such as ratings or logs. */
  getShareItems: (list: NamedList) => readonly T[];
  /** Rebuilds one imported item from known fields only, or `null`. */
  parseItem: (raw: unknown) => T | null;
  /** Merge an imported list into the app (`mergeImportedList`) and save it. */
  onImport: (list: SharedList<T>) => void;
  /** Show and create only this group, such as the meals tab being viewed. */
  category?: string;
  /** Every group a file may use. Required with `category`. */
  categories?: readonly string[];
  /** Defaults to "Lists". */
  title?: string;
  kicker?: ReactNode;
  /** Singular name, such as "list" or "meal". */
  listNoun?: string;
  restoreFocusRef?: RefObject<HTMLElement | null>;
}

/**
 * The side menu's lists manager (0.30.0, #444), on `ItemManagerSheet`: add, rename inline, delete with
 * a confirm bar, export one list, and import a shared list file. Full screen with the pinned back
 * arrow since 0.31.0. Full backups stay in the menu's Data section.
 */
export function ListManagerSheet<T>({
  open,
  onClose,
  lists,
  onListsChange,
  appId,
  appName,
  listType,
  getShareItems,
  parseItem,
  onImport,
  category,
  categories,
  title = 'Lists',
  kicker = 'Menu',
  listNoun = 'list',
  restoreFocusRef,
}: ListManagerSheetProps<T>) {
  const [doomed, setDoomed] = useState<NamedList | null>(null);
  const { start, chooser, error } = useSaveOrShare();
  const shown = category === undefined ? lists : lists.filter((list) => list.category === category);
  const byId = (id: string) => lists.find((list) => list.id === id);

  const exportList = (list: NamedList) =>
    start(() => {
      const file = buildListFile({ app: appId, listType, name: list.name, category: list.category, items: getShareItems(list) });
      return { filename: listFilename(appId, list.name), text: JSON.stringify(file, null, 2), title: list.name };
    }, list.id);

  const importText = (text: string) => {
    const result = parseSharedListImport(text, { app: appId, appName, listType, parseItem, categories });
    if (!result.ok) return { ok: false, message: result.error };
    onImport(result.list);
    return { ok: true, message: `Imported “${result.list.name}”.` };
  };

  return (
    <>
      <ItemManagerSheet
        open={open}
        onClose={onClose}
        kicker={kicker}
        title={title}
        itemNoun={listNoun}
        maxLength={MAX_LIST_NAME}
        restoreFocusRef={restoreFocusRef}
        className="hp-list-manager"
        presentation="fullscreen"
        items={shown.map((list) => ({ id: list.id, name: list.name, count: list.itemIds.length }))}
        countLabel={(count) => (count === 1 ? '1 item' : `${count} items`)}
        onAdd={(item) => {
          const made = createList(lists, item.name, { id: item.id, category });
          if (made) onListsChange(made.lists, { type: 'create', list: made.list });
        }}
        onChange={(item) => {
          const next = renameList(lists, item.id, item.name);
          const list = next.find((entry) => entry.id === item.id);
          if (list) onListsChange(next, { type: 'rename', list });
        }}
        onDelete={(item) => setDoomed(byId(item.id) ?? null)}
        rowActions={(item) => (
          <button
            type="button"
            className="ghost-btn icon-btn"
            aria-label={`Export ${item.name}`}
            title="Export"
            onClick={() => {
              const list = byId(item.id);
              if (list) exportList(list);
            }}
          >
            <FileDown size={16} aria-hidden="true" />
          </button>
        )}
        rowExtra={(item) => chooser(item.id)}
        toolbar={
          <div className="hp-list-manager-tools">
            <ListImportButton onText={importText} />
            {error && (
              <p className="hp-form-error" role="status">
                {error}
              </p>
            )}
          </div>
        }
      />
      <ConfirmSheet
        open={open && doomed !== null}
        title={`Delete “${doomed?.name ?? ''}”?`}
        onCancel={() => setDoomed(null)}
        onConfirm={() => {
          if (doomed) onListsChange(deleteList(lists, doomed.id), { type: 'delete', list: doomed });
          setDoomed(null);
        }}
      />
    </>
  );
}

/** The side menu entry that opens the lists manager, for `SideMenu`'s `extraItems`. */
export function ListsMenuEntry({ onClick, label = 'Lists' }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" className="drawer-item" onClick={onClick}>
      <ListMusic size={17} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
