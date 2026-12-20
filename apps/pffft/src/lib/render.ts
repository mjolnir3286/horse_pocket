/**
 * Canvas drawing for Pffft! (#337): glossy cartoon balloons, the air pump, silhouettes and pop bursts.
 * Everything is vector paths on a devicePixelRatio-scaled 2D canvas, so curves stay crisp.
 */
import { WORLD, WOBBLE_AIR, POP_AIR, bubbles, radiusFor, tailLength, type Balloon, type ColorId, type Scene, type Vec } from './balloon.ts';
import type { Capsule } from './levels.ts';
import { HANDLE_TRAVEL, NOZZLE, PUMP, handleY, limpPoints } from './pump.ts';

export const PALETTE: Record<ColorId, { base: string; dark: string; light: string }> = {
  red: { base: '#ef4444', dark: '#b91c1c', light: '#fecaca' },
  orange: { base: '#f97316', dark: '#c2410c', light: '#fed7aa' },
  yellow: { base: '#facc15', dark: '#ca8a04', light: '#fef9c3' },
  green: { base: '#22c55e', dark: '#15803d', light: '#bbf7d0' },
  blue: { base: '#3b82f6', dark: '#1d4ed8', light: '#bfdbfe' },
  purple: { base: '#a855f7', dark: '#7e22ce', light: '#e9d5ff' },
  pink: { base: '#ec4899', dark: '#be185d', light: '#fbcfe8' },
};

export const COLOR_NAMES: Record<ColorId, string> = {
  red: 'Red',
  orange: 'Orange',
  yellow: 'Yellow',
  green: 'Green',
  blue: 'Blue',
  purple: 'Purple',
  pink: 'Pink',
};

export interface View {
  scale: number;
  offX: number;
  offY: number;
}

/** Fits the world into the canvas, centered. */
export function fitView(cssWidth: number, cssHeight: number): View {
  const scale = Math.max(0.1, Math.min(cssWidth / WORLD.width, cssHeight / WORLD.height));
  return { scale, offX: (cssWidth - WORLD.width * scale) / 2, offY: (cssHeight - WORLD.height * scale) / 2 };
}

export function toWorld(view: View, x: number, y: number): Vec {
  return { x: (x - view.offX) / view.scale, y: (y - view.offY) / view.scale };
}

export interface Burst {
  x: number;
  y: number;
  color: ColorId;
  start: number;
  /** Shard angles. */
  angles: number[];
}

export const BURST_MS = 520;

export function makeBurst(b: Balloon, now: number): Burst {
  const mid = b.nodes[Math.floor(b.nodes.length / 2)] ?? { x: 200, y: 300 };
  const angles = Array.from({ length: 10 }, (_, i) => (i / 10) * Math.PI * 2 + Math.random() * 0.4);
  return { x: mid.x, y: mid.y, color: b.color, start: now, angles };
}

export interface DrawState {
  scene: Scene;
  dark: boolean;
  time: number;
  attachedId: string | null;
  pump: { open: boolean; handleOffset: number; color: ColorId; limp: Vec | null; shift: number; bottom: number };
  silhouette: HTMLCanvasElement | null;
  bursts: readonly Burst[];
  slice: { from: Vec; to: Vec } | null;
  hint: string | null;
}

function smoothPath(ctx: CanvasRenderingContext2D, pts: readonly Vec[]): void {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  if (pts.length === 2) {
    ctx.lineTo(pts[1].x, pts[1].y);
    return;
  }
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) / 2;
    const my = (pts[i].y + pts[i + 1].y) / 2;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, i === pts.length - 2 ? pts[i + 1].x : mx, i === pts.length - 2 ? pts[i + 1].y : my);
  }
}

/** Moves the first point toward the second by d (to pinch a bubble at a twist). */
function trimStart(pts: Vec[], d: number): Vec[] {
  if (pts.length < 2) return pts;
  const [a, b] = pts;
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const k = Math.min(d, len * 0.8) / len;
  return [{ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }, ...pts.slice(1)];
}

