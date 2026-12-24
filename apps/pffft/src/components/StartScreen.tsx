import { useEffect, useRef } from 'react';
import { ChevronRight, Images, Play, Settings, Sparkles, Trophy } from 'lucide-react';
import type { ContinueTo } from '../lib/data';

interface StartScreenProps {
  /** Where Continue goes, or null when Continue is hidden. */
  continueTo: ContinueTo | null;
  onContinue: () => void;
  onChallenge: () => void;
  onCreative: () => void;
  onCreations: () => void;
  onOptions: () => void;
}

const BALLOON_COLORS = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7', '#ec4899'];
const DARK_COLORS = ['#b91c1c', '#c2410c', '#ca8a04', '#15803d', '#1d4ed8', '#7e22ce', '#be185d'];

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

/** Dark unless the device asks for light, like the shared theme. */
function prefersDark(): boolean {
  return !(typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: light)').matches === true);
}

/** Small repeatable generator so the balloons look the same every visit. */
function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

interface Floater {
  x: number;
  y: number;
  size: number;
  color: number;
  speed: number;
  sway: number;
  phase: number;
  depth: number;
}

/** A twisted balloon drawn as a run of round-capped strokes along a polyline. */
function tube(ctx: CanvasRenderingContext2D, points: readonly (readonly [number, number])[], width: number, color: number, alpha: number) {
  const pass = (w: number, stroke: string, a: number) => {
    ctx.globalAlpha = a;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
  };
  pass(width, DARK_COLORS[color], alpha);
  pass(width * 0.78, BALLOON_COLORS[color], alpha);
}

