import { parseFloatingPosition, type FloatingPosition } from '@hp/shared';

/** localStorage key for the floating add button's spot. Starts with `APP_ID` + `_`, so Reset app data clears it. */
export const ADD_BUTTON_KEY = 'founding_add_button_v1';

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
