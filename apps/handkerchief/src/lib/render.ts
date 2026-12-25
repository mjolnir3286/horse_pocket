/** Canvas drawing: vector shapes, tiled surfaces, the isometric room, and thumbnails. */
import { resolvePiece, builtInPattern, type BuiltIn, type Part, type Piece } from './catalog.ts';
import { GRID, type Creation, type Item, type Pattern, type Prop, type Room, type Shape } from './data.ts';
import { depthSort, footprint, project, resolveView, rotateBox, TW, TZ, type Box, type Point } from './iso.ts';
import { applyLayers, findCustom, hasTile, roomBounds, wallsFor, WALL_HEIGHT } from './room.ts';
import { inside, outline, smoothSegments, type Pt } from './stroke.ts';

type Ctx = CanvasRenderingContext2D;
const OUTLINE = 'rgba(56, 36, 24, 0.55)';

export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(amount >= 0 ? c + (255 - c) * amount : c * (1 + amount));
  return `rgb(${mix((n >> 16) & 255)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`;
}

/** Draws shapes in their 0-100 coordinates. */
export function drawShapes(ctx: Ctx, shapes: readonly Shape[]): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const s of shapes) {
    const [x0, y0, x1, y1] = s.pts;
    ctx.beginPath();
    if (s.t === 'rect') ctx.rect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
    else if (s.t === 'roundRect') {
      const w = Math.abs(x1 - x0);
      const h = Math.abs(y1 - y0);
      ctx.roundRect(Math.min(x0, x1), Math.min(y0, y1), w, h, Math.min(w, h) * 0.22);
    } else if (s.t === 'ellipse') ctx.ellipse((x0 + x1) / 2, (y0 + y1) / 2, Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, 0, 0, Math.PI * 2);
    else {
      const { points, closed } = outline(s);
      ctx.moveTo(points[0][0], points[0][1]);
      // Freehand strokes are smoothed; straight-edged fills keep their corners.
      if (s.t === 'path' && points.length > 8) for (const seg of smoothSegments(points)) ctx.quadraticCurveTo(seg.c[0], seg.c[1], seg.to[0], seg.to[1]);
      else for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
      if (closed) ctx.closePath();
    }
    if (s.fill && s.t !== 'line') {
      ctx.fillStyle = s.fill;
      ctx.fill();
    }
    if (s.stroke && s.w > 0) {
      ctx.strokeStyle = s.stroke;
      ctx.lineWidth = s.w;
      ctx.stroke();
    }
  }
}

const tileCache = new WeakMap<Pattern, HTMLCanvasElement>();
const TILE = 128;

/** One repeat of a pattern. Repeating types wrap across the edges, so they tile without seams. */
export function patternTile(p: Pattern): HTMLCanvasElement {
  let canvas = tileCache.get(p);
  if (canvas) return canvas;
  canvas = document.createElement('canvas');
  canvas.width = TILE;
  canvas.height = TILE * (p.tall ? WALL_HEIGHT : 1);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(canvas.width / 100, canvas.height / 100);
  if (p.type === 'rug') {
    ctx.beginPath();
    if (p.rugShape === 'oval') ctx.ellipse(50, 50, 50, 50, 0, 0, Math.PI * 2);
    else ctx.rect(0, 0, 100, 100);
    ctx.clip();
  }
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, 100, 100);
  const offsets = p.type === 'rug' || p.tall ? [0] : [-100, 0, 100];
  for (const dx of offsets) {
    for (const dy of offsets) {
      ctx.save();
      ctx.translate(dx, dy);
      drawShapes(ctx, p.shapes);
      ctx.restore();
    }
  }
  tileCache.set(p, canvas);
  return canvas;
}

function poly(ctx: Ctx, pts: readonly Point[]): void {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
}

/** Draws an image over the parallelogram with a corner at o and sides to u and v. */
function skew(ctx: Ctx, img: HTMLCanvasElement, o: Point, u: Point, v: Point, bleed = 2.5): void {
  ctx.save();
  ctx.transform((u.x - o.x) / img.width, (u.y - o.y) / img.width, (v.x - o.x) / img.height, (v.y - o.y) / img.height, o.x, o.y);
  ctx.drawImage(img, 0, 0, img.width + bleed, img.height + bleed);
  ctx.restore();
}

