import { parseFloatingPosition, type FloatingPosition } from '@hp/shared';
import { STORAGE_KEYS } from './storage';

/** Where the person left the floating add button, or `null` for the default spot. Never backed up. */
export function loadAddButton(): FloatingPosition | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.addButton);
    return raw ? parseFloatingPosition(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function saveAddButton(position: FloatingPosition | null): void {
  try {
    if (position) localStorage.setItem(STORAGE_KEYS.addButton, JSON.stringify(position));
    else localStorage.removeItem(STORAGE_KEYS.addButton);
  } catch {
    // ignore: the spot just won't be remembered
  }
}
