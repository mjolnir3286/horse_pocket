import type { ChipOption } from '../listQuery.ts';

export interface FilterChipsProps<V extends string | number> {
  /** Accessible name, for example "Filter by type". */
  label: string;
  options: readonly ChipOption<V>[];
  value: V;
  onChange: (value: V) => void;
}

/** Single-select chips, the same shape as Discover's All / Shows / Movies. */
export function FilterChips<V extends string | number>({ label, options, value, onChange }: FilterChipsProps<V>) {
  return (
    <div className="chip-scroll hp-chip-scroll" role="group" aria-label={label}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={String(option.value)}
            type="button"
            className={selected ? 'filter-chip active' : 'filter-chip'}
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
