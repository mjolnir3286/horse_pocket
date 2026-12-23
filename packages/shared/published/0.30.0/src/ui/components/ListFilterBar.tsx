import { ALL_LISTS, type NamedList } from '../../core/namedLists.ts';
import { FilterChips } from './FilterChips.tsx';

export interface ListFilterBarProps {
  lists: readonly NamedList[];
  /** `ALL_LISTS` or a list id. A deleted list's id shows as All. */
  value: string;
  onChange: (value: string) => void;
  /** Accessible name. Defaults to "Filter by list". */
  label?: string;
}

/** "All" plus each custom list as chips (0.30.0, #444). Renders nothing until there is a list. */
export function ListFilterBar({ lists, value, onChange, label = 'Filter by list' }: ListFilterBarProps) {
  if (lists.length === 0) return null;
  const options = [{ value: ALL_LISTS, label: 'All' }, ...lists.map((list) => ({ value: list.id, label: list.name }))];
  return <FilterChips label={label} options={options} value={lists.some((list) => list.id === value) ? value : ALL_LISTS} onChange={onChange} />;
}
