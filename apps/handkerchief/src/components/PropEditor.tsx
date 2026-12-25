import { useState } from 'react';
import { Check, PackagePlus } from 'lucide-react';
import { FullScreenView } from '@hp/shared';
import { makeId, MAX_HEIGHT, NAME_MAX, type Block, type Placement, type Prop, type PropCategory } from '../lib/data';
import { BlockBuilder, type Build } from './BlockBuilder';
import { DrawingPad } from './DrawingPad';
import { useHistory } from './history';

const CATEGORIES: [PropCategory, string][] = [
  ['furniture', 'Furniture'],
  ['window', 'Window'],
  ['lighting', 'Lighting'],
  ['wallart', 'Wall art'],
  ['decor', 'Decor'],
];
const PLACEMENTS: [Placement, string][] = [
  ['floor', 'Floor'],
  ['wall', 'Wall'],
  ['tabletop', 'Tabletop'],
];
const SIZES: [string, number][] = [
  ['Small', 0.75],
  ['Medium', 1.25],
  ['Large', 2],
];
/** Windows and wall art only hang on walls. */
const wallOnly = (c: PropCategory) => c === 'window' || c === 'wallart';

const heightOf = (blocks: readonly Block[]) => Math.min(MAX_HEIGHT, Math.max(0, ...blocks.map((b) => b.z + b.h)));

/** Wall pieces are drawn flat; floor and tabletop pieces are built from 3D blocks. */
export function PropEditor({ initial, canPlace, onClose, onSave }: { initial: Prop | null; canPlace: boolean; onClose: () => void; onSave: (p: Prop, place: boolean) => void }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [category, setCategory] = useState<PropCategory>(initial?.category ?? 'furniture');
  const [placement, setPlacement] = useState<Placement>(initial?.placement ?? 'floor');
  const [width, setWidth] = useState(initial?.w ?? 1.25);
  const [height, setHeight] = useState(initial?.h ?? 1.25);
  const drawing = useHistory({ shapes: initial?.front ?? [], bg: '' });
  const built = useHistory<Build>({ w: initial?.blocks ? initial.w : 1, d: initial?.d ?? 1, blocks: initial?.blocks ?? [] });
  const onWall = placement === 'wall';
  const ready = onWall ? drawing.value.shapes.length > 0 : built.value.blocks.length > 0;
  const save = (place: boolean) => {
    const base = { id: initial?.id ?? makeId('u'), kind: 'prop' as const, name: name.trim() || 'My prop', category, placement, back: null };
    const { w, d, blocks } = built.value;
    onSave(onWall ? { ...base, w: width, h: height, front: drawing.value.shapes } : { ...base, w, d, h: heightOf(blocks), front: [], blocks }, place);
  };
  const select = (label: string, value: string | number, options: readonly (readonly [string | number, string])[], onChange: (v: string) => void) => (
    <label className="hk-select">
      <span>{label}</span>
      <select className="hp-input" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
  const sizeOptions = (current: number) => {
    const list = SIZES.map(([text, v]) => [v, text] as [number, string]);
    return list.some(([v]) => v === current) ? list : [...list, [current, 'Custom'] as [number, string]];
  };
  return (
    <FullScreenView
      open
      onClose={onClose}
      kicker="Studio"
      title={onWall ? 'Wall Editor' : 'Block Builder'}
      className="hk-studio"
      headerActions={
        <>
          {canPlace && (
            <button type="button" className="secondary-btn icon-btn" aria-label="Save and place in room" title="Save and place in room" disabled={!ready} onClick={() => save(true)}>
              <PackagePlus size={18} aria-hidden="true" />
            </button>
          )}
          <button type="button" className="primary-btn hk-btn" disabled={!ready} onClick={() => save(false)}>
            <Check size={17} aria-hidden="true" />
            <span>Save</span>
          </button>
        </>
      }
    >
      <input className="hp-input hk-name" aria-label="Name" placeholder="Name" maxLength={NAME_MAX} value={name} onChange={(e) => setName(e.target.value)} />
      <div className="hk-selects">
        {select('Kind', category, CATEGORIES, (v) => {
          const next = v as PropCategory;
          if (wallOnly(next)) setPlacement('wall');
          else if (wallOnly(category)) setPlacement('floor');
          setCategory(next);
        })}
        {select('Goes on', placement, wallOnly(category) ? PLACEMENTS.filter(([p]) => p === 'wall') : PLACEMENTS, (v) => setPlacement(v as Placement))}
        {onWall && select('Width', width, sizeOptions(width), (v) => setWidth(Number(v)))}
        {onWall && select('Height', height, sizeOptions(height), (v) => setHeight(Number(v)))}
      </div>
      {!onWall && initial && !initial.blocks && initial.placement !== 'wall' && <p className="muted small">This piece was drawn flat. Saving replaces the drawing with blocks.</p>}
      {onWall ? <DrawingPad history={drawing} background={false} outlined /> : <BlockBuilder history={built} />}
    </FullScreenView>
  );
}