export function drawFloorTile(ctx: Ctx, p: Pattern, x: number, y: number): void {
  skew(ctx, patternTile(p), project(x, y), project(x + 1, y), project(x, y + 1));
}

const shadedCache = new WeakMap<Pattern, Partial<Record<'left' | 'right', HTMLCanvasElement>>>();

/** The tile with the wall's shadow baked in, so overlapping panel edges leave no bright seams. */
function wallTile(p: Pattern, wall: 'left' | 'right'): HTMLCanvasElement {
  const made = shadedCache.get(p) ?? {};
  let canvas = made[wall];
  if (!canvas) {
    const tile = patternTile(p);
    canvas = document.createElement('canvas');
    canvas.width = tile.width;
    canvas.height = tile.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(tile, 0, 0);
    // The left wall sits in a little more shadow.
    ctx.fillStyle = wall === 'left' ? 'rgba(40, 20, 10, 0.14)' : 'rgba(40, 20, 10, 0.03)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    shadedCache.set(p, { ...made, [wall]: canvas });
  }
  return canvas;
}

/** One 1-tile-wide wall panel. */
export function drawWallPanel(ctx: Ctx, p: Pattern, wall: 'left' | 'right', x: number, y: number): void {
  const img = wallTile(p, wall);
  const reps = p.tall ? 1 : WALL_HEIGHT;
  // Left to right on screen.
  const at = (t: number, z: number) => (wall === 'left' ? project(x, y + 1 - t, z) : project(x + t, y, z));
  for (let k = 0; k < reps; k++) {
    const top = p.tall ? WALL_HEIGHT : k + 1;
    const bottom = p.tall ? 0 : k;
    skew(ctx, img, at(0, top), at(1, top), at(0, bottom));
  }
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  const a = at(0, WALL_HEIGHT);
  const b = at(1, WALL_HEIGHT);
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function face(ctx: Ctx, pts: Point[], fill: string): void {
  poly(ctx, pts);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.8;
  ctx.stroke();
}

function drawBox(ctx: Ctx, b: Box, c: string): void {
  const P = (x: number, y: number, z: number) => project(x, y, z);
  face(ctx, [P(b.x0, b.y1, b.z0), P(b.x1, b.y1, b.z0), P(b.x1, b.y1, b.z1), P(b.x0, b.y1, b.z1)], shade(c, -0.08));
  face(ctx, [P(b.x1, b.y0, b.z0), P(b.x1, b.y1, b.z0), P(b.x1, b.y1, b.z1), P(b.x1, b.y0, b.z1)], shade(c, -0.24));
  face(ctx, [P(b.x0, b.y0, b.z1), P(b.x1, b.y0, b.z1), P(b.x1, b.y1, b.z1), P(b.x0, b.y1, b.z1)], shade(c, 0.14));
}

function drawCylinder(ctx: Ctx, b: Box, c: string): void {
  const cx = (b.x0 + b.x1) / 2;
  const cy = (b.y0 + b.y1) / 2;
  const rx = ((b.x1 - b.x0) / 2) * TW * 0.707;
  const bottom = project(cx, cy, b.z0);
  const top = project(cx, cy, b.z1);
  const g = ctx.createLinearGradient(bottom.x - rx, 0, bottom.x + rx, 0);
  g.addColorStop(0, shade(c, 0.05));
  g.addColorStop(1, shade(c, -0.3));
  ctx.beginPath();
  ctx.moveTo(top.x - rx, top.y);
  ctx.lineTo(bottom.x - rx, bottom.y);
  ctx.ellipse(bottom.x, bottom.y, rx, rx / 2, 0, Math.PI, 0, true);
  ctx.lineTo(top.x + rx, top.y);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(top.x, top.y, rx, rx / 2, 0, 0, Math.PI * 2);
  ctx.fillStyle = shade(c, 0.16);
  ctx.fill();
  ctx.stroke();
}

function partBox(p: Part): Box {
  if (p.p === 'box') return { x0: p.x, y0: p.y, z0: p.z, x1: p.x + p.w, y1: p.y + p.d, z1: p.z + p.h };
  const h = p.p === 'cyl' ? p.h : p.r * 2 * 0.9;
  const z = p.p === 'cyl' ? p.z : p.z - h / 2;
  return { x0: p.x - p.r, y0: p.y - p.r, z0: z, x1: p.x + p.r, y1: p.y + p.r, z1: z + h };
}

/** A built-in solid piece with its footprint corner at the origin. */
export function drawSolid(ctx: Ctx, piece: BuiltIn, rot: number): void {
  const parts = (piece.parts ?? []).map((part) => ({ part, box: rotateBox(partBox(part), piece.w, piece.d, rot) }));
  for (const { part, box } of depthSort(parts, (e) => e.box)) {
    if (part.p === 'box') drawBox(ctx, box, part.c);
    else if (part.p === 'cyl') drawCylinder(ctx, box, part.c);
    else {
      const c = project((box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2, part.z);
      const r = part.r * TW * 0.707;
      const g = ctx.createRadialGradient(c.x - r * 0.3, c.y - r * 0.35, r * 0.1, c.x, c.y, r);
      g.addColorStop(0, shade(part.c, 0.3));
      g.addColorStop(1, shade(part.c, -0.15));
      ctx.beginPath();
      ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }
}

export function shapeBounds(shapes: readonly Shape[]): { x: number; y: number; w: number; h: number } {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const s of shapes) {
    for (const [x, y] of outline(s).points) {
      xs.push(x - s.w / 2, x + s.w / 2);
      ys.push(y - s.w / 2, y + s.w / 2);
    }
  }
  if (!xs.length) return { x: 0, y: 0, w: 100, h: 100 };
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(1, Math.max(...xs) - x), h: Math.max(1, Math.max(...ys) - y) };
}

/** Size on screen of a custom standing cutout, and the scale from drawing units. */
function cutout(prop: Prop, scale: number): { k: number; w: number; h: number; box: ReturnType<typeof shapeBounds> } {
  const box = shapeBounds(prop.front);
  const k = Math.min((prop.w * TW) / box.w, (prop.h * TZ) / box.h) * scale;
  return { k, w: box.w * k, h: box.h * k, box };
}

/** A custom cutout standing with the bottom middle of its drawing at the origin. */
export function drawCutout(ctx: Ctx, prop: Prop, rot: number, scale = 1): void {
  const view = resolveView(rot, prop.back !== null);
  const shapes = view.view === 'back' && prop.back ? prop.back : prop.front;
  const { k, box } = cutout(prop, scale);
  ctx.save();
  ctx.scale(view.mirrored ? -k : k, k);
  ctx.translate(-(box.x + box.w / 2), -(box.y + box.h));
  drawShapes(ctx, shapes);
  ctx.restore();
}

/** A flat wall piece. Built-ins stretch to their size; drawings keep their proportions. */
function drawOnWall(ctx: Ctx, piece: Piece, item: Item): Point[] {
  const wall = item.wall ?? 'left';
  const w = piece.size.w * item.scale;
  const h = piece.size.h * item.scale;
  const start = wall === 'left' ? item.y : item.x;
  const at = (t: number, z: number) => (wall === 'left' ? project(item.x, start + w - t, z) : project(start + t, item.y, z));
  const corners = [at(0, item.z + h), at(w, item.z + h), at(w, item.z), at(0, item.z)];
  const shapes = piece.builtIn?.art ?? piece.prop?.front ?? [];
  const box = piece.builtIn ? { x: 0, y: 0, w: 100, h: 100 } : shapeBounds(shapes);
  const o = corners[0];
  const u = corners[1];
  const v = corners[3];
  ctx.save();
  // Map the unit square onto the wall, then fit the drawing into it.
  ctx.transform(u.x - o.x, u.y - o.y, v.x - o.x, v.y - o.y, o.x, o.y);
  let sx = 1 / box.w;
  let sy = 1 / box.h;
  if (!piece.builtIn) {
    const fit = Math.min(w / box.w, h / box.h);
    sx = fit / w;
    sy = fit / h;
  }
  ctx.translate((1 - box.w * sx) / 2, (1 - box.h * sy) / 2);
  if (item.rot % 2 === 1) {
    ctx.translate(box.w * sx, 0);
    ctx.scale(-1, 1);
  }
  ctx.scale(sx, sy);
  ctx.translate(-box.x, -box.y);
  drawShapes(ctx, shapes);
  ctx.restore();
  return corners;
}

export interface Placed {
  item: Item;
  piece: Piece;
  /** Screen outline in room coordinates, for tapping and the selection ring. */
  hull: Point[];
}

function hullOf(points: Point[]): Point[] {
  const p = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = (list: Point[]) => {
    const out: Point[] = [];
    for (const q of list) {
      while (out.length > 1 && cross(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop();
      out.push(q);
    }
    return out.slice(0, -1);
  };
  return [...half(p), ...half([...p].reverse())];
}

function corners(b: Box): Point[] {
  return [b.z0, b.z1].flatMap((z) => [project(b.x0, b.y0, z), project(b.x1, b.y0, z), project(b.x1, b.y1, z), project(b.x0, b.y1, z)]);
}

export function itemBox(item: Item, piece: Piece, z: number): Box {
  const fp = footprint(piece.size.w, piece.size.d, item.rot);
  const s = item.scale;
  const cx = item.x + fp.w / 2;
  const cy = item.y + fp.d / 2;
  return { x0: cx - (fp.w * s) / 2, y0: cy - (fp.d * s) / 2, z0: z, x1: cx + (fp.w * s) / 2, y1: cy + (fp.d * s) / 2, z1: z + piece.size.h * s };
}

export function pieceFor(room: Room, library: readonly Creation[], ref: string): Piece | null {
  return resolvePiece(ref, (id) => findCustom(room, library, id));
}

function surface(room: Room, library: readonly Creation[], ref: string, fallback: string): Pattern {
  const found = builtInPattern(ref) ?? findCustom(room, library, ref);
  return found?.kind === 'pattern' ? found : builtInPattern(fallback)!;
}

/** Draws the whole room in room coordinates and returns the placed items in paint order. */
export function drawRoom(ctx: Ctx, room: Room, library: readonly Creation[]): Placed[] {
  const floor = surface(room, library, room.floor, 'c:honey-oak');
  const left = surface(room, library, room.wallL, 'c:warm-cream');
  const right = surface(room, library, room.wallR, 'c:warm-cream');
  const walls = wallsFor(room.tiles);
  // The cut edge of the floor slab.
  const slab = 0.22;
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      if (!hasTile(room.tiles, x, y)) continue;
      if (!hasTile(room.tiles, x, y + 1)) face(ctx, [project(x, y + 1), project(x + 1, y + 1), project(x + 1, y + 1, -slab), project(x, y + 1, -slab)], '#8b6a4f');
      if (!hasTile(room.tiles, x + 1, y)) face(ctx, [project(x + 1, y), project(x + 1, y + 1), project(x + 1, y + 1, -slab), project(x + 1, y, -slab)], '#6f523c');
    }
  }
  for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) if (hasTile(room.tiles, x, y)) drawFloorTile(ctx, floor, x, y);
  const panels = [
    ...walls.left.map((w) => ({ wall: 'left' as const, x: w.x, y: w.y })),
    ...walls.right.map((w) => ({ wall: 'right' as const, x: w.x, y: w.y })),
  ].sort((a, b) => a.x + a.y - (b.x + b.y));
  for (const p of panels) drawWallPanel(ctx, p.wall === 'left' ? left : right, p.wall, p.x, p.y);

  const resolved = room.items.flatMap((item) => {
    const piece = pieceFor(room, library, item.ref);
    return piece ? [{ item, piece }] : [];
  });
  const placed: Placed[] = [];

  for (const { item, piece } of applyLayers(resolved.filter((r) => r.piece.size.placement === 'wall'), (r) => r.item.layer)) {
    placed.push({ item, piece, hull: drawOnWall(ctx, piece, item) });
  }

  for (const { item, piece } of applyLayers(resolved.filter((r) => r.piece.size.rug), (r) => r.item.layer)) {
    const b = itemBox(item, piece, 0);
    const pts = [project(b.x0, b.y0), project(b.x1, b.y0), project(b.x1, b.y1), project(b.x0, b.y1)];
    ctx.save();
    if (item.rot % 2) skew(ctx, patternTile(piece.pattern!), pts[1], pts[2], pts[0], 0);
    else skew(ctx, patternTile(piece.pattern!), pts[0], pts[1], pts[3], 0);
    ctx.restore();
    placed.push({ item, piece, hull: pts });
  }

  // Tabletop pieces rest on the highest surface under their middle.
  const standing = resolved.filter((r) => r.piece.size.placement !== 'wall' && !r.piece.size.rug);
  const floorBoxes = standing.filter((r) => r.piece.size.placement === 'floor').map((r) => ({ r, box: itemBox(r.item, r.piece, 0) }));
  const boxed = standing.map((r) => {
    let z = 0;
    if (r.piece.size.placement === 'tabletop') {
      const own = itemBox(r.item, r.piece, 0);
      const mx = (own.x0 + own.x1) / 2;
      const my = (own.y0 + own.y1) / 2;
      for (const f of floorBoxes) {
        const top = f.r.piece.size.top;
        if (top !== undefined && mx >= f.box.x0 && mx <= f.box.x1 && my >= f.box.y0 && my <= f.box.y1) z = Math.max(z, top * f.r.item.scale);
      }
    }
    return { ...r, z, box: itemBox(r.item, r.piece, z) };
  });
  // A tabletop piece is sorted as part of the surface under it, then drawn just after it.
  const onTop = boxed.filter((r) => r.z > 0);
  const ordered = depthSort(boxed.filter((r) => r.z === 0), (r) => r.box);
  for (const small of depthSort(onTop, (r) => r.box)) {
    const mx = (small.box.x0 + small.box.x1) / 2;
    const my = (small.box.y0 + small.box.y1) / 2;
    let at = ordered.length;
    for (let i = ordered.length - 1; i >= 0; i--) {
      const b = ordered[i].box;
      if (mx >= b.x0 && mx <= b.x1 && my >= b.y0 && my <= b.y1) {
        at = i + 1;
        break;
      }
    }
    ordered.splice(at, 0, small);
  }

  for (const { item, piece, z, box } of applyLayers(ordered, (r) => r.item.layer)) {
    const mid = project((box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2, z);
    let hull: Point[];
    if (piece.builtIn) {
      const fp = footprint(piece.size.w, piece.size.d, item.rot);
      ctx.save();
      ctx.translate(mid.x, mid.y);
      ctx.scale(item.scale, item.scale);
      const c = project(fp.w / 2, fp.d / 2, 0);
      ctx.translate(-c.x, -c.y);
      drawSolid(ctx, piece.builtIn, item.rot);
      ctx.restore();
      hull = hullOf(corners(box));
    } else {
      const size = cutout(piece.prop!, item.scale);
      ctx.save();
      ctx.translate(mid.x, mid.y);
      drawCutout(ctx, piece.prop!, item.rot, item.scale);
      ctx.restore();
      hull = [
        { x: mid.x - size.w / 2, y: mid.y - size.h },
        { x: mid.x + size.w / 2, y: mid.y - size.h },
        { x: mid.x + size.w / 2, y: mid.y },
        { x: mid.x - size.w / 2, y: mid.y },
      ];
    }
    placed.push({ item, piece, hull });
  }
  return placed;
}

export function drawSelection(ctx: Ctx, hull: readonly Point[], color: string): void {
  ctx.save();
  poly(ctx, hull);
  ctx.setLineDash([6, 4]);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.restore();
}

export function hitPlaced(placed: readonly Placed[], x: number, y: number): Placed | null {
  for (let i = placed.length - 1; i >= 0; i--) {
    if (inside([x, y], placed[i].hull.map((p): Pt => [p.x, p.y]))) return placed[i];
  }
  return null;
}

/** Which surface a room point is on. */
export function hitSurface(room: Room, x: number, y: number): 'floor' | 'wallL' | 'wallR' | null {
  const quad = (pts: Point[]) => inside([x, y], pts.map((p): Pt => [p.x, p.y]));
  for (let j = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++) {
      if (hasTile(room.tiles, i, j) && quad([project(i, j), project(i + 1, j), project(i + 1, j + 1), project(i, j + 1)])) return 'floor';
    }
  }
  const walls = wallsFor(room.tiles);
  if (walls.left.some((w) => quad([project(w.x, w.y), project(w.x, w.y + 1), project(w.x, w.y + 1, WALL_HEIGHT), project(w.x, w.y, WALL_HEIGHT)]))) return 'wallL';
  if (walls.right.some((w) => quad([project(w.x, w.y), project(w.x + 1, w.y), project(w.x + 1, w.y, WALL_HEIGHT), project(w.x, w.y, WALL_HEIGHT)]))) return 'wallR';
  return null;
}

