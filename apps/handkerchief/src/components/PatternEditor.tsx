import { useEffect, useMemo, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { FullScreenView } from '@hp/shared';
import { makeId, NAME_MAX, type Pattern, type PatternType, type Shape } from '../lib/data';
import { drawFloorTile, drawWallPanel, patternTile, setupCanvas } from '../lib/render';
import { project } from '../lib/iso';
import { DrawingPad } from './DrawingPad';
import { PALETTE, useHistory } from './history';

const TYPES: { key: PatternType; label: string }[] = [
  { key: 'wallpaper', label: 'Wallpaper' },
  { key: 'flooring', label: 'Flooring' },
  { key: 'rug', label: 'Rug' },
];

const block = (x0: number, y0: number, x1: number, y1: number, fill: string): Shape => ({ t: 'rect', pts: [x0, y0, x1, y1], fill, stroke: null, w: 0 });
const seam = (x0: number, y0: number, x1: number, y1: number): Shape => ({ t: 'line', pts: [x0, y0, x1, y1], fill: null, stroke: '#4a3428', w: 1 });

const GUIDES: { label: string; make: (color: string) => Shape[] }[] = [
  { label: 'Stripes', make: (c) => [block(0, 0, 25, 100, c), block(50, 0, 75, 100, c)] },
  { label: 'Checker', make: (c) => [block(0, 0, 50, 50, c), block(50, 50, 100, 100, c)] },
  { label: 'Planks', make: () => [seam(0, 0, 0, 100), seam(25, 0, 25, 100), seam(50, 0, 50, 100), seam(75, 0, 75, 100), seam(0, 30, 25, 30), seam(25, 70, 50, 70), seam(50, 20, 75, 20), seam(75, 60, 100, 60)] },
  { label: 'Brick', make: () => [seam(0, 0, 100, 0), seam(0, 25, 100, 25), seam(0, 50, 100, 50), seam(0, 75, 100, 75), seam(0, 0, 0, 25), seam(50, 0, 50, 25), seam(25, 25, 25, 50), seam(75, 25, 75, 50), seam(0, 50, 0, 75), seam(50, 50, 50, 75), seam(25, 75, 25, 100), seam(75, 75, 75, 100)] },
];

/** A 3 by 3 repeat and a small corner of a room, both live. */
function Previews({ pattern }: { pattern: Pattern }) {
  const flat = useRef<HTMLCanvasElement>(null);
  const room = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const tile = patternTile(pattern);
    const a = setupCanvas(flat.current!, 150, 150);
    a.clearRect(0, 0, 150, 150);
    if (pattern.type === 'rug') a.drawImage(tile, 15, 15, 120, 120);
    else for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) a.drawImage(tile, x * 50, y * 50, pattern.tall ? 50 : 50.5, 50.5);
    const b = setupCanvas(room.current!, 150, 150);
    b.clearRect(0, 0, 150, 150);
    b.translate(75, 80);
    b.scale(0.75, 0.75);
    b.translate(0, -project(1.5, 1.5, 1).y);
    const plain: Pattern = { id: 'plain', kind: 'pattern', type: 'flooring', name: '', bg: '#c9a878', shapes: [] };
    const paint: Pattern = { ...plain, bg: '#f0e4cf' };
    for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) drawFloorTile(b, pattern.type === 'flooring' ? pattern : plain, x, y);
    for (let i = 0; i < 3; i++) {
      drawWallPanel(b, pattern.type === 'wallpaper' ? pattern : paint, 'left', 0, i);
      drawWallPanel(b, pattern.type === 'wallpaper' ? pattern : paint, 'right', i, 0);
    }
    if (pattern.type === 'rug') {
      const o = project(0.5, 0.5);
      const u = project(2.5, 0.5);
      const v = project(0.5, 2.5);
      b.transform((u.x - o.x) / tile.width, (u.y - o.y) / tile.width, (v.x - o.x) / tile.height, (v.y - o.y) / tile.height, o.x, o.y);
      b.drawImage(tile, 0, 0);
    }
  }, [pattern]);
  return (
    <div className="hk-previews">
      <canvas ref={flat} style={{ width: 150, height: 150 }} role="img" aria-label="Tiled preview" />
      <canvas ref={room} style={{ width: 150, height: 150 }} role="img" aria-label="Room preview" />
    </div>
  );
}

