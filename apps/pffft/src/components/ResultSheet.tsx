import type { RefObject } from 'react';
import { ModalSheet } from '@hp/shared';
import type { ChallengeScore } from '../lib/scoring';
import type { Level } from '../lib/levels';
import { Stars } from './LevelsSheet';

interface Props {
  open: boolean;
  onClose: () => void;
  level: Level;
  levelNumber: number;
  result: ChallengeScore | null;
  best: number;
  newBest: boolean;
  /** Set when the next level is open. */
  onNext: (() => void) | null;
  restoreFocusRef: RefObject<HTMLElement | null>;
}

export function ResultSheet({ open, onClose, level, levelNumber, result, best, newBest, onNext, restoreFocusRef }: Props) {
  if (!result) return null;
  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      kicker={'Level ' + levelNumber}
      title={level.name}
      restoreFocusRef={restoreFocusRef}
      showDismissButton={false}
    >
      <div className="result">
        <Stars count={result.stars} size={34} />
        <p className="result-score">{result.score}</p>
        <dl className="result-lines">
          <div>
            <dt>Match</dt>
            <dd>{Math.round(result.match * 100)}%</dd>
          </div>
          <div>
            <dt>
              {result.balloons} {result.balloons === 1 ? 'balloon' : 'balloons'} (par {level.par})
            </dt>
            <dd>+{result.bonus}</dd>
          </div>
          <div>
            <dt>Best</dt>
            <dd>{newBest ? 'New best!' : best}</dd>
          </div>
        </dl>
        {result.stars === 0 && <p className="small muted">Cover more of the shape for a star.</p>}
      </div>
      <div className="hp-form-actions">
        <button type="button" className="secondary-btn" onClick={onClose}>
          Keep building
        </button>
        {onNext && (
          <button type="button" className="primary-btn" onClick={onNext}>
            Next level
          </button>
        )}
      </div>
    </ModalSheet>
  );
}
