import { useEffect, useId, useLayoutEffect, useRef, useState, type ComponentType, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { MoreVertical } from 'lucide-react';
import { useBackToClose } from '../hooks/useBackToClose.ts';

export type ActionMenuIcon = ComponentType<{ size?: number; 'aria-hidden'?: boolean | 'true' | 'false' }>;

export interface ActionMenuItem {
  /** Stable key. Defaults to the label. */
  id?: string;
  label: string;
  /** Mini Lucide icon shown before the label. Use the same icon if the action also appears as an icon button. */
  icon: ActionMenuIcon;
  onSelect: () => void;
  /** Tints the item for a destructive action. */
  danger?: boolean;
  disabled?: boolean;
}

export interface ActionMenuProps {
  items: readonly ActionMenuItem[];
  /** Accessible name and tooltip of the trigger. Defaults to "More actions". */
  label?: string;
  className?: string;
  /** Trigger icon size. Defaults to 18. */
  size?: number;
}

const GAP = 4;
const EDGE = 8;

/**
 * An icon-only ellipsis button that opens a small menu of labeled actions, each with a mini icon
 * (0.31.0, #444). The menu opens under the button (above it near the bottom of the screen), stays
 * inside the viewport, and closes on an outside tap, Escape, Android/browser Back, or after picking
 * an item. Taps on the button and menu don't reach the row or card underneath.
 */
export function ActionMenu({ items, label = 'More actions', className, size = 18 }: ActionMenuProps) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const close = (focusTrigger: boolean) => {
    setOpen(false);
    if (focusTrigger) triggerRef.current?.focus();
  };
  useBackToClose(open, () => setOpen(false));

  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    const place = () => {
      const trigger = triggerRef.current;
      const menu = menuRef.current;
      if (!trigger || !menu) return;
      const t = trigger.getBoundingClientRect();
      const w = menu.offsetWidth;
      const h = menu.offsetHeight;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let top = t.bottom + GAP;
      if (top + h > vh - EDGE && t.top - GAP - h >= EDGE) top = t.top - GAP - h;
      top = Math.max(EDGE, Math.min(top, vh - EDGE - h));
      const left = Math.max(EDGE, Math.min(t.right - w, vw - EDGE - w));
      setPos({ top, left });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, items.length]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (menuRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      setOpen(false);
    };
    // Capture phase, so Escape closes only the menu and not the sheet or selection it sits in.
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      close(true);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !pos) return;
    const first = menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]:not([disabled])');
    first?.focus();
  }, [open, pos !== null]);

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const list = Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])') ?? []);
    if (list.length === 0) return;
    const index = list.indexOf(document.activeElement as HTMLElement);
    let next = -1;
    if (event.key === 'ArrowDown') next = (index + 1) % list.length;
    else if (event.key === 'ArrowUp') next = (index - 1 + list.length) % list.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = list.length - 1;
    else if (event.key === 'Tab') {
      setOpen(false);
      return;
    }
    if (next < 0) return;
    event.preventDefault();
    list[next].focus();
  };

  const menu = open ? (
    <div
      ref={menuRef}
      id={menuId}
      className="hp-action-menu"
      role="menu"
      aria-label={label}
      style={pos ? { top: pos.top, left: pos.left } : { top: 0, left: 0, visibility: 'hidden' }}
      onKeyDown={onMenuKeyDown}
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id ?? item.label}
            type="button"
            role="menuitem"
            tabIndex={-1}
            className={`hp-action-menu-item${item.danger ? ' is-danger' : ''}`}
            disabled={item.disabled}
            onClick={(event) => {
              event.stopPropagation();
              // Return focus to the button first, so a sheet this opens gives focus back to it.
              close(true);
              item.onSelect();
            }}
          >
            <Icon size={16} aria-hidden="true" />
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  ) : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`ghost-btn icon-btn hp-action-menu-trigger${className ? ` ${className}` : ''}`}
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        data-no-select=""
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation();
          setOpen((value) => !value);
        }}
      >
        <MoreVertical size={size} aria-hidden="true" />
      </button>
      {menu && typeof document !== 'undefined' ? createPortal(menu, document.body) : null}
    </>
  );
}
