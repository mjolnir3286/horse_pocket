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
  /** How strongly the two pull together. Defaults to 1; the faint hub lines to Me use less. */
  weight?: number;
}

export interface LayoutOptions {
  /** An id pinned at the exact middle (the user's own node), which the rest are laid out around. */
  anchor?: string;
}

/**
 * Places `ids` in a `size` × `size` square with `pad` around the edge. Linked people pull together,
 * everyone pushes apart, and a gentle pull to the middle keeps unlinked people from drifting off.
 */
export function layoutGraph(ids: readonly string[], links: readonly GraphEdge[], size = 1000, pad = 70, minGap = 90, options: LayoutOptions = {}): Map<string, Point> {
  const out = new Map<string, Point>();
  const n = ids.length;
  if (n === 0) return out;
  const center = size / 2;
  if (n === 1) {
    out.set(ids[0], { x: center, y: center });
    return out;
  }
  const index = new Map(ids.map((id, i) => [id, i]));
  const pinned = options.anchor !== undefined ? (index.get(options.anchor) ?? -1) : -1;
  const pairs = links.flatMap((l) => {
    const a = index.get(l.a);
    const b = index.get(l.b);
    return a === undefined || b === undefined || a === b ? [] : [[a, b, l.weight ?? 1] as const];
  });
  const area = (size - pad * 2) ** 2;
  const k = Math.sqrt(area / n) * 0.9;
  // Start on a circle (golden-angle spiral for many people), so the result doesn't depend on randomness.
  const pos = ids.map((_, i) => {
    const angle = i * 2.399963229728653;
    const r = ((size - pad * 2) / 2) * Math.sqrt((i + 0.5) / n);
    return { x: center + r * Math.cos(angle), y: center + r * Math.sin(angle) };
  });
  if (pinned >= 0) pos[pinned] = { x: center, y: center };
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
    for (const [a, b, weight] of pairs) {
      const dx = pos[a].x - pos[b].x;
      const dy = pos[a].y - pos[b].y;
      const dist = Math.max(0.01, Math.hypot(dx, dy));
      const force = ((dist * dist) / k) * weight;
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;
      disp[a].x -= fx;
      disp[a].y -= fy;
      disp[b].x += fx;
      disp[b].y += fy;
    }
    for (let i = 0; i < n; i++) {
      if (i === pinned) continue;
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
  if (pinned >= 0) return fitAround(ids, pos, pinned, size, pad, minGap);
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

/**
 * Fits a layout with a pinned anchor: the anchor stays in the exact middle and everyone else is scaled
 * around it to fill the square, then nudged apart without ever moving the anchor.
 */
function fitAround(ids: readonly string[], pos: Point[], pinned: number, size: number, pad: number, minGap: number): Map<string, Point> {
  const n = ids.length;
  const center = size / 2;
  const reach = Math.max(1, ...pos.map((p) => Math.max(Math.abs(p.x - pos[pinned].x), Math.abs(p.y - pos[pinned].y))));
  const scale = (center - pad) / reach;
  const fitted = pos.map((p) => ({ x: center + (p.x - pos[pinned].x) * scale, y: center + (p.y - pos[pinned].y) * scale }));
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
        const gap = minGap - dist;
        // The anchor never moves: whoever is next to it takes the whole push.
        const iShare = i === pinned ? 0 : j === pinned ? 1 : 0.5;
        const jShare = 1 - iShare;
        fitted[i].x -= (dx / dist) * gap * iShare;
        fitted[i].y -= (dy / dist) * gap * iShare;
        fitted[j].x += (dx / dist) * gap * jShare;
        fitted[j].y += (dy / dist) * gap * jShare;
        moved = true;
      }
    }
    for (let i = 0; i < n; i++) {
      if (i === pinned) continue;
      fitted[i].x = Math.min(size - pad, Math.max(pad, fitted[i].x));
      fitted[i].y = Math.min(size - pad, Math.max(pad, fitted[i].y));
    }
    if (!moved) break;
  }
  fitted[pinned] = { x: center, y: center };
  const out = new Map<string, Point>();
  ids.forEach((id, i) => out.set(id, fitted[i]));
  return out;
}

/** One line in the Connections graph: a link between two people, or a person's line to Me. */
export interface GraphLine {
  a: string;
  b: string;
  /** The relationship text shown on the line. Empty for a plain hub line to Me. */
  label: string;
  kind: 'person' | 'me';
}

/**
 * Everything the Connections graph draws for the people shown: Me in the middle, a line from Me to
 * each person (labeled with their relationship to the user, or a faint hub line when blank), and
 * every link between two people who are both shown.
 */
export function graphModel(
  shown: readonly { id: string; relationshipToMe: string; links: readonly { personId: string; relation: string }[] }[],
  meId: string
): { ids: string[]; lines: GraphLine[]; layoutEdges: GraphEdge[] } {
  const ids = new Set(shown.map((p) => p.id));
  const lines: GraphLine[] = [];
  for (const p of shown) lines.push({ a: meId, b: p.id, label: p.relationshipToMe, kind: 'me' });
  const byId = new Map(shown.map((p) => [p.id, p]));
  for (const p of shown) {
    for (const l of p.links) {
      if (!ids.has(l.personId) || p.id >= l.personId) continue;
      const back = byId.get(l.personId)?.links.find((x) => x.personId === p.id)?.relation ?? l.relation;
      lines.push({ a: p.id, b: l.personId, label: l.relation === back ? l.relation : l.relation + ' · ' + back, kind: 'person' });
    }
  }
  // Labeled lines to Me pull like any link; blank hub lines only hold people loosely near the middle.
  const layoutEdges = lines.map((l) => ({ a: l.a, b: l.b, weight: l.kind === 'person' ? 1 : l.label ? 0.6 : 0.15 }));
  return { ids: [meId, ...shown.map((p) => p.id)], lines, layoutEdges };
}
