/** Room files and creation files: build, read, and Save to Creations. */
import { makeId, sanitizeCreation, sanitizeCreations, sanitizeRoom, type Creation, type Item, type Room } from './data.ts';
import { findCustom, refsOf } from './room.ts';

export const ROOM_FILE = 'handkerchief-room';
export const CREATION_FILE = 'handkerchief-creation';
export const MAX_FILE_CHARS = 5 * 1024 * 1024;

/** A self-contained room: every custom piece it uses travels inside it. */
export function exportRoom(room: Room, library: readonly Creation[]): string {
  const pieces = refsOf(room).flatMap((id) => findCustom(room, library, id) ?? []);
  return JSON.stringify({ format: ROOM_FILE, version: 1, room: { ...room, custom: pieces } });
}

export function exportCreation(creation: Creation): string {
  return JSON.stringify({ format: CREATION_FILE, version: 1, creation });
}

const UNSAFE = new Set(['__proto__', 'constructor', 'prototype']);

function parse(text: string, format: string): Record<string, unknown> | null {
  if (text.length > MAX_FILE_CHARS) return null;
  try {
    const value: unknown = JSON.parse(text, (key, v) => {
      if (UNSAFE.has(key)) throw new Error('unsafe');
      return v;
    });
    if (typeof value !== 'object' || value === null) return null;
    const file = value as Record<string, unknown>;
    return file.format === format && file.version === 1 ? file : null;
  } catch {
    return null;
  }
}

/**
 * A room from a file, with fresh ids. Its custom pieces stay scoped to this room (in `custom`), so
 * Creations is not changed until the user saves a piece.
 */
export function importRoom(text: string): Room | null {
  const file = parse(text, ROOM_FILE);
  const room = file && sanitizeRoom(file.room);
  if (!room) return null;
  const ids = new Map(room.custom.map((c) => [c.id, makeId('u')]));
  const ref = (id: string) => ids.get(id) ?? id;
  return {
    ...room,
    id: makeId('r'),
    wallL: ref(room.wallL),
    wallR: ref(room.wallR),
    floor: ref(room.floor),
    items: room.items.map((i) => ({ ...i, ref: ref(i.ref) })),
    custom: room.custom.map((c) => ({ ...c, id: ref(c.id) })),
    updatedAt: new Date().toISOString(),
  };
}

export function importCreation(text: string): Creation | null {
  const file = parse(text, CREATION_FILE);
  const creation = file && sanitizeCreation(file.creation);
  return creation ? { ...creation, id: makeId('u') } : null;
}

/** Copies a room's own piece into the library. The room then follows the library copy. */
export function saveToCreations(room: Room, library: readonly Creation[], id: string): { room: Room; library: Creation[] } {
  const piece = room.custom.find((c) => c.id === id);
  if (!piece || library.some((c) => c.id === id)) return { room, library: [...library] };
  return { room: { ...room, custom: room.custom.filter((c) => c.id !== id) }, library: sanitizeCreations([piece, ...library]) };
}

interface Kept {
  rooms: Room[];
  creations: Creation[];
}

const SURFACES = [
  ['wallL', 'c:warm-cream'],
  ['wallR', 'c:warm-cream'],
  ['floor', 'c:honey-oak'],
] as const;

/** A list with a removed entry back in its old place. */
export function insert<T extends { id: string }>(list: readonly T[], at: number, entry: T): T[] {
  return list.some((e) => e.id === entry.id) ? [...list] : [...list.slice(0, at), entry, ...list.slice(at)];
}

/**
 * Deletes a creation for good: out of the library and out of every room. Surfaces that used it go back to
 * the default, and placed pieces of it are removed. `restore` is the Undo: it puts back only what this
 * took, so later changes stay.
 */
export function deleteCreation<D extends Kept>(data: D, id: string): { data: D; restore: (current: D) => D } {
  const at = data.creations.findIndex((c) => c.id === id);
  const creation = data.creations[at];
  if (!creation) return { data, restore: (d) => d };
  const taken = new Map<string, { surfaces: (typeof SURFACES)[number][]; items: [number, Item][]; custom: Creation[] }>();
  const rooms = data.rooms.map((room) => {
    const surfaces = SURFACES.filter(([key]) => room[key] === id);
    const items = room.items.map((item, i): [number, Item] => [i, item]).filter(([, item]) => item.ref === id);
    const custom = room.custom.filter((c) => c.id === id);
    if (!surfaces.length && !items.length && !custom.length) return room;
    taken.set(room.id, { surfaces, items, custom });
    const next = { ...room, items: room.items.filter((i) => i.ref !== id), custom: room.custom.filter((c) => c.id !== id) };
    for (const [key, fallback] of surfaces) next[key] = fallback;
    return next;
  });
  return {
    data: { ...data, rooms, creations: data.creations.filter((c) => c.id !== id) },
    restore: (current) => ({
      ...current,
      creations: insert(current.creations, at, creation),
      rooms: current.rooms.map((room) => {
        const was = taken.get(room.id);
        if (!was) return room;
        const next = {
          ...room,
          items: was.items.reduce((list, [i, item]) => insert(list, i, item), room.items),
          custom: [...room.custom, ...was.custom.filter((c) => !room.custom.some((x) => x.id === c.id))],
        };
        // A surface repainted since the delete keeps its new paint.
        for (const [key, fallback] of was.surfaces) if (next[key] === fallback) next[key] = id;
        return next;
      }),
    }),
  };
}
