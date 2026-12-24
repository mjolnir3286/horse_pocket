import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import { X } from 'lucide-react';
import {
  MIN_AIR,
  WOBBLE_AIR,
  bubbleRange,
  createBalloon,
  findBalloon,
  findJoin,
  hitNode,
  isCrowded,
  join,
  makeRoom,
  pinKey,
  pump,
  slice,
  step,
  untwistAt,
  type Balloon,
  type ColorId,
  type Scene,
  type Vec,
} from '../lib/balloon';
import { capsulesFor, type Level } from '../lib/levels';
import {
  GROW_DIR,
  HANDLE_TRAVEL,
  LIMP_LIP,
  NOZZLE,
  PULL_OPEN,
  PUMP,
  STROKE_AIR,
  TAP_AIR,
  hitHandle,
  hitLimp,
  hitPumpBody,
  hitStowed,
  nearNozzle,
  stowedShift,
  visibleBottom,
} from '../lib/pump';
import { BURST_MS, draw, fitView, makeBurst, renderSilhouette, toWorld, type Burst, type View } from '../lib/render';
import type { PffftAchievementId } from '../lib/achievements';
import { sfx } from '../lib/sfx';

export interface PlayAreaHandle {
  /** Finishes what's on the nozzle (as when the pump closes). */
  settlePump: () => void;
}

interface Props {
  scene: Scene;
  /** Changes when the scene object is swapped (mode, level, load, clear). */
  sceneKey: string;
  pumpOpen: boolean;
  color: ColorId;
  level: Level | null;
  hint: string | null;
  onChange: () => void;
  onEarn: (id: PffftAchievementId) => void;
  /** Pulling up or tapping the stowed pump. */
  onPumpOpen: () => void;
  /** The small x on the pump. */
  onPumpClose: () => void;
}

type Action =
  | { kind: 'handle'; lastY: number }
  | { kind: 'pumpTap'; start: Vec }
  | { kind: 'limp'; offset: Vec }
  | { kind: 'grab'; balloonId: string; range: [number, number]; offsets: Map<string, Vec>; start: Vec; at: number; moved: boolean; last: Vec }
  | { kind: 'slice'; from: Vec; to: Vec; at: number }
  | { kind: 'pullPump'; startY: number; startShift: number; moved: boolean };

const DOUBLE_TAP_MS = 350;
const DOUBLE_TAP_REACH = 26;