export function PatternEditor({ initial, onClose, onSave }: { initial: Pattern | null; onClose: () => void; onSave: (p: Pattern) => void }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [type, setType] = useState<PatternType>(initial?.type ?? 'wallpaper');
  const [oval, setOval] = useState(initial?.rugShape === 'oval');
  const history = useHistory({ shapes: initial?.shapes ?? [], bg: initial?.bg ?? '#f3e6cc' });
  const [guide, setGuide] = useState(PALETTE[3]);
  const { shapes, bg } = history.value;
  // Rugs are see-through unless a background is asked for.
  const [fill, setFill] = useState(initial?.type === 'rug' && initial.bg !== null);
  const solid = type !== 'rug' || fill;
  const [w, d] = initial?.w && initial.d ? [initial.w, initial.d] : oval ? [2, 2] : [3, 2];
  const pattern = useMemo<Pattern>(
    () => ({
      id: initial?.id ?? 'draft',
      kind: 'pattern',
      type,
      name: name.trim() || TYPES.find((t) => t.key === type)!.label,
      bg: solid ? bg : null,
      shapes,
      ...(type === 'rug' ? { rugShape: oval ? ('oval' as const) : ('rect' as const), w, d, ...(fill ? { fill: true } : {}) } : {}),
      ...(type === 'wallpaper' && initial?.tall ? { tall: true } : {}),
    }),
    [initial, type, name, bg, solid, fill, shapes, oval, w, d]
  );
  return (
    <FullScreenView
      open
      onClose={onClose}
      kicker="Studio"
      title="Pattern Editor"
      className="hk-studio"
      headerActions={
        <button type="button" className="primary-btn hk-btn" onClick={() => onSave({ ...pattern, id: initial?.id ?? makeId('u') })}>
          <Check size={17} aria-hidden="true" />
          <span>Save</span>
        </button>
      }
    >
      <input className="hp-input hk-name" aria-label="Name" placeholder="Name" maxLength={NAME_MAX} value={name} onChange={(e) => setName(e.target.value)} />
      <div className="hk-chips" role="group" aria-label="Type">
        {TYPES.map((t) => (
          <button key={t.key} type="button" className={'pill-btn' + (t.key === type ? ' is-on' : '')} aria-pressed={t.key === type} onClick={() => setType(t.key)}>
            {t.label}
          </button>
        ))}
        {type === 'rug' && (
          <button type="button" className="pill-btn" onClick={() => setOval(!oval)}>
            {oval ? 'Oval' : 'Rectangle'}
          </button>
        )}
        {type === 'rug' && (
          <button type="button" className={'pill-btn' + (fill ? ' is-on' : '')} aria-pressed={fill} onClick={() => setFill(!fill)}>
            Background fill
          </button>
        )}
      </div>
      <DrawingPad history={history} background={solid} wrap={type !== 'rug'} oval={type === 'rug' && oval}>
        <div className="hk-chips" role="group" aria-label="Guides">
          {solid && <input type="color" className="hk-swatch" aria-label="Background color" title="Background color" value={bg} onChange={(e) => history.set({ shapes, bg: e.target.value })} />}
          {GUIDES.map((g) => (
            <button key={g.label} type="button" className="pill-btn" onClick={() => history.set({ bg, shapes: [...shapes, ...g.make(guide)] })}>
              {g.label}
            </button>
          ))}
          <input type="color" className="hk-swatch" aria-label="Guide color" title="Guide color" value={guide} onChange={(e) => setGuide(e.target.value)} />
        </div>
        <Previews pattern={pattern} />
      </DrawingPad>
    </FullScreenView>
  );
}