/** A round party balloon with a knot and a wavy string. */
function partyBalloon(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: number, tilt: number, t: number, alpha: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.globalAlpha = alpha * 0.7;
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = Math.max(1, r * 0.05);
  ctx.beginPath();
  ctx.moveTo(0, r * 1.3);
  for (let i = 1; i <= 8; i++) ctx.lineTo(Math.sin(i * 0.9 + t * 1.5) * r * 0.18, r * 1.3 + i * r * 0.28);
  ctx.stroke();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = BALLOON_COLORS[color];
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.86, r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = Math.max(1.2, r * 0.07);
  ctx.strokeStyle = DARK_COLORS[color];
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-r * 0.14, r * 1.02);
  ctx.lineTo(r * 0.14, r * 1.02);
  ctx.lineTo(0, r * 1.26);
  ctx.closePath();
  ctx.fillStyle = DARK_COLORS[color];
  ctx.fill();
  ctx.globalAlpha = alpha * 0.7;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(-r * 0.32, -r * 0.38, r * 0.12, r * 0.24, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A balloon dog made of twisted long balloons, facing right. u is its body length. */
function balloonDog(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, color: number, alpha: number) {
  const w = u * 0.13;
  const p = (a: number, b: number): [number, number] => [x + a * u, y + b * u];
  // Back legs, front legs.
  tube(ctx, [p(-0.28, 0.02), p(-0.36, 0.2), p(-0.34, 0.42)], w, color, alpha);
  tube(ctx, [p(-0.2, 0.02), p(-0.14, 0.2), p(-0.16, 0.42)], w, color, alpha);
  tube(ctx, [p(0.22, 0.02), p(0.16, 0.2), p(0.18, 0.42)], w, color, alpha);
  tube(ctx, [p(0.3, 0.02), p(0.36, 0.2), p(0.34, 0.42)], w, color, alpha);
  // Body and tail.
  tube(ctx, [p(-0.34, 0), p(0.34, 0)], w * 1.15, color, alpha);
  tube(ctx, [p(-0.34, 0), p(-0.46, -0.12), p(-0.5, -0.3)], w * 0.8, color, alpha);
  // Neck, head, snout and ears.
  tube(ctx, [p(0.32, 0), p(0.4, -0.26)], w, color, alpha);
  tube(ctx, [p(0.36, -0.3), p(0.58, -0.3)], w * 1.05, color, alpha);
  tube(ctx, [p(0.38, -0.32), p(0.34, -0.46)], w * 0.7, color, alpha);
  tube(ctx, [p(0.44, -0.32), p(0.42, -0.47)], w * 0.7, color, alpha);
}

/** A twisted balloon flower on a stem. */
function balloonFlower(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, petal: number, t: number, alpha: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(t * 0.6) * 0.06);
  tube(ctx, [[0, 0], [u * 0.04, u * 0.6], [-u * 0.02, u * 1.2]], u * 0.09, 3, alpha);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    tube(ctx, [[0, -u * 0.12], [0, -u * 0.42]], u * 0.17, petal, alpha);
    ctx.restore();
  }
  ctx.globalAlpha = alpha;
  ctx.fillStyle = BALLOON_COLORS[2];
  ctx.beginPath();
  ctx.arc(0, 0, u * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A row of carnival bunting flags across the top. */
function bunting(ctx: CanvasRenderingContext2D, width: number, t: number, dark: boolean) {
  const y = 10;
  ctx.globalAlpha = dark ? 0.55 : 0.7;
  ctx.strokeStyle = dark ? '#94a3b8' : '#64748b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.quadraticCurveTo(width / 2, y + 16, width, y);
  ctx.stroke();
  const flags = Math.max(7, Math.round(width / 44));
  for (let i = 0; i < flags; i++) {
    const f = (i + 0.5) / flags;
    const x = f * width;
    const sag = 4 * f * (1 - f) * 16;
    const wave = Math.sin(t * 1.4 + i * 0.8) * 2;
    ctx.fillStyle = BALLOON_COLORS[i % BALLOON_COLORS.length];
    ctx.beginPath();
    ctx.moveTo(x - 9, y + sag);
    ctx.lineTo(x + 9, y + sag);
    ctx.lineTo(x + wave, y + sag + 18);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/**
 * Looped background for the start screen: a soft sky, party balloons drifting up and swaying, a
 * bobbing balloon dog and flower, bunting across the top, and little carnival sparkles. Draws a
 * single still frame when the device asks for reduced motion, and pauses while the page is hidden.
 */
function BalloonBackdrop() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let width = 0;
    let height = 0;
    let frame = 0;
    const start = performance.now();
    const reduced = prefersReducedMotion();
    const darkQuery = window.matchMedia?.('(prefers-color-scheme: light)');
    let dark = prefersDark();
    const rand = lcg(20261223);
    const floaters: Floater[] = Array.from({ length: 11 }, (_, i) => ({
      x: rand(),
      y: rand(),
      size: 16 + rand() * 16,
      color: i % BALLOON_COLORS.length,
      speed: 10 + rand() * 14,
      sway: 8 + rand() * 14,
      phase: rand() * Math.PI * 2,
      depth: 0.55 + rand() * 0.45,
    }));
    const sparkles = Array.from({ length: 26 }, () => ({ x: rand(), y: rand(), phase: rand() * Math.PI * 2, size: 1.5 + rand() * 2.5, color: Math.floor(rand() * BALLOON_COLORS.length) }));

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (now: number) => {
      const t = reduced ? 3 : (now - start) / 1000;
      ctx.clearRect(0, 0, width, height);
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      if (dark) {
        sky.addColorStop(0, '#10243d');
        sky.addColorStop(0.55, '#172554');
        sky.addColorStop(1, '#0f172a');
      } else {
        sky.addColorStop(0, '#bae6fd');
        sky.addColorStop(0.55, '#e0f2fe');
        sky.addColorStop(1, '#fef9c3');
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      bunting(ctx, width, t, dark);

      // Sparkles twinkling in the sky.
      for (const s of sparkles) {
        const tw = 0.5 + 0.5 * Math.sin(t * 2.2 + s.phase);
        ctx.globalAlpha = (dark ? 0.35 : 0.55) * tw;
        ctx.fillStyle = BALLOON_COLORS[s.color];
        const x = s.x * width;
        const y = s.y * height * 0.7;
        ctx.beginPath();
        ctx.moveTo(x, y - s.size * 2);
        ctx.lineTo(x + s.size * 0.6, y - s.size * 0.6);
        ctx.lineTo(x + s.size * 2, y);
        ctx.lineTo(x + s.size * 0.6, y + s.size * 0.6);
        ctx.lineTo(x, y + s.size * 2);
        ctx.lineTo(x - s.size * 0.6, y + s.size * 0.6);
        ctx.lineTo(x - s.size * 2, y);
        ctx.lineTo(x - s.size * 0.6, y - s.size * 0.6);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Party balloons drifting slowly upward, wrapping around at the top.
      const span = height + 160;
      for (const b of floaters) {
        const y = span - (((b.y * span + t * b.speed) % span + span) % span) - 60;
        const x = b.x * width + Math.sin(t * 0.7 + b.phase) * b.sway;
        const tilt = Math.sin(t * 0.9 + b.phase) * 0.12;
        partyBalloon(ctx, x, y, b.size * b.depth, b.color, tilt, t + b.phase, dark ? 0.55 : 0.8);
      }

      // A balloon dog and a balloon flower bobbing near the top, behind where the title sits.
      const u = Math.min(width * 0.26, 120);
      const top = Math.min(height * 0.2, 150);
      balloonDog(ctx, width * 0.3, top + Math.sin(t * 1.1) * 6, u, 1, dark ? 0.7 : 0.9);
      balloonFlower(ctx, width * 0.76, top - u * 0.35 + Math.sin(t * 1.1 + 1.6) * 6, u * 0.55, 6, t, dark ? 0.7 : 0.9);
    };

    const loop = (now: number) => {
      draw(now);
      frame = document.hidden ? 0 : window.requestAnimationFrame(loop);
    };
    const run = () => {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      if (reduced || document.hidden) draw(performance.now());
      else frame = window.requestAnimationFrame(loop);
    };
    const onResize = () => {
      resize();
      if (reduced || document.hidden) draw(performance.now());
    };
    const onScheme = () => {
      dark = prefersDark();
      if (reduced || document.hidden) draw(performance.now());
    };

    resize();
    run();
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', run);
    darkQuery?.addEventListener('change', onScheme);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', run);
      darkQuery?.removeEventListener('change', onScheme);
    };
  }, []);

  return <canvas ref={ref} className="start-backdrop" aria-hidden="true" />;
}

/** Classic title screen: Continue, Challenge, Creative, Creations and Options over the looped balloon animation. */
export function StartScreen({ continueTo, onContinue, onChallenge, onCreative, onCreations, onOptions }: StartScreenProps) {
  return (
    <section className="start-screen" aria-labelledby="start-title">
      <BalloonBackdrop />
      <div className="start-panel">
        <h2 id="start-title" className="start-title">
          Pffft!
        </h2>
        <nav className="start-menu" aria-label="Start menu">
          {continueTo !== null && (
            <button type="button" className="start-btn is-primary" onClick={onContinue}>
              <Play size={19} aria-hidden="true" />
              <span className="start-btn-label">Continue</span>
              <span className="start-btn-note">{continueTo === 'challenge' ? 'Challenge' : 'Creative'}</span>
            </button>
          )}
          <button type="button" className={'start-btn' + (continueTo === null ? ' is-primary' : '')} onClick={onChallenge}>
            <Trophy size={19} aria-hidden="true" />
            <span className="start-btn-label">Challenge</span>
          </button>
          <button type="button" className="start-btn" onClick={onCreative}>
            <Sparkles size={19} aria-hidden="true" />
            <span className="start-btn-label">Creative</span>
          </button>
          <button type="button" className="start-btn" onClick={onCreations}>
            <Images size={19} aria-hidden="true" />
            <span className="start-btn-label">Creations</span>
          </button>
          <button type="button" className="start-btn" onClick={onOptions}>
            <Settings size={19} aria-hidden="true" />
            <span className="start-btn-label">Options</span>
            <ChevronRight size={17} aria-hidden="true" className="start-btn-chevron" />
          </button>
        </nav>
      </div>
    </section>
  );
}
