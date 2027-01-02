/**
 * Journal type and title colors. Pure TypeScript so `node --test` can run it.
 *
 * A color is stored as a hue. The UI draws it with a theme-specific lightness
 * (lighter on dark, darker on light), like the existing `--jr-med-*` tokens.
 */

/** Palette larger than the old 8 medication slots. Used for types and for the first titles. Sixteen hues, evenly spaced. */
export const HUE_PALETTE: readonly number[] = Array.from({ length: 16 }, (_, i) => i * 22.5);

export const TYPE_PALETTE_SIZE = HUE_PALETTE.length;
export const TITLE_PALETTE_SIZE = HUE_PALETTE.length;

/** Preset hues so Medication, Thoughts and Note stay distinct after the upgrade. */
export const PRESET_HUES = {
  medication: 217,
  thoughts: 262,
  note: 199,
} as const;

const GOLDEN = 137.508;

export const clampHue = (hue: number): number => {
  if (!Number.isFinite(hue)) return HUE_PALETTE[0];
  const n = ((hue % 360) + 360) % 360;
  return Math.round(n * 10) / 10;
};

export function cleanHue(v: unknown): number | null {
  if (typeof v !== 'number' || !Number.isFinite(v)) return null;
  return clampHue(v);
}

/** CSS color for a stored hue. Lightness follows the device theme. */
export function hueCss(hue: number, theme?: 'light' | 'dark'): string {
  const h = clampHue(hue);
  if (theme === 'light') return `hsl(${h} 72% 38%)`;
  if (theme === 'dark') return `hsl(${h} 78% 64%)`;
  return `light-dark(hsl(${h} 72% 38%), hsl(${h} 78% 64%))`;
}

/** Parse a stored hue, including 0. */
export function parseHue(raw: unknown, fallback: number): number {
  if (raw == null || raw === '') return fallback;
  const n = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(n) ? clampHue(n) : fallback;
}

/**
 * Next unused hue. Palette first; once it is used up, further hues are spaced
 * evenly (golden angle) so every title still gets its own color.
 */
export function nextUnusedHue(used: readonly number[]): number {
  const taken = new Set(used.map(clampHue));
  for (const hue of HUE_PALETTE) {
    if (!taken.has(hue)) return hue;
  }
  for (let i = 0; i < 720; i += 1) {
    const hue = clampHue(i * GOLDEN);
    if (!taken.has(hue)) return hue;
  }
  return clampHue(used.length * GOLDEN);
}

/** Assign a hue to a title the first time it is logged. Existing titles keep theirs. */
export function assignTitleHue(
  existing: { key: string; hue: number }[],
  key: string,
  reserved: readonly number[] = []
): { key: string; hue: number } {
  const found = existing.find((t) => t.key === key);
  if (found) return found;
  const hue = nextUnusedHue([...existing.map((t) => t.hue), ...reserved]);
  return { key, hue };
}
