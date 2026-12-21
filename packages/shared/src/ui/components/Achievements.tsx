import { useEffect, useId, type RefObject } from 'react';
import { Lock, Trophy } from 'lucide-react';
import type { Achievements } from '../../core/achievements.ts';
import { useAchievements } from '../hooks/useAchievements.ts';
import { FullScreenView } from './FullScreenView.tsx';

const TOAST_MS = 4000;

/** The one gold trophy every achievement uses. */
export function TrophyIcon({ size = 17 }: { size?: number }) {
  return <Trophy size={size} className="achievement-trophy" aria-hidden="true" />;
}

/** A small, quiet toast when something is earned. Render it once near the top of the app. */
export function AchievementToast({ achievements }: { achievements: Achievements }) {
  const { toast } = useAchievements(achievements);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(achievements.dismissToast, TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [toast, achievements]);
  return (
    <div role="status" aria-live="polite">
      {toast && (
        <div className="toast achievement-toast">
          <TrophyIcon />
          <span>Achievement earned: {toast.name}</span>
        </div>
      )}
    </div>
  );
}

/**
 * The side-menu entry. Pass it to `SideMenu` as `extraItems`. It is subdued with a lock and can't be
 * opened until the first achievement is earned. `onOpen` should close the menu and open the screen.
 */
export function AchievementsMenuEntry({ achievements, onOpen }: { achievements: Achievements; onOpen: () => void }) {
  const { earned } = useAchievements(achievements);
  const unlocked = Object.keys(earned).length > 0;
  return (
    <button
      type="button"
      className={`drawer-item achievements-entry${unlocked ? '' : ' is-locked'}`}
      aria-disabled={!unlocked}
      onClick={() => {
        if (unlocked) onOpen();
      }}
    >
      {unlocked ? <TrophyIcon /> : <Lock size={17} aria-hidden="true" />}
      <span>Achievements</span>
      {!unlocked && <span className="achievements-entry-note">Locked</span>}
    </button>
  );
}

/** The "Show achievement toasts" setting. The screen includes it; use this where an app has Settings. */
export function AchievementToastToggle({ achievements }: { achievements: Achievements }) {
  const { toasts } = useAchievements(achievements);
  const id = useId();
  return (
    <label className="achievements-toggle" htmlFor={id}>
      <input id={id} type="checkbox" checked={toasts} onChange={(e) => achievements.setToasts(e.target.checked)} />
      <span>Show a small toast when I earn one</span>
    </label>
  );
}

export interface AchievementsScreenProps {
  achievements: Achievements;
  open: boolean;
  onClose: () => void;
  restoreFocusRef?: RefObject<HTMLElement | null>;
  /** Defaults to "Just for fun". */
  kicker?: string;
}

/** Earned achievements show normally. Unearned ones are subdued "locked" rows with nothing revealed. */
export function AchievementsScreen({ achievements, open, onClose, restoreFocusRef, kicker = 'Just for fun' }: AchievementsScreenProps) {
  const { earned } = useAchievements(achievements);
  const total = achievements.list.length;
  const count = achievements.list.filter((d) => earned[d.id]).length;
  return (
    <FullScreenView
      open={open}
      onClose={onClose}
      kicker={kicker}
      title="Achievements"
      backLabel="Close achievements"
      className="achievements-sheet"
      restoreFocusRef={restoreFocusRef}
    >
      <p className="sheet-intro">{`${count} of ${total} earned. Each one unlocks the first time you try a feature. Nothing leaves this device.`}</p>
      <ul className="achievements-list">
        {achievements.list.map((def) => {
          const date = earned[def.id];
          return date ? (
            <li key={def.id} className="achievement-row">
              <TrophyIcon size={20} />
              <div>
                <strong>{def.name}</strong>
                <p>{def.hint}</p>
                <small>{new Date(date).toLocaleDateString()}</small>
              </div>
            </li>
          ) : (
            <li key={def.id} className="achievement-row is-locked">
              <Lock size={20} aria-hidden="true" />
              <div>
                <strong>Locked</strong>
                <p>Keep exploring to find it.</p>
              </div>
            </li>
          );
        })}
      </ul>
      <AchievementToastToggle achievements={achievements} />
    </FullScreenView>
  );
}
