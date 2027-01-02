import { useId } from 'react';
import { ALL_LISTS, type NamedList } from '../../core/namedLists.ts';

export interface ListFilterBarProps {
  lists: readonly NamedList[];
  /** `ALL_LISTS` or a list id. A deleted list's id shows as the first option. */
  value: string;
  onChange: (value: string) => void;
  /** Accessible name. Defaults to "Filter by list". */
  label?: string;
  /** Text of the first option, which shows every item. Defaults to "All"; an app can pass its own name, such as "Watchlist" (0.31.0). */
  allLabel?: string;
}

/** A compact dropdown: every item first, then each custom list (0.30.0, #444; a dropdown since 0.31.0). Renders nothing until there is a list. */
export function ListFilterBar({ lists, value, onChange, label = 'Filter by list', allLabel = 'All' }: ListFilterBarProps) {
  const id = useId();
  if (lists.length === 0) return null;
  const current = lists.some((list) => list.id === value) ? value : ALL_LISTS;
  return (
    <div className="sort-control hp-sort-control hp-list-select">
      <select id={id} className="sort-select" aria-label={label} value={current} onChange={(event) => onChange(event.target.value)}>
        <option value={ALL_LISTS}>{allLabel}</option>
        {lists.map((list) => (
          <option key={list.id} value={list.id}>
            {list.name}
          </option>
        ))}
      </select>
    </div>
  );
}
