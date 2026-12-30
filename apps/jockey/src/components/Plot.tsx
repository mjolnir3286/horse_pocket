import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { panView, sample, tickLabel, ticks, zoomView, findMarks, evalAt, type Mark, type View } from '../lib/graph';

export interface PlotCurve {
  expr: string;
  color: string;
  visible: boolean;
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

/**
 * A reusable function plot: curves y = f(x), optional shaded bands between two edges (for range charts),
 * pan, pinch and wheel zoom, tracing, and zero and intersection marks.
 * x values are in axis units; `degrees` only changes how trig in the expressions is read.
 */
export function Plot(props: {
  curves: readonly PlotCurve[];
  bands?: readonly PlotBand[];
  view: View;
  onView: (v: View) => void;
  degrees: boolean;
  xLabel?: string;
}) {
  const { view, degrees } = props;
  const svgRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 360, h: 300 });
  const [trace, setTrace] = useState<Trace | null>(null);
  const [mark, setMark] = useState<Mark | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ moved: boolean; pinch: number | null; trace: boolean }>({ moved: false, pinch: null, trace: false });

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth || 360, h: el.clientHeight || 300 }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { w, h } = size;
  const sx = (x: number) => ((x - view.xMin) / (view.xMax - view.xMin)) * w;
  const sy = (y: number) => h - ((y - view.yMin) / (view.yMax - view.yMin)) * h;
  const ix = (px: number) => view.xMin + (px / w) * (view.xMax - view.xMin);

  const visible = props.curves.map((c, i) => ({ ...c, i })).filter((c) => c.visible && c.expr.trim());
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
  });

  const local = (e: { clientX: number; clientY: number }) => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  /** Distance in pixels from a point to the nearest visible curve at that x, or Infinity. */
  const curveDistance = (px: number, py: number) => {
    const x = ix(px);
    let best = Infinity;
    for (const c of visible) {
      const y = evalAt(c.expr, x, degrees);
      if (y !== null) best = Math.min(best, Math.abs(sy(y) - py));
    }
    return best;
  };

  const traceAt = (px: number) => {
    const x = ix(px);
    let best: Trace | null = null;
    let bestD = Infinity;
    for (const c of visible) {
      const y = evalAt(c.expr, x, degrees);
      if (y === null) continue;
      const d = Math.abs(sy(y) - lastY.current);
      if (d < bestD) {
        bestD = d;
        best = { x, y, curve: c.i };
      }
    }
    setTrace(best);
  };
  const lastY = useRef(0);

  const onDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    // A drag that starts on a curve traces it; a drag elsewhere pans.
    gesture.current = { moved: false, pinch: null, trace: curveDistance(p.x, p.y) < 24 };
    lastY.current = p.y;
  };

  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (gesture.current.pinch && dist > 0) {
        const factor = gesture.current.pinch / dist;
        const cx = (a.x + b.x) / 2 / w;
        const cy = (a.y + b.y) / 2 / h;
        props.onView(zoomView(view, factor, cx, cy));
      }
      gesture.current.pinch = dist;
      gesture.current.moved = true;
      return;
    }
    const dx = p.x - prev.x;
    const dy = p.y - prev.y;
    if (Math.abs(dx) + Math.abs(dy) > 0) {
      if (e.buttons === 0 && e.pointerType !== 'touch') return;
      gesture.current.moved = true;
      if (gesture.current.trace) {
        lastY.current = p.y;
        setMark(null);
        traceAt(p.x);
      } else props.onView(panView(view, dx, dy, w, h));
    }
  };

  const onUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    const p = local(e);
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) gesture.current.pinch = null;
    if (gesture.current.moved || pointers.current.size > 0) return;
    // A tap: a mark if one is close, otherwise trace the nearest curve.
    lastY.current = p.y;
    const near = marks.find((m) => Math.hypot(sx(m.x) - p.x, sy(m.y) - p.y) < 16);
    if (near) {
      setMark(near);
      setTrace(null);
    } else {
      setMark(null);
      traceAt(p.x);
    }
  };

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      props.onView(zoomView(view, e.deltaY > 0 ? 1.15 : 1 / 1.15, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [view, props]);

  const xt = ticks(view.xMin, view.xMax, Math.max(3, Math.round(w / 70)));
  const yt = ticks(view.yMin, view.yMax, Math.max(3, Math.round(h / 50)));
  const fmtN = (n: number) => String(Number(n.toPrecision(6)));

  return (
    <div className="plot-wrap">
      <svg
        ref={svgRef}
        className="plot"
        role="img"
        aria-label="Graph"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
      >
        {bands.map((b, i) => (
          <path key={'b' + i} d={b.d} fill={b.color} opacity={0.25} />
        ))}
        {xt.map((t) => (
          <g key={'x' + t}>
            <line x1={sx(t)} x2={sx(t)} y1={0} y2={h} className={t === 0 ? 'plot-axis' : 'plot-grid'} />
            <text x={sx(t)} y={Math.min(h - 4, Math.max(12, sy(0) + 14))} className="plot-tick" textAnchor="middle">
              {tickLabel(t)}
            </text>
          </g>
        ))}
        {yt.map((t) => (
          <g key={'y' + t}>
            <line y1={sy(t)} y2={sy(t)} x1={0} x2={w} className={t === 0 ? 'plot-axis' : 'plot-grid'} />
            {t !== 0 && (
              <text x={Math.min(w - 4, Math.max(4, sx(0) + 4))} y={sy(t) - 3} className="plot-tick">
                {tickLabel(t)}
              </text>
            )}
          </g>
        ))}
        {paths.map((p) => (
          <path key={p.i} d={p.d} fill="none" stroke={p.color} strokeWidth={2} />
        ))}
        {marks.map((m, i) => (
          <circle key={'m' + i} cx={sx(m.x)} cy={sy(m.y)} r={5} className={'plot-mark is-' + m.kind} />
        ))}
        {trace && (
          <g>
            <line x1={sx(trace.x)} x2={sx(trace.x)} y1={0} y2={h} className="plot-trace" />
            <circle cx={sx(trace.x)} cy={sy(trace.y)} r={5} fill={props.curves[trace.curve]?.color} />
          </g>
        )}
        {props.xLabel && (
          <text x={w - 6} y={h - 6} className="plot-tick" textAnchor="end">
            {props.xLabel}
          </text>
        )}
      </svg>
      <p className="plot-readout muted small" aria-live="polite">
        {mark
          ? (mark.kind === 'zero' ? 'Zero' : 'Intersection') + ': x = ' + fmtN(mark.x) + ', y = ' + fmtN(mark.y)
          : trace
            ? 'y' + (trace.curve + 1) + ': x = ' + fmtN(trace.x) + ', y = ' + fmtN(trace.y)
            : 'Tap the graph to trace a curve.'}
      </p>
    </div>
  );
}
