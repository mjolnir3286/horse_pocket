import React from 'react';
import { JOURNAL_KINDS, formatClock, type JournalEntry } from '../lib/journal';

interface JournalDayCardProps {
  entries: readonly JournalEntry[];
  onOpen: (entry: JournalEntry, trigger: HTMLElement) => void;
}

/** The day's journal entries, oldest first. Shows nothing on a day without any. */
export const JournalDayCard: React.FC<JournalDayCardProps> = ({ entries, onOpen }) => {
  if (entries.length === 0) return null;
  return (
    <section className="card meal-card journal-day-card" aria-labelledby="journal-day-title">
      <div className="meal-head">
        <h3 id="journal-day-title" className="meal-title">
          Journal
        </h3>
      </div>
      <ul className="entry-list">
        {entries.map((e) => {
          const kind = JOURNAL_KINDS.find((k) => k.key === e.kind)?.label ?? 'Note';
          const name = e.title || kind;
          const detail = e.kind === 'medication' ? e.dose : e.text.replace(/\s+/g, ' ').trim();
          return (
            <li key={e.id} className="entry-row">
              <button
                type="button"
                className="entry-main entry-edit"
                aria-label={`Open ${kind.toLowerCase()} entry ${name}`}
                onClick={(ev) => onOpen(e, ev.currentTarget)}
              >
                <span className="entry-name">
                  {e.mood && <span aria-hidden="true">{e.mood} </span>}
                  {name}
                </span>
                <span className="entry-meta journal-meta">
                  {kind} · {formatClock(new Date(e.at), new Date(e.at))}
                  {detail && ` · ${detail}`}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
