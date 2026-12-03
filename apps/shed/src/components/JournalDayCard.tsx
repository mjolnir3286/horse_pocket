import React from 'react';
import { ChevronDown } from 'lucide-react';
import { journalCount, journalRow } from '../lib/dayCards';
import { lastTakenNote, type JournalEntry } from '../lib/journal';

interface JournalDayCardProps {
  /** The shown day's entries, oldest first. */
  entries: readonly JournalEntry[];
  /** Every visible entry, so a medication row can say when it was last taken. */
  allEntries: readonly JournalEntry[];
  open: boolean;
  onToggle: () => void;
  onOpen: (entry: JournalEntry, trigger: HTMLElement) => void;
}

/** The day's journal entries as a card that starts collapsed. The caller shows it only when there are entries. */
export const JournalDayCard: React.FC<JournalDayCardProps> = ({ entries, allEntries, open, onToggle, onOpen }) => {
  const now = new Date();
  return (
    <section className="card meal-card" aria-labelledby="journal-day-title">
      <div className="meal-head">
        <h3 className="meal-heading">
          <button
            type="button"
            className="summary-toggle meal-toggle"
            aria-expanded={open}
            aria-controls="journal-day-list"
            onClick={onToggle}
          >
            <span id="journal-day-title" className="meal-title">
              Journal
            </span>
            <span className="meal-kcal">{journalCount(entries.length)}</span>
            <ChevronDown size={16} aria-hidden="true" className={`summary-chevron ${open ? 'is-open' : ''}`} />
          </button>
        </h3>
      </div>
      {open && (
        <ul id="journal-day-list" className="entry-list">
          {entries.map((e) => {
            const row = journalRow(e);
            const note = lastTakenNote(e, allEntries, now);
            return (
              <li key={e.id} className="entry-row">
                <button
                  type="button"
                  className="entry-main entry-edit day-row journal-row"
                  aria-label={`Open ${row.title}, ${row.time}${note ? `, ${note}` : ''}`}
                  onClick={(ev) => onOpen(e, ev.currentTarget)}
                >
                  <span className="journal-row-line">
                    <span className="entry-name">
                      {row.mood && <span aria-hidden="true">{row.mood} </span>}
                      {row.title}
                    </span>
                    <span className="entry-kcal journal-time">{row.time}</span>
                  </span>
                  {note && <span className="entry-meta">{note}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
