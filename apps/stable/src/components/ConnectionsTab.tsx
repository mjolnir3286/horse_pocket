import { useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from 'react';
import { Link2, Maximize2, Minus, Pencil, Plus, X } from 'lucide-react';
import { FilterChips, ModalSheet } from '@hp/shared';
import { ME_ID, NAME_MAX, fullName, matchesTag, meLabel, type Person } from '../lib/people';
import { ME_NAME_MAX } from '../lib/data';
import { graphModel, layoutGraph } from '../lib/graph';
import { Avatar } from './Avatar';

interface Props {
  people: readonly Person[];
  tags: readonly string[];
  tag: string;
  onTagChange: (tag: string) => void;
  onOpen: (id: string) => void;
  onLink: (fromId: string) => void;
  /** The user's name on their own node. Empty shows "Me". */
  meName: string;
  onMeNameChange: (name: string) => void;
}

interface View {
  x: number;
  y: number;
  w: number;
}

const NODE_R = 26;
const MIN_W = 160;
/** Room kept clear at the top for the floating tag pills, and at the bottom for the selection bar and corner buttons. */
const TOP_CLEAR = 52;
const BOTTOM_CLEAR = 64;

/**
 * Fit the layout square (0..size) into a canvas of the given pixel size, centered in the area between
 * the top and bottom overlays, keeping its proportions. The view's width is in layout units; its height
 * follows the canvas aspect ratio.
 */
function fitView(size: number, width: number, height: number): View {
  if (width <= 0 || height <= 0) return { x: 0, y: 0, w: size };
  const top = Math.min(TOP_CLEAR, height * 0.2);
  const bottom = Math.min(BOTTOM_CLEAR, height * 0.25);
  const pxPerUnit = Math.min(Math.max(1, width - 24) / size, Math.max(1, height - top - bottom) / size);
  const w = width / pxPerUnit;
  const h = height / pxPerUnit;
  const clearCenter = (top + (height - bottom)) / 2;
  return { x: size / 2 - w / 2, y: size / 2 - (clearCenter / height) * h, w };
}

/**
 * How everyone is connected: the user (Me) sits in the middle with a line to each person, labeled with
 * their relationship to the user, and links between people are drawn as their own lines. Drag to move
 * around, pinch or use the buttons to zoom, tap someone to highlight their links.
 */
export function ConnectionsTab({ people, tags, tag, onTagChange, onOpen, onLink, meName, onMeNameChange }: Props) {
  const shown = useMemo(() => people.filter((p) => matchesTag(p, tag)), [people, tag]);
  const shownIds = useMemo(() => new Set(shown.map((p) => p.id)), [shown]);
  const model = useMemo(() => graphModel(shown, ME_ID), [shown]);
  const lines = model.lines;
  const personLines = lines.filter((l) => l.kind === 'person').length;
  const size = Math.max(420, Math.round(Math.sqrt(shown.length + 1) * 190));
  const layoutKey = model.ids.join(',') + '|' + model.layoutEdges.map((l) => l.a + '-' + l.b + ':' + l.weight).join(',');
  // Recompute only when the people or lines on screen change.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const positions = useMemo(() => layoutGraph(model.ids, model.layoutEdges, size, NODE_R + 44, 130, { anchor: ME_ID }), [layoutKey, size]);
  const [renaming, setRenaming] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const me = meLabel(meName);

  const svgRef = useRef<SVGSVGElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const empty = shown.length === 0;
  const [canvas, setCanvas] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => setCanvas((c) => (c.width === el.clientWidth && c.height === el.clientHeight ? c : { width: el.clientWidth, height: el.clientHeight }));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [empty]);
  const aspect = canvas.width > 0 && canvas.height > 0 ? canvas.height / canvas.width : 1;
  const fit = fitView(size, canvas.width, canvas.height);
  // null means "fitted": the view follows the canvas size until the person pans or zooms.
  const [view, setView] = useState<View | null>(null);
  const current = view ?? fit;
  const [viewKey, setViewKey] = useState(layoutKey);
  const [selected, setSelected] = useState<string | null>(null);
  if (viewKey !== layoutKey) {
    // New layout: fit it to the screen again.
    setViewKey(layoutKey);
    setView(null);
    if (selected && selected !== ME_ID && !shownIds.has(selected)) setSelected(null);
  }
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ moved: boolean; startView: View; startDist: number; startMid: { x: number; y: number } } | null>(null);
  /** The person under the first finger, so a tap can select them (pointer capture retargets later events to the svg). */
  const tapTarget = useRef<string | null>(null);

  const toSvg = (clientX: number, clientY: number, v: View) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return { x: v.x, y: v.y };
    // One layout unit per pixel scale on both axes: the viewBox height follows the canvas aspect ratio.
    const scale = v.w / rect.width;
    return { x: v.x + (clientX - rect.left) * scale, y: v.y + (clientY - rect.top) * scale };
  };

  const zoomAt = (factor: number, cx: number, cy: number, from: View): View => {
    const w = Math.min(Math.max(size, fit.w) * 2, Math.max(MIN_W, from.w * factor));
    const k = w / from.w;
    return { x: cx - (cx - from.x) * k, y: cy - (cy - from.y) * k, w };
  };

  const zoomButton = (factor: number) =>
    setView((prev) => {
      const v = prev ?? fit;
      return zoomAt(factor, v.x + v.w / 2, v.y + (v.w * aspect) / 2, v);
    });

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (pointers.current.size === 0) tapTarget.current = (e.target as Element).closest('[data-person]')?.getAttribute('data-person') ?? null;
    svgRef.current?.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    const mid = pts.length === 2 ? { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 } : pts[0];
    gesture.current = {
      moved: gesture.current?.moved ?? false,
      startView: current,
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
      gesture.current = { moved: true, startView: current, startDist: 0, startMid: pts[0] };
    }
  };

  const onWheel = (e: ReactWheelEvent<SVGSVGElement>) => {
    const p = toSvg(e.clientX, e.clientY, current);
    setView(zoomAt(e.deltaY > 0 ? 1.12 : 1 / 1.12, p.x, p.y, current));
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
  const showLabels = lines.filter((l) => l.label).length <= 16 || current.w < fit.w * 0.6;
  const mePoint = positions.get(ME_ID);

  return (
    <section className="connections-view" aria-labelledby="connections-title">
      <h2 id="connections-title" className="visually-hidden">
        Connections
      </h2>
      <div className="graph-stage" ref={stageRef}>
        {empty ? (
          people.length === 0 ? (
            <p className="muted graph-empty">Add people to see how everyone is connected.</p>
          ) : (
            <p className="hp-list-empty graph-empty">No one tagged {tag} yet.</p>
          )
        ) : (
          <>
            <svg
              ref={svgRef}
              className="graph"
              viewBox={`${current.x} ${current.y} ${current.w} ${current.w * aspect}`}
              preserveAspectRatio="none"
              role="img"
              aria-label={`Connections: ${me} and ${shown.length} ${shown.length === 1 ? 'person' : 'people'}, ${personLines} ${personLines === 1 ? 'link' : 'links'} between people`}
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
                  const text = l.label;
                  const kindClass = l.kind === 'me' ? (l.label ? ' graph-edge-me' : ' graph-edge-hub') : '';
                  return (
                    <g key={l.a + '-' + l.b} className={`graph-edge${kindClass}${lit ? '' : ' is-dim'}`}>
                      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
                      {showLabels && lit && text && (
                        <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2} className="graph-edge-label" textAnchor="middle" dominantBaseline="middle">
                          {text}
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
              <g className="graph-nodes">
                {mePoint && (
                  <g
                    data-person={ME_ID}
                    className={`graph-node graph-me${neighbors && !neighbors.has(ME_ID) ? ' is-dim' : ''}${selected === ME_ID ? ' is-selected' : ''}`}
                    transform={`translate(${mePoint.x} ${mePoint.y})`}
                  >
                    <circle className="graph-me-ring" r={NODE_R + 7} />
                    <circle r={NODE_R} />
                    <text className="graph-initials" textAnchor="middle" dominantBaseline="central">
                      {me === 'Me' ? 'Me' : [...me][0]?.toUpperCase()}
                    </text>
                    {me !== 'Me' && (
                      <text className="graph-name graph-me-name" y={NODE_R + 24} textAnchor="middle">
                        {me}
                      </text>
                    )}
                  </g>
                )}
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
            {personLines === 0 && people.length >= 2 && <p className="muted small graph-hint">No links between people here yet. Tap the link button to connect two people.</p>}
          </>
        )}
        <div className="graph-filters">
          <FilterChips label="Filter by tag" options={[{ value: '', label: 'All' }, ...tags.map((t) => ({ value: t, label: t }))]} value={tag} onChange={onTagChange} />
        </div>
          {selected === ME_ID && (
            <div className="graph-bar card" role="group" aria-label={me}>
              <span className="avatar avatar-sm graph-me-avatar" aria-hidden="true">
                {me === 'Me' ? 'Me' : [...me][0]?.toUpperCase()}
              </span>
              <span className="graph-bar-text">
                <span className="link-name">{me}</span>
                <span className="muted small">
                  {shown.length} {shown.length === 1 ? 'person' : 'people'}
                </span>
              </span>
              <button
                type="button"
                className="ghost-btn icon-btn"
                aria-label="Change your name"
                title="Change your name"
                onClick={() => {
                  setNameDraft(meName);
                  setRenaming(true);
                }}
              >
                <Pencil size={16} aria-hidden="true" />
              </button>
              <button type="button" className="ghost-btn icon-btn" aria-label="Clear selection" onClick={() => setSelected(null)}>
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          )}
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
        {!empty && (
          <div className="graph-zoom" role="group" aria-label="Zoom">
            <button type="button" className="graph-ctrl" aria-label="Zoom in" title="Zoom in" onClick={() => zoomButton(1 / 1.3)}>
              <Plus size={18} aria-hidden="true" />
            </button>
            <button type="button" className="graph-ctrl" aria-label="Zoom out" title="Zoom out" onClick={() => zoomButton(1.3)}>
              <Minus size={18} aria-hidden="true" />
            </button>
            <button type="button" className="graph-ctrl" aria-label="Fit to screen" title="Fit to screen" onClick={() => setView(null)}>
              <Maximize2 size={18} aria-hidden="true" />
            </button>
          </div>
        )}
        {people.length >= 2 && (
          <button type="button" className="graph-ctrl graph-link" aria-label="Link people" title="Link people" onClick={() => onLink(selected && selected !== ME_ID ? selected : '')}>
            <Link2 size={20} aria-hidden="true" />
          </button>
        )}
      </div>
      <ModalSheet open={renaming} onClose={() => setRenaming(false)} kicker="Connections" title="Your name" dismiss="cancel" showDismissButton={false}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onMeNameChange(nameDraft.replace(/\s+/g, ' ').trim().slice(0, ME_NAME_MAX));
            setRenaming(false);
          }}
        >
          <label className="hp-field">
            <span className="hp-field-label">Name in the graph</span>
            <input className="hp-input" maxLength={Math.min(ME_NAME_MAX, NAME_MAX)} placeholder="Me" autoComplete="off" value={nameDraft} onChange={(e) => setNameDraft(e.target.value)} />
          </label>
          <div className="hp-form-actions">
            <span className="hp-form-spacer" />
            <button type="button" className="secondary-btn" onClick={() => setRenaming(false)}>
              Cancel
            </button>
            <button type="submit" className="primary-btn">
              Save
            </button>
          </div>
        </form>
      </ModalSheet>
    </section>
  );
}
