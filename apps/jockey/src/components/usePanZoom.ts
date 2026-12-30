import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { panView, zoomView, type View } from '../lib/graph';

export interface Point {
  x: number;
  y: number;
}

/** Shared pointer handling for the graph and the map: tap, one-finger drag, pinch and wheel zoom. */
export function usePanZoom(props: {
  view: View | ((w: number, h: number) => View);
  onView: (v: View) => void;
  /** Return true to handle this one-finger drag yourself instead of panning. */
  onDragStart?: (p: Point) => boolean;
  onDrag?: (p: Point) => void;
  onTap?: (p: Point) => void;
  initial?: { w: number; h: number };
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const initial = props.initial ?? { w: 360, h: 300 };
  const [size, setSize] = useState(initial);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef({ moved: false, pinch: null as number | null, custom: false, start: { x: 0, y: 0 } });

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize((s) => ({ w: el.clientWidth || s.w, h: el.clientHeight || s.h })));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { w, h } = size;
  const view = typeof props.view === 'function' ? props.view(w, h) : props.view;
  const local = (e: { clientX: number; clientY: number }) => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const p = latest.current;
      const current = typeof p.view === 'function' ? p.view(el.clientWidth || 360, el.clientHeight || 300) : p.view;
      p.onView(zoomView(current, e.deltaY > 0 ? 1.15 : 1 / 1.15, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    if (pointers.current.size === 1) {
      gesture.current = { moved: false, pinch: null, custom: props.onDragStart?.(p) ?? false, start: p };
    } else {
      gesture.current.moved = true;
      gesture.current.custom = false;
    }
  };

  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const p = local(e);
    if (pointers.current.size === 2) {
      pointers.current.set(e.pointerId, p);
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (gesture.current.pinch && dist > 0) {
        props.onView(zoomView(view, gesture.current.pinch / dist, (a.x + b.x) / 2 / w, (a.y + b.y) / 2 / h));
      }
      gesture.current.pinch = dist;
      gesture.current.moved = true;
      return;
    }
    if (e.buttons === 0 && e.pointerType !== 'touch') return;
    const g = gesture.current;
    if (!g.moved) {
      // Small finger jitter still counts as a tap.
      if (Math.hypot(p.x - g.start.x, p.y - g.start.y) < 5) return;
      g.moved = true;
    }
    pointers.current.set(e.pointerId, p);
    if (g.custom) props.onDrag?.(p);
    else props.onView(panView(view, p.x - prev.x, p.y - prev.y, w, h));
  };

  const onPointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    const p = local(e);
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) gesture.current.pinch = null;
    if (gesture.current.moved || pointers.current.size > 0) return;
    props.onTap?.(p);
  };

  const onPointerCancel = (e: ReactPointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId);
    gesture.current.moved = true;
    if (pointers.current.size < 2) gesture.current.pinch = null;
  };

  return { svgRef, w, h, view, handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel } };
}
