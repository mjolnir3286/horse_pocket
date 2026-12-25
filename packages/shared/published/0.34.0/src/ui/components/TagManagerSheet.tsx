import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Check, Palette, Pencil, Plus, Tags, X } from 'lucide-react';
import { newId } from '../../core/ids.ts';
import { useBackToClose } from '../hooks/useBackToClose.ts';
import type { ColorOption } from './ColorSelect.tsx';
import { FullScreenView } from './FullScreenView.tsx';
import { TrashDeleteButton } from './TrashDeleteButton.tsx';
import { cleanItemName, findItemByName } from './ItemManagerSheet.tsx';

/** One tag in a `TagManagerSheet`. */
export interface ManagedTag {
  id: string;
  name: string;
  /** Color value when the app's tags have colors. `null` or omitted means no color. */
  color?: string | null;
  /** Optional usage count shown at the end of the row, such as how many notes use the tag. */
  count?: number;
  /** Built-in tags an app protects: no delete button. */
  locked?: boolean;
}

/** What the add row hands back: a new id, the cleaned name, and the chosen color when colors are shown. */
export type NewManagedTag = Pick<ManagedTag, 'id' | 'name'> & Partial<Pick<ManagedTag, 'color'>>;

export interface TagManagerSheetProps<T extends ManagedTag = ManagedTag> {
  open: boolean;
  onClose: () => void;
  tags: readonly T[];
  /** Called with the new tag (fresh `newId()`, cleaned unique name) when Add is pressed. */
  onAdd: (tag: NewManagedTag) => void;
  /** Called with the tag and its new cleaned unique name when a rename is saved. */
  onRename: (tag: T, name: string) => void;
  /** Called with the tag and its new color (`null` for no color) when a swatch is picked. Needs `colors`. */
  onChangeColor?: (tag: T, color: string | null) => void;
  /** Called when a tag's trash button is pressed. The app removes the tag and detaches it from items, usually with an Undo toast. */
  onDelete: (tag: T) => void;
  /** Defaults to "Menu". */
  kicker?: ReactNode;
  /** Defaults to "Tags". */
  title?: string;
  restoreFocusRef?: RefObject<HTMLElement | null>;
  /**
   * Tag colors as swatches. Shown on each row and picked with the row's palette button, which opens an
   * inline swatch row. Leave out (or leave out `onChangeColor`) for plain text tags: no color dots or palette button.
   */
  colors?: readonly ColorOption[];
  /** Label of the "no color" swatch. Defaults to "No color". Pass `null` when every tag must have a color. */
  noneLabel?: string | null;
  /** Maximum name length. */
  maxLength?: number;
  /** Accessible name for a row's count, such as (n) => (n === 1 ? '1 note' : `${n} notes`). */
  countLabel?: (count: number, tag: T) => string;
  /** Per-tag rule for showing the rename button. Defaults to every tag. */
  canRename?: (tag: T) => boolean;
  /** Per-tag rule for showing the color button. Defaults to every tag. */
  canChangeColor?: (tag: T) => boolean;
  /** Per-tag rule for showing the delete button. `locked` tags never show it. */
  canDelete?: (tag: T) => boolean;
  intro?: ReactNode;
  className?: string;
}

const DUPLICATE_TEXT = 'There’s already a tag with that name.';

/** The CSS color for a stored color value, from the palette. */
function swatchColor(colors: readonly ColorOption[], value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const option = colors.find((c) => c.value === value);
  return option?.color ?? value;
}

function TagDot({ color }: { color: string | undefined }) {
  return <span className={`hp-tag-manager-dot${color ? '' : ' none'}`} style={color ? { background: color } : undefined} aria-hidden="true" />;
}

