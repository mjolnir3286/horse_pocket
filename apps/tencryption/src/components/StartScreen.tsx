import { useEffect, useRef } from 'react';
import { CalendarDays, Check, ChevronRight, FolderOpen, NotebookPen, Play, Settings } from 'lucide-react';

interface StartScreenProps {
  /** The next file to crack, or null when Continue is hidden. */
  continueTo: number | null;
  dailySolved: boolean;
  onContinue: () => void;
  onFiles: () => void;
  onDaily: () => void;
  onNotebook: () => void;
  onOptions: () => void;
}

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const LAMP_COLORS = ['#fbbf24', '#a5b4fc', '#5eead4', '#f87171'];

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

/** Small repeatable generator so the glyph columns look the same every visit. */
function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Looped background for the start screen: faint ciphertext columns scrolling slowly, three cipher
 * rotors turning behind the title, and dim indicator lamps pulsing. Draws a single still frame when
 * the device asks for reduced motion, and pauses while the page is hidden.
 */
function CipherBackdrop() {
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
    const rand = lcg(20261223);
    const columns = Array.from({ length: 40 }, () => ({
      x: rand(),
      speed: 6 + rand() * 10,
      offset: rand() * 1000,
      glyphs: Array.from({ length: 80 }, () => GLYPHS[Math.floor(rand() * GLYPHS.length)]),
    }));

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const mono = getComputedStyle(canvas).getPropertyValue('--tc-mono').trim() || 'monospace';

    const rotor = (cx: number, cy: number, radius: number, angle: number, color: string) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = '600 ' + Math.max(8, Math.round(radius * 0.13)) + 'px ' + mono;
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        ctx.save();
        ctx.rotate(a);
        ctx.fillText(GLYPHS[i], 0, -radius * 0.86);
        // Contact marks between the rings.
        ctx.fillRect(-1, -radius * 0.72 - 2, 2, 4);
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      // Fixed pointer at the top of the rotor.
      ctx.save();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(cx, cy - radius - 4);
      ctx.lineTo(cx - 5, cy - radius - 13);
      ctx.lineTo(cx + 5, cy - radius - 13);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const draw = (now: number) => {
      const t = reduced ? 4 : (now - start) / 1000;
      ctx.clearRect(0, 0, width, height);

      // Scrolling ciphertext columns.
      const cell = 18;
      ctx.font = '500 13px ' + mono;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      columns.forEach((col, i) => {
        const x = (col.x % 1) * width;
        void i;
        const shift = (col.offset + t * col.speed) % cell;
        const first = Math.floor((col.offset + t * col.speed) / cell);
        for (let y = -cell + shift, k = 0; y < height + cell; y += cell, k++) {
          const g = col.glyphs[(first + k) % col.glyphs.length];
          const fade = 0.05 + 0.06 * (0.5 + 0.5 * Math.sin(k * 0.7 + col.offset));
          ctx.fillStyle = 'rgba(165, 180, 252, ' + fade.toFixed(3) + ')';
          ctx.fillText(g, x, y);
        }
      });
      // Rotors, turning slowly in alternating directions.
      const radius = Math.min(width * 0.2, 92);
      const cy = Math.min(height * 0.27, 210);
      const gap = radius * 2.15;
      ctx.globalAlpha = 0.22;
      rotor(width / 2 - gap, cy, radius, t * 0.05, '#a5b4fc');
      rotor(width / 2, cy, radius * 1.08, -t * 0.035, '#fbbf24');
      rotor(width / 2 + gap, cy, radius, t * 0.065, '#5eead4');
      ctx.globalAlpha = 1;

      // Indicator lamps in a row near the top, clear of the title and menu.
      const lamps = 7;
      const ly = 22;
      for (let i = 0; i < lamps; i++) {
        const lx = width / 2 + (i - (lamps - 1) / 2) * 26;
        const pulse = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.3 + i * 0.9));
        ctx.fillStyle = LAMP_COLORS[i % LAMP_COLORS.length];
        ctx.globalAlpha = pulse;
        ctx.beginPath();
        ctx.arc(lx, ly, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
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

    resize();
    run();
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', run);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', run);
    };
  }, []);

  return <canvas ref={ref} className="start-backdrop" aria-hidden="true" />;
}

/** Classic title screen: Continue, Files, Daily, Notebook and Options over the looped cipher animation. */
export function StartScreen({ continueTo, dailySolved, onContinue, onFiles, onDaily, onNotebook, onOptions }: StartScreenProps) {
  return (
    <section className="start-screen" aria-labelledby="start-title">
      <CipherBackdrop />
      <div className="start-panel">
        <span className="dossier-kicker start-kicker">Intercepted</span>
        <h2 id="start-title" className="start-title">
          Tencryption
        </h2>
        <nav className="start-menu" aria-label="Start menu">
          {continueTo !== null && (
            <button type="button" className="start-btn is-primary" onClick={onContinue}>
              <Play size={19} aria-hidden="true" />
              <span className="start-btn-label">Continue</span>
              <span className="start-btn-note">File {continueTo}</span>
            </button>
          )}
          <button type="button" className={'start-btn' + (continueTo === null ? ' is-primary' : '')} onClick={onFiles}>
            <FolderOpen size={19} aria-hidden="true" />
            <span className="start-btn-label">Files</span>
          </button>
          <button type="button" className="start-btn" onClick={onDaily}>
            <CalendarDays size={19} aria-hidden="true" />
            <span className="start-btn-label">Daily</span>
            <span className={'start-badge' + (dailySolved ? ' is-solved' : '')}>
              {dailySolved ? (
                <>
                  <Check size={13} aria-hidden="true" /> Solved
                </>
              ) : (
                'Unsolved'
              )}
            </span>
          </button>
          <button type="button" className="start-btn" onClick={onNotebook}>
            <NotebookPen size={19} aria-hidden="true" />
            <span className="start-btn-label">Notebook</span>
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
