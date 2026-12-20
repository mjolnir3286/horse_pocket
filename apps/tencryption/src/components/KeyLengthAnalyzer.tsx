import { ENGLISH_IOC, RANDOM_IOC, averageIoc, lettersOnly, repeatSpacings } from '../lib/cipher';
import { MAX_PERIOD, MIN_PERIOD } from '../lib/puzzles';

/**
 * The Key length tool: for each guessed key length, the average index of coincidence of the
 * streams, as bars against English and random levels, plus repeated runs and their spacing.
 */
export function KeyLengthAnalyzer({ cipher }: { cipher: string }) {
  const lengths = Array.from({ length: MAX_PERIOD - MIN_PERIOD + 1 }, (_, i) => MIN_PERIOD + i);
  const values = lengths.map((n) => averageIoc(cipher, n));
  const top = Math.max(ENGLISH_IOC * 1.15, ...values);
  const floor = RANDOM_IOC * 0.8;
  const pct = (v: number) => Math.min(100, Math.max(4, ((v - floor) / (top - floor)) * 100));
  const repeats = repeatSpacings(cipher);
  const enough = lettersOnly(cipher).length >= 40;
  return (
    <div className="keylen">
      <div className="keylen-chart" role="img" aria-label={'Match rate by key length: ' + lengths.map((n, i) => n + ': ' + values[i].toFixed(3)).join(', ')}>
        <span className="keylen-line is-english" style={{ bottom: pct(ENGLISH_IOC) + '%' }} aria-hidden="true" />
        <span className="keylen-line is-random" style={{ bottom: pct(RANDOM_IOC) + '%' }} aria-hidden="true" />
        {lengths.map((n, i) => (
          <span className="keylen-bar" key={n} title={n + ': ' + values[i].toFixed(3)}>
            <span className="keylen-fill" style={{ height: pct(values[i]) + '%' }} />
          </span>
        ))}
      </div>
      <div className="keylen-axis" aria-hidden="true">
        {lengths.map((n) => (
          <span key={n}>{n}</span>
        ))}
      </div>
      <div className="counter-legend small muted">
        <span>
          <i className="legend-swatch is-intercept" /> Match rate
        </span>
        <span>
          <i className="legend-line is-english" /> English
        </span>
        <span>
          <i className="legend-line is-random" /> Random
        </span>
      </div>
      {enough && repeats.length > 0 && (
        <ul className="keylen-repeats small">
          {repeats.map((r) => (
            <li key={r.run}>
              <span className="mono">{r.run}</span> repeats {r.spacing} letters apart
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
