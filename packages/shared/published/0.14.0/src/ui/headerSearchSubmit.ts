import type { HeaderSearchMode } from './listQuery.ts';

/**
 * What submitting the header search does (#175 item 3). The icon button and the Enter key both submit the form.
 * - `online`: run the app's online search with the trimmed text. Nothing when the text is empty or a search is running.
 * - `local`: the list already filters as you type, so only close the on-screen keyboard.
 */
export type HeaderSearchSubmit = { action: 'search'; query: string } | { action: 'dismiss-keyboard' } | { action: 'none' };

export function headerSearchSubmit(mode: HeaderSearchMode, value: string, busy: boolean): HeaderSearchSubmit {
  if (mode === 'local') return { action: 'dismiss-keyboard' };
  const query = value.trim();
  if (busy || query === '') return { action: 'none' };
  return { action: 'search', query };
}
