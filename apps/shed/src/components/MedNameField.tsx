import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { TITLE_MAX, type JournalEntry } from '../lib/journal';
import { buildMedSuggestions, matchMedSuggestions, medSuggestionCountText, type MedSuggestion } from '../lib/medSuggestions';

interface MedNameFieldProps {
  value: string;
  /** Journal entries already saved on this device. The suggestions are built from these. */
  entries: readonly JournalEntry[];
  onChange: (title: string) => void;
  /** A suggestion was picked: fill the name and that medication's most recent non-empty dose. */
  onPick: (suggestion: MedSuggestion) => void;
  /** The Dose field, placed beside the name; the list spans the full row under both. */
  doseField: React.ReactNode;
}

/**
 * The Medication name field with an in-app list of medications logged before (#194).
 * A combobox: Down/Up move through the list, Enter picks, Escape closes the list only.
 * Not the browser's <datalist>, and autocomplete is off.
 */
export const MedNameField: React.FC<MedNameFieldProps> = ({ value, entries, onChange, onPick, doseField }) => {
  const id = useId();
  const listId = `${id}-list`;
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const all = useMemo(() => buildMedSuggestions(entries), [entries]);
  /** The list only opens while the user is typing here, or presses Down in it. */
  const [typing, setTyping] = useState(false);
  const [active, setActive] = useState(-1);

  const suggestions = useMemo(() => (typing ? matchMedSuggestions(all, value) : []), [all, typing, value]);
  const open = suggestions.length > 0;
  const activeIndex = active < suggestions.length ? active : -1;
  const optionId = (i: number) => `${id}-opt-${i}`;

  useEffect(() => {
    if (activeIndex >= 0) document.getElementById(optionId(activeIndex))?.scrollIntoView({ block: 'nearest' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex]);

  // Tapping or clicking elsewhere closes the list.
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

  const pick = (s: MedSuggestion) => {
    onPick(s);
    close();
    inputRef.current?.focus();
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const list = typing ? suggestions : matchMedSuggestions(all, value);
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
      // Close only the list; the Add sheet's Escape-to-close listens on the document.
      event.preventDefault();
      event.stopPropagation();
      event.nativeEvent.stopImmediatePropagation();
      close();
      return;
    }
    if (event.key === 'Tab' && open) close();
  };

  const label = (
    <label className="field-label med-name-label" htmlFor={`${id}-input`}>
      Medication name
    </label>
  );

  return (
    <div className="field grow med-name-field" ref={wrapRef}>
      {label}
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
          // Moving into Dose or anywhere else closes the list; the options themselves keep focus here.
          if (next !== inputRef.current && !document.getElementById(listId)?.contains(next)) close();
        }}
      />
      {doseField}
      <p className="visually-hidden" role="status" aria-live="polite">
        {medSuggestionCountText(suggestions.length)}
      </p>
      {open && (
        <ul id={listId} className="med-suggest-list" role="listbox" aria-label="Medications logged before">
          {suggestions.map((s, i) => (
            <li
              key={s.key}
              id={optionId(i)}
              role="option"
              aria-selected={i === activeIndex}
              className={`med-suggest-option ${i === activeIndex ? 'is-active' : ''}`}
              // Keep focus in the input so the list stays open until the tap lands.
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => pick(s)}
            >
              <span className="med-suggest-name">{s.name}</span>
              {s.dose && <span className="med-suggest-dose">{s.dose}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
