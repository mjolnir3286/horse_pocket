import React, { useEffect, useState } from 'react';
import { Pill } from 'lucide-react';
import { lastTaken, lastTakenLabel, type JournalEntry } from '../lib/journal';

interface LastTakenCardProps {
  entries: readonly JournalEntry[];
  onOpen: (entry: JournalEntry, trigger: HTMLElement) => void;
}

/** One line per medication with how long ago it was last taken. Shows nothing when there are none. */
export const LastTakenCard: React.FC<LastTakenCardProps> = ({ entries, onOpen }) => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  const items = lastTaken(entries, now);
  if (items.length === 0) return null;
  return (
    <section className="card last-taken-card" aria-label="Last taken">
      <ul className="entry-list">
        {items.map(({ name, entry }) => {
          const when = lastTakenLabel(entry.at, now);
          return (
            <li key={entry.id} className="entry-row">
              <button
                type="button"
                className="entry-main entry-edit last-taken-row"
                aria-label={`${name}, last taken ${when}. Open entry`}
                onClick={(ev) => onOpen(entry, ev.currentTarget)}
              >
                <Pill size={15} aria-hidden="true" className="last-taken-icon" />
                <span className="entry-name">{name}</span>
                <span className="entry-meta last-taken-when">{when}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
