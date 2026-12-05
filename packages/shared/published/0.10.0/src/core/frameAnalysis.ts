/**
 * Pure image checks for the live camera guidance. No DOM access here, so they
 * run under `node --test` with synthetic pixel data. The app owns the limits
 * (a `ScanThresholds`) and the hint wording (`ScanHints`) and passes them in.
 */

/**
 * Live camera guidance limits. All values are measured on a small grayscale
 * copy of the area inside the alignment frame, with brightness on a 0–255 scale.
 */
export interface ScanThresholds {
  /** Width in pixels of the downscaled frame crop the checks run on. */
  ANALYSIS_WIDTH: number;
  /** How often the checks run while aiming, in milliseconds. */
  ANALYSIS_INTERVAL_MS: number;
  /** Average brightness below this is "too dark". */
  MIN_BRIGHTNESS: number;
  /** Average brightness above this is "too bright". */
  MAX_BRIGHTNESS: number;
  /** A pixel at or above this brightness counts as blown out (glare). */
  GLARE_LEVEL: number;
  /** Glare warning when more than this share of pixels is blown out (0–1). */
  MAX_GLARE_SHARE: number;
  /** Brightness spread (standard deviation) below this means nothing to read is in view. */
  MIN_CONTRAST: number;
  /** Edge strength (Laplacian variance ÷ brightness variance) below this is "blurry". */
  MIN_SHARPNESS: number;
  /** Mean absolute change per pixel between checks above this is "moving". */
  MAX_MOTION: number;
  /** Consecutive matching checks before a hint changes, so it doesn't flicker. */
  STABLE_SAMPLES: number;
  /** Minimum time between screen reader announcements of the hint, in milliseconds. */
  ANNOUNCE_INTERVAL_MS: number;
}

export type ScanIssue = 'dark' | 'bright' | 'glare' | 'moving' | 'no-label' | 'blurry' | 'ok';

export interface FrameMetrics {
  /** Average brightness, 0–255. */
  brightness: number;
  /** Standard deviation of brightness, 0–127.5. */
  contrast: number;
  /** Share of blown-out pixels, 0–1. */
  glare: number;
  /**
   * Variance of the Laplacian divided by the brightness variance. Dividing out
   * contrast keeps the score about the same in dim and bright light, so only
   * focus and shake move it. Higher is sharper.
   */
  sharpness: number;
  /**
   * Mean absolute change per pixel since the previous check, after removing the
   * overall brightness shift (so auto-exposure changes don't count as moving).
   * Null on the first check.
   */
  motion: number | null;
}

/** Plain-language hint shown over the camera for each issue. The app writes the wording. */
export type ScanHints = Record<ScanIssue | 'starting', string>;

/** Problems with a camera config, in plain words. An empty list means it is usable. */
export function checkScanConfig(config: { thresholds: ScanThresholds; frameAspect: number; capturePad: number }): string[] {
  const { thresholds: t, frameAspect, capturePad } = config;
  const problems: string[] = [];
  if (!(frameAspect > 0.2 && frameAspect < 5)) problems.push('frameAspect must be between 0.2 and 5');
  if (!(capturePad >= 0 && capturePad <= 0.5)) problems.push('capturePad must be between 0 and 0.5');
  if (!(t.ANALYSIS_WIDTH >= 16)) problems.push('ANALYSIS_WIDTH must be at least 16');
  if (!(t.ANALYSIS_INTERVAL_MS >= 50)) problems.push('ANALYSIS_INTERVAL_MS must be at least 50');
  if (!(t.MIN_BRIGHTNESS >= 0 && t.MIN_BRIGHTNESS < t.MAX_BRIGHTNESS && t.MAX_BRIGHTNESS <= 255)) {
    problems.push('brightness limits must satisfy 0 <= MIN < MAX <= 255');
  }
  if (!(t.GLARE_LEVEL > 0 && t.GLARE_LEVEL <= 255)) problems.push('GLARE_LEVEL must be 1 to 255');
  if (!(t.MAX_GLARE_SHARE >= 0 && t.MAX_GLARE_SHARE <= 1)) problems.push('MAX_GLARE_SHARE must be 0 to 1');
  if (!(t.MIN_CONTRAST >= 0 && t.MIN_SHARPNESS >= 0 && t.MAX_MOTION >= 0)) {
    problems.push('MIN_CONTRAST, MIN_SHARPNESS, and MAX_MOTION cannot be negative');
  }
  if (!(Number.isInteger(t.STABLE_SAMPLES) && t.STABLE_SAMPLES >= 1)) problems.push('STABLE_SAMPLES must be a whole number, 1 or more');
  if (!(t.ANNOUNCE_INTERVAL_MS >= 0)) problems.push('ANNOUNCE_INTERVAL_MS cannot be negative');
  return problems;
}

/** RGBA pixels (as from getImageData) to one luma byte per pixel (Rec. 601 weights). */
export function toGray(rgba: ArrayLike<number>, width: number, height: number): Uint8Array {
  const n = width * height;
  const out = new Uint8Array(n);
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    out[p] = (rgba[i] * 299 + rgba[i + 1] * 587 + rgba[i + 2] * 114 + 500) / 1000;
  }
  return out;
}

