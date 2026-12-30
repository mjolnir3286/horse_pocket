import { useMemo, useRef, useState } from 'react';
import { sample, tickLabel, ticks, findMarks, evalAt, type Mark, type View } from '../lib/graph';
import { legendItems, markText, slotLabel, toggleMark, type Corner, type NumberedMark } from '../lib/graphSlots';
import { PlotReadout } from './PlotReadout';
import { usePanZoom, type Point } from './usePanZoom';

export interface PlotCurve {
  expr: string;
  color: string;
  visible: boolean;
  label?: string;
}

export interface PlotBand {
  /** Lower and upper edges, as functions of x. */
  lower: (x: number) => number | null;
  upper: (x: number) => number | null;
  color: string;
}

interface Trace {
  x: number;
  y: number;
  curve: number;
}

/** Reusable function plot: curves y = f(x), optional shaded bands, pan, pinch and wheel zoom, tracing, and marks. */
export function Plot(props: {
  curves: readonly PlotCurve[];
  bands?: readonly PlotBand[];
  view: View;
  onView: (v: View) => void;
  degrees: boolean;
  xLabel?: string;
  /** Optional vertical marker, used by Welding Setup. Omitted by Graphing. */
  markerX?: number;
  /** Put tick labels on the bottom and left edges, used by Welding Setup. Omitted by Graphing. */
  edgeTicks?: boolean;
  corner?: Corner;
  onCorner?: (c: Corner) => void;
}) {
  const { view, degrees } = props;
  const [trace, setTrace] = useState<Trace | null>(null);
  const signature = JSON.stringify([degrees, props.curves.map((c) => [c.expr, c.visible])]);
  const [marked, setMarked] = useState<{ signature: string; list: NumberedMark[] }>({ signature, list: [] });
  const numbered = marked.signature === signature ? marked.list : [];
  const [localCorner, setLocalCorner] = useState<Corner>('bottom-right');
  const corner = props.corner ?? localCorner;
  const dragCurve = useRef<number | null>(null);

  const visible = props.curves.map((c, i) => ({ ...c, i })).filter((c) => c.visible && c.expr.trim());

  const nearestCurve = (p: Point): Trace | null => {
    const x = view.xMin + (p.x / w) * (view.xMax - view.xMin);
    let best: Trace | null = null;
    let bestD = 24;
    for (const c of visible) {
      const y = evalAt(c.expr, x, degrees);
      if (y === null) continue;
      const d = Math.abs(sy(y) - p.y);
      if (d < bestD) {
        bestD = d;
        best = { x, y, curve: c.i };
      }
    }
    return best;
  };

  const pan = usePanZoom({
    view,
    onView: props.onView,
    onDragStart: (p) => {
      const t = nearestCurve(p);
      dragCurve.current = t ? t.curve : null;
      return t !== null;
    },
    onDrag: (p) => {
      const i = dragCurve.current;
      if (i === null) return;
      const c = props.curves[i];
      if (!c) return;
      const x = view.xMin + (p.x / w) * (view.xMax - view.xMin);
      const y = evalAt(c.expr, x, degrees);
      setTrace(y === null ? null : { x, y, curve: i });
    },
    onTap: (p) => {
      const dist = (m: Mark) => Math.hypot(sx(m.x) - p.x, sy(m.y) - p.y);
      const closest = <T extends Mark>(list: readonly T[]) => list.filter((m) => dist(m) < 16).sort((a, b) => dist(a) - dist(b))[0];
      const near = closest(numbered) ?? closest(marks);
      if (near) {
        setMarked({ signature, list: toggleMark(numbered, near) });
        return;
      }
      const t = nearestCurve(p);
      if (t) setTrace(t);
    },
  });
  const { w, h, svgRef, handlers } = pan;
  const sx = (x: number) => ((x - view.xMin) / (view.xMax - view.xMin)) * w;
  const sy = (y: number) => h - ((y - view.yMin) / (view.yMax - view.yMin)) * h;

  const count = Math.max(80, Math.round(w));
  const paths = useMemo(
    () =>
      visible.map((c) => {
        const pts = sample(c.expr, view, count, degrees);
        let d = '';
        let pen = false;
        for (const p of pts) {
          if (p.y === null) {
            pen = false;
            continue;
          }
          const X = sx(p.x);
          const Y = sy(p.y);
          if (!Number.isFinite(Y) || Math.abs(Y) > 1e6) {
            pen = false;
            continue;
          }
          d += (pen ? 'L' : 'M') + X.toFixed(2) + ' ' + Y.toFixed(2);
          pen = true;
        }
        return { i: c.i, color: c.color, d };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [props.curves, view, count, degrees, w, h]
  );

  const marks = useMemo(
    () =>
      findMarks(
        visible.map((c) => ({ index: c.i, f: (x: number) => evalAt(c.expr, x, degrees) })),
        view.xMin,
        view.xMax
      ).filter((m) => m.y >= view.yMin && m.y <= view.yMax),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [props.curves, view, degrees]
  );

  const bands = (props.bands ?? []).map((b) => {
    const top: string[] = [];
    const bottom: string[] = [];
    for (let k = 0; k < count; k++) {
      const x = view.xMin + ((view.xMax - view.xMin) * k) / (count - 1);
      const lo = b.lower(x);
      const hi = b.upper(x);
      if (lo === null || hi === null) continue;
      top.push(sx(x).toFixed(2) + ' ' + sy(hi).toFixed(2));
      bottom.unshift(sx(x).toFixed(2) + ' ' + sy(lo).toFixed(2));
    }
    return { color: b.color, d: top.length ? 'M' + top.join('L') + 'L' + bottom.join('L') + 'Z' : '' };
  });  const xt = ticks(view.xMin, view.xMax, Math.max(3, Math.round(w / 70)));
  const yt = ticks(view.yMin, view.yMax, Math.max(3, Math.round(h / 50)));
  const fmtN = (n: number) => String(Number(n.toPrecision(6)));
  const shownTrace = trace && props.curves[trace.curve]?.visible && props.curves[trace.curve]?.expr.trim() ? trace : null;
  const legend = legendItems(props.curves);

  return (
    <div className="plot-wrap">
      <div className="plot-area">
        <svg ref={svgRef} className="plot" role="img" aria-label="Graph" {...handlers}>
          {bands.map((b, i) => (
            <path key={'b' + i} d={b.d} fill={b.color} opacity={0.25} />
          ))}
          {xt.map((t) => (
            <g key={'x' + t}>
              <line x1={sx(t)} x2={sx(t)} y1={0} y2={h} className={t === 0 ? 'plot-axis' : 'plot-grid'} />
              {!(props.edgeTicks && sx(t) < 36) && <text x={sx(t)} y={props.edgeTicks ? h - 4 : Math.min(h - 4, Math.max(12, sy(0) + 14))} className="plot-tick" textAnchor="middle">
                {tickLabel(t)}
              </text>}
            </g>
          ))}
          {yt.map((t) => (
            <g key={'y' + t}>
              <line y1={sy(t)} y2={sy(t)} x1={0} x2={w} className={t === 0 ? 'plot-axis' : 'plot-grid'} />
              {t !== 0 && !(props.edgeTicks && sy(t) > h - 16) && (
                <text x={props.edgeTicks ? 4 : Math.min(w - 4, Math.max(4, sx(0) + 4))} y={props.edgeTicks ? Math.max(12, sy(t) - 3) : sy(t) - 3} className="plot-tick">
                  {tickLabel(t)}
                </text>
              )}
            </g>
          ))}
          {paths.map((p) => (
            <path key={p.i} d={p.d} fill="none" stroke={p.color} strokeWidth={2} />
          ))}
          {marks.map((m, i) => (
            <circle key={'m' + i} cx={sx(m.x)} cy={sy(m.y)} r={3.5} className="plot-mark" />
          ))}
          {numbered.map((m) => (
            <g key={'n' + m.id}>
              <circle cx={sx(m.x)} cy={sy(m.y)} r={5} className="plot-mark is-numbered" />
              <text x={sx(m.x) + 7} y={sy(m.y) - 7} className="plot-marker-label">
                {'M' + m.id}
              </text>
            </g>
          ))}
          {shownTrace && (
            <g>
              <line x1={sx(shownTrace.x)} x2={sx(shownTrace.x)} y1={0} y2={h} className="plot-trace" />
              <circle cx={sx(shownTrace.x)} cy={sy(shownTrace.y)} r={5} fill={props.curves[shownTrace.curve]?.color} />
            </g>
          )}
          {props.markerX !== undefined && Number.isFinite(props.markerX) && (
            <line x1={sx(props.markerX)} x2={sx(props.markerX)} y1={0} y2={h} className="plot-marker-x" />
          )}
          {props.xLabel && (
            <text x={w - 6} y={Math.min(h - 4, Math.max(12, sy(0) - 5))} className="plot-tick" textAnchor="end">
              {props.xLabel}
            </text>
          )}
        </svg>
        {(shownTrace || numbered.length > 0) && (
          <PlotReadout
            corner={corner}
            onCorner={(c) => {
              setLocalCorner(c);
              props.onCorner?.(c);
            }}
          >
            {shownTrace && (
              <div className="plot-readout-trace">
                <strong style={{ color: props.curves[shownTrace.curve]?.color }}>{slotLabel(props.curves[shownTrace.curve] ?? {}, shownTrace.curve)}</strong>{' '}
                x = {fmtN(shownTrace.x)}, y = {fmtN(shownTrace.y)}
              </div>
            )}
            {numbered.map((m) => (
              <div key={m.id}>{markText(m, props.curves)}</div>
            ))}
          </PlotReadout>
        )}
      </div>
      {legend.length > 0 && (
        <div className="plot-legend" aria-label="Legend">
          {legend.map((l) => (
            <span key={l.i} className="plot-legend-item">
              <span className="graph-swatch" style={{ background: l.color }} aria-hidden="true" />
              {l.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