function trimEnd(pts: Vec[], d: number): Vec[] {
  return trimStart([...pts].reverse(), d).reverse();
}

/** Keeps the middle part of a bubble, for the highlight. */
function middle(pts: Vec[], from: number, to: number): Vec[] {
  if (pts.length <= 3) return pts;
  const a = Math.floor((pts.length - 1) * from);
  const b = Math.max(a + 1, Math.ceil((pts.length - 1) * to));
  return pts.slice(a, b + 1);
}

function bubblePoints(b: Balloon): { pts: Vec[]; r: number }[] {
  const r = radiusFor(b.air);
  return bubbles(b).map(([s, e]) => {
    let pts: Vec[] = b.nodes.slice(s, e + 1).map((n) => ({ x: n.x, y: n.y }));
    const pinch = r * 0.55;
    if (s > 0) pts = trimStart(pts, pinch);
    if (e < b.nodes.length - 1) pts = trimEnd(pts, pinch);
    return { pts, r };
  });
}

function strain(b: Balloon): number {
  return b.air > WOBBLE_AIR ? Math.min(1, (b.air - WOBBLE_AIR) / (POP_AIR - WOBBLE_AIR)) : 0;
}

function drawShadow(ctx: CanvasRenderingContext2D, b: Balloon, dark: boolean): void {
  ctx.save();
  ctx.translate(2.5, 4.5);
  ctx.strokeStyle = dark ? 'rgba(0, 0, 0, 0.35)' : 'rgba(15, 23, 42, 0.16)';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const { pts, r } of bubblePoints(b)) {
    smoothPath(ctx, pts);
    ctx.lineWidth = r * 2 + 1;
    ctx.stroke();
  }
  ctx.restore();
}

function drawTail(ctx: CanvasRenderingContext2D, b: Balloon, time: number): void {
  const n = b.nodes.length;
  const last = b.nodes[n - 1];
  const prev = b.nodes[n - 2];
  const dx = last.x - prev.x;
  const dy = last.y - prev.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const r = radiusFor(b.air);
  const tl = tailLength(b.air);
  const start = { x: last.x + ux * r * 0.85, y: last.y + uy * r * 0.85 };
  const pts: Vec[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const wave = Math.sin(t * Math.PI * 1.6 + time * 0.0015) * 3.5 * t;
    pts.push({ x: start.x + ux * tl * t - uy * wave, y: start.y + uy * tl * t + ux * wave });
  }
  const c = PALETTE[b.color];
  ctx.strokeStyle = c.dark;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  smoothPath(ctx, pts);
  ctx.stroke();
  ctx.strokeStyle = c.base;
  ctx.lineWidth = 2;
  smoothPath(ctx, pts);
  ctx.stroke();
  // A little nub where the tail starts.
  ctx.fillStyle = c.dark;
  ctx.beginPath();
  ctx.ellipse(start.x, start.y, 2.6, 2.2, Math.atan2(uy, ux), 0, Math.PI * 2);
  ctx.fill();
}

