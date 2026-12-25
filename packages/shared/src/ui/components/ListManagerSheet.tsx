import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Check, FileDown, ListMusic, Pencil, Plus, Share2, Trash2, X } from 'lucide-react';
import { cleanListName, createList, deleteList, findListByName, MAX_LIST_NAME, renameList, type NamedList } from '../../core/namedLists.ts';
import { newId } from '../../core/ids.ts';
import { buildListFile, listFilename, parseSharedListImport, type SharedList } from '../../core/listFile.ts';
import { useFocusTrap } from '../hooks/useFocusTrap.ts';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock.ts';
import { useBackToClose } from '../hooks/useBackToClose.ts';
import { ActionMenu } from './ActionMenu.tsx';
import { ConfirmSheet } from './ConfirmSheet.tsx';
import { FullScreenView } from './FullScreenView.tsx';
import { ListImportButton, type ListFile } from './ListFileButtons.tsx';
import { saveTextFile, shareOrDownloadTextFile } from '../../web/shareFile.ts';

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
  /**
   * Draws the items of one list in its full-screen view (0.31.2). When set, tapping a list's name
   * opens that view. Leave it out and names aren't tappable.
   */
  renderListContent?: (list: NamedList) => ReactNode;
  /** Text when an opened list has no items. Defaults to "No items in this <listNoun> yet." */
  emptyListText?: string;
}

const DUPLICATE_TEXT = 'There’s already a list with that name.';

/** Inline rename: input, checkmark to save, X to cancel. Enter saves, Escape cancels. */
function RenameField({
  list,
  lists,
  listNoun,
  onSave,
  onCancel,
  className,
}: {
  list: NamedList;
  lists: readonly NamedList[];
  listNoun: string;
  onSave: (name: string) => void;
  onCancel: () => void;
  className?: string;
}) {
  const [name, setName] = useState(list.name);
  const inputRef = useRef<HTMLInputElement>(null);
  const errorId = useId();
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.focus();
    input.select();
  }, []);
  const clean = cleanListName(name);
  const clash = findListByName(lists, clean, list.category);
  const duplicate = !!clash && clash.id !== list.id;
  const valid = !!clean && !duplicate;
  const save = () => {
    if (!valid) return;
    if (clean !== list.name) onSave(clean);
    else onCancel();
  };
  return (
    <div className={`hp-list-rename${className ? ` ${className}` : ''}`}>
      <div className="hp-list-rename-line">
        <input
          ref={inputRef}
          className="hp-input"
          value={name}
          maxLength={MAX_LIST_NAME}
          aria-label={`Name of ${listNoun} ${list.name}`}
          aria-invalid={duplicate ? true : undefined}
          aria-describedby={duplicate ? errorId : undefined}
          autoComplete="off"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              save();
            } else if (e.key === 'Escape') {
              // Cancel only the rename, not the screen it sits in.
              e.preventDefault();
              e.stopPropagation();
              e.nativeEvent.stopImmediatePropagation();
              onCancel();
            }
          }}
        />
        <button type="button" className="ghost-btn icon-btn" aria-label="Save name" title="Save name" disabled={!valid} onClick={save}>
          <Check size={18} aria-hidden="true" />
        </button>
        <button type="button" className="ghost-btn icon-btn" aria-label="Cancel rename" title="Cancel rename" onClick={onCancel}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      {duplicate && (
        <p id={errorId} className="hp-form-error">
          {DUPLICATE_TEXT}
        </p>
      )}
    </div>
  );
}

/** The "New list" row, like the item manager's add row. */
function NewListRow({
  lists,
  category,
  listNoun,
  onAdd,
}: {
  lists: readonly NamedList[];
  category?: string;
  listNoun: string;
  onAdd: (name: string) => void;
}) {
  const [name, setName] = useState('');
  const clean = cleanListName(name);
  const clash = clean ? findListByName(lists, clean, category) : undefined;
  const add = () => {
    if (!clean || clash) return;
    onAdd(clean);
    setName('');
  };
  return (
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
        <button type="button" className="secondary-btn hp-item-manager-add-btn" onClick={add} disabled={!clean || !!clash}>
          <Plus size={16} aria-hidden="true" /> Add
        </button>
      </div>
      {clash && <p className="hp-form-error">{DUPLICATE_TEXT}</p>}
    </div>
  );
}

/**
 * The full-screen view of one list (0.31.2): a pinned header with the list name, then Pencil
 * (rename), Share, Save file (0.33.3), and a circle X, over the app's own items for that list.
 */
