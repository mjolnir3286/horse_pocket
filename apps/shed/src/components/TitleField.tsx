import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { TITLE_MAX, type JournalEntry, type JournalType } from '../lib/journal';
import { buildTitleSuggestions, matchTitleSuggestions, medSuggestionCountText, type TitleSuggestion } from '../lib/medSuggestions';

interface TitleFieldProps {
  value: string;
  type: JournalType;
  entries: readonly JournalEntry[];
  onChange: (title: string) => void;
  onPick: (suggestion: TitleSuggestion) => void;
}

/** Title field with suggestions for a tracked type. Picking one fills that title's most recent field values. */
export const TitleField: React.FC<TitleFieldProps> = ({ value, type, entries, onChange, onPick }) => {
  const id = useId();
  const listId = `${id}-list`;
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const all = useMemo(() => buildTitleSuggestions(entries, type), [entries, type]);
  const [typing, setTyping] = useState(false);
  const [active, setActive] = useState(-1);

  const suggestions = useMemo(() => (typing ? matchTitleSuggestions(all, value) : []), [all, typing, value]);
  const open = suggestions.length > 0;
  const activeIndex = active < suggestions.length ? active : -1;
  const optionId = (i: number) => `${id}-opt-${i}`;

  useEffect(() => {
    if (activeIndex >= 0) document.getElementById(optionId(activeIndex))?.scrollIntoView({ block: 'nearest' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) {
        setTyping(false);
        setActive(-1);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  const close = () => {
    setTyping(false);
    setActive(-1);
  };

  const pick = (s: TitleSuggestion) => {
    onPick(s);
    close();
    inputRef.current?.focus();
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const list = typing ? suggestions : matchTitleSuggestions(all, value);
      if (list.length === 0) return;
      event.preventDefault();
      setTyping(true);
      const n = list.length;
      if (event.key === 'ArrowDown') setActive(activeIndex + 1 >= n ? 0 : activeIndex + 1);
      else setActive(activeIndex <= 0 ? n - 1 : activeIndex - 1);
      return;
    }
    if (event.key === 'Enter' && open && activeIndex >= 0) {
      event.preventDefault();
      pick(suggestions[activeIndex]);
      return;
    }
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation();
      event.nativeEvent.stopImmediatePropagation();
      close();
      return;
    }
    if (event.key === 'Tab' && open) close();
  };

  return (
    <div className="field title-suggest-field" ref={wrapRef}>
      <label className="field-label med-name-label" htmlFor={`${id}-input`}>
        Title
      </label>
      <input
        ref={inputRef}
        id={`${id}-input`}
        className="input"
        value={value}
        maxLength={TITLE_MAX}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && activeIndex >= 0 ? optionId(activeIndex) : undefined}
        onChange={(e) => {
          onChange(e.target.value);
          setTyping(true);
          setActive(-1);
        }}
        onKeyDown={onKeyDown}
        onBlur={(e) => {
          const next = e.relatedTarget as Node | null;
          if (next !== inputRef.current && !document.getElementById(listId)?.contains(next)) close();
        }}
      />
      <p className="visually-hidden" role="status" aria-live="polite">
        {medSuggestionCountText(suggestions.length)}
      </p>
      {open && (
        <ul id={listId} className="med-suggest-list" role="listbox" aria-label="Titles logged before">
          {suggestions.map((s, i) => (
            <li
              key={s.key}
              id={optionId(i)}
              role="option"
              aria-selected={i === activeIndex}
              className={`med-suggest-option ${i === activeIndex ? 'is-active' : ''}`}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => pick(s)}
            >
              <span className="med-suggest-name">{s.name}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