function drawLip(ctx: CanvasRenderingContext2D, b: Balloon): void {
  const a = b.nodes[0];
  const n = b.nodes[1];
  const dx = a.x - n.x;
  const dy = a.y - n.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const r = radiusFor(b.air);
  const c = PALETTE[b.color];
  const kx = a.x + ux * r * 0.95;
  const ky = a.y + uy * r * 0.95;
  const ang = Math.atan2(uy, ux);
  // Tied knot, then the rolled lip past it.
  ctx.fillStyle = c.dark;
  ctx.beginPath();
  ctx.ellipse(kx, ky, r * 0.28, r * 0.36, ang, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(kx + ux * r * 0.48, ky + uy * r * 0.48, r * 0.2, r * 0.42, ang, 0, Math.PI * 2);
  ctx.fillStyle = c.base;
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = c.dark;
  ctx.stroke();
}

function drawKnot(ctx: CanvasRenderingContext2D, p: Vec, r: number, color: ColorId, angle: number): void {
  const c = PALETTE[color];
  ctx.fillStyle = c.dark;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, r * 0.24, r * 0.5, angle, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.ellipse(p.x - r * 0.06, p.y - r * 0.14, r * 0.07, r * 0.16, angle, 0, Math.PI * 2);
  ctx.fill();
}

export function drawBalloon(ctx: CanvasRenderingContext2D, b: Balloon, time: number, onNozzle = false): void {
  const c = PALETTE[b.color];
  const s = strain(b);
  const wobble = s > 0 ? 1 + Math.sin(time * 0.045) * 0.035 * (0.4 + s) : 1;
  const parts = bubblePoints(b).map(({ pts, r }) => ({ pts, r: r * wobble }));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (!onNozzle) drawLip(ctx, b);
  drawTail(ctx, b, time);
  for (const { pts, r } of parts) {
    // Edge, body, soft inner light, then the glossy highlight.
    smoothPath(ctx, pts);
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = r * 2;
    ctx.stroke();
    smoothPath(ctx, pts);
    ctx.strokeStyle = c.base;
    ctx.lineWidth = r * 2 - 2.6;
    ctx.stroke();
    // Shade on the lower side, for roundness.
    ctx.save();
    ctx.translate(r * 0.22, r * 0.3);
    smoothPath(ctx, pts);
    ctx.globalAlpha = 0.28;
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = r * 0.9;
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.translate(-r * 0.16, -r * 0.2);
    smoothPath(ctx, pts);
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = c.light;
    ctx.lineWidth = r * 0.95;
    ctx.stroke();
    ctx.restore();
    if (s > 0) {
      // Stretched latex goes pale and shiny before it pops.
      smoothPath(ctx, pts);
      ctx.strokeStyle = 'rgba(255, 255, 255, ' + (0.12 + s * 0.3).toFixed(3) + ')';
      ctx.lineWidth = r * 2 - 2.6;
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(-r * 0.36, -r * 0.42);
    smoothPath(ctx, middle(pts, 0.12, 0.62));
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = Math.max(1.4, r * 0.3);
    ctx.stroke();
    ctx.restore();
  }
  const r = radiusFor(b.air);
  for (const t of b.twists) {
    const n = b.nodes[t];
    const m = b.nodes[t + 1] ?? n;
    drawKnot(ctx, n, r, b.color, Math.atan2(m.y - n.y, m.x - n.x));
  }
}

function drawJoins(ctx: CanvasRenderingContext2D, scene: Scene): void {
  const byId = new Map(scene.balloons.map((b) => [b.id, b]));
  for (const j of scene.joins) {
    const ba = byId.get(j.a.balloon);
    const bb = byId.get(j.b.balloon);
    const na = ba?.nodes[j.a.node];
    const nb = bb?.nodes[j.b.node];
    if (!ba || !bb || !na || !nb) continue;
    const x = (na.x + nb.x) / 2;
    const y = (na.y + nb.y) / 2;
    const r = Math.min(radiusFor(ba.air), radiusFor(bb.air));
    // The knot where two twists wrap around each other, with a crease.
    ctx.fillStyle = PALETTE[ba.color].dark;
    ctx.beginPath();
    ctx.ellipse(x - 1.2, y, r * 0.36, r * 0.46, 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE[bb.color].dark;
    ctx.beginPath();
    ctx.ellipse(x + 1.2, y + 0.6, r * 0.3, r * 0.42, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.3, y - r * 0.3);
    ctx.quadraticCurveTo(x, y + r * 0.05, x + r * 0.3, y - r * 0.25);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.12, y - r * 0.22, r * 0.08, r * 0.15, 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPump(ctx: CanvasRenderingContext2D, offset: number, dark: boolean): void {
  const b = PUMP.body;
  const outline = dark ? '#0f172a' : '#1e293b';
  // Hose to the nozzle.
  ctx.lineCap = 'round';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(b.x + b.w - 4, NOZZLE.y);
  ctx.lineTo(NOZZLE.x - 14, NOZZLE.y);
  ctx.stroke();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 6;
  ctx.stroke();
  // Nozzle cone.
  ctx.beginPath();
  ctx.moveTo(NOZZLE.x - 18, NOZZLE.y - 6);
  ctx.lineTo(NOZZLE.x, NOZZLE.y - 3);
  ctx.lineTo(NOZZLE.x, NOZZLE.y + 3);
  ctx.lineTo(NOZZLE.x - 18, NOZZLE.y + 6);
  ctx.closePath();
  ctx.fillStyle = '#cbd5e1';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = outline;
  ctx.stroke();
  // Rod and T-bar handle.
  const hy = handleY(offset);
  ctx.strokeStyle = outline;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(PUMP.rodX, hy + PUMP.handleHeight);
  ctx.lineTo(PUMP.rodX, b.y + 4);
  ctx.stroke();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  roundRect(ctx, PUMP.rodX - PUMP.handleWidth / 2, hy, PUMP.handleWidth, PUMP.handleHeight, 6);
  ctx.fillStyle = '#334155';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = outline;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  roundRect(ctx, PUMP.rodX - PUMP.handleWidth / 2 + 5, hy + 2.5, PUMP.handleWidth - 10, 3, 1.5);
  ctx.fill();
  // Barrel with a glossy stripe, and the foot.
  const grad = ctx.createLinearGradient(b.x, 0, b.x + b.w, 0);
  grad.addColorStop(0, '#0f766e');
  grad.addColorStop(0.35, '#14b8a6');
  grad.addColorStop(1, '#0f766e');
  roundRect(ctx, b.x, b.y, b.w, b.h, 9);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = outline;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  roundRect(ctx, b.x + 8, b.y + 10, 5, b.h - 26, 2.5);
  ctx.fill();
  // Pressure stripes move with the handle.
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.lineWidth = 2;
  for (let k = 0; k < 3; k++) {
    const y = b.y + 22 + k * 14 + (offset / HANDLE_TRAVEL) * 6;
    ctx.beginPath();
    ctx.moveTo(b.x + 18, y);
    ctx.lineTo(b.x + b.w - 6, y);
    ctx.stroke();
  }
  roundRect(ctx, b.x - 8, b.y + b.h - 6, b.w + 16, 10, 5);
  ctx.fillStyle = '#334155';
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawLimp(ctx: CanvasRenderingContext2D, lip: Vec, color: ColorId, time: number): void {
  const c = PALETTE[color];
  const pts = limpPoints(lip, time);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  smoothPath(ctx, pts);
  ctx.strokeStyle = c.dark;
  ctx.lineWidth = 7;
  ctx.stroke();
  smoothPath(ctx, pts);
  ctx.strokeStyle = c.base;
  ctx.lineWidth = 4.6;
  ctx.stroke();
  ctx.save();
  ctx.translate(-0.6, -1.2);
  smoothPath(ctx, middle(pts, 0.1, 0.6));
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.restore();
  // The opening: a rolled ring.
  ctx.beginPath();
  ctx.ellipse(lip.x - 2, lip.y, 3.4, 5.6, 0, 0, Math.PI * 2);
  ctx.fillStyle = c.base;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = c.dark;
  ctx.stroke();
}

function drawBurst(ctx: CanvasRenderingContext2D, burst: Burst, now: number): void {
  const t = Math.min(1, (now - burst.start) / BURST_MS);
  const ease = 1 - (1 - t) * (1 - t);
  const c = PALETTE[burst.color];
  ctx.save();
  ctx.globalAlpha = 1 - t;
  // Star flash.
  if (t < 0.55) {
    const s = 14 + ease * 22;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const rr = i % 2 === 0 ? s : s * 0.45;
      const x = burst.x + Math.cos(a) * rr;
      const y = burst.y + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = '#fef08a';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#f59e0b';
    ctx.stroke();
  }
  // Latex shards.
  ctx.lineCap = 'round';
  for (const a of burst.angles) {
    const d = 10 + ease * 44;
    const x = burst.x + Math.cos(a) * d;
    const y = burst.y + Math.sin(a) * d;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(a + 1.2) * 6, y + Math.sin(a + 1.2) * 6, x + Math.cos(a) * 9, y + Math.sin(a) * 9);
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = c.base;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();
}

/** Draws a silhouette once into its own canvas (solid), so overlapping strokes stay even. */
export function renderSilhouette(capsules: readonly Capsule[], view: View, dpr: number, cssWidth: number, cssHeight: number, dark: boolean): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(cssWidth * dpr));
  canvas.height = Math.max(1, Math.round(cssHeight * dpr));
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.setTransform(dpr * view.scale, 0, 0, dpr * view.scale, dpr * view.offX, dpr * view.offY);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const pass = (width: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    for (const c of capsules) {
      ctx.beginPath();
      ctx.moveTo(c.ax, c.ay);
      ctx.lineTo(c.bx, c.by);
      ctx.stroke();
    }
  };
  const r = capsules[0]?.r ?? 10;
  pass(r * 2 + 4, dark ? '#64748b' : '#94a3b8');
  pass(r * 2, dark ? '#334155' : '#e2e8f0');
  return canvas;
}

export function draw(ctx: CanvasRenderingContext2D, view: View, dpr: number, s: DrawState): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  if (s.silhouette) {
    ctx.globalAlpha = 0.9;
    ctx.drawImage(s.silhouette, 0, 0);
    ctx.globalAlpha = 1;
  }
  ctx.setTransform(dpr * view.scale, 0, 0, dpr * view.scale, dpr * view.offX, dpr * view.offY);

  if (s.hint && s.scene.balloons.length === 0 && !s.pump.open) {
    ctx.fillStyle = s.dark ? '#94a3b8' : '#52525b';
    ctx.font = '600 15px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(s.hint, WORLD.width / 2, WORLD.height * 0.45);
  }

  for (const b of s.scene.balloons) drawShadow(ctx, b, s.dark);
  // The pump slides in from below the bottom edge; clip there so the stowed part stays out of sight.
  ctx.save();
  ctx.beginPath();
  ctx.rect(-view.offX / view.scale - 1, -view.offY / view.scale - 1, ctx.canvas.width / (dpr * view.scale) + 2, s.pump.bottom + view.offY / view.scale + 1);
  ctx.clip();
  ctx.translate(0, s.pump.shift);
  drawPump(ctx, s.pump.handleOffset, s.dark);
  ctx.restore();
  for (const b of s.scene.balloons) drawBalloon(ctx, b, s.time, b.id === s.attachedId);
  drawJoins(ctx, s.scene);
  if (s.pump.open && s.pump.shift < 1 && s.pump.limp) drawLimp(ctx, s.pump.limp, s.pump.color, s.time);
  if (s.pump.open && s.pump.shift < 1 && s.attachedId) {
    // The nozzle tip over the balloon's opening.
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = s.dark ? '#0f172a' : '#1e293b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(NOZZLE.x - 2, NOZZLE.y, 3.2, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  for (const burst of s.bursts) drawBurst(ctx, burst, s.time);
  if (s.slice) {
    ctx.setLineDash([7, 6]);
    ctx.lineCap = 'round';
    ctx.strokeStyle = s.dark ? 'rgba(255, 255, 255, 0.9)' : 'rgba(15, 23, 42, 0.85)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(s.slice.from.x, s.slice.from.y);
    ctx.lineTo(s.slice.to.x, s.slice.to.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}