function ListDetailView({
  list,
  lists,
  listNoun,
  emptyText,
  renaming,
  onRenamingChange,
  onRename,
  onShare,
  onSave,
  shareError,
  onClose,
  children,
}: {
  list: NamedList;
  lists: readonly NamedList[];
  listNoun: string;
  emptyText: string;
  renaming: boolean;
  onRenamingChange: (renaming: boolean) => void;
  onRename: (name: string) => void;
  onShare: () => void;
  onSave: () => void;
  shareError: string | null;
  onClose: () => void;
  children: ReactNode;
}) {
  const titleId = useId();
  const viewRef = useRef<HTMLDivElement>(null);
  useFocusTrap(true, viewRef, onClose, viewRef);
  useBodyScrollLock(true);
  useBackToClose(true, onClose);

  // The Lists screen underneath listens for Escape and Tab on the document too. Run first (capture
  // phase) so Escape closes only this view and Tab stays inside it, unless a menu or confirm bar on
  // top handles the key itself.
  const onCloseRef = useRef(onClose);
  const renamingRef = useRef(renaming);
  const setRenamingRef = useRef(onRenamingChange);
  useEffect(() => {
    onCloseRef.current = onClose;
    renamingRef.current = renaming;
    setRenamingRef.current = onRenamingChange;
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' && event.key !== 'Tab') return;
      if (document.querySelector('.hp-action-menu, .hp-confirm-bar')) return;
      const view = viewRef.current;
      // A dialog opened from this view (a title card, the list picker) is on top and handles keys itself.
      const focused = document.activeElement;
      const focusedDialog = focused instanceof Element ? focused.closest('[role="dialog"], [role="alertdialog"]') : null;
      if (focusedDialog && focusedDialog !== view) return;
      if (event.key === 'Escape') {
        // The rename field cancels itself on Escape.
        if (renamingRef.current && view?.contains(document.activeElement) && document.activeElement instanceof HTMLInputElement) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (renamingRef.current) setRenamingRef.current(false);
        else onCloseRef.current();
        return;
      }
      if (!view) return;
      event.stopImmediatePropagation();
      const focusable = Array.from(
        view.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (focusable.length === 0) {
        event.preventDefault();
        view.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const current = document.activeElement;
      if (event.shiftKey && (current === first || !view.contains(current))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (current === last || !view.contains(current))) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, []);

  return (
    <div ref={viewRef} className="hp-fs-view hp-list-detail" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
      <div className="hp-fs-header hp-list-detail-header">
        {renaming ? (
          <>
            <h2 id={titleId} className="visually-hidden">
              {list.name}
            </h2>
            <RenameField
              list={list}
              lists={lists}
              listNoun={listNoun}
              className="hp-list-detail-rename"
              onSave={(name) => {
                onRename(name);
                onRenamingChange(false);
              }}
              onCancel={() => onRenamingChange(false)}
            />
          </>
        ) : (
          <>
            <h2 id={titleId} className="hp-fs-title hp-list-detail-title" title={list.name}>
              {list.name}
            </h2>
            <div className="hp-fs-header-actions hp-list-detail-actions">
              <button type="button" className="ghost-btn icon-btn" aria-label="Rename list" title="Rename list" onClick={() => onRenamingChange(true)}>
                <Pencil size={18} aria-hidden="true" />
              </button>
              <button type="button" className="ghost-btn icon-btn" aria-label="Share list" title="Share list" onClick={onShare}>
                <Share2 size={18} aria-hidden="true" />
              </button>
              <button type="button" className="ghost-btn icon-btn" aria-label="Save list file" title="Save file" onClick={onSave}>
                <FileDown size={18} aria-hidden="true" />
              </button>
              <button type="button" className="sheet-close-x" aria-label="Close" title="Close" onClick={onClose}>
                <X size={18} aria-hidden="true" />
              </button>
            </div>
          </>
        )}
      </div>
      <div className="hp-fs-body">
        {shareError && (
          <p className="hp-form-error" role="status">
            {shareError}
          </p>
        )}
        {children ?? <p className="muted">{emptyText}</p>}
      </div>
    </div>
  );
}

/**
 * The side menu's lists manager (0.30.0, #444), on a full-screen view with the pinned back arrow since
 * 0.31.0: add a list, import a shared list file, and a ⋮ menu on each list for Rename, Share, and Delete.
 * With `renderListContent`, tapping a list opens it full screen (0.31.2). Full backups stay in the
 * menu's Data section.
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
  renderListContent,
  emptyListText,
}: ListManagerSheetProps<T>) {
  const [doomed, setDoomed] = useState<NamedList | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [detailRenaming, setDetailRenaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shown = category === undefined ? lists : lists.filter((list) => list.category === category);
  const opened = open && openId !== null ? (shown.find((list) => list.id === openId) ?? null) : null;

  useEffect(() => {
    if (!open) {
      setOpenId(null);
      setRenamingId(null);
      setDetailRenaming(false);
      setDoomed(null);
      setError(null);
    }
  }, [open]);
  // A list deleted or moved away while open returns to Lists.
  useEffect(() => {
    if (openId !== null && !opened) {
      setOpenId(null);
      setDetailRenaming(false);
    }
  }, [openId, opened]);

  // Share opens the share sheet directly (download where files can't be shared, quiet cancel), and
  // Save file downloads, so no Save file / Share panel opens under the list (0.33.3).
  const listFile = (list: NamedList): ListFile | null => {
    try {
      const file = buildListFile({ app: appId, listType, name: list.name, category: list.category, items: getShareItems(list) });
      return { filename: listFilename(appId, list.name), text: JSON.stringify(file, null, 2), title: list.name };
    } catch {
      setError('The file couldn’t be created.');
      return null;
    }
  };
  const exportList = (list: NamedList) => {
    setError(null);
    const file = listFile(list);
    if (file) void shareOrDownloadTextFile(file);
  };
  const saveList = (list: NamedList) => {
    setError(null);
    const file = listFile(list);
    if (file) saveTextFile(file);
  };

  // Escape while renaming a row cancels only the rename, not the Lists screen.
  useEffect(() => {
    if (renamingId === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || document.querySelector('.hp-action-menu, .hp-confirm-bar')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setRenamingId(null);
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [renamingId]);

  const importText = (text: string) => {
    const result = parseSharedListImport(text, { app: appId, appName, listType, parseItem, categories });
    if (!result.ok) return { ok: false, message: result.error };
    onImport(result.list);
    return { ok: true, message: `Imported “${result.list.name}”.` };
  };

  const rename = (list: NamedList, name: string) => {
    const next = renameList(lists, list.id, name);
    const renamed = next.find((entry) => entry.id === list.id);
    if (renamed) onListsChange(next, { type: 'rename', list: renamed });
  };

  const plural = `${listNoun}s`;

  return (
    <>
      <FullScreenView
        open={open}
        onClose={onClose}
        kicker={kicker}
        title={title}
        restoreFocusRef={restoreFocusRef}
        className="hp-item-manager hp-item-manager-full hp-list-manager"
        layout="chrome"
      >
        <NewListRow
          lists={shown}
          category={category}
          listNoun={listNoun}
          onAdd={(name) => {
            const made = createList(lists, name, { id: newId(), category });
            if (made) onListsChange(made.lists, { type: 'create', list: made.list });
          }}
        />
        <div className="hp-list-manager-tools">
          <ListImportButton onText={importText} />
          {error && !opened && (
            <p className="hp-form-error" role="status">
              {error}
            </p>
          )}
        </div>
        {shown.length === 0 ? (
          <p className="muted">No {plural} yet.</p>
        ) : (
          <ul className="hp-item-manager-list hp-list-manager-list">
            {shown.map((list) => (
              <li key={list.id} className="hp-item-manager-row hp-list-manager-row">
                {renamingId === list.id ? (
                  <RenameField
                    list={list}
                    lists={shown}
                    listNoun={listNoun}
                    onSave={(name) => {
                      rename(list, name);
                      setRenamingId(null);
                    }}
                    onCancel={() => setRenamingId(null)}
                  />
                ) : (
                  <div className="hp-item-manager-line hp-list-manager-line">
                    {renderListContent ? (
                      <button type="button" className="hp-list-manager-open" onClick={() => setOpenId(list.id)}>
                        <span className="hp-list-manager-name">{list.name}</span>
                      </button>
                    ) : (
                      <span className="hp-list-manager-open is-static">
                        <span className="hp-list-manager-name">{list.name}</span>
                      </span>
                    )}
                    <ActionMenu
                      label={`More actions for ${list.name}`}
                      items={[
                        { label: 'Rename', icon: Pencil, onSelect: () => setRenamingId(list.id) },
                        { label: 'Share', icon: Share2, onSelect: () => exportList(list) },
                        { label: 'Save file', icon: FileDown, onSelect: () => saveList(list) },
                        { label: 'Delete', icon: Trash2, danger: true, onSelect: () => setDoomed(list) },
                      ]}
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </FullScreenView>
      {opened && renderListContent && (
        <ListDetailView
          list={opened}
          lists={shown}
          listNoun={listNoun}
          emptyText={emptyListText ?? `No items in this ${listNoun} yet.`}
          renaming={detailRenaming}
          onRenamingChange={setDetailRenaming}
          onRename={(name) => rename(opened, name)}
          onShare={() => exportList(opened)}
          onSave={() => saveList(opened)}
          shareError={error}
          onClose={() => {
            setOpenId(null);
            setDetailRenaming(false);
          }}
        >
          {renderListContent(opened)}
        </ListDetailView>
      )}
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
