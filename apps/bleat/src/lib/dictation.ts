import { appendText } from './transcript.ts';

/**
 * Adds a dictated chunk to the note form's text (#329): after the existing text, with a space, the same way
 * the Voice tab adds text. Never goes past the note's length limit.
 */
export function appendDictation(note: string, chunk: string, max: number): string {
  const next = appendText(note, chunk);
  return next.length > max ? next.slice(0, max) : next;
}
