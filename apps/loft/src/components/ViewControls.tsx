import { useId, useState, type ReactNode } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import type { ChipOption, SortOption } from '../lib/views';

interface SortSelectProps<K extends string> {
  options: ReadonlyArray<SortOption<K>>;
  value: K;
  onChange: (raw: string) => void;
}

/** The Sort menu with a visible label (visually hidden on narrow screens, like Couch). */
export function SortSelect<K extends string>({ options, value, onChange }: SortSelectProps<K>) {
  const id = useId();
  return (
    <div className="sort-control">
      <label className="section-meta sort-label" htmlFor={id}>
        Sort
      </label>
      <select id={id} className="sort-select" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

interface ChipGroupProps<V extends string | number> {
  label: string;
  options: ReadonlyArray<ChipOption<string> | { value: V; label: string }>;
  value: V;
  onChange: (v: V) => void;
}

export function ChipGroup<V extends string | number>({ label, options, value, onChange }: ChipGroupProps<V>) {
  return (
    <div className="chip-scroll" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          className={`filter-chip ${o.value === value ? 'active' : ''}`}
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value as V)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" className={`filter-chip toggle-chip ${checked ? 'active' : ''}`} aria-pressed={checked} onClick={() => onChange(!checked)}>
      {label}
    </button>
  );
}

interface ControlsProps {
  sort: ReactNode;
  /** Extra filters, hidden behind the Filters button until needed. */
  filters?: ReactNode;
  /** How many filters are not at their default, shown on the button. */
  activeCount?: number;
  leading?: ReactNode;
}

/** One row: optional leading chips, the Sort menu, and a Filters button that opens a panel. */
export function ViewControls({ sort, filters, activeCount = 0, leading }: ControlsProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <div className="view-controls">
      <div className="view-controls-row">
        <div className="view-controls-left">{leading}</div>
        <div className="view-controls-right">
          {sort}
          {filters && (
            <button
              type="button"
              className={`control-btn ${activeCount > 0 ? 'active' : ''}`}
              aria-expanded={open}
              aria-controls={panelId}
              onClick={() => setOpen((v) => !v)}
            >
              <SlidersHorizontal size={15} aria-hidden="true" />
              <span>Filters{activeCount > 0 ? ` (${activeCount})` : ''}</span>
            </button>
          )}
        </div>
      </div>
      {filters && open && (
        <div id={panelId} className="filter-panel">
          {filters}
        </div>
      )}
    </div>
  );
}
