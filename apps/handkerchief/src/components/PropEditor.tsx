import { useState } from 'react';
import { Check, PackagePlus } from 'lucide-react';
import { FullScreenView } from '@hp/shared';
import { makeId, NAME_MAX, type Placement, type Prop, type PropCategory } from '../lib/data';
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

export function PropEditor({ initial, canPlace, onClose, onSave }: { initial: Prop | null; canPlace: boolean; onClose: () => void; onSave: (p: Prop, place: boolean) => void }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [category, setCategory] = useState<PropCategory>(initial?.category ?? 'furniture');
  const [placement, setPlacement] = useState<Placement>(initial?.placement ?? 'floor');
  const [width, setWidth] = useState(initial?.w ?? 1.25);
  const [height, setHeight] = useState(initial?.h ?? 1.25);
  const [side, setSide] = useState<'front' | 'back'>('front');
  const front = useHistory({ shapes: initial?.front ?? [], bg: '' });
  const back = useHistory({ shapes: initial?.back ?? [], bg: '' });
  const ready = front.value.shapes.length > 0;
  const save = (place: boolean) =>
    onSave(
      {
        id: initial?.id ?? makeId('u'),
        kind: 'prop',
        name: name.trim() || 'My prop',
        category,
        placement,
        w: width,
        h: height,
        front: front.value.shapes,
        back: placement !== 'wall' && back.value.shapes.length ? back.value.shapes : null,
      },
      place
    );
  const shown = placement === 'wall' ? 'front' : side;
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
      title="Prop Editor"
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
        {select('Kind', category, CATEGORIES, (v) => setCategory(v as PropCategory))}
        {select('Goes on', placement, PLACEMENTS, (v) => setPlacement(v as Placement))}
        {select('Width', width, sizeOptions(width), (v) => setWidth(Number(v)))}
        {select('Height', height, sizeOptions(height), (v) => setHeight(Number(v)))}
      </div>
      {placement !== 'wall' && (
        <div className="hk-chips" role="group" aria-label="View">
          <button type="button" className={'pill-btn' + (side === 'front' ? ' is-on' : '')} aria-pressed={side === 'front'} onClick={() => setSide('front')}>
            Front view
          </button>
          <button type="button" className={'pill-btn' + (side === 'back' ? ' is-on' : '')} aria-pressed={side === 'back'} onClick={() => setSide('back')}>
            Back view (optional)
          </button>
        </div>
      )}
      {shown === 'front' ? <DrawingPad key="front" history={front} background={false} /> : <DrawingPad key="back" history={back} background={false} ghost={front.value.shapes} />}
    </FullScreenView>
  );
}
