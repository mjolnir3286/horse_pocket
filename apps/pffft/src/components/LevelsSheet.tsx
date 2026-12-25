import type { RefObject } from 'react';
import { Check, Lock, Star } from 'lucide-react';
import { FullScreenView } from '@hp/shared';
import { LEVELS } from '../lib/levels';
import { isUnlocked, type LevelProgress } from '../lib/data';

interface Props {
  open: boolean;
  onClose: () => void;
  progress: Readonly<Record<string, LevelProgress>>;
  currentId: string;
  onPick: (levelId: string) => void;
  restoreFocusRef: RefObject<HTMLElement | null>;
}

export function Stars({ count, size = 16 }: { count: number; size?: number }) {
  return (
    <span className="stars" aria-label={count + (count === 1 ? ' star' : ' stars')}>
      {[1, 2, 3].map((n) => (
        <Star key={n} size={size} aria-hidden="true" className={n <= count ? 'star-on' : 'star-off'} />
      ))}
    </span>
  );
}

export function LevelsSheet({ open, onClose, progress, currentId, onPick, restoreFocusRef }: Props) {
  return (
    <FullScreenView open={open} onClose={onClose} kicker="Challenge" title="Levels" layout="chrome" restoreFocusRef={restoreFocusRef}>
      <ol className="level-list">
        {LEVELS.map((level, i) => {
          const unlocked = isUnlocked(progress, i);
          const p = progress[level.id];
          return (
            <li key={level.id}>
              <button
                type="button"
                className={'level-item' + (level.id === currentId ? ' level-current' : '')}
                disabled={!unlocked}
                aria-current={level.id === currentId ? 'true' : undefined}
                onClick={() => onPick(level.id)}
              >
                <span className="level-num">{i + 1}</span>
                <span className="level-name">{level.name}</span>
                {unlocked ? (
                  <>
                    <Stars count={p?.stars ?? 0} />
                    <span className="level-best small muted">{p ? 'Best ' + p.best : ''}</span>
                    {p && p.stars > 0 ? <Check size={16} aria-label="Cleared" /> : <span className="level-check" />}
                  </>
                ) : (
                  <Lock size={16} aria-label="Locked" className="muted" />
                )}
              </button>
            </li>
          );
        })}
      </ol>
    </FullScreenView>
  );
}
