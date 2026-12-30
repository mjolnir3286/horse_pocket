import { createLongPress } from '@hp/shared';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { nearestCorner, type Corner } from '../lib/graphSlots';

/** Readout box inside the graph: press and hold, then drag; it snaps to the nearest corner on release. */
export function PlotReadout(props: { corner: Corner; onCorner: (c: Corner) => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [press] = useState(() => createLongPress());
  const start = useRef<{ id: number; x: number; y: number; left: number; top: number; active: boolean } | null>(null);
  const [live, setLive] = useState<{ left: number; top: number } | null>(null);

  useEffect(() => () => press.cancel(), [press]);

  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !box.current) return;
    e.stopPropagation();
    const b = box.current.getBoundingClientRect();
    const parent = box.current.parentElement!.getBoundingClientRect();
    const s = { id: e.pointerId, x: e.clientX, y: e.clientY, left: b.left - parent.left, top: b.top - parent.top, active: false };
    start.current = s;
    const target = e.currentTarget;
    const id = e.pointerId;
    press.start(e.clientX, e.clientY, () => {
      s.active = true;
      try {
        target.setPointerCapture(id);
      } catch {
        // The pointer may already be gone.
      }
      setLive({ left: s.left, top: s.top });
    });
  };

  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    const s = start.current;
    if (!s || s.id !== e.pointerId) return;
    press.move(e.clientX, e.clientY);
    if (s.active) setLive({ left: s.left + e.clientX - s.x, top: s.top + e.clientY - s.y });
  };

  const finish = (e: ReactPointerEvent<HTMLDivElement>, commit: boolean) => {
    const s = start.current;
    if (!s || s.id !== e.pointerId) return;
    if (commit) press.end();
    else press.cancel();
    if (s.active && commit && box.current?.parentElement) {
      const b = box.current.getBoundingClientRect();
      const p = box.current.parentElement.getBoundingClientRect();
      // Measure from the dragged position, which may not have rendered yet.
      const left = s.left + e.clientX - s.x;
      const top = s.top + e.clientY - s.y;
      props.onCorner(nearestCorner(left + b.width / 2, top + b.height / 2, p.width, p.height));
    }
    start.current = null;
    setLive(null);
  };

  return (
    <div
      ref={box}
      className={'plot-readout' + (live ? ' is-dragging' : '')}
      data-corner={props.corner}
      aria-live="polite"
      style={live ? { left: live.left, top: live.top, right: 'auto', bottom: 'auto' } : undefined}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={(e) => finish(e, true)}
      onPointerCancel={(e) => finish(e, false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {props.children}
    </div>
  );
}
