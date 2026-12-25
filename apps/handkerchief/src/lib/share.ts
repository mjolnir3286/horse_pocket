/** Room files and creation files: build, read, and Save to Creations. */
import { makeId, sanitizeCreation, sanitizeCreations, sanitizeRoom, type Creation, type Room } from './data.ts';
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

/** Before a creation is deleted, rooms that use it keep their own copy, so they don't lose it. */
export function keepInRooms(rooms: readonly Room[], creation: Creation): Room[] {
  return rooms.map((r) => (refsOf(r).includes(creation.id) && !r.custom.some((c) => c.id === creation.id) ? { ...r, custom: [...r.custom, creation] } : r));
}
