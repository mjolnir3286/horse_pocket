import { useEffect, useRef, useState } from 'react';
import { BookmarkPlus } from 'lucide-react';
import { ModalSheet } from '@hp/shared';
import { PATTERNS, PROPS, type BuiltIn } from '../lib/catalog';
import { GRID, type Creation, type PatternType, type Room } from '../lib/data';
import { hasTile, PRESETS, presetTiles, setTile } from '../lib/room';
import { Thumb } from './common';

export type Surface = 'wallL' | 'wallR' | 'floor';

type AddCategory = 'wallpaper' | 'flooring' | 'rug' | 'furniture' | 'window' | 'lighting' | 'wallart' | 'decor';
const ADD_CATEGORIES: readonly { key: AddCategory; label: string }[] = [
  { key: 'furniture', label: 'Furniture' },
  { key: 'window', label: 'Windows' },
  { key: 'lighting', label: 'Lighting' },
  { key: 'wallart', label: 'Wall Art' },
  { key: 'decor', label: 'Decor' },
  { key: 'rug', label: 'Rugs' },
  { key: 'wallpaper', label: 'Wallpapers' },
  { key: 'flooring', label: 'Floors' },
];

const isPatternCategory = (c: AddCategory): c is PatternType => c === 'wallpaper' || c === 'flooring' || c === 'rug';

function piecesIn(category: AddCategory, list: readonly Creation[]) {
  return list.filter((c) => (isPatternCategory(category) ? c.kind === 'pattern' && c.type === category : c.kind === 'prop' && c.category === category));
}

function PieceGrid({ pieces, onPick }: { pieces: readonly (Creation | BuiltIn)[]; onPick: (id: string) => void }) {
  return (
    <div className="hk-grid">
      {pieces.map((p) => (
        <button key={p.id} type="button" className="hk-tile" onClick={() => onPick(p.id)}>
          <Thumb piece={p} />
          <span>{p.name}</span>
        </button>
      ))}
    </div>
  );
}

/** The + button's picker: built-in pieces, this room's own pieces, and Creations. */
export function AddSheet({ open, room, library, onClose, onPick }: { open: boolean; room: Room; library: readonly Creation[]; onClose: () => void; onPick: (id: string, category: AddCategory) => void }) {
  const [category, setCategory] = useState<AddCategory>('furniture');
  const builtIn: (Creation | BuiltIn)[] = isPatternCategory(category) ? PATTERNS.filter((p) => p.type === category) : PROPS.filter((p) => p.category === category);
  const mine = piecesIn(category, [...room.custom, ...library]);
  return (
    <ModalSheet open={open} onClose={onClose} kicker="Room" title="Add" dismissStyle="x">
      <div className="hp-chip-scroll hk-chips" role="group" aria-label="Category">
        {ADD_CATEGORIES.map((c) => (
          <button key={c.key} type="button" className={'pill-btn' + (c.key === category ? ' is-on' : '')} aria-pressed={c.key === category} onClick={() => setCategory(c.key)}>
            {c.label}
          </button>
        ))}
      </div>
      {mine.length > 0 && (
        <>
          <h3 className="hk-label">Yours</h3>
          <PieceGrid pieces={mine} onPick={(id) => onPick(id, category)} />
          <h3 className="hk-label">Built in</h3>
        </>
      )}
      <PieceGrid pieces={builtIn} onPick={(id) => onPick(id, category)} />
    </ModalSheet>
  );
}

export function SurfaceSheet({ surface, room, library, onClose, onPick, onSurface, onKeep }: {
  surface: Surface | null;
  room: Room;
  library: readonly Creation[];
  onClose: () => void;
  onPick: (id: string) => void;
  onSurface: (s: Surface) => void;
  onKeep: (id: string) => void;
}) {
  if (!surface) return null;
  const type: PatternType = surface === 'floor' ? 'flooring' : 'wallpaper';
  const own = [...room.custom, ...library].filter((c) => c.kind === 'pattern' && c.type === type);
  const current = room[surface];
  const embedded = room.custom.some((c) => c.id === current);
  const tabs: [Surface, string][] = [['wallL', 'Left wall'], ['wallR', 'Right wall'], ['floor', 'Floor']];
  return (
    <ModalSheet open onClose={onClose} kicker="Room" title={surface === 'floor' ? 'Flooring' : 'Wallpaper'} dismissStyle="x">
      <div className="hk-chips" role="group" aria-label="Surface">
        {tabs.map(([key, label]) => (
          <button key={key} type="button" className={'pill-btn' + (key === surface ? ' is-on' : '')} aria-pressed={key === surface} onClick={() => onSurface(key)}>
            {label}
          </button>
        ))}
        {embedded && (
          <button type="button" className="pill-btn" aria-label="Save to Creations" title="Save to Creations" onClick={() => onKeep(current)}>
            <BookmarkPlus size={17} aria-hidden="true" />
          </button>
        )}
      </div>
      <PieceGrid pieces={[...own, ...PATTERNS.filter((p) => p.type === type)]} onPick={onPick} />
    </ModalSheet>
  );
}

/** Presets plus an 8 by 8 grid: tap or drag to add or remove floor. */
export function GridSheet({ open, tiles, onChange, onClose }: { open: boolean; tiles: string[]; onChange: (tiles: string[]) => void; onClose: () => void }) {
  const painting = useRef<boolean | null>(null);
  const latest = useRef(tiles);
  useEffect(() => {
    latest.current = tiles;
  }, [tiles]);

  const paint = (x: number, y: number) => {
    if (painting.current === null) return;
    const next = setTile(latest.current, x, y, painting.current);
    if (next !== latest.current) {
      latest.current = next;
      onChange(next);
    }
  };

  return (
    <ModalSheet open={open} onClose={onClose} kicker="Room" title="Floor shape" closeButtonText="Done">
      <div className="hk-chips">
        {PRESETS.map((p) => (
          <button key={p.id} type="button" className="pill-btn" onClick={() => onChange(presetTiles(p.id))}>
            {p.name}
          </button>
        ))}
      </div>
      <div
        className="hk-tilegrid"
        role="group"
        aria-label="Floor tiles"
        onPointerMove={(e) => {
          if (painting.current === null) return;
          const cell = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-cell]');
          if (cell) paint(Number(cell.dataset.x), Number(cell.dataset.y));
        }}
        onPointerUp={() => (painting.current = null)}
        onPointerCancel={() => (painting.current = null)}
        onPointerLeave={() => (painting.current = null)}
      >
        {Array.from({ length: GRID * GRID }, (_, i) => {
          const x = i % GRID;
          const y = Math.floor(i / GRID);
          const on = hasTile(tiles, x, y);
          return (
            <button
              key={i}
              type="button"
              data-cell
              data-x={x}
              data-y={y}
              className={'hk-cell' + (on ? ' is-on' : '')}
              aria-pressed={on}
              aria-label={`Row ${y + 1}, column ${x + 1}`}
              onPointerDown={(e) => {
                // Let the drag leave this button.
                e.currentTarget.releasePointerCapture(e.pointerId);
                painting.current = !on;
                paint(x, y);
              }}
              onClick={(e) => {
                // Keyboard only: pointer taps are handled on pointer down.
                if (e.detail === 0) onChange(setTile(tiles, x, y, !on));
              }}
            />
          );
        })}
      </div>
      <p className="muted small">The top corner of the grid is the back of the room.</p>
    </ModalSheet>
  );
}
