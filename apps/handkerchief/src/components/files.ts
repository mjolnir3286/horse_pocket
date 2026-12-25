/** Room pictures and room or creation files: share or save. */
import { canShareFile, saveTextFile, shareFile, shareOrDownloadTextFile } from '@hp/shared';
import { drawRoom, fitRoom } from '../lib/render';
import type { Creation, Room } from '../lib/data';
import { exportCreation, exportRoom } from '../lib/share';

export const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'untitled';

const roomFile = (room: Room, library: readonly Creation[]) => ({ filename: `hp-handkerchief-room-${slug(room.name)}.json`, text: exportRoom(room, library), title: room.name });
const creationFile = (c: Creation) => ({ filename: `hp-handkerchief-${slug(c.name)}.json`, text: exportCreation(c), title: c.name });

export const shareRoomFile = (room: Room, library: readonly Creation[]) => shareOrDownloadTextFile(roomFile(room, library));
export const saveRoomFile = (room: Room, library: readonly Creation[]) => saveTextFile(roomFile(room, library));
export const shareCreation = (c: Creation) => shareOrDownloadTextFile(creationFile(c));
export const saveCreation = (c: Creation) => saveTextFile(creationFile(c));

/** The finished room as a PNG, with no selection ring. */
export function roomPicture(room: Room, library: readonly Creation[], size = 1200): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f4ead9';
  ctx.fillRect(0, 0, size, size);
  const view = fitRoom(room.tiles, size, size, 60);
  ctx.translate(view.dx, view.dy);
  ctx.scale(view.scale, view.scale);
  drawRoom(ctx, room, library);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(new File([blob], `hp-handkerchief-${slug(room.name)}.png`, { type: 'image/png' })) : reject(new Error('no image'))), 'image/png')
  );
}

export function downloadFile(file: File): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Shares the picture, or saves it where sharing files isn't offered. */
export async function sharePicture(file: File): Promise<void> {
  if (canShareFile(file) && (await shareFile(file)) !== 'failed') return;
  downloadFile(file);
}
