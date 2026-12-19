import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { FLOATING_DEFAULT, positionFromPoint, snapToSide, type FloatingPosition } from '../floatingPosition.ts';

export interface FloatingAddButtonProps {
  /** Accessible name, for example "Add". */
  label: string;
  onPress: () => void;
  /** Saved spot, or `null` for the default (bottom right, above the phone tabs). */
  position: FloatingPosition | null;
  /** Called once when a drag ends. The app decides whether to save it. */
  onPositionChange: (position: FloatingPosition) => void;
  icon?: ReactNode;
}

const HOLD_MS = 400;
const MOVE_SLOP = 10;
const SIZE = 56;

/**
 * A round add button that floats over the app. Tap it to act. Press and hold, then drag, to move
 * it. It snaps to the left or right edge. The app owns saving the position. Nothing moves
 * unless the person asks, and the button works the same with no dragging at all.
 */
export function FloatingAddButton({ label, onPress, position, onPositionChange, icon }: FloatingAddButtonProps) {
  const areaRef = useRef<HTMLDivElement>(null);
  const timer = useRef<number | null>(null);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const suppressClick = useRef(false);
  const [live, setLive] = useState<FloatingPosition | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    []
  );

  const clearTimer = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  };

  const spot = live ?? position ?? FLOATING_DEFAULT;
  const dragging = live !== null;

  const moveTo = (event: PointerEvent<HTMLButtonElement>) => {
    const area = areaRef.current?.getBoundingClientRect();
    if (!area) return;
    setLive(positionFromPoint(area, SIZE, event.clientX, event.clientY));
  };

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    const target = event.currentTarget;
    const { clientX, clientY, pointerId } = event;
    start.current = { x: clientX, y: clientY, id: pointerId };
    clearTimer();
    timer.current = window.setTimeout(() => {
      timer.current = null;
      try {
        target.setPointerCapture(pointerId);
      } catch {
        return;
      }
      const area = areaRef.current?.getBoundingClientRect();
      if (area) setLive(positionFromPoint(area, SIZE, clientX, clientY));
    }, HOLD_MS);
  };

  const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (dragging) {
      moveTo(event);
      return;
    }
    const from = start.current;
    if (from && timer.current !== null && Math.hypot(event.clientX - from.x, event.clientY - from.y) > MOVE_SLOP) {
      clearTimer();
    }
  };

  const finish = (commit: boolean) => {
    clearTimer();
    start.current = null;
    if (live) {
      suppressClick.current = true;
      window.setTimeout(() => {
        suppressClick.current = false;
      }, 0);
      if (commit) onPositionChange(snapToSide(live));
      setLive(null);
    }
  };

  const onClick = () => {
    if (suppressClick.current) return;
    onPress();
  };

  return (
    <div ref={areaRef} className="hp-fab-area">
      <button
        type="button"
        className={`hp-fab${dragging ? ' hp-fab-dragging' : ''}`}
        style={{ ['--fab-x' as string]: spot.x, ['--fab-y' as string]: spot.y }}
        aria-label={label}
        onClick={onClick}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => finish(true)}
        onPointerCancel={() => finish(false)}
        onContextMenu={(e) => e.preventDefault()}
      >
        {icon ?? <Plus size={26} aria-hidden="true" />}
      </button>
    </div>
  );
}