export const PlayArea = forwardRef<PlayAreaHandle, Props>(function PlayArea({ scene, sceneKey, pumpOpen, color, level, hint, onChange, onEarn, onPumpOpen, onPumpClose }, ref) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const size = useRef({ w: 0, h: 0, dpr: 1, view: { scale: 1, offX: 0, offY: 0 } as View });
  const sceneRef = useRef(scene);
  const action = useRef<Action | null>(null);
  const pinned = useRef(new Map<string, Vec>());
  const ghost = useRef(new Set<string>());
  const attachedId = useRef<string | null>(null);
  const limp = useRef<Vec | null>(null);
  const handleOffset = useRef(0);
  const bursts = useRef<Burst[]>([]);
  const sliceLine = useRef<{ from: Vec; to: Vec } | null>(null);
  const lastTap = useRef<{ p: Vec; at: number } | null>(null);
  const silhouette = useRef<HTMLCanvasElement | null>(null);
  const dark = useRef(false);
  const dirty = useRef(true);
  const quiet = useRef(0);
  /** How far down the pump is drawn from its open spot (0 when up, stowedShift when tucked away). */
  const pumpShift = useRef<number | null>(null);
  const hideRef = useRef<HTMLButtonElement>(null);
  const peekRef = useRef<HTMLButtonElement>(null);
  const propsRef = useRef({ pumpOpen, color, level, hint, onChange, onEarn, onPumpOpen, onPumpClose });
  useLayoutEffect(() => {
    propsRef.current = { pumpOpen, color, level, hint, onChange, onEarn, onPumpOpen, onPumpClose };
  });

  const changed = useCallback(() => {
    dirty.current = true;
    quiet.current = 0;
    propsRef.current.onChange();
  }, []);

  const popWithBurst = useCallback((b: Balloon | undefined) => {
    if (!b) return;
    bursts.current.push(makeBurst(b, performance.now()));
    sfx.play('pop');
    if (b.id === attachedId.current) attachedId.current = null;
    propsRef.current.onEarn('pffft');
    dirty.current = true;
  }, []);

  const rebuildSilhouette = useCallback(() => {
    const lv = propsRef.current.level;
    const { w, h, dpr, view } = size.current;
    silhouette.current = lv && w > 0 ? renderSilhouette(capsulesFor(lv), view, dpr, w, h, dark.current) : null;
    dirty.current = true;
  }, []);

  // The finger lets go of the balloon on the nozzle: it joins the workspace, or a too-small one is put away.
  const releaseAttached = useCallback(() => {
    const id = attachedId.current;
    if (!id) return;
    attachedId.current = null;
    const b = findBalloon(sceneRef.current, id);
    if (b && b.air < MIN_AIR) {
      sceneRef.current.balloons = sceneRef.current.balloons.filter((x) => x.id !== id);
    } else if (b) {
      propsRef.current.onEarn('first-balloon');
      if (b.air > WOBBLE_AIR) propsRef.current.onEarn('hot-air');
    }
    changed();
  }, [changed]);

  useImperativeHandle(ref, () => ({
    settlePump: () => {
      releaseAttached();
      limp.current = null;
    },
  }), [releaseAttached]);

  // Swapping the scene (mode, level, load, clear) drops anything held.
  useEffect(() => {
    sceneRef.current = scene;
    action.current = null;
    pinned.current = new Map();
    ghost.current = new Set();
    attachedId.current = null;
    bursts.current = [];
    sliceLine.current = null;
    limp.current = propsRef.current.pumpOpen ? { ...LIMP_LIP } : null;
    dirty.current = true;
  }, [scene, sceneKey]);

  useEffect(() => {
    if (pumpOpen) {
      if (!attachedId.current) limp.current = { ...LIMP_LIP };
    } else {
      releaseAttached();
      limp.current = null;
    }
    dirty.current = true;
  }, [pumpOpen, releaseAttached]);

  // A new color recolors the balloon waiting at the pump.
  useEffect(() => {
    const b = attachedId.current ? findBalloon(sceneRef.current, attachedId.current) : undefined;
    if (b) b.color = color;
    dirty.current = true;
  }, [color]);

  useEffect(() => rebuildSilhouette(), [level, rebuildSilhouette]);

  // Size the canvas to its box at the device's pixel ratio, so it stays sharp.
  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    dark.current = media.matches;
    const onScheme = () => {
      dark.current = media.matches;
      rebuildSilhouette();
    };
    media.addEventListener('change', onScheme);
    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const w = Math.max(1, Math.floor(rect.width));
      const h = Math.max(1, Math.floor(rect.height));
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      size.current = { w, h, dpr, view: fitView(w, h) };
      rebuildSilhouette();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(wrap);
    return () => {
      observer.disconnect();
      media.removeEventListener('change', onScheme);
    };
  }, [rebuildSilhouette]);

  /** Keeps the HTML pump controls (the x and the stowed grab spot) over the canvas pump. */
  const placeControls = (bottom: number, stowed: number) => {
    const { view } = size.current;
    const shift = pumpShift.current ?? stowed;
    const open = propsRef.current.pumpOpen;
    const hide = hideRef.current;
    if (hide) {
      const x = view.offX + (PUMP.body.x + PUMP.body.w + 12) * view.scale;
      const y = view.offY + (PUMP.body.y + 2 + shift) * view.scale;
      hide.style.transform = 'translate(' + x + 'px, ' + y + 'px) translate(-50%, -50%)';
      hide.hidden = !open || shift > 2;
    }
    const peek = peekRef.current;
    if (peek) {
      const top = Math.max(0, PUMP.handleTop + shift - 14);
      const left = PUMP.body.x - 16;
      const right = PUMP.body.x + PUMP.body.w + 16;
      peek.style.left = view.offX + left * view.scale + 'px';
      peek.style.top = view.offY + top * view.scale + 'px';
      peek.style.width = (right - left) * view.scale + 'px';
      peek.style.height = Math.max(0, bottom - top) * view.scale + 'px';
      peek.hidden = open;
    }
  };

  // Physics and drawing loop. It idles once everything has settled.
  useEffect(() => {
    let frame = 0;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return;
      const now = performance.now();
      const s = sceneRef.current;
      const nozzle = attachedId.current ? { id: attachedId.current, at: NOZZLE, dir: GROW_DIR } : null;
      const moved = step(s, { pinned: pinned.current, nozzle, ghost: ghost.current });
      if (action.current?.kind !== 'handle' && handleOffset.current > 0.2) {
        handleOffset.current *= 0.72;
        dirty.current = true;
      }
      bursts.current = bursts.current.filter((b) => now - b.start < BURST_MS);
      const attached = attachedId.current ? findBalloon(s, attachedId.current) : undefined;
      const bottom = visibleBottom(size.current.view, size.current.h);
      const stowed = stowedShift(bottom);
      if (pumpShift.current === null) pumpShift.current = propsRef.current.pumpOpen ? 0 : stowed;
      let sliding = false;
      if (action.current?.kind !== 'pullPump') {
        const target = propsRef.current.pumpOpen ? 0 : stowed;
        const diff = target - pumpShift.current;
        if (Math.abs(diff) > 0.3) {
          pumpShift.current += diff * 0.24;
          sliding = true;
        } else if (diff !== 0) {
          pumpShift.current = target;
          sliding = true;
        }
      } else sliding = true;
      placeControls(bottom, stowed);
      const animating = sliding || moved > 0.02 || bursts.current.length > 0 || (attached && attached.air > WOBBLE_AIR) || Boolean(limp.current) || action.current !== null;
      if (animating) quiet.current = 0;
      else quiet.current += 1;
      if (!dirty.current && quiet.current > 30) return;
      dirty.current = false;
      const { dpr, view } = size.current;
      const p = propsRef.current;
      draw(ctx, view, dpr, {
        scene: s,
        dark: dark.current,
        time: now,
        attachedId: attachedId.current,
        pump: { open: p.pumpOpen, handleOffset: handleOffset.current, color: p.color, limp: limp.current, shift: pumpShift.current ?? 0, bottom },
        silhouette: silhouette.current,
        bursts: bursts.current,
        slice: sliceLine.current,
        hint: p.hint,
      });
      canvas.dataset.balloons = String(s.balloons.length);
      canvas.dataset.twists = String(s.balloons.reduce((n, b) => n + b.twists.length, 0));
      canvas.dataset.joins = String(s.joins.length);
      canvas.dataset.attached = attached ? attached.air.toFixed(2) : '';
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  const pumpAir = useCallback(
    (amount: number) => {
      const s = sceneRef.current;
      const id = attachedId.current;
      if (!id) return;
      if (isCrowded(s)) {
        propsRef.current.onEarn('packed-house');
        popWithBurst(makeRoom(s, NOZZLE, id));
      }
      const b = findBalloon(s, id);
      const result = pump(s, id, amount, NOZZLE, GROW_DIR);
      if (result !== 'popped') sfx.play('pump');
      if (result === 'popped') {
        propsRef.current.onEarn('hot-air');
        popWithBurst(b);
        attachedId.current = null;
        window.setTimeout(() => {
          if (propsRef.current.pumpOpen && !attachedId.current) {
            limp.current = { ...LIMP_LIP };
            dirty.current = true;
          }
        }, 450);
      }
      changed();
    },
    [changed, popWithBurst]
  );

  const pointAt = (e: React.PointerEvent): Vec => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return toWorld(size.current.view, e.clientX - rect.left, e.clientY - rect.top);
  };

  const startGrab = (b: Balloon, nodeIndex: number, p: Vec) => {
    const range = bubbleRange(b, nodeIndex);
    // Only the grabbed node is held; the rest of the balloon follows through its constraints, with inertia.
    const offsets = new Map<string, Vec>([[pinKey(b.id, nodeIndex), { x: b.nodes[nodeIndex].x - p.x, y: b.nodes[nodeIndex].y - p.y }]]);
    const s = sceneRef.current;
    // Draw the grabbed balloon on top.
    s.balloons = [...s.balloons.filter((x) => x.id !== b.id), b];
    ghost.current = new Set([b.id]);
    pinned.current = new Map([...offsets].map(([k, o]) => [k, { x: p.x + o.x, y: p.y + o.y }]));
    action.current = { kind: 'grab', balloonId: b.id, range, offsets, start: p, at: performance.now(), moved: false, last: p };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (action.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = pointAt(e);
    const s = sceneRef.current;
    dirty.current = true;
    const shift = pumpShift.current ?? 0;
    if (!propsRef.current.pumpOpen) {
      const bottom = visibleBottom(size.current.view, size.current.h);
      if (shift > 1 && hitStowed(p, shift, bottom)) {
        action.current = { kind: 'pullPump', startY: p.y, startShift: shift, moved: false };
        return;
      }
    }
    // Hits on the pump are tested in the pump's own (unshifted) frame.
    const pp = { x: p.x, y: p.y - shift };
    if (propsRef.current.pumpOpen) {
      if (hitHandle(pp, handleOffset.current)) {
        action.current = { kind: 'handle', lastY: p.y };
        return;
      }
      if (hitPumpBody(pp)) {
        action.current = { kind: 'pumpTap', start: p };
        return;
      }
      if (shift < 1 && limp.current && hitLimp(p, limp.current)) {
        action.current = { kind: 'limp', offset: { x: limp.current.x - p.x, y: limp.current.y - p.y } };
        return;
      }
    }
    const attached = attachedId.current ? findBalloon(s, attachedId.current) : undefined;
    if (attached) {
      const others = { balloons: [attached], joins: [] };
      const hit = hitNode(others, p);
      if (hit) {
        if (attached.air < MIN_AIR) return;
        // Pull it off the nozzle.
        releaseAttached();
        if (propsRef.current.pumpOpen) limp.current = { ...LIMP_LIP };
        startGrab(attached, hit.node, p);
        return;
      }
    }
    const hit = hitNode(s, p);
    if (hit) {
      startGrab(hit.balloon, hit.node, p);
      return;
    }
    action.current = { kind: 'slice', from: p, to: p, at: performance.now() };
    sliceLine.current = { from: p, to: p };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const a = action.current;
    if (!a) return;
    const p = pointAt(e);
    dirty.current = true;
    if (a.kind === 'pullPump') {
      const stowed = stowedShift(visibleBottom(size.current.view, size.current.h));
      if (Math.abs(p.y - a.startY) > 4) a.moved = true;
      pumpShift.current = Math.min(stowed, Math.max(0, a.startShift + (p.y - a.startY)));
    } else if (a.kind === 'handle') {
      const dy = p.y - a.lastY;
      a.lastY = p.y;
      const before = handleOffset.current;
      handleOffset.current = Math.min(HANDLE_TRAVEL, Math.max(0, before + dy));
      const down = handleOffset.current - before;
      if (down > 0) pumpAir((down / HANDLE_TRAVEL) * STROKE_AIR);
    } else if (a.kind === 'limp' && limp.current) {
      limp.current = { x: p.x + a.offset.x, y: p.y + a.offset.y };
      if (nearNozzle(limp.current)) {
        const b = createBalloon(propsRef.current.color, 0.03, NOZZLE, GROW_DIR);
        sceneRef.current.balloons.push(b);
        attachedId.current = b.id;
        limp.current = null;
        action.current = null;
        changed();
      }
    } else if (a.kind === 'grab') {
      if (Math.hypot(p.x - a.start.x, p.y - a.start.y) > 4) a.moved = true;
      a.last = p;
      for (const [k, o] of a.offsets) pinned.current.set(k, { x: p.x + o.x, y: p.y + o.y });
    } else if (a.kind === 'slice') {
      a.to = p;
      sliceLine.current = { from: a.from, to: p };
    }
  };

  const doubleTap = (p: Vec): boolean => {
    const now = performance.now();
    const last = lastTap.current;
    if (last && now - last.at < DOUBLE_TAP_MS && Math.hypot(last.p.x - p.x, last.p.y - p.y) < DOUBLE_TAP_REACH) {
      lastTap.current = null;
      if (untwistAt(sceneRef.current, p)) {
        sfx.play('squeak');
        changed();
      }
      return true;
    }
    lastTap.current = { p, at: now };
    return false;
  };

  const finish = (e: React.PointerEvent<HTMLCanvasElement>, cancelled: boolean) => {
    const a = action.current;
    action.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    dirty.current = true;
    if (!a) return;
    const p = pointAt(e);
    const s = sceneRef.current;
    if (a.kind === 'pullPump') {
      const stowed = stowedShift(visibleBottom(size.current.view, size.current.h));
      if (!cancelled && (!a.moved || stowed - (pumpShift.current ?? stowed) > PULL_OPEN)) propsRef.current.onPumpOpen();
    } else if (a.kind === 'pumpTap') {
      if (!cancelled && Math.hypot(p.x - a.start.x, p.y - a.start.y) < 20) {
        handleOffset.current = HANDLE_TRAVEL * 0.7;
        pumpAir(TAP_AIR);
      }
    } else if (a.kind === 'limp') {
      // Not on the nozzle: it slides back to its spot.
      if (attachedId.current === null && propsRef.current.pumpOpen) limp.current = { ...LIMP_LIP };
    } else if (a.kind === 'grab') {
      pinned.current = new Map();
      ghost.current = new Set();
      // Set it down where it was let go, without a fling.
      const held = findBalloon(s, a.balloonId);
      if (held) for (const n of held.nodes) {
        n.px = n.x;
        n.py = n.y;
      }
      if (!cancelled && a.moved) {
        const candidate = findJoin(s, a.balloonId, a.range, a.last);
        if (candidate) {
          const r = join(s, candidate.a, candidate.b);
          if (r.result === 'joined') {
            propsRef.current.onEarn('tied-together');
            sfx.play('squeak');
          }
          if (r.result === 'popped') popWithBurst(r.popped);
        }
        changed();
      } else if (!cancelled && performance.now() - a.at < 300) {
        doubleTap(p);
      }
    } else if (a.kind === 'slice') {
      sliceLine.current = null;
      if (cancelled) return;
      if (Math.hypot(a.to.x - a.from.x, a.to.y - a.from.y) > 14) {
        const r = slice(s, a.from, a.to, attachedId.current ?? undefined);
        if (r.twisted > 0) {
          propsRef.current.onEarn('first-twist');
          sfx.play('squeak');
        }
        for (const b of r.popped) popWithBurst(b);
        if (r.twisted > 0 || r.popped.length > 0) changed();
      } else {
        doubleTap(p);
      }
    }
  };

  // Escape lets go of whatever is held.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !action.current) return;
      action.current = null;
      pinned.current = new Map();
      ghost.current = new Set();
      sliceLine.current = null;
      dirty.current = true;
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div ref={wrapRef} className="play-area">
      <canvas
        ref={canvasRef}
        className="play-canvas"
        role="img"
        aria-label={level ? 'Challenge: ' + level.name : 'Balloon workspace'}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => finish(e, false)}
        onPointerCancel={(e) => finish(e, true)}
        onContextMenu={(e) => e.preventDefault()}
      />
      <button
        ref={peekRef}
        type="button"
        className="pump-peek"
        aria-label="Air pump"
        hidden={pumpOpen}
        onClick={() => onPumpOpen()}
      />
      <button
        ref={hideRef}
        type="button"
        className="pump-hide"
        aria-label="Hide air pump"
        hidden={!pumpOpen}
        onClick={() => onPumpClose()}
      >
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  );
});
