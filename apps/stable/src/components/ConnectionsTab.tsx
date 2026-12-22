import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from 'react';
import { Link2, Maximize2, Minus, Plus, X } from 'lucide-react';
import { FilterChips } from '@hp/shared';
import { edges, fullName, matchesTag, type Person } from '../lib/people';
import { layoutGraph } from '../lib/graph';
import { Avatar } from './Avatar';

interface Props {
  people: readonly Person[];
  tags: readonly string[];
  tag: string;
  onTagChange: (tag: string) => void;
  onOpen: (id: string) => void;
  onLink: (fromId: string) => void;
}

interface View {
  x: number;
  y: number;
  w: number;
}

const NODE_R = 26;
const MIN_W = 160;

/**
 * How everyone is connected: people are dots and links are lines, labeled with the relationship.
 * Drag to move around, pinch or use the buttons to zoom, tap someone to highlight their links.
 */
export function ConnectionsTab({ people, tags, tag, onTagChange, onOpen, onLink }: Props) {
  const shown = useMemo(() => people.filter((p) => matchesTag(p, tag)), [people, tag]);
  const shownIds = useMemo(() => new Set(shown.map((p) => p.id)), [shown]);
  const lines = useMemo(() => edges(people).filter((e) => shownIds.has(e.a) && shownIds.has(e.b)), [people, shownIds]);
  const size = Math.max(420, Math.round(Math.sqrt(shown.length) * 190));
  const layoutKey = shown.map((p) => p.id).join(',') + '|' + lines.map((l) => l.a + '-' + l.b).join(',');
  // Recompute only when the people or links on screen change.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const positions = useMemo(() => layoutGraph(shown.map((p) => p.id), lines, size, NODE_R + 44, 130), [layoutKey, size]);

  const fit: View = { x: 0, y: 0, w: size };
  const [view, setView] = useState<View>(fit);
  const [viewKey, setViewKey] = useState(layoutKey);
  const [selected, setSelected] = useState<string | null>(null);
  if (viewKey !== layoutKey) {
    // New layout: fit it to the screen again.
    setViewKey(layoutKey);
    setView(fit);
    if (selected && !shownIds.has(selected)) setSelected(null);
  }

  const svgRef = useRef<SVGSVGElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ moved: boolean; startView: View; startDist: number; startMid: { x: number; y: number } } | null>(null);
  /** The person under the first finger, so a tap can select them (pointer capture retargets later events to the svg). */
  const tapTarget = useRef<string | null>(null);

  const toSvg = (clientX: number, clientY: number, v: View) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return { x: v.x, y: v.y };
    return { x: v.x + ((clientX - rect.left) / rect.width) * v.w, y: v.y + ((clientY - rect.top) / rect.height) * v.w };
  };

  const zoomAt = (factor: number, cx: number, cy: number, from: View): View => {
    const w = Math.min(size * 2, Math.max(MIN_W, from.w * factor));
    const k = w / from.w;
    return { x: cx - (cx - from.x) * k, y: cy - (cy - from.y) * k, w };
  };

  const zoomButton = (factor: number) => setView((v) => zoomAt(factor, v.x + v.w / 2, v.y + v.w / 2, v));

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (pointers.current.size === 0) tapTarget.current = (e.target as Element).closest('[data-person]')?.getAttribute('data-person') ?? null;
    svgRef.current?.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    const mid = pts.length === 2 ? { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 } : pts[0];
    gesture.current = {
      moved: gesture.current?.moved ?? false,
      startView: view,
      startDist: pts.length === 2 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0,
      startMid: mid,
    };
    if (pts.length === 1) gesture.current.moved = false;
  };

  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const g = gesture.current;
    const pts = [...pointers.current.values()];
    const scale = g.startView.w / rect.width;
    if (pts.length === 1) {
      const dx = pts[0].x - g.startMid.x;
      const dy = pts[0].y - g.startMid.y;
      if (!g.moved && Math.hypot(dx, dy) < 6) return;
      g.moved = true;
      setView({ ...g.startView, x: g.startView.x - dx * scale, y: g.startView.y - dy * scale });
    } else if (pts.length === 2 && g.startDist > 0) {
      g.moved = true;
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const anchor = toSvg(g.startMid.x, g.startMid.y, g.startView);
      setView(zoomAt(g.startDist / Math.max(dist, 1), anchor.x, anchor.y, g.startView));
    }
  };

  const onPointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId);
    const g = gesture.current;
    if (pointers.current.size === 0) {
      if (g && !g.moved) {
        // A tap: on a person selects them, on empty space clears the selection.
        setSelected(tapTarget.current);
      }
      gesture.current = null;
    } else if (g) {
      const pts = [...pointers.current.values()];
      gesture.current = { moved: true, startView: view, startDist: 0, startMid: pts[0] };
    }
  };

  const onWheel = (e: ReactWheelEvent<SVGSVGElement>) => {
    const p = toSvg(e.clientX, e.clientY, view);
    setView(zoomAt(e.deltaY > 0 ? 1.12 : 1 / 1.12, p.x, p.y, view));
  };

  const neighbors = useMemo(() => {
    if (!selected) return null;
    const set = new Set<string>([selected]);
    for (const l of lines) {
      if (l.a === selected) set.add(l.b);
      if (l.b === selected) set.add(l.a);
    }
    return set;
  }, [selected, lines]);

  const selectedPerson = selected ? people.find((p) => p.id === selected) : undefined;
  const showLabels = lines.length <= 16 || view.w < size * 0.6;

  return (
    <section className="view connections-view" aria-labelledby="connections-title">
      <div className="view-head">
        <h2 id="connections-title" className="view-title">
          Connections
        </h2>
        {people.length >= 2 && (
          <button type="button" className="secondary-btn" onClick={() => onLink(selected ?? '')}>
            <Link2 size={16} aria-hidden="true" />
            Link people
          </button>
        )}
      </div>
      <FilterChips label="Filter by tag" options={[{ value: '', label: 'All' }, ...tags.map((t) => ({ value: t, label: t }))]} value={tag} onChange={onTagChange} />

      {people.length < 2 ? (
        <p className="muted">Add at least two people, then link them to see how everyone is connected.</p>
      ) : shown.length === 0 ? (
        <p className="hp-list-empty">No one tagged {tag} yet.</p>
      ) : (
        <>
          {lines.length === 0 && <p className="muted small">No links here yet. Tap Link people to connect two people.</p>}
          <div className="graph-wrap">
            <svg
              ref={svgRef}
              className="graph"
              viewBox={`${view.x} ${view.y} ${view.w} ${view.w}`}
              role="img"
              aria-label={`Connections: ${shown.length} people, ${lines.length} links`}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onWheel={onWheel}
            >
              <g className="graph-edges">
                {lines.map((l) => {
                  const a = positions.get(l.a);
                  const b = positions.get(l.b);
                  if (!a || !b) return null;
                  const lit = !neighbors || (neighbors.has(l.a) && neighbors.has(l.b) && (l.a === selected || l.b === selected));
                  const other = people.find((p) => p.id === l.a);
                  const label = other?.links.find((x) => x.personId === l.b)?.relation ?? l.label;
                  const back = people.find((p) => p.id === l.b)?.links.find((x) => x.personId === l.a)?.relation ?? label;
                  const text = label === back ? label : label + ' · ' + back;
                  return (
                    <g key={l.a + '-' + l.b} className={lit ? 'graph-edge' : 'graph-edge is-dim'}>
                      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
                      {showLabels && lit && (
                        <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2} className="graph-edge-label" textAnchor="middle" dominantBaseline="middle">
                          {text}
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
              <g className="graph-nodes">
                {shown.map((p) => {
                  const pt = positions.get(p.id);
                  if (!pt) return null;
                  const dim = neighbors && !neighbors.has(p.id);
                  return (
                    <g
                      key={p.id}
                      data-person={p.id}
                      className={`graph-node avatar-${p.color}${dim ? ' is-dim' : ''}${selected === p.id ? ' is-selected' : ''}`}
                      transform={`translate(${pt.x} ${pt.y})`}
                    >
                      <circle r={NODE_R} />
                      <text className="graph-initials" textAnchor="middle" dominantBaseline="central">
                        {(p.first[0] ?? '') + (p.last[0] ?? '')}
                      </text>
                      <text className="graph-name" y={NODE_R + 17} textAnchor="middle">
                        {p.first}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>
            <div className="graph-zoom" role="group" aria-label="Zoom">
              <button type="button" className="ghost-btn icon-btn" aria-label="Zoom in" onClick={() => zoomButton(1 / 1.3)}>
                <Plus size={16} aria-hidden="true" />
              </button>
              <button type="button" className="ghost-btn icon-btn" aria-label="Zoom out" onClick={() => zoomButton(1.3)}>
                <Minus size={16} aria-hidden="true" />
              </button>
              <button type="button" className="ghost-btn icon-btn" aria-label="Fit to screen" onClick={() => setView(fit)}>
                <Maximize2 size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
          {selectedPerson && (
            <div className="graph-bar card" role="group" aria-label={fullName(selectedPerson)}>
              <Avatar person={selectedPerson} size="sm" />
              <span className="graph-bar-text">
                <span className="link-name">{fullName(selectedPerson)}</span>
                <span className="muted small">
                  {selectedPerson.links.length} {selectedPerson.links.length === 1 ? 'link' : 'links'}
                </span>
              </span>
              <button type="button" className="ghost-btn icon-btn" aria-label={`Link ${fullName(selectedPerson)}`} onClick={() => onLink(selectedPerson.id)}>
                <Link2 size={16} aria-hidden="true" />
              </button>
              <button type="button" className="primary-btn" onClick={() => onOpen(selectedPerson.id)}>
                Open
              </button>
              <button type="button" className="ghost-btn icon-btn" aria-label="Clear selection" onClick={() => setSelected(null)}>
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          )}
          <ul className="visually-hidden">
            {shown.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => onOpen(p.id)}>
                  {fullName(p)}: {p.links.filter((l) => shownIds.has(l.personId)).map((l) => {
                    const o = people.find((x) => x.id === l.personId);
                    return o ? `${l.relation} ${fullName(o)}` : '';
                  }).filter(Boolean).join(', ') || 'no links'}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
