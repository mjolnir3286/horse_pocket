import type { CSSProperties, ReactNode } from 'react';
import { clampProgress } from '../progress.ts';

export type ProgressMotionKind = 'spin' | 'pulse';

export interface ProgressMotionProps {
  /** `spin` turns at a steady pace; `pulse` grows and shrinks gently. Reduced motion always uses a slower pulse. */
  motion?: ProgressMotionKind;
  children: ReactNode;
  className?: string;
}

/**
 * Keeps whatever it wraps moving at a steady pace the whole time work runs, even between progress
 * updates, so a stall is visible (#262). With the device's reduced-motion setting, a slower, gentle pulse.
 * Use it around an app's own progress visual; `ProgressRing` already includes it.
 */
export function ProgressMotion({ motion = 'spin', children, className }: ProgressMotionProps) {
  return <span className={`hp-progress-motion is-${motion}${className ? ` ${className}` : ''}`}>{children}</span>;
}

export interface ProgressRingProps {
  /** 0 to 1, or null while the total isn't known yet (the ring keeps moving with no fill). */
  value: number | null;
  /**
   * What the work is, for screen readers only, such as "Downloading the speech model". No text is shown:
   * the visual alone shows the progress (#262).
   */
  label: string;
  /** Diameter in px. Defaults to 56. */
  size?: number;
  /** The app's icon in the middle, which stays still while the ring moves. */
  icon?: ReactNode;
  /** Fill color. Defaults to the app's accent (`--hp-progress-color`, else `--accent`). */
  color?: string;
  motion?: ProgressMotionKind;
  className?: string;
}

const R = 20;
const CIRC = 2 * Math.PI * R;

/**
 * A ring that fills with color as work progresses and keeps turning at a steady pace (#262).
 * The look is a starting point: each app picks its icon, color, size and placement.
 */
export function ProgressRing({ value, label, size = 56, icon, color, motion = 'spin', className }: ProgressRingProps) {
  const v = clampProgress(value);
  const style = { '--hp-progress-size': `${size}px`, ...(color ? { '--hp-progress-color': color } : {}) } as CSSProperties;
  return (
    <span
      className={`hp-progress${className ? ` ${className}` : ''}`}
      style={style}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={v === null ? undefined : Math.round(v * 100)}
    >
      <ProgressMotion motion={motion}>
        <svg className="hp-progress-ring" viewBox="0 0 48 48" aria-hidden="true">
          <circle className="hp-progress-track" cx="24" cy="24" r={R} />
          {/* A short lead arc shows the motion even at 0%. */}
          <circle className="hp-progress-lead" cx="24" cy="24" r={R} strokeDasharray={`${CIRC * 0.08} ${CIRC}`} />
          <circle className="hp-progress-fill" cx="24" cy="24" r={R} strokeDasharray={`${CIRC * (v ?? 0)} ${CIRC}`} />
        </svg>
      </ProgressMotion>
      {icon && <span className="hp-progress-icon" aria-hidden="true">{icon}</span>}
    </span>
  );
}
