import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { BookmarkPlus, BringToFront, FileDown, ImageDown, LayoutGrid, Minus, PaintRoller, Pencil, Plus, RotateCw, SendToBack, Share2, Trash2 } from 'lucide-react';
import { ActionMenu, FloatingAddButton } from '@hp/shared';
import { footprint, nextRotation, TH, TW, TZ, unprojectDelta } from '../lib/iso';
import { makeId, type Creation, type Item, type Room } from '../lib/data';
import { freeSpot, keepOnFloor, moveOnFloor, moveOnWall, refitItems, wallsFor } from '../lib/room';
import { drawRoom, drawSelection, fitRoom, hitPlaced, hitSurface, setupCanvas, type Placed, type View } from '../lib/render';
import { floorSpan, itemBox, pieceFor } from '../lib/scene';
import { HomeButton } from './common';
import { audio } from '../lib/audio';
import type { AchievementId } from '../lib/achievements';
import { AddSheet, GridSheet, SurfaceSheet, type Surface } from './RoomSheets';
import { downloadFile, roomPicture, saveRoomFile, sharePicture, shareRoomFile } from './files';

interface Props {
  room: Room;
  library: readonly Creation[];
  addPosition: Pick<Parameters<typeof FloatingAddButton>[0], 'position' | 'onPositionChange'>;
  onChange: (room: Room) => void;
  onKeep: (id: string) => void;
  onRename: () => void;
  onDeleteItem: (item: Item) => void;
  onHome: () => void;
  onToast: (message: string) => void;
  earn: (id: AchievementId) => void;
}

interface Drag {
  item: Item;
  x: number;
  y: number;
  pointer: number;
  moved: boolean;
}

const SCALES = [0.75, 1, 1.25];

