import { useRef, type PointerEvent } from 'react';
import { buildSlices, swipeSpinDirection, type Point, type SpinDirection } from '../lib/spinner';
import { sliceColor } from '../lib/colors';

const R = 100;

/** A point on the wheel `deg` degrees clockwise from the top. */
function point(deg: number, radius: number): [number, number] {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [radius * Math.cos(rad), radius * Math.sin(rad)];
}

function slicePath(start: number, end: number): string {
  const [x1, y1] = point(start, R);
  const [x2, y2] = point(end, R);
  return `M0 0 L${x1.toFixed(3)} ${y1.toFixed(3)} A${R} ${R} 0 0 1 ${x2.toFixed(3)} ${y2.toFixed(3)} Z`;
}

/** Long labels are cut short on the wheel; the result line shows the whole entry. */
function shortLabel(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

export interface WheelProps {
  entries: readonly string[];
  rotation: number;
  spinning: boolean;
  spinMs: number;
  /** The slice that won, highlighted once the wheel stops. */
  winningSlice: number | null;
  onStopped: () => void;
  /** A swipe across the wheel past the threshold, with the way it turns. Not called while spinning. */
  onSwipe?: (direction: SpinDirection) => void;
}

/**
 * The spinner wheel (#158). Slice `i` covers [i, i + 1) × (360 / slices) degrees clockwise from
 * the top, matching `spinRotation`. Short lists repeat and alternate; each entry keeps one color.
 */
export function Wheel({ entries, rotation, spinning, spinMs, winningSlice, onStopped, onSwipe }: WheelProps) {
  // The pointer that started on the wheel, where it went down, and the wheel's center at that moment.
  const gesture = useRef<{ id: number; start: Point; center: Point } | null>(null);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!onSwipe || spinning || !e.isPrimary || gesture.current) return;
    const box = e.currentTarget.getBoundingClientRect();
    gesture.current = {
      id: e.pointerId,
      start: { x: e.clientX, y: e.clientY },
      center: { x: box.left + box.width / 2, y: box.top + box.height / 2 },
    };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g || e.pointerId !== g.id) return;
    if (spinning) {
      gesture.current = null;
      return;
    }
    const direction = swipeSpinDirection(g.center, g.start, { x: e.clientX - g.start.x, y: e.clientY - g.start.y });
    if (!direction) return;
    gesture.current = null;
    onSwipe?.(direction);
  };
  const endGesture = (e: PointerEvent<HTMLDivElement>) => {
    if (gesture.current?.id === e.pointerId) gesture.current = null;
  };

  const slices = buildSlices(entries.length);
  const width = 360 / Math.max(slices.length, 1);
  const fontSize = slices.length > 9 ? 8.5 : slices.length > 6 ? 10 : 11.5;
  const maxChars = slices.length > 9 ? 14 : 16;

  return (
    <div
      className="wheel"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endGesture}
      onPointerCancel={endGesture}
    >
      <svg className="wheel-pointer" viewBox="0 0 24 20" aria-hidden="true">
        <path d="M2 2 H22 L12 19 Z" />
      </svg>
      {/* Clips the disc: a rotated square SVG grows its bounding box past the wheel, and on phones
          that overflow widens the page and pushes the fixed tab bar off screen. */}
      <div className="wheel-clip">
        <svg
          className={`wheel-disc${spinning ? ' is-spinning' : ''}`}
          viewBox="-104 -104 208 208"
          style={{ transform: `rotate(${rotation}deg)`, transitionDuration: spinning ? `${spinMs}ms` : '0ms' }}
          onTransitionEnd={(e) => {
            if (e.propertyName === 'transform') onStopped();
          }}
          aria-hidden="true"
        >
          <circle className="wheel-rim" r="103" />
          {slices.length === 0 ? (
            <circle className="wheel-empty" r={R} />
          ) : (
            slices.map((entry, i) => {
              const color = sliceColor(entry);
              const mid = (i + 0.5) * width;
              return (
                <g key={i} className={winningSlice === i ? 'wheel-slice is-winner' : winningSlice !== null ? 'wheel-slice is-dim' : 'wheel-slice'}>
                  <path d={slicePath(i * width, (i + 1) * width)} fill={color.fill} />
                  <text
                    transform={`rotate(${mid - 90}) translate(${R - 8} 0)`}
                    textAnchor="end"
                    dominantBaseline="central"
                    fontSize={fontSize}
                    fill={color.text}
                  >
                    {shortLabel(entries[entry], maxChars)}
                  </text>
                </g>
              );
            })
          )}
          <circle className="wheel-hub" r="13" />
        </svg>
      </div>
    </div>
  );
}