export interface View {
  scale: number;
  dx: number;
  dy: number;
}

export function fitRoom(tiles: readonly string[], width: number, height: number, pad = 14): View {
  const b = roomBounds(tiles);
  const scale = Math.min((width - pad * 2) / b.w, (height - pad * 2) / (b.h + 10));
  return { scale, dx: width / 2 - (b.x + b.w / 2) * scale, dy: height / 2 - (b.y + b.h / 2) * scale };
}

/** Sizes a canvas for the screen's pixel density and returns a context in CSS pixels. */
export function setupCanvas(canvas: HTMLCanvasElement, width: number, height: number): Ctx {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.round(width * ratio));
  canvas.height = Math.max(1, Math.round(height * ratio));
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return ctx;
}

/** A small picture of any piece, centred in a size by size canvas. */
export function drawThumb(canvas: HTMLCanvasElement, piece: Creation | BuiltIn, size = 72): void {
  const ctx = setupCanvas(canvas, size, size);
  if ('kind' in piece && piece.kind === 'pattern') {
    const tile = patternTile(piece);
    if (piece.type === 'rug') ctx.drawImage(tile, 4, 4, size - 8, size - 8);
    else if (piece.tall) ctx.drawImage(tile, size / 4, 0, size / 2, size);
    else for (const x of [0, size / 2]) for (const y of [0, size / 2]) ctx.drawImage(tile, x, y, size / 2, size / 2);
    return;
  }
  const builtIn = 'kind' in piece ? null : piece;
  const shapes = builtIn ? builtIn.art : (piece as Prop).front;
  if (shapes) {
    // Built-in wall art keeps its real proportions.
    const box = builtIn ? { x: 0, y: 0, w: 100, h: 100 } : shapeBounds(shapes);
    const ratio = builtIn ? builtIn.w / builtIn.h : box.w / box.h;
    const w = (size - 8) * Math.min(1, ratio);
    const h = (size - 8) * Math.min(1, 1 / ratio);
    ctx.translate((size - w) / 2, (size - h) / 2);
    ctx.scale(w / box.w, h / box.h);
    ctx.translate(-box.x, -box.y);
    drawShapes(ctx, shapes);
    return;
  }
  const solid = builtIn!;
  const pts = corners({ x0: 0, y0: 0, z0: 0, x1: solid.w, y1: solid.d, z1: solid.h });
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const w = Math.max(...xs) - Math.min(...xs);
  const h = Math.max(...ys) - Math.min(...ys);
  const k = Math.min((size - 6) / w, (size - 6) / h);
  ctx.translate(size / 2, size / 2);
  ctx.scale(k, k);
  ctx.translate(-(Math.min(...xs) + w / 2), -(Math.min(...ys) + h / 2));
  drawSolid(ctx, solid, 0);
}