export function brightnessStats(gray: ArrayLike<number>): { mean: number; std: number } {
  const n = gray.length;
  if (n === 0) return { mean: 0, std: 0 };
  let sum = 0;
  let sumSq = 0;
  for (let i = 0; i < n; i++) {
    const v = gray[i];
    sum += v;
    sumSq += v * v;
  }
  const mean = sum / n;
  return { mean, std: Math.sqrt(Math.max(0, sumSq / n - mean * mean)) };
}

/** Share (0–1) of pixels at or above `level`. */
export function glareShare(gray: ArrayLike<number>, level: number): number {
  const n = gray.length;
  if (n === 0) return 0;
  let count = 0;
  for (let i = 0; i < n; i++) if (gray[i] >= level) count++;
  return count / n;
}

/** Variance of the 4-neighbour Laplacian over interior pixels. A standard focus measure. */
export function laplacianVariance(gray: ArrayLike<number>, width: number, height: number): number {
  if (width < 3 || height < 3) return 0;
  let sum = 0;
  let sumSq = 0;
  let n = 0;
  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const i = row + x;
      const lap = gray[i - width] + gray[i + width] + gray[i - 1] + gray[i + 1] - 4 * gray[i];
      sum += lap;
      sumSq += lap * lap;
      n++;
    }
  }
  const mean = sum / n;
  return Math.max(0, sumSq / n - mean * mean);
}

/**
 * Mean absolute per-pixel difference between two same-size frames after
 * removing the difference in their average brightness. Null if sizes differ.
 */
export function motionScore(prev: ArrayLike<number> | null | undefined, cur: ArrayLike<number>): number | null {
  if (!prev || prev.length !== cur.length || cur.length === 0) return null;
  const n = cur.length;
  let shift = 0;
  for (let i = 0; i < n; i++) shift += cur[i] - prev[i];
  shift /= n;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += Math.abs(cur[i] - prev[i] - shift);
  return sum / n;
}

/** Laplacian variance relative to brightness variance (focus measure that ignores light level). */
export function relativeSharpness(lapVariance: number, contrast: number): number {
  return lapVariance / Math.max(1, contrast * contrast);
}

export function measureFrame(
  gray: Uint8Array,
  width: number,
  height: number,
  previous: Uint8Array | null,
  t: Pick<ScanThresholds, 'GLARE_LEVEL'>
): FrameMetrics {
  const { mean, std } = brightnessStats(gray);
  return {
    brightness: mean,
    contrast: std,
    glare: glareShare(gray, t.GLARE_LEVEL),
    sharpness: relativeSharpness(laplacianVariance(gray, width, height), std),
    motion: motionScore(previous, gray),
  };
}

/**
 * The single most useful thing to fix, in priority order: light first (it
 * affects every other check), then glare, movement, framing, and focus.
 */
export function assessFrame(m: FrameMetrics, t: ScanThresholds): ScanIssue {
  if (m.brightness < t.MIN_BRIGHTNESS) return 'dark';
  if (m.brightness > t.MAX_BRIGHTNESS) return 'bright';
  if (m.glare > t.MAX_GLARE_SHARE) return 'glare';
  if (m.motion != null && m.motion > t.MAX_MOTION) return 'moving';
  if (m.contrast < t.MIN_CONTRAST) return 'no-label';
  if (m.sharpness < t.MIN_SHARPNESS) return 'blurry';
  return 'ok';
}

export interface HintState {
  /** Issue currently shown. */
  shown: ScanIssue | null;
  /** Latest raw issue and how many checks in a row reported it. */
  pending: ScanIssue | null;
  count: number;
}

export const initialHintState: HintState = { shown: null, pending: null, count: 0 };

/** Only switch the shown hint after `stable` checks in a row agree, so it doesn't flicker. */
export function nextHintState(state: HintState, issue: ScanIssue, stable: number): HintState {
  const count = state.pending === issue ? state.count + 1 : 1;
  const shown = state.shown === null || count >= stable ? issue : state.shown;
  return { shown, pending: issue, count };
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Map a rectangle in a displayed element's box to source-pixel coordinates when
 * the source is drawn with `object-fit: cover` (centered, scaled to fill,
 * overflow cropped). Result is clamped to the source.
 */
export function coverRectToSource(rect: Rect, elementW: number, elementH: number, srcW: number, srcH: number): Rect {
  const scale = Math.max(elementW / srcW, elementH / srcH);
  const offsetX = (elementW - srcW * scale) / 2;
  const offsetY = (elementH - srcH * scale) / 2;
  let x = (rect.x - offsetX) / scale;
  let y = (rect.y - offsetY) / scale;
  let width = rect.width / scale;
  let height = rect.height / scale;
  const x2 = Math.min(srcW, x + width);
  const y2 = Math.min(srcH, y + height);
  x = Math.max(0, x);
  y = Math.max(0, y);
  width = Math.max(0, x2 - x);
  height = Math.max(0, y2 - y);
  return { x, y, width, height };
}

/**
 * Grow a rectangle by `share` of its width and height on each side, clamped to the source.
 * Used for the saved photo so a label that spills a little past the frame is still read.
 */
export function padRect(rect: Rect, share: number, srcW: number, srcH: number): Rect {
  const x = Math.max(0, rect.x - rect.width * share);
  const y = Math.max(0, rect.y - rect.height * share);
  const x2 = Math.min(srcW, rect.x + rect.width * (1 + share));
  const y2 = Math.min(srcH, rect.y + rect.height * (1 + share));
  return { x, y, width: Math.max(0, x2 - x), height: Math.max(0, y2 - y) };
}
