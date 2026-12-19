import { useId } from 'react';
import { useMediaQuery } from '../hooks/useMediaQuery.ts';
import { pickOption, type SortOption } from '../listQuery.ts';

export interface SortSelectProps<K extends string> {
  options: readonly SortOption<K>[];
  value: K;
  onChange: (value: K) => void;
  /** Use `shortLabel` instead of following the 520px row. */
  compact?: boolean;
  label?: string;
  id?: string;
}

/** The sort menu used on Upcoming and the Watchlist. The app supplies the options. */
export function SortSelect<K extends string>({ options, value, onChange, compact, label = 'Sort', id }: SortSelectProps<K>) {
  const autoId = useId();
  const selectId = id ?? autoId;
  const narrow = useMediaQuery('(max-width: 520px)');
  const useShort = compact ?? narrow;

  return (
    <div className="sort-control hp-sort-control">
      <label className="sort-label" htmlFor={selectId}>
        {label}
      </label>
      <select
        id={selectId}
        className="sort-select"
        value={value}
        onChange={(event) => {
          const next = pickOption(options, event.target.value, value);
          if (next !== value) onChange(next);
        }}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {useShort && option.shortLabel ? option.shortLabel : option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
