import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { ArrowDownToLine, ArrowUpToLine, Circle, Eraser, FlipHorizontal2, Grid3x3, Minus, MousePointer2, PaintBucket, Paintbrush, Redo2, Shapes, Square, SquareRoundCorner, Trash2, Triangle, Undo2, type LucideIcon } from 'lucide-react';
import { drawShapes, setupCanvas } from '../lib/render';
import { gridSnap, hitShape, mirrorShape, outline, simplify, snapStroke, type Pt } from '../lib/stroke';
import type { Shape } from '../lib/data';
import { PALETTE, type useHistory } from './history';

type Tool = 'brush' | 'line' | 'rect' | 'roundRect' | 'ellipse' | 'triangle' | 'fill' | 'eraser' | 'select';
const TOOLS: { key: Tool; label: string; icon: LucideIcon }[] = [
  { key: 'brush', label: 'Brush', icon: Paintbrush },
  { key: 'line', label: 'Line', icon: Minus },
  { key: 'rect', label: 'Rectangle', icon: Square },
  { key: 'roundRect', label: 'Rounded rectangle', icon: SquareRoundCorner },
  { key: 'ellipse', label: 'Circle or oval', icon: Circle },
  { key: 'triangle', label: 'Triangle', icon: Triangle },
  { key: 'fill', label: 'Fill', icon: PaintBucket },
  { key: 'eraser', label: 'Eraser', icon: Eraser },
  { key: 'select', label: 'Select', icon: MousePointer2 },
];
const WIDTHS = [1.5, 3, 7];

interface Props {
  history: ReturnType<typeof useHistory>;
  /** Patterns have a background color; props are see-through. */
  background: boolean;
  /** Faint tracing layer under the drawing, such as the front view behind a back view. */
  ghost?: readonly Shape[];
  /** Repeating patterns draw wrapped copies, so edges line up. */
  wrap?: boolean;
  oval?: boolean;
  /** Extra controls after the drawing toggles. */
  children?: ReactNode;
}

