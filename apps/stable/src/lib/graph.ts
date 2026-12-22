/**
 * Layout for the Connections graph: a small deterministic force layout (Fruchterman–Reingold), so the
 * same people and links always land in the same spots. Pure TypeScript, so `node --test` can run it.
 */

export interface Point {
  x: number;
  y: number;
}

export interface GraphEdge {
  a: string;
  b: string;
}

/**
 * Places `ids` in a `size` × `size` square with `pad` around the edge. Linked people pull together,
 * everyone pushes apart, and a gentle pull to the middle keeps unlinked people from drifting off.
 */
export function layoutGraph(ids: readonly string[], links: readonly GraphEdge[], size = 1000, pad = 70, minGap = 90): Map<string, Point> {
  const out = new Map<string, Point>();
  const n = ids.length;
  if (n === 0) return out;
  const center = size / 2;
  if (n === 1) {
    out.set(ids[0], { x: center, y: center });
    return out;
  }
  const index = new Map(ids.map((id, i) => [id, i]));
  const pairs = links.flatMap((l) => {
    const a = index.get(l.a);
    const b = index.get(l.b);
    return a === undefined || b === undefined || a === b ? [] : [[a, b] as const];
  });
  const area = (size - pad * 2) ** 2;
  const k = Math.sqrt(area / n) * 0.9;
  // Start on a circle (golden-angle spiral for many people), so the result doesn't depend on randomness.
  const pos = ids.map((_, i) => {
    const angle = i * 2.399963229728653;
    const r = ((size - pad * 2) / 2) * Math.sqrt((i + 0.5) / n);
    return { x: center + r * Math.cos(angle), y: center + r * Math.sin(angle) };
  });
  const iterations = n > 150 ? 60 : n > 60 ? 120 : 220;
  let temp = size / 8;
  const cool = temp / (iterations + 1);
  const disp = ids.map(() => ({ x: 0, y: 0 }));
  for (let it = 0; it < iterations; it++) {
    for (const d of disp) {
      d.x = 0;
      d.y = 0;
    }
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        let dx = pos[i].x - pos[j].x;
        let dy = pos[i].y - pos[j].y;
        let dist = Math.hypot(dx, dy);
        if (dist < 0.01) {
          dx = 0.01 * (i - j);
          dy = 0.01;
          dist = Math.hypot(dx, dy);
        }
        const force = (k * k) / dist;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        disp[i].x += fx;
        disp[i].y += fy;
        disp[j].x -= fx;
        disp[j].y -= fy;
      }
    }
    for (const [a, b] of pairs) {
      const dx = pos[a].x - pos[b].x;
      const dy = pos[a].y - pos[b].y;
      const dist = Math.max(0.01, Math.hypot(dx, dy));
      const force = (dist * dist) / k;
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;
      disp[a].x -= fx;
      disp[a].y -= fy;
      disp[b].x += fx;
      disp[b].y += fy;
    }
    for (let i = 0; i < n; i++) {
      // Gravity toward the middle, so unlinked people stay near the rest instead of drifting to the edges.
      const pull = k / (size * 0.3);
      disp[i].x += (center - pos[i].x) * pull;
      disp[i].y += (center - pos[i].y) * pull;
      const len = Math.max(0.01, Math.hypot(disp[i].x, disp[i].y));
      const step = Math.min(len, temp);
      pos[i].x += (disp[i].x / len) * step;
      pos[i].y += (disp[i].y / len) * step;
    }
    temp = Math.max(1, temp - cool);
  }
  // Fit into the square.
  const xs = pos.map((p) => p.x);
  const ys = pos.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const span = Math.max(maxX - minX, maxY - minY, 1);
  const scale = (size - pad * 2) / span;
  const offX = (size - (maxX - minX) * scale) / 2;
  const offY = (size - (maxY - minY) * scale) / 2;
  const fitted = pos.map((p) => ({ x: offX + (p.x - minX) * scale, y: offY + (p.y - minY) * scale }));
  // Nudge apart anyone closer than minGap, so dots and names never sit on top of each other.
  for (let pass = 0; pass < 60; pass++) {
    let moved = false;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        let dx = fitted[j].x - fitted[i].x;
        let dy = fitted[j].y - fitted[i].y;
        let dist = Math.hypot(dx, dy);
        if (dist >= minGap) continue;
        if (dist < 0.01) {
          dx = 1;
          dy = (i - j) * 0.1;
          dist = Math.hypot(dx, dy);
        }
        const push = (minGap - dist) / 2;
        fitted[i].x -= (dx / dist) * push;
        fitted[i].y -= (dy / dist) * push;
        fitted[j].x += (dx / dist) * push;
        fitted[j].y += (dy / dist) * push;
        moved = true;
      }
    }
    for (const p of fitted) {
      p.x = Math.min(size - pad, Math.max(pad, p.x));
      p.y = Math.min(size - pad, Math.max(pad, p.y));
    }
    if (!moved) break;
  }
  ids.forEach((id, i) => out.set(id, fitted[i]));
  return out;
}
