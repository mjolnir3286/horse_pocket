import { useEffect, useRef, useState } from 'react';
import { Copy, FileDown, Pencil, Plus, Share2, Trash2, FolderOpen } from 'lucide-react';
import { ActionMenu, FullScreenView, ModalSheet } from '@hp/shared';
import { drawRoom, fitRoom, setupCanvas } from '../lib/render';
import { PRESETS, type PresetId } from '../lib/room';
import type { Creation, Room } from '../lib/data';
import { HomeButton, ImportButton, Thumb } from './common';
import { saveCreation, saveRoomFile, shareCreation, shareRoomFile } from './files';

function RoomThumb({ room, library }: { room: Room; library: readonly Creation[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = setupCanvas(ref.current!, 84, 84);
    const view = fitRoom(room.tiles, 84, 84, 3);
    ctx.translate(view.dx, view.dy);
    ctx.scale(view.scale, view.scale);
    drawRoom(ctx, room, library);
  }, [room, library]);
  return <canvas ref={ref} style={{ width: 84, height: 84 }} aria-hidden="true" />;
}

interface RoomsProps {
  open: boolean;
  rooms: readonly Room[];
  library: readonly Creation[];
  onClose: () => void;
  onOpenRoom: (id: string) => void;
  onNew: () => void;
  onImport: (text: string) => void;
  onRename: (room: Room) => void;
  onDuplicate: (room: Room) => void;
  onDelete: (room: Room) => void;
  /** Set when the list was opened from inside the app, not the start screen. */
  onHome?: () => void;
}

export function RoomsView({ open, onHome, rooms, library, onClose, onOpenRoom, onNew, onImport, onRename, onDuplicate, onDelete }: RoomsProps) {
  return (
    <FullScreenView
      open={open}
      onClose={onClose}
      title="Rooms"
      layout="chrome"
      className="hk-rooms"
      headerActions={onHome && <HomeButton onClick={onHome} />}
      footer={
        <div className="hk-footer">
          <ImportButton onText={onImport} />
          <button type="button" className="primary-btn hk-btn" onClick={onNew}>
            <Plus size={17} aria-hidden="true" />
            <span>New room</span>
          </button>
        </div>
      }
    >
      {rooms.length === 0 && <p className="muted">No rooms yet.</p>}
      <ul className="hk-rows">
        {rooms.map((room) => (
          <li key={room.id} className="card hk-row">
            <button type="button" className="hk-row-main" onClick={() => onOpenRoom(room.id)}>
              <RoomThumb room={room} library={library} />
              <span>
                <strong>{room.name}</strong>
                <span className="muted small">
                  {room.items.length} {room.items.length === 1 ? 'piece' : 'pieces'}
                </span>
              </span>
            </button>
            <ActionMenu
              label={`Actions for ${room.name}`}
              items={[
                { label: 'Open', icon: FolderOpen, onSelect: () => onOpenRoom(room.id) },
                { label: 'Rename', icon: Pencil, onSelect: () => onRename(room) },
                { label: 'Duplicate', icon: Copy, onSelect: () => onDuplicate(room) },
                { label: 'Share', icon: Share2, onSelect: () => void shareRoomFile(room, library) },
                { label: 'Save file', icon: FileDown, onSelect: () => saveRoomFile(room, library) },
                { label: 'Delete', icon: Trash2, danger: true, onSelect: () => onDelete(room) },
              ]}
            />
          </li>
        ))}
      </ul>
    </FullScreenView>
  );
}

export function NewRoomSheet({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (preset: PresetId) => void }) {
  return (
    <ModalSheet open={open} onClose={onClose} kicker="Handkerchief" title="New room" dismiss="cancel">
      <div className="hk-presets">
        {PRESETS.map((p) => (
          <button key={p.id} type="button" className="secondary-btn" onClick={() => onPick(p.id)}>
            {p.name}
          </button>
        ))}
      </div>
    </ModalSheet>
  );
}

type Filter = 'all' | 'wallpaper' | 'flooring' | 'rug' | 'furniture' | 'walldecor';
const FILTERS: [Filter, string][] = [
  ['all', 'All'],
  ['wallpaper', 'Wallpapers'],
  ['flooring', 'Flooring'],
  ['rug', 'Rugs'],
  ['furniture', 'Furniture'],
  ['walldecor', 'Wall & Decor'],
];
const filterKey = (c: Creation): Filter => (c.kind === 'pattern' ? c.type : c.category === 'furniture' ? 'furniture' : 'walldecor');

export function CreationsView({ creations, onHome, onImport, onEdit, onDuplicate, onDelete }: {
  onHome: () => void;
  creations: readonly Creation[];
  onImport: (text: string) => void;
  onEdit: (c: Creation) => void;
  onDuplicate: (c: Creation) => void;
  onDelete: (c: Creation) => void;
}) {
  const [filter, setFilter] = useState<Filter>('all');
  const shown = creations.filter((c) => filter === 'all' || filterKey(c) === filter);
  return (
    <section className="view" aria-label="Creations">
      <div className="hk-view-head">
        <HomeButton onClick={onHome} />
        <h2 className="view-title">Creations</h2>
        <ImportButton onText={onImport} />
      </div>
      <div className="hp-chip-scroll hk-chips" role="group" aria-label="Category">
        {FILTERS.map(([key, label]) => (
          <button key={key} type="button" className={'pill-btn' + (key === filter ? ' is-on' : '')} aria-pressed={key === filter} onClick={() => setFilter(key)}>
            {label}
          </button>
        ))}
      </div>
      {shown.length === 0 && <p className="muted">Nothing here yet. Draw something in the Studio.</p>}
      <ul className="hk-rows">
        {shown.map((c) => (
          <li key={c.id} className="card hk-row">
            <button type="button" className="hk-row-main" onClick={() => onEdit(c)}>
              <Thumb piece={c} />
              <span>
                <strong>{c.name}</strong>
                <span className="muted small">{FILTERS.find(([key]) => key === filterKey(c))![1]}</span>
              </span>
            </button>
            <ActionMenu
              label={`Actions for ${c.name}`}
              items={[
                { label: 'Edit in Studio', icon: Pencil, onSelect: () => onEdit(c) },
                { label: 'Duplicate', icon: Copy, onSelect: () => onDuplicate(c) },
                { label: 'Share', icon: Share2, onSelect: () => void shareCreation(c) },
                { label: 'Save file', icon: FileDown, onSelect: () => saveCreation(c) },
                { label: 'Delete', icon: Trash2, danger: true, onSelect: () => onDelete(c) },
              ]}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
