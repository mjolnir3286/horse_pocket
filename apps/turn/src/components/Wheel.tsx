import { buildSlices } from '../lib/spinner';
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
}

/**
 * The spinner wheel (#158). Slice `i` covers [i, i + 1) × (360 / slices) degrees clockwise from
 * the top, matching `spinRotation`. Short lists repeat and alternate; each entry keeps one color.
 */
export function Wheel({ entries, rotation, spinning, spinMs, winningSlice, onStopped }: WheelProps) {
  const slices = buildSlices(entries.length);
  const width = 360 / Math.max(slices.length, 1);
  const fontSize = slices.length > 9 ? 8.5 : slices.length > 6 ? 10 : 11.5;
  const maxChars = slices.length > 9 ? 14 : 16;

  return (
    <div className="wheel">
      <svg className="wheel-pointer" viewBox="0 0 24 20" aria-hidden="true">
        <path d="M2 2 H22 L12 19 Z" />
      </svg>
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
  );
}
