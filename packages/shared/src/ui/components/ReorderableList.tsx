import { useRef, useState, type ReactNode } from 'react';
import { ArrowDownUp, Check, GripVertical } from 'lucide-react';
import { draggedRowCenter, reorderIndexFromCenter, reorderSlots } from '../reorderIndex.ts';

export { draggedRowCenter, reorderIndexFromCenter, reorderSlots };

export interface ReorderableListProps<T> {
  items: readonly T[];
  getId: (item: T) => string;
  onReorder: (items: T[]) => void;
  renderRow: (item: T, reordering: boolean) => ReactNode;
  /** Accessible name for the list. */
  label: string;
  className?: string;
  /** When set, the reorder button is rendered by the caller instead of the list's own header. */
  toolbar?: (button: ReactNode) => ReactNode;
}

function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  if (to < 0 || to >= items.length || from === to) return [...items];
  const next = [...items];
  const [row] = next.splice(from, 1);
  next.splice(to, 0, row);
  return next;
}

/** A list whose rows can be reordered by drag or by arrow keys on the handle (0.35.0). */
export function ReorderableList<T>({ items, getId, onReorder, renderRow, label, className, toolbar }: ReorderableListProps<T>) {
  const [reordering, setReordering] = useState(false);
  const dragFrom = useRef<number | null>(null);
  const dragStart = useRef(0);
  const dragRects = useRef<{ top: number; bottom: number }[]>([]);
  const dragOrder = useRef<number[]>([]);
  const listRef = useRef<HTMLUListElement>(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const move = (from: number, to: number) => {
    const current = itemsRef.current;
    const next = moveItem(current, from, to);
    if (next.some((item, i) => getId(item) !== getId(current[i]))) {
      itemsRef.current = next;
      const order = dragOrder.current;
      if (order.length === next.length) {
        const [moved] = order.splice(from, 1);
        order.splice(to, 0, moved);
      }
      onReorder(next);
    }
  };

  const readRects = () => {
    const rows = listRef.current?.querySelectorAll('.hp-reorder-row');
    if (!rows) return [];
    return [...rows].map((row) => {
      const rect = row.getBoundingClientRect();
      return { top: rect.top, bottom: rect.bottom };
    });
  };

  const indexAt = (clientY: number, currentIndex: number) => {
    const center = draggedRowCenter(clientY, dragStart.current);
    return reorderIndexFromCenter(center, currentIndex, reorderSlots(dragRects.current, dragOrder.current));
  };

  const endDrag = () => {
    dragFrom.current = null;
  };

  return (
    <div className={`hp-reorder${className ? ` ${className}` : ''}`}>
      {(() => {
        const button = (
          <button
            type="button"
            className="ghost-btn icon-btn"
            aria-label={reordering ? 'Done reordering' : 'Reorder'}
            title={reordering ? 'Done reordering' : 'Reorder'}
            aria-pressed={reordering}
            onClick={() => setReordering((v) => !v)}
          >
            {reordering ? <Check size={18} aria-hidden="true" /> : <ArrowDownUp size={18} aria-hidden="true" />}
          </button>
        );
        return toolbar ? toolbar(button) : <div className="hp-reorder-head">{button}</div>;
      })()}
      <ul className="hp-reorder-list" ref={listRef} aria-label={label}>
        {items.map((item, index) => (
          <li key={getId(item)} className="hp-reorder-row">
            {reordering && (
              <button
                type="button"
                className="ghost-btn icon-btn hp-reorder-handle"
                aria-label={`Reorder ${label}`}
                onPointerDown={(event) => {
                  dragFrom.current = index;
                  dragRects.current = readRects();
                  dragOrder.current = itemsRef.current.map((_, i) => i);
                  const rect = dragRects.current[index];
                  const startCenter = rect ? (rect.top + rect.bottom) / 2 : event.clientY;
                  dragStart.current = event.clientY - startCenter;
                  event.currentTarget.setPointerCapture(event.pointerId);
                }}
                onPointerMove={(event) => {
                  if (dragFrom.current == null) return;
                  const to = indexAt(event.clientY, dragFrom.current);
                  if (to === dragFrom.current) return;
                  move(dragFrom.current, to);
                  dragFrom.current = to;
                }}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowUp') {
                    event.preventDefault();
                    move(index, index - 1);
                  }
                  if (event.key === 'ArrowDown') {
                    event.preventDefault();
                    move(index, index + 1);
                  }
                }}
              >
                <GripVertical size={18} aria-hidden="true" />
              </button>
            )}
            <div className="hp-reorder-body">{renderRow(item, reordering)}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}
