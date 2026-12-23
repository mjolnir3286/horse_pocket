import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import { Plus } from 'lucide-react';
import { newId } from '../../core/ids.ts';
import { ColorSelect, type ColorOption } from './ColorSelect.tsx';
import { FullScreenView } from './FullScreenView.tsx';
import { ModalSheet, type SheetDismissStyle } from './ModalSheet.tsx';
import { TrashDeleteButton } from './TrashDeleteButton.tsx';

/** One row in an `ItemManagerSheet`: a tag, a custom field, a custom date, or anything else with a name. */
export interface ManagedItem {
  id: string;
  name: string;
  /** Color value when the manager shows colors. `null` or omitted means no color. */
  color?: string | null;
  /** Whether the item is a default (for example, a custom field added to every person). */
  isDefault?: boolean;
  /** Built-in items an app protects: no delete button. */
  locked?: boolean;
  /** Optional usage count shown at the end of the row, such as how many notes use a tag. */
  count?: number;
}

/** What the add row hands back: a new id, the cleaned name, and the chosen color or default flag when those are shown. */
export type NewManagedItem = Pick<ManagedItem, 'id' | 'name'> & Partial<Pick<ManagedItem, 'color' | 'isDefault'>>;

export interface ItemManagerSheetProps<T extends ManagedItem = ManagedItem> {
  open: boolean;
  onClose: () => void;
  /** Small label above the title, such as "Notes" or "Menu". */
  kicker: ReactNode;
  /** Sheet title, such as "Tags", "Custom fields", or "Custom dates". */
  title: string;
  items: readonly T[];
  /** Called with the new item (fresh `newId()`, cleaned unique name) when Add is pressed. */
  onAdd: (item: NewManagedItem) => void;
  /**
   * Called with the item after a rename (on blur or Enter), a color change, or a Default toggle.
   * The same object is returned with the changed fields updated, so extra fields an app keeps are preserved.
   */
  onChange: (item: T) => void;
  onDelete: (item: T) => void;
  restoreFocusRef?: RefObject<HTMLElement | null>;
  /** Singular name used in labels and messages, such as "tag", "field", or "date". Defaults to "item". */
  itemNoun?: string;
  /** Plural of `itemNoun`, for the empty text. Defaults to `itemNoun` + "s". */
  itemNounPlural?: string;
  /** Shows the compact color dropdown (`ColorSelect`) on the add row and each item, with these choices. */
  colors?: readonly ColorOption[];
  /** Label of the "no color" choice when colors are shown. Defaults to "No color". Pass `null` to require a color. */
  noneLabel?: string | null;
  /** Shows a Default checkbox on the add row and each item. */
  showDefault?: boolean;
  /** Visible text of the Default checkbox. Defaults to "Default". */
  defaultLabel?: string;
  /** Maximum name length. */
  maxLength?: number;
  /** Placeholder and accessible name of the add input. Defaults to "New <itemNoun>". */
  addPlaceholder?: string;
  /** Text when there are no items. Defaults to "No <itemNounPlural> yet." */
  emptyText?: string;
  /** Accessible name for a row's count, such as (n) => (n === 1 ? '1 note' : `${n} notes`). */
  countLabel?: (count: number, item: T) => string;
  /** Extra per-item rule for showing the delete button. `locked` items never show it. */
  canDelete?: (item: T) => boolean;
  intro?: ReactNode;
  /** Content between the add row and the items, such as an Import button (0.30.0). */
  toolbar?: ReactNode;
  /** Extra row buttons before the delete button (0.30.0). */
  rowActions?: (item: T) => ReactNode;
  /** Content under a row, such as an export choice (0.30.0). */
  rowExtra?: (item: T) => ReactNode;
  /** Defaults to `'x'`, the pinned top-right circle X like Bleat's Tags sheet. `'bottom'` pins a Close/Done button instead. */
  dismissStyle?: SheetDismissStyle;
  /** Text of the pinned bottom button when `dismissStyle="bottom"`, such as "Done". */
  closeButtonText?: string;
  className?: string;
  /**
   * 'sheet' (default) is the bottom sheet. 'fullscreen' uses FullScreenView with the pinned back
   * arrow, like Help (0.31.0).
   */
  presentation?: 'sheet' | 'fullscreen';
}