export function DrawingPad({ history, background, ghost, wrap = false, oval = false, children }: Props) {
  const { value, set } = history;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState(0);
  const [tool, setTool] = useState<Tool>('brush');
  const [color, setColor] = useState(PALETTE[0]);
  const [width, setWidth] = useState(WIDTHS[1]);
  const [filled, setFilled] = useState(true);
  const [mirror, setMirror] = useState(false);
  const [grid, setGrid] = useState(false);
  const [snap, setSnap] = useState(false);
  const [draft, setDraft] = useState<Shape | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const points = useRef<Pt[] | null>(null);
  const chosen = picked !== null && picked < value.shapes.length ? picked : null;

  useEffect(() => {
    const el = canvas.current!;
    const observer = new ResizeObserver(() => setSize(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!size) return;
    const ctx = setupCanvas(canvas.current!, size, size);
    ctx.scale(size / 100, size / 100);
    if (background) {
      ctx.fillStyle = value.bg;
      ctx.fillRect(0, 0, 100, 100);
    }
    if (ghost?.length) {
      ctx.save();
      ctx.globalAlpha = 0.18;
      drawShapes(ctx, ghost);
      ctx.restore();
    }
    const all = draft ? [...value.shapes, draft, ...(mirror ? [mirrorShape(draft)] : [])] : value.shapes;
    for (const dx of wrap ? [-100, 0, 100] : [0]) {
      for (const dy of wrap ? [-100, 0, 100] : [0]) {
        ctx.save();
        ctx.translate(dx, dy);
        drawShapes(ctx, all);
        ctx.restore();
      }
    }
    ctx.strokeStyle = 'rgba(128, 128, 128, 0.45)';
    ctx.lineWidth = 0.3;
    if (grid) {
      ctx.beginPath();
      for (let i = 5; i < 100; i += 5) {
        ctx.moveTo(i, 0);
        ctx.lineTo(i, 100);
        ctx.moveTo(0, i);
        ctx.lineTo(100, i);
      }
      ctx.stroke();
    }
    ctx.setLineDash([2, 2]);
    if (mirror) {
      ctx.beginPath();
      ctx.moveTo(50, 0);
      ctx.lineTo(50, 100);
      ctx.stroke();
    }
    if (oval) {
      ctx.beginPath();
      ctx.ellipse(50, 50, 50, 50, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (chosen !== null) {
      const pts = outline(value.shapes[chosen]).points;
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      ctx.strokeStyle = '#3f7fc4';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(Math.min(...xs) - 2, Math.min(...ys) - 2, Math.max(...xs) - Math.min(...xs) + 4, Math.max(...ys) - Math.min(...ys) + 4);
    }
  }, [value, draft, size, background, ghost, wrap, oval, grid, mirror, chosen]);

  const at = (e: PointerEvent): Pt => {
    const box = canvas.current!.getBoundingClientRect();
    const p: Pt = [((e.clientX - box.left) / box.width) * 100, ((e.clientY - box.top) / box.height) * 100];
    return grid ? gridSnap(p) : [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];
  };

  // Filled pieces of furniture get a dark outline; filled pattern shapes are flat.
  const ink = background ? null : '#4a3428';

  const shapeFor = (list: Pt[]): Shape | null => {
    const a = list[0];
    const b = list[list.length - 1];
    if (tool === 'brush') {
      if (list.length < 2) return null;
      const kept = simplify(list, 0.7);
      const found = snap ? snapStroke(kept.length > 2 ? list : kept) : { t: 'path' as const, pts: kept.flat() };
      const pts = found.t === 'path' ? kept.flat() : found.pts;
      return { t: found.t, pts, fill: found.t !== 'path' && found.t !== 'line' && filled ? color : null, stroke: color, w: width };
    }
    if (Math.abs(a[0] - b[0]) < 1.5 && Math.abs(a[1] - b[1]) < 1.5) return null;
    const pts = [a[0], a[1], b[0], b[1]];
    if (tool === 'line') return { t: 'line', pts, fill: null, stroke: color, w: width };
    if (tool === 'rect' || tool === 'roundRect' || tool === 'ellipse' || tool === 'triangle') {
      return { t: tool, pts, fill: filled ? color : null, stroke: filled ? ink : color, w: filled ? 2 : width };
    }
    return null;
  };

  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    const p = at(e);
    if (tool === 'eraser') {
      const i = hitShape(value.shapes, p);
      if (i >= 0) set({ ...value, shapes: value.shapes.filter((_, k) => k !== i) });
      return;
    }
    if (tool === 'select') {
      const i = hitShape(value.shapes, p, 3, true);
      setPicked(i >= 0 ? i : null);
      return;
    }
    if (tool === 'fill') {
      const i = hitShape(value.shapes, p, 2, true);
      if (i < 0) {
        if (background) set({ ...value, bg: color });
        return;
      }
      const shape = value.shapes[i];
      const next = shape.t === 'line' ? { ...shape, stroke: color } : { ...shape, fill: color };
      set({ ...value, shapes: value.shapes.map((s, k) => (k === i ? next : s)) });
      return;
    }
    points.current = [p];
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const move = (e: PointerEvent) => {
    if (!points.current) return;
    points.current.push(at(e));
    setDraft(tool === 'brush' ? { t: 'path', pts: points.current.flat(), fill: null, stroke: color, w: width } : shapeFor(points.current));
  };

  const up = (e: PointerEvent) => {
    if (!points.current) return;
    points.current.push(at(e));
    const shape = shapeFor(points.current);
    points.current = null;
    setDraft(null);
    if (shape) set({ ...value, shapes: [...value.shapes, shape, ...(mirror ? [mirrorShape(shape)] : [])] });
  };

  const reorder = (to: 'front' | 'back') => {
    const shape = value.shapes[chosen!];
    const rest = value.shapes.filter((_, k) => k !== chosen);
    const index = to === 'front' ? Math.min(rest.length, chosen! + 1) : Math.max(0, chosen! - 1);
    rest.splice(index, 0, shape);
    set({ ...value, shapes: rest });
    setPicked(index);
  };

  const button = (label: string, Icon: LucideIcon, onClick: () => void, pressed?: boolean, disabled = false) => (
    <button type="button" key={label} className={'hk-tool' + (pressed ? ' is-on' : '')} aria-label={label} title={label} aria-pressed={pressed} disabled={disabled} onClick={onClick}>
      <Icon size={18} aria-hidden="true" />
    </button>
  );

  return (
    <div className="hk-pad">
      <div className="hk-tools" role="toolbar" aria-label="Tools">
        {TOOLS.map((t) => button(t.label, t.icon, () => setTool(t.key), tool === t.key))}
      </div>
      <canvas
        ref={canvas}
        className={'hk-paper' + (background ? '' : ' is-clear')}
        aria-label="Drawing area"
        role="img"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => {
          points.current = null;
          setDraft(null);
        }}
      />
      <div className="hk-tools">
        {button('Undo', Undo2, history.undo, undefined, !history.canUndo)}
        {button('Redo', Redo2, history.redo, undefined, !history.canRedo)}
        {button('Mirror', FlipHorizontal2, () => setMirror(!mirror), mirror)}
        {button('Grid snap', Grid3x3, () => setGrid(!grid), grid)}
        {button('Shape snap', Shapes, () => setSnap(!snap), snap)}
        <button type="button" className={'hk-tool' + (filled ? ' is-on' : '')} aria-label="Filled shapes" title="Filled shapes" aria-pressed={filled} onClick={() => setFilled(!filled)}>
          <Square size={18} fill="currentColor" aria-hidden="true" />
        </button>
        {WIDTHS.map((n, i) => (
          <button type="button" key={n} className={'hk-tool' + (width === n ? ' is-on' : '')} aria-label={['Thin', 'Medium', 'Thick'][i] + ' line'} aria-pressed={width === n} onClick={() => setWidth(n)}>
            <span className="hk-dot" style={{ width: 4 + i * 5, height: 4 + i * 5 }} />
          </button>
        ))}
        {chosen !== null && (
          <>
            {button('Raise layer', ArrowUpToLine, () => reorder('front'))}
            {button('Lower layer', ArrowDownToLine, () => reorder('back'))}
            {button('Delete shape', Trash2, () => {
              set({ ...value, shapes: value.shapes.filter((_, k) => k !== chosen) });
              setPicked(null);
            })}
          </>
        )}
      </div>
      <div className="hk-palette" role="group" aria-label="Color">
        {PALETTE.map((c) => (
          <button key={c} type="button" className="hk-swatch" style={{ background: c }} aria-label={'Color ' + c} aria-pressed={c === color} onClick={() => setColor(c)} />
        ))}
        <input type="color" className="hk-swatch" aria-label="Custom color" value={color} onChange={(e) => setColor(e.target.value)} />
      </div>
      {children}
    </div>
  );
}
