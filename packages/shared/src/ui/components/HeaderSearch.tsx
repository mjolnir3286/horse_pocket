import { useEffect, useId, useRef, type FormEvent, type KeyboardEvent } from 'react';
import { Globe, Search, X } from 'lucide-react';
import { searchPlaceholder, searchQueryForTab, type HeaderSearchMode } from '../listQuery.ts';
import { headerSearchSubmit } from '../headerSearchSubmit.ts';

export interface HeaderSearchProps {
  /** Active tab. Changing it clears the text. The text is not stored. */
  tabKey: string;
  /** `local` filters the open list as you type. `online` searches on submit. */
  mode: HeaderSearchMode;
  value: string;
  onValueChange: (value: string) => void;
  /**
   * Discover only. Called with the trimmed text when the form is submitted.
   * List tabs never call this. The app does the online search itself.
   */
  onSubmit?: (query: string) => void;
  /** Accessible name. Defaults to the placeholder for `mode`. */
  label?: string;
  /** Replaces the placeholder for `mode`. */
  placeholder?: string;
  /** Disables the submit button while an online search is in flight. */
  busy?: boolean;
  id?: string;
}

/**
 * One search field for the app header, outside the tabs.
 * Leave this mounted and pass `tabKey`. A remount cannot tell that the tab changed.
 * A magnifying glass means the current list. A globe means Discover.
 * The icon-only magnifier submit button (accessible name "Search") shows in both modes, so the bar
 * looks the same on every tab (#175 item 3).
 */
export function HeaderSearch({
  tabKey,
  mode,
  value,
  onValueChange,
  onSubmit,
  label,
  placeholder,
  busy = false,
  id,
}: HeaderSearchProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const placeholderText = placeholder ?? searchPlaceholder(mode);
  const labelText = label ?? placeholderText;
  const onValueChangeRef = useRef(onValueChange);
  const seenTab = useRef(tabKey);
  onValueChangeRef.current = onValueChange;

  useEffect(() => {
    const next = searchQueryForTab(seenTab.current, tabKey, value);
    if (seenTab.current === tabKey) return;
    seenTab.current = tabKey;
    if (next !== value) onValueChangeRef.current(next);
  }, [tabKey, value]);

  const clear = () => onValueChange('');
  const inputRef = useRef<HTMLInputElement>(null);

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Escape' || value === '') return;
    event.preventDefault();
    event.stopPropagation();
    clear();
  };

  const onFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = headerSearchSubmit(mode, value, busy);
    if (result.action === 'search') onSubmit?.(result.query);
    else if (result.action === 'dismiss-keyboard') inputRef.current?.blur();
  };

  const Icon = mode === 'online' ? Globe : Search;

  return (
    <form className="hp-header-search" data-mode={mode} role="search" onSubmit={onFormSubmit}>
      <div className="search-box">
        <Icon size={18} className="search-icon" aria-hidden="true" />
        <label className="visually-hidden" htmlFor={inputId}>
          {labelText}
        </label>
        <input
          ref={inputRef}
          id={inputId}
          type="search"
          className="search-input"
          placeholder={placeholderText}
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          onKeyDown={onKeyDown}
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
        />
        {value !== '' && (
          <button type="button" className="search-clear" onClick={clear} aria-label="Clear search">
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      <button
        type="submit"
        className="primary-btn search-submit"
        aria-label="Search"
        aria-busy={mode === 'online' && busy ? true : undefined}
        disabled={mode === 'online' && busy}
      >
        <Search size={18} aria-hidden="true" />
      </button>
    </form>
  );
}