/** Trims a name and collapses inner spaces, like Bleat's tags. */
export const cleanItemName = (name: string) => name.trim().replace(/\s+/g, ' ');

const itemKey = (name: string) => cleanItemName(name).toLowerCase();

/** The item with this name, ignoring case and extra spaces. */
export function findItemByName<T extends { name: string }>(items: readonly T[], name: string): T | undefined {
  const key = itemKey(name);
  return key ? items.find((item) => itemKey(item.name) === key) : undefined;
}

/**
 * Manager sheet for a list of named items (0.29.0), modeled on Bleat's Edit tags sheet: add an item,
 * rename items inline, change colors or toggle Default when those are enabled, and delete with the
 * red trash button. Names are trimmed, spaces collapsed, and duplicates (ignoring case) are refused
 * with a short message. Built on `ModalSheet`, so the header stays pinned, the list scrolls, the page
 * behind can't scroll, and Back closes only this sheet.
 */
export function ItemManagerSheet<T extends ManagedItem = ManagedItem>({
  open,
  onClose,
  kicker,
  title,
  items,
  onAdd,
  onChange,
  onDelete,
  restoreFocusRef,
  itemNoun = 'item',
  itemNounPlural,
  colors,
  noneLabel = 'No color',
  showDefault = false,
  defaultLabel = 'Default',
  maxLength,
  addPlaceholder,
  emptyText,
  countLabel,
  canDelete,
  intro,
  toolbar,
  rowActions,
  rowExtra,
  dismissStyle = 'x',
  closeButtonText,
  className,
  presentation = 'sheet',
}: ItemManagerSheetProps<T>) {
  const plural = itemNounPlural ?? `${itemNoun}s`;
  const duplicateText = `There’s already ${/^[aeiou]/i.test(itemNoun) ? 'an' : 'a'} ${itemNoun} with that name.`;
  const shared = { itemNoun, colors, noneLabel, showDefault, defaultLabel, maxLength, duplicateText };
  const content = (
    <>
      <NewItem {...shared} items={items} placeholder={addPlaceholder ?? `New ${itemNoun}`} onAdd={onAdd} />
      {toolbar}
      {items.length === 0 ? (
        <p className="muted">{emptyText ?? `No ${plural} yet.`}</p>
      ) : (
        <ul className="hp-item-manager-list">
          {items.map((item) => (
            <ItemRow
              key={item.id}
              {...shared}
              item={item}
              others={items.filter((other) => other.id !== item.id)}
              countLabel={countLabel}
              deletable={!item.locked && (canDelete ? canDelete(item) : true)}
              onChange={onChange}
              onDelete={onDelete}
              actions={rowActions?.(item)}
              extra={rowExtra?.(item)}
            />
          ))}
        </ul>
      )}
    </>
  );
  if (presentation === 'fullscreen') {
    return (
      <FullScreenView
        open={open}
        onClose={onClose}
        kicker={kicker}
        title={title}
        restoreFocusRef={restoreFocusRef}
        className={'hp-item-manager hp-item-manager-full' + (className ? ' ' + className : '')}
      >
        {intro}
        {content}
      </FullScreenView>
    );
  }
  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      kicker={kicker}
      title={title}
      intro={intro}
      dismissStyle={dismissStyle}
      closeButtonText={closeButtonText}
      restoreFocusRef={restoreFocusRef}
      className={'hp-item-manager' + (className ? ' ' + className : '')}
    >
      {content}
    </ModalSheet>
  );
}

interface SharedRowProps {
  itemNoun: string;
  colors?: readonly ColorOption[];
  noneLabel: string | null;
  showDefault: boolean;
  defaultLabel: string;
  maxLength?: number;
  duplicateText: string;
}

function ItemColorSelect({ colors, noneLabel, value, label, onChange }: { colors: readonly ColorOption[]; noneLabel: string | null; value: string | null | undefined; label: string; onChange: (color: string | null) => void }) {
  return <ColorSelect value={value ?? ''} options={colors} label={label} noneLabel={noneLabel ?? undefined} onChange={(color) => onChange(color || null)} />;
}