/** Inline rename: input, checkmark to save, X to cancel. Enter saves, Escape cancels. */
function RenameField<T extends ManagedTag>({
  tag,
  others,
  maxLength,
  onSave,
  onCancel,
}: {
  tag: T;
  others: readonly T[];
  maxLength?: number;
  onSave: (name: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(tag.name);
  const inputRef = useRef<HTMLInputElement>(null);
  const errorId = useId();
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.focus();
    input.select();
  }, []);
  const clean = cleanItemName(name);
  const duplicate = !!clean && !!findItemByName(others, clean);
  const valid = !!clean && !duplicate;
  const save = () => {
    if (!valid) return;
    if (clean !== tag.name) onSave(clean);
    else onCancel();
  };
  return (
    <div className="hp-list-rename hp-tag-manager-rename">
      <div className="hp-list-rename-line">
        <input
          ref={inputRef}
          className="hp-input"
          value={name}
          maxLength={maxLength}
          aria-label={`Name of tag ${tag.name}`}
          aria-invalid={duplicate ? true : undefined}
          aria-describedby={duplicate ? errorId : undefined}
          autoComplete="off"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              save();
            } else if (e.key === 'Escape') {
              // Cancel only the rename, not the Tags screen.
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

/** The "New tag" row with Add, like the lists manager. */
function NewTagRow({
  tags,
  maxLength,
  onAdd,
  colorControl,
}: {
  tags: readonly ManagedTag[];
  maxLength?: number;
  onAdd: (name: string) => void;
  colorControl?: ReactNode;
}) {
  const [name, setName] = useState('');
  const clean = cleanItemName(name);
  const clash = clean ? findItemByName(tags, clean) : undefined;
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
          maxLength={maxLength}
          placeholder="New tag"
          aria-label="New tag"
          autoComplete="off"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
        />
        {colorControl}
        <button type="button" className="secondary-btn hp-item-manager-add-btn" onClick={add} disabled={!clean || !!clash}>
          <Plus size={16} aria-hidden="true" /> Add
        </button>
      </div>
      {clash && <p className="hp-form-error">{DUPLICATE_TEXT}</p>}
    </div>
  );
}

/** An inline row of color swatches. Picking one applies it right away. */
function SwatchRow({
  colors,
  noneLabel,
  value,
  label,
  onPick,
}: {
  colors: readonly ColorOption[];
  noneLabel: string | null;
  value: string | null | undefined;
  label: string;
  onPick: (color: string | null) => void;
}) {
  const current = value ?? null;
  return (
    <div className="hp-tag-swatches" role="group" aria-label={label}>
      {noneLabel !== null && (
        <button
          type="button"
          className={`hp-tag-swatch none${current === null ? ' selected' : ''}`}
          aria-label={noneLabel}
          title={noneLabel}
          aria-pressed={current === null}
          onClick={() => onPick(null)}
        />
      )}
      {colors.map((c) => (
        <button
          key={c.value}
          type="button"
          className={`hp-tag-swatch${current === c.value ? ' selected' : ''}`}
          style={{ background: c.color ?? c.value }}
          aria-label={c.label}
          title={c.label}
          aria-pressed={current === c.value}
          onClick={() => onPick(c.value)}
        />
      ))}
    </div>
  );
}

/**
 * The side menu's tags manager (0.33.0), full screen like `ListManagerSheet`: a pinned header with the
 * back arrow and "Tags", a pinned-style "New tag" add row at the top, and one row per tag with its color
 * dot (when the app's tags have colors), name, optional count, and quick actions: rename (inline field
 * with save and cancel), color (inline swatch row), and delete. Plain text tags leave out `colors` and
 * `onChangeColor`, and then show no dots or color button. Built on `FullScreenView`, so the header stays
 * pinned, the page behind can't scroll, and Back closes the screen and returns to the tab. While a row is
 * being renamed or its colors are open, Back (and Escape) closes only that first.
 */
export function TagManagerSheet<T extends ManagedTag = ManagedTag>({
  open,
  onClose,
  tags,
  onAdd,
  onRename,
  onChangeColor,
  onDelete,
  kicker = 'Menu',
  title = 'Tags',
  restoreFocusRef,
  colors,
  noneLabel = 'No color',
  maxLength,
  countLabel,
  canRename,
  canChangeColor,
  canDelete,
  intro,
  className,
}: TagManagerSheetProps<T>) {
  const colored = !!colors && colors.length > 0 && !!onChangeColor;
  const [editing, setEditing] = useState<{ id: string; mode: 'rename' | 'color' } | null>(null);
  const [newColor, setNewColor] = useState<string | null>(null);
  const [newColorOpen, setNewColorOpen] = useState(false);
  const rowRefs = useRef(new Map<string, HTMLButtonElement>());

  const innerOpen = editing !== null || newColorOpen;
  const closeInner = () => {
    setEditing(null);
    setNewColorOpen(false);
  };
  // Back closes an open rename or swatch row first, then the Tags screen.
  useBackToClose(open && innerOpen, closeInner);

  useEffect(() => {
    if (!open) {
      setEditing(null);
      setNewColorOpen(false);
      setNewColor(null);
    }
  }, [open]);

  // A tag deleted while its rename or colors are open.
  useEffect(() => {
    if (editing && !tags.some((t) => t.id === editing.id)) setEditing(null);
  }, [editing, tags]);

  // Escape closes an open swatch row only, not the Tags screen.
  const swatchesOpen = newColorOpen || editing?.mode === 'color';
  useEffect(() => {
    if (!open || !swatchesOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || document.querySelector('.hp-action-menu, .hp-confirm-bar')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setEditing(null);
      setNewColorOpen(false);
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [open, swatchesOpen]);

  const focusRowButton = (id: string) => {
    requestAnimationFrame(() => rowRefs.current.get(id)?.focus());
  };

  return (
    <FullScreenView
      open={open}
      onClose={onClose}
      kicker={kicker}
      title={title}
      restoreFocusRef={restoreFocusRef}
      layout="chrome"
      className={'hp-item-manager hp-item-manager-full hp-tag-manager' + (className ? ' ' + className : '')}
    >
      {intro}
      <NewTagRow
        tags={tags}
        maxLength={maxLength}
        onAdd={(name) => {
          const next: NewManagedTag = { id: newId(), name };
          if (colored) next.color = newColor;
          onAdd(next);
          setNewColor(null);
          setNewColorOpen(false);
        }}
        colorControl={
          colored && colors ? (
            <button
              type="button"
              className="ghost-btn icon-btn hp-tag-manager-new-color"
              aria-label="Color of the new tag"
              title="Color of the new tag"
              aria-expanded={newColorOpen}
              onClick={() => {
                setEditing(null);
                setNewColorOpen((v) => !v);
              }}
            >
              {newColor ? <TagDot color={swatchColor(colors, newColor)} /> : <Palette size={18} aria-hidden="true" />}
            </button>
          ) : undefined
        }
      />
      {colored && colors && newColorOpen && (
        <div className="hp-tag-manager-new-swatches">
          <SwatchRow colors={colors} noneLabel={noneLabel} value={newColor} label="Color of the new tag" onPick={(c) => setNewColor(c)} />
        </div>
      )}
      {tags.length === 0 ? (
        <p className="muted">No tags yet.</p>
      ) : (
        <ul className="hp-item-manager-list hp-tag-manager-list">
          {tags.map((tag) => {
            const renaming = editing?.id === tag.id && editing.mode === 'rename';
            const picking = editing?.id === tag.id && editing.mode === 'color';
            const renamable = canRename ? canRename(tag) : true;
            const colorable = colored && (canChangeColor ? canChangeColor(tag) : true);
            const deletable = !tag.locked && (canDelete ? canDelete(tag) : true);
            return (
              <li key={tag.id} className="hp-item-manager-row hp-tag-manager-row">
                {renaming ? (
                  <RenameField
                    tag={tag}
                    others={tags.filter((t) => t.id !== tag.id)}
                    maxLength={maxLength}
                    onSave={(name) => {
                      onRename(tag, name);
                      setEditing(null);
                      focusRowButton(tag.id);
                    }}
                    onCancel={() => {
                      setEditing(null);
                      focusRowButton(tag.id);
                    }}
                  />
                ) : (
                  <div className="hp-item-manager-line hp-tag-manager-line">
                    {colored && colors && <TagDot color={swatchColor(colors, tag.color)} />}
                    <span className="hp-tag-manager-name">{tag.name}</span>
                    {tag.count !== undefined && (
                      <span className="muted small hp-item-manager-count" aria-label={countLabel ? countLabel(tag.count, tag) : undefined}>
                        {tag.count}
                      </span>
                    )}
                    {renamable && (
                      <button
                        ref={(el) => {
                          if (el) rowRefs.current.set(tag.id, el);
                          else rowRefs.current.delete(tag.id);
                        }}
                        type="button"
                        className="ghost-btn icon-btn"
                        aria-label={`Rename tag ${tag.name}`}
                        title="Rename"
                        onClick={() => {
                          setNewColorOpen(false);
                          setEditing({ id: tag.id, mode: 'rename' });
                        }}
                      >
                        <Pencil size={17} aria-hidden="true" />
                      </button>
                    )}
                    {colorable && colors && (
                      <button
                        type="button"
                        className={`ghost-btn icon-btn hp-tag-manager-color-btn${picking ? ' active' : ''}`}
                        aria-label={`Color of tag ${tag.name}`}
                        title="Color"
                        aria-expanded={picking}
                        onClick={() => {
                          setNewColorOpen(false);
                          setEditing(picking ? null : { id: tag.id, mode: 'color' });
                        }}
                      >
                        <Palette size={17} aria-hidden="true" />
                      </button>
                    )}
                    {deletable && <TrashDeleteButton className="row-delete" label={`Delete tag ${tag.name}`} onClick={() => onDelete(tag)} />}
                  </div>
                )}
                {picking && colors && onChangeColor && (
                  <SwatchRow
                    colors={colors}
                    noneLabel={noneLabel}
                    value={tag.color}
                    label={`Color of tag ${tag.name}`}
                    onPick={(color) => {
                      if ((tag.color ?? null) !== color) onChangeColor(tag, color);
                      setEditing(null);
                    }}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </FullScreenView>
  );
}

/** The side menu entry that opens the tags manager, for `SideMenu`'s `extraItems`. */
export function TagsMenuEntry({ onClick, label = 'Tags' }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" className="drawer-item" onClick={onClick}>
      <Tags size={17} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
