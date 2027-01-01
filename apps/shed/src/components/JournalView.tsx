import React, { useMemo } from 'react';
import { EmptyMatches, applyListQuery } from '@hp/shared';
import { journalSearchText, lastLoggedNote, type JournalEntry, type JournalType, type TitleColor } from '../lib/journal';
import { journalRow } from '../lib/dayCards';
import { formatDay } from '../lib/dates';
import { LinkedText } from './LinkedText';

interface JournalViewProps {
  today: string;
  types: readonly JournalType[];
  titleColors: readonly TitleColor[];
  entries: readonly JournalEntry[];
  onOpen: (entry: JournalEntry, trigger: HTMLElement) => void;
  query: string;
}

/** Journal tab: a list of entries by date and time. */
export const JournalView: React.FC<JournalViewProps> = ({ today, types, titleColors, entries, onOpen, query }) => {
  const searching = query.trim() !== '';
  const shown = useMemo(() => {
    const list = searching
      ? applyListQuery([...entries], { query, textOf: (e) => journalSearchText(e, types), compare: (a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0) })
      : [...entries].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
    return list;
  }, [entries, query, searching, types]);

  const groups = useMemo(() => {
    const map = new Map<string, JournalEntry[]>();
    for (const e of shown) {
      const list = map.get(e.date);
      if (list) list.push(e);
      else map.set(e.date, [e]);
    }
    return [...map.entries()];
  }, [shown]);

  const row = (e: JournalEntry) => {
    const type = types.find((t) => t.id === e.typeId);
    const r = journalRow(e, type);
    const hue = type?.trackByTitle
      ? titleColors.find((c) => c.typeId === e.typeId && c.key === e.title.trim().toLowerCase())?.hue ?? type.hue
      : type?.hue ?? 200;
    const note = lastLoggedNote(e, entries, type);
    return (
      <li key={e.id} className="entry-row">
        <button
          type="button"
          className="entry-main entry-edit day-row journal-row"
          aria-label={`Open ${r.title}, ${r.time}`}
          onClick={(ev) => onOpen(e, ev.currentTarget)}
        >
          <span className="journal-row-line">
            <span className="jr-dot jr-hue" style={{ ['--jr-h' as string]: String(hue) }} aria-hidden="true" />
            <span className="entry-name">
              {r.mood && <span aria-hidden="true">{r.mood} </span>}
              {r.title}
              {r.preview && (
                <span className="muted">
                  {' '}
                  · <LinkedText value={r.preview} />
                </span>
              )}
            </span>
            <span className="entry-kcal journal-time">{r.time}</span>
          </span>
          {note && <span className="muted small">{note}</span>}
        </button>
      </li>
    );
  };

  return (
    <div className="view journal-view">
      <h2 className="view-title">Journal</h2>
      {searching && shown.length === 0 ? (
        <EmptyMatches listName="journal entries" />
      ) : shown.length === 0 ? (
        <p className="meal-empty">No entries. Tap + to add one.</p>
      ) : (
        groups.map(([day, list]) => (
          <section key={day} className="card" aria-label={formatDay(day, today)}>
            <h3 className="card-title">{formatDay(day, today)}</h3>
            <ul className="entry-list">{list.map(row)}</ul>
          </section>
        ))
      )}
      <p className="muted small">Entries are saved on this device only, so back them up. They never change your calories. Not medical advice.</p>
    </div>
  );
};