export function RoomView({ room, library, addPosition, onChange, onKeep, onRename, onDeleteItem, onHome, onToast, earn }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const placed = useRef<Placed[]>([]);
  const view = useRef<View>({ scale: 1, dx: 0, dy: 0 });
  const drag = useRef<Drag | null>(null);
  const tapped = useRef<Surface | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [selected, setSelected] = useState<string | null>(null);
  const [preview, setPreview] = useState<Item | null>(null);
  const [adding, setAdding] = useState(false);
  const [gridOpen, setGridOpen] = useState(false);
  const [surface, setSurface] = useState<Surface | null>(null);

  useEffect(() => {
    const el = wrap.current!;
    const observer = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!size.w || !size.h) return;
    const ctx = setupCanvas(canvas.current!, size.w, size.h);
    const shown = preview ? { ...room, items: room.items.map((i) => (i.id === preview.id ? preview : i)) } : room;
    const fit = fitRoom(room.tiles, size.w, size.h);
    view.current = fit;
    ctx.translate(fit.dx, fit.dy);
    ctx.scale(fit.scale, fit.scale);
    placed.current = drawRoom(ctx, shown, library);
    const chosen = placed.current.find((p) => p.item.id === selected);
    if (chosen) drawSelection(ctx, chosen.ring, getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#eb7d34');
  }, [room, library, preview, selected, size]);

  const toRoom = (e: PointerEvent) => {
    const box = canvas.current!.getBoundingClientRect();
    const v = view.current;
    return { x: (e.clientX - box.left - v.dx) / v.scale, y: (e.clientY - box.top - v.dy) / v.scale };
  };

  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    tapped.current = null;
    const p = toRoom(e);
    const hit = hitPlaced(placed.current, p.x, p.y);
    if (hit) {
      setSelected(hit.item.id);
      drag.current = { item: hit.item, ...p, pointer: e.pointerId, moved: false };
      e.currentTarget.setPointerCapture(e.pointerId);
    } else if (selected) setSelected(null);
    else {
      const found = hitSurface(room, p.x, p.y);
      if (found) drag.current = { item: { id: found } as Item, ...p, pointer: e.pointerId, moved: false };
    }
  };

  const movedItem = (start: Drag, p: { x: number; y: number }): Item => {
    const item = start.item;
    const piece = pieceFor(room, library, item.ref)!;
    const dx = p.x - start.x;
    const dy = p.y - start.y;
    if (piece.size.placement === 'wall') {
      const width = piece.size.w * item.scale;
      const walls = wallsFor(room.tiles);
      const corner = ((walls.left[0].x - walls.right[0].y) * TW) / 2;
      let wall = item.wall ?? 'left';
      let along = (wall === 'left' ? item.y : item.x) + width / 2 + ((wall === 'left' ? -dx : dx) * 2) / TW;
      let z = item.z + (((along - (wall === 'left' ? item.y : item.x) - width / 2) * TH) / 2 - dy) / TZ;
      const target = p.x < corner ? 'left' : 'right';
      if (target !== wall) {
        wall = target;
        const fixed = wall === 'left' ? walls.left[0].x : walls.right[0].y;
        along = wall === 'left' ? fixed - (p.x * 2) / TW : fixed + (p.x * 2) / TW;
        z = (((fixed + along) * TH) / 2 - p.y) / TZ - (piece.size.h * item.scale) / 2;
      }
      return moveOnWall(room.tiles, item, width, piece.size.h * item.scale, wall, along, z);
    }
    const d = unprojectDelta(dx, dy);
    return moveOnFloor(room.tiles, item, floorSpan(item, piece), item.x + d.x, item.y + d.y);
  };

  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    const start = drag.current;
    if (!start || start.pointer !== e.pointerId || !start.item.ref) return;
    const p = toRoom(e);
    if (!start.moved && Math.hypot(p.x - start.x, p.y - start.y) * view.current.scale < 6) return;
    start.moved = true;
    setPreview(movedItem(start, p));
  };

  const up = (e: PointerEvent<HTMLCanvasElement>) => {
    const start = drag.current;
    drag.current = null;
    if (!start || start.pointer !== e.pointerId) return;
    if (!start.item.ref) {
      // A tap on a bare wall or floor. The sheet opens on the click that ends the tap (see below), so
      // that click can't land on a button in the sheet.
      tapped.current = start.item.id as Surface;
    } else if (start.moved) {
      const next = movedItem(start, toRoom(e));
      onChange({ ...room, items: room.items.map((i) => (i.id === next.id ? next : i)) });
      audio.play('place');
    }
    setPreview(null);
  };

  const add = (ref: string, category: string) => {
    setAdding(false);
    if (category === 'wallpaper' || category === 'flooring') {
      paint(ref, category === 'flooring' ? 'floor' : 'wallL', category === 'wallpaper');
      return;
    }
    const piece = pieceFor(room, library, ref);
    if (!piece) return;
    const id = makeId('i');
    const base: Item = { id, ref, x: 0, y: 0, z: 0, rot: 0, scale: 1, layer: 0 };
    let item: Item;
    if (piece.size.placement === 'wall') {
      const walls = wallsFor(room.tiles);
      const used = room.items.filter((i) => i.wall).length;
      const wall = used % 2 ? 'right' : 'left';
      const cells = wall === 'left' ? walls.left.map((c) => c.y) : walls.right.map((c) => c.x);
      const along = cells[0] + cells.length * (used % 4 < 2 ? 0.5 : 0.28);
      const height = ref === 'c:door' ? 0 : Math.max(0, 2.6 - piece.size.h);
      const start: Item = { ...base, wall };
      item = moveOnWall(room.tiles, start, piece.size.w, piece.size.h, wall, along, height);
      // No wall at that spot (an odd floor shape): use the first wall segment.
      if (item === start) item = moveOnWall(room.tiles, start, piece.size.w, piece.size.h, wall, cells[0] + piece.size.w / 2, height);
    } else {
      const taken = room.items.flatMap((i) => {
        const other = pieceFor(room, library, i.ref);
        return other && other.size.placement === 'floor' && !other.size.rug ? [itemBox(i, other, 0)] : [];
      });
      let spot = freeSpot(room.tiles, piece.size.w, piece.size.d, piece.size.rug ? [] : taken);
      if (piece.size.placement === 'tabletop') {
        const table = room.items.find((i) => pieceFor(room, library, i.ref)?.size.top !== undefined);
        if (table) {
          const box = itemBox(table, pieceFor(room, library, table.ref)!, 0);
          spot = { x: (box.x0 + box.x1 - piece.size.w) / 2, y: (box.y0 + box.y1 - piece.size.d) / 2 };
        }
      }
      item = keepOnFloor(room.tiles, { ...base, ...spot }, floorSpan(base, piece));
    }
    onChange({ ...room, items: [...room.items, item] });
    setSelected(id);
    audio.play('place');
    earn('place');
  };

  /** Paints a surface. From the Add picker a wallpaper covers both walls. */
  const paint = (ref: string, target: Surface, bothWalls = false) => {
    onChange({ ...room, [target]: ref, ...(bothWalls ? { wallR: ref } : {}) });
    audio.play('place');
    earn('surface');
  };

  const item = room.items.find((i) => i.id === selected) ?? null;
  const piece = item ? pieceFor(room, library, item.ref) : null;
  const patch = (changes: Partial<Item>) => {
    if (!item || !piece) return;
    let next = { ...item, ...changes };
    if (piece.size.placement !== 'wall') {
      // A turn keeps the piece's middle where it was.
      const before = footprint(piece.size.w, piece.size.d, item.rot);
      const after = footprint(piece.size.w, piece.size.d, next.rot);
      next = { ...next, x: item.x + (before.w - after.w) / 2, y: item.y + (before.d - after.d) / 2 };
    }
    // A turn or resize that would push the piece through a wall slides it back onto the floor.
    if (piece.size.placement !== 'wall') next = keepOnFloor(room.tiles, next, floorSpan(next, piece));
    onChange({ ...room, items: room.items.map((i) => (i.id === item.id ? next : i)) });
  };
  const scaleBy = (step: number) => {
    const at = SCALES.indexOf(item!.scale);
    patch({ scale: SCALES[Math.max(0, Math.min(2, (at < 0 ? 1 : at) + step))] });
  };

  const picture = useCallback(
    async (share: boolean) => {
      try {
        const file = await roomPicture(room, library);
        if (share) await sharePicture(file);
        else downloadFile(file);
        earn('postcard');
      } catch {
        onToast("Couldn't make the picture.");
      }
    },
    [room, library, earn, onToast]
  );

  const embedded = item && room.custom.some((c) => c.id === item.ref);
  const tool = (label: string, Icon: typeof Plus, onClick: () => void, disabled = false) => (
    <button type="button" className="ghost-btn icon-btn" aria-label={label} title={label} onClick={onClick} disabled={disabled}>
      <Icon size={19} aria-hidden="true" />
    </button>
  );

  return (
    <div className="hk-room">
      <div className="hk-room-bar">
        <HomeButton onClick={onHome} />
        <h2>{room.name}</h2>
        {tool('Floor shape', LayoutGrid, () => setGridOpen(true))}
        {tool('Walls and floor', PaintRoller, () => setSurface('wallL'))}
        <ActionMenu
          label="Room actions"
          items={[
            { label: 'Share picture', icon: Share2, onSelect: () => void picture(true) },
            { label: 'Save picture', icon: ImageDown, onSelect: () => void picture(false) },
            { label: 'Share room file', icon: Share2, onSelect: () => void shareRoomFile(room, library) },
            { label: 'Save room file', icon: FileDown, onSelect: () => saveRoomFile(room, library) },
            { label: 'Rename', icon: Pencil, onSelect: onRename },
          ]}
        />
      </div>
      <div ref={wrap} className="hk-canvas-wrap">
        <canvas
          ref={canvas}
          className="hk-canvas"
          style={{ width: size.w, height: size.h }}
          role="img"
          aria-label={`${room.name}, ${room.items.length} ${room.items.length === 1 ? 'piece' : 'pieces'}`}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onClick={() => {
            if (tapped.current) setSurface(tapped.current);
            tapped.current = null;
          }}
          onPointerCancel={() => {
            drag.current = null;
            setPreview(null);
          }}
        />
      </div>
      {item && piece && (
        <div className="hk-itembar" role="toolbar" aria-label={piece.size.name}>
          {tool('Turn', RotateCw, () => {
            patch({ rot: nextRotation(item.rot, piece.size.fourWay || piece.size.rug) });
            audio.play('click');
            earn('turn');
          })}
          {tool('Smaller', Minus, () => scaleBy(-1), item.scale <= SCALES[0])}
          {tool('Bigger', Plus, () => scaleBy(1), item.scale >= SCALES[2])}
          {tool('Send back', SendToBack, () => patch({ layer: item.layer - 1 }))}
          {tool('Bring forward', BringToFront, () => patch({ layer: item.layer + 1 }))}
          {embedded && tool('Save to Creations', BookmarkPlus, () => onKeep(item.ref))}
          {tool('Delete', Trash2, () => {
            setSelected(null);
            onDeleteItem(item);
          })}
        </div>
      )}
      {!item && <FloatingAddButton label="Add to room" position={addPosition.position} onPositionChange={addPosition.onPositionChange} onPress={() => setAdding(true)} />}
      <AddSheet open={adding} room={room} library={library} onClose={() => setAdding(false)} onPick={add} />
      <SurfaceSheet surface={surface} room={room} library={library} onClose={() => setSurface(null)} onPick={(ref) => paint(ref, surface!)} onSurface={setSurface} onKeep={onKeep} />
      <GridSheet
        open={gridOpen}
        tiles={room.tiles}
        onChange={(tiles) => {
          onChange({ ...room, tiles });
          earn('remodel');
        }}
        onClose={() => {
          setGridOpen(false);
          onChange({
            ...room,
            items: refitItems(room, (i) => {
              const found = pieceFor(room, library, i.ref);
              return found ? { ...found.size, w: found.size.w * (found.size.placement === 'wall' ? i.scale : 1) } : null;
            }),
          });
        }}
      />
    </div>
  );
}
