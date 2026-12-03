import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { JournalEntry } from '../lib/journal';
import { AddView } from './AddView';
import { JournalAddCard } from './JournalAddCard';

type Panel = 'food' | 'journal';

interface AddTabProps {
  /** Props for the food form, passed straight to AddView. */
  food: React.ComponentProps<typeof AddView>;
  /** The Journal is off by default. With it off this is the plain Add food view. */
  journalEnabled: boolean;
  onAddJournal: (entry: JournalEntry) => void;
}

const PANELS: { key: Panel; label: string }[] = [
  { key: 'food', label: 'Add food' },
  { key: 'journal', label: 'Add journal entry' },
];

/** Add tab: "Add food" and "Add journal entry" as two expandable cards side by side. */
export const AddTab: React.FC<AddTabProps> = ({ food, journalEnabled, onAddJournal }) => {
  const [open, setOpen] = useState<Panel>('food');
  if (!journalEnabled) return <AddView {...food} />;
  // The header search filters saved foods, so while it is in use the Add food block and the Journal
  // both step aside, and only the saved-foods results show.
  const searching = food.query.trim() !== '';
  return (
    <div className="view add-tab">
      <div className="add-switch" role="group" aria-label="What to add" hidden={searching}>
        {PANELS.map((p) => {
          const expanded = open === p.key;
          return (
            <button
              key={p.key}
              type="button"
              className={`card add-switch-btn ${expanded ? 'is-open' : ''}`}
              aria-expanded={expanded}
              aria-controls={`add-panel-${p.key}`}
              onClick={() => setOpen(p.key)}
            >
              <span className="add-switch-label">{p.label}</span>
              <ChevronDown size={16} aria-hidden="true" className={`summary-chevron ${expanded ? 'is-open' : ''}`} />
            </button>
          );
        })}
      </div>
      <div id="add-panel-food" hidden={!searching && open !== 'food'}>
        <AddView {...food} hideTitle />
      </div>
      <div id="add-panel-journal" hidden={searching || open !== 'journal'}>
        <JournalAddCard onAdd={onAddJournal} />
      </div>
    </div>
  );
};
