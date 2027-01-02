import { useRef, useState, type ReactNode } from 'react';
import { ArrowDownUp, Check, GripVertical } from 'lucide-react';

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

  const move = (from: number, to: number) => {
    const next = moveItem(items, from, to);
    if (next.some((item, i) => getId(item) !== getId(items[i]))) onReorder(next);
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
      <ul className="hp-reorder-list" aria-label={label}>
        {items.map((item, index) => (
          <li
            key={getId(item)}
            className="hp-reorder-row"
            onPointerEnter={(event) => {
              if (!reordering || dragFrom.current == null || event.buttons === 0) return;
              move(dragFrom.current, index);
              dragFrom.current = index;
            }}
          >
            {reordering && (
              <button
                type="button"
                className="ghost-btn icon-btn hp-reorder-handle"
                aria-label={`Reorder ${label}`}
                onPointerDown={(event) => {
                  dragFrom.current = index;
                  event.currentTarget.setPointerCapture(event.pointerId);
                }}
                onPointerUp={() => {
                  dragFrom.current = null;
                }}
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
