import { parseFloatingPosition, type FloatingPosition } from '@hp/shared';
import { ADD_BUTTON_KEY } from './storage';

/** Where the person left the floating add button, or `null` for the default spot. Never backed up. */
export function loadAddButton(): FloatingPosition | null {
  try {
    const raw = localStorage.getItem(ADD_BUTTON_KEY);
    return raw ? parseFloatingPosition(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function saveAddButton(position: FloatingPosition | null): void {
  try {
    if (position) localStorage.setItem(ADD_BUTTON_KEY, JSON.stringify(position));
    else localStorage.removeItem(ADD_BUTTON_KEY);
  } catch {
    // ignore: the spot just won't be remembered
  }
}