function DefaultCheck({ label, name, checked, onChange }: { label: string; name: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="hp-item-manager-default">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-label={`${label}: ${name}`} />
      <span>{label}</span>
    </label>
  );
}

function NewItem({ items, placeholder, onAdd, ...s }: SharedRowProps & { items: readonly ManagedItem[]; placeholder: string; onAdd: (item: NewManagedItem) => void }) {
  const [name, setName] = useState('');
  const [color, setColor] = useState<string | null>(null);
  const [isDefault, setIsDefault] = useState(false);
  const clean = cleanItemName(name);
  const clash = clean ? findItemByName(items, clean) : undefined;
  const add = () => {
    if (!clean || clash) return;
    const next: NewManagedItem = { id: newId(), name: clean };
    if (s.colors) next.color = color;
    if (s.showDefault) next.isDefault = isDefault;
    onAdd(next);
    setName('');
    setColor(null);
    setIsDefault(false);
  };
  return (
    <div className="hp-item-manager-add">
      <div className="hp-item-manager-line">
        <input
          className="hp-input"
          value={name}
          maxLength={s.maxLength}
          placeholder={placeholder}
          aria-label={placeholder}
          autoComplete="off"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
        />
        {s.colors && <ItemColorSelect colors={s.colors} noneLabel={s.noneLabel} value={color} label={`Color of the new ${s.itemNoun}`} onChange={setColor} />}
        <button type="button" className="secondary-btn hp-item-manager-add-btn" onClick={add} disabled={!clean || !!clash}>
          <Plus size={16} aria-hidden="true" /> Add
        </button>
      </div>
      {s.showDefault && <DefaultCheck label={s.defaultLabel} name={`new ${s.itemNoun}`} checked={isDefault} onChange={setIsDefault} />}
      {clash && <p className="hp-form-error">{s.duplicateText}</p>}
    </div>
  );
}

function ItemRow<T extends ManagedItem>({
  item,
  others,
  countLabel,
  deletable,
  onChange,
  onDelete,
  actions,
  extra,
  ...s
}: SharedRowProps & {
  item: T;
  others: readonly T[];
  countLabel?: (count: number, item: T) => string;
  deletable: boolean;
  onChange: (item: T) => void;
  onDelete: (item: T) => void;
  actions?: ReactNode;
  extra?: ReactNode;
}) {
  const [name, setName] = useState(item.name);
  // Follow renames made elsewhere (such as an Undo) without clobbering typing in progress.
  useEffect(() => setName(item.name), [item.name]);
  const clash = cleanItemName(name) ? findItemByName(others, name) : undefined;
  const commit = () => {
    const next = cleanItemName(name);
    if (!next || clash) {
      setName(item.name);
      return;
    }
    setName(next);
    if (next !== item.name) onChange({ ...item, name: next });
  };
  return (
    <li className="hp-item-manager-row">
      <div className="hp-item-manager-line">
        <input
          className="hp-input"
          value={name}
          maxLength={s.maxLength}
          aria-label={`Name of ${s.itemNoun} ${item.name}`}
          aria-invalid={clash ? true : undefined}
          onChange={(e) => setName(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
        {s.colors && <ItemColorSelect colors={s.colors} noneLabel={s.noneLabel} value={item.color} label={`Color of ${s.itemNoun} ${item.name}`} onChange={(color) => onChange({ ...item, color })} />}
        {item.count !== undefined && (
          <span className="muted small hp-item-manager-count" aria-label={countLabel ? countLabel(item.count, item) : undefined}>
            {item.count}
          </span>
        )}
        {actions}
        {deletable && <TrashDeleteButton className="row-delete" label={`Delete ${s.itemNoun} ${item.name}`} onClick={() => onDelete(item)} />}
      </div>
      {s.showDefault && <DefaultCheck label={s.defaultLabel} name={`${s.itemNoun} ${item.name}`} checked={!!item.isDefault} onChange={(isDefault) => onChange({ ...item, isDefault })} />}
      {clash && <p className="hp-form-error">{s.duplicateText}</p>}
      {extra}
    </li>
  );
}
