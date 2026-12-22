import { BookOpen } from 'lucide-react';
import { sectionName } from '../lib/catalog';
import { dailyEntry, resolvePassage } from '../lib/daily';
import { founderById } from '../lib/founders';
import { sectionText, type Library, type Ref } from '../lib/library';
import { FounderDetails } from './FounderDetails';

interface Props {
  day: string;
  library: Library | null;
  failed: boolean;
  onRetry: () => void;
  onOpen: (ref: Ref) => void;
  onOpenDaily: (ref: Ref) => void;
}

const PREAMBLE: Ref = { docId: 'constitution', sectionId: 'preamble' };

/** Today's passage, picked from the local date, with the person who wrote it. */
export function DailyPassage({ day, library, failed, onRetry, onOpen, onOpenDaily }: Props) {
  const entry = dailyEntry(day);
  const passage = library ? resolvePassage(library, entry) : null;
  const founder = entry.founder ? founderById(entry.founder) : undefined;
  const preamble = library ? sectionText(library, PREAMBLE.docId, PREAMBLE.sectionId)?.paras[0] : '';
  const [y, m, d] = day.split('-').map(Number);
  const dateLabel = new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  return (
    <section className="view daily" aria-labelledby="daily-title">
      <h2 id="daily-title" className="view-title">
        Daily
      </h2>
      <p className="muted small daily-date">{dateLabel}</p>
      <figure className="card daily-verse">
        {!library && failed ? (
          <div className="load-failed" role="alert">
            <p>Couldn't load the text.</p>
            <button type="button" className="secondary-btn" onClick={onRetry}>
              Try again
            </button>
          </div>
        ) : (
          <blockquote className="daily-text">{passage?.text ?? <span className="muted">…</span>}</blockquote>
        )}
        <figcaption className="daily-ref">
          <span className="daily-ref-text">{sectionName(entry.docId, entry.sectionId)}</span>
          <span className="muted small">{entry.author}</span>
        </figcaption>
        <button type="button" className="primary-btn daily-open" disabled={!passage} onClick={() => passage && onOpenDaily(passage.ref)}>
          <BookOpen size={16} aria-hidden="true" />
          <span>Read in context</span>
        </button>
      </figure>
      {founder && (
        <article className="card figure-card" aria-labelledby="daily-figure">
          <h3 id="daily-figure" className="figure-name">
            {founder.name}
          </h3>
          <FounderDetails founder={founder} onOpen={onOpen} />
        </article>
      )}
      {preamble && (
        <section className="preamble" aria-labelledby="preamble-title">
          <div className="preamble-head">
            <h3 id="preamble-title" className="preamble-title">
              The Preamble
            </h3>
            <button type="button" className="preamble-ref" onClick={() => onOpen(PREAMBLE)} aria-label="Open the Preamble">
              Constitution
            </button>
          </div>
          <p className="preamble-text">{preamble}</p>
        </section>
      )}
    </section>
  );
}
