import { BookOpen } from 'lucide-react';
import { LORDS_PRAYER_REF, formatRef, lordsPrayerText, verseText, type BibleText, type Ref } from '../lib/bible';
import { dailyVerse } from '../lib/daily';
import { figureById } from '../lib/figures';
import { RefChip } from './RefChip';

interface Props {
  day: string;
  bible: BibleText | null;
  failed: boolean;
  onRetry: () => void;
  translationLabel: string;
  onOpen: (ref: Ref) => void;
  onOpenDaily: (ref: Ref) => void;
}

/** Today's verse only, picked from the local date, with the person who wrote or said it. */
export function DailyBread({ day, bible, failed, onRetry, translationLabel, onOpen, onOpenDaily }: Props) {
  const daily = dailyVerse(day);
  const figure = figureById(daily.figure);
  const text = bible ? verseText(bible, daily.reference) : '';
  const prayer = bible ? lordsPrayerText(bible) : '';
  const [y, m, d] = day.split('-').map(Number);
  const dateLabel = new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  return (
    <section className="view daily" aria-labelledby="daily-title">
      <h2 id="daily-title" className="view-title">
        Daily Bread
      </h2>
      <p className="muted small daily-date">{dateLabel}</p>
      <figure className="card daily-verse">
        {!bible && failed ? (
          <div className="load-failed" role="alert">
            <p>Couldn't load the text.</p>
            <button type="button" className="secondary-btn" onClick={onRetry}>
              Try again
            </button>
          </div>
        ) : (
          <blockquote className="daily-text">{text || <span className="muted">…</span>}</blockquote>
        )}
        <figcaption className="daily-ref">
          <span className="daily-ref-text">{formatRef(daily.reference)}</span>
          <span className="translation-tag">{translationLabel}</span>
        </figcaption>
        <button type="button" className="primary-btn daily-open" onClick={() => onOpenDaily(daily.reference)}>
          <BookOpen size={16} aria-hidden="true" />
          <span>Read in context</span>
        </button>
      </figure>
      {figure && (
        <article className="card figure-card" aria-labelledby="daily-figure">
          <h3 id="daily-figure" className="figure-name">
            {figure.name}
          </h3>
          <p className="muted small figure-meta">
            {daily.role} · {figure.era}
            {figure.life ? ` · ${figure.life}` : ''}
          </p>
          <p className="figure-note">{figure.note}</p>
          <div className="ref-chips" aria-label="Key passages">
            {figure.refs.map((r) => (
              <RefChip key={r} refValue={r} onOpen={onOpen} />
            ))}
          </div>
        </article>
      )}
      {bible && prayer && (
        <section className="lords-prayer" aria-labelledby="lords-prayer-title">
          <div className="lords-prayer-head">
            <h3 id="lords-prayer-title" className="lords-prayer-title">
              The Lord's Prayer
            </h3>
            <button
              type="button"
              className="lords-prayer-ref"
              onClick={() => onOpen(LORDS_PRAYER_REF)}
              aria-label={`Open ${formatRef(LORDS_PRAYER_REF)}`}
            >
              {formatRef(LORDS_PRAYER_REF)}
            </button>
          </div>
          <p className="lords-prayer-text">{prayer}</p>
        </section>
      )}
    </section>
  );
}
