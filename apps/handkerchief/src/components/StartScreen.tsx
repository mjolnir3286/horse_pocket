import { useEffect, useRef } from 'react';
import { Images, LayoutDashboard, PencilRuler, Play, Plus, Settings } from 'lucide-react';
import { PATTERNS } from '../lib/catalog';
import { patternTile, setupCanvas, shade } from '../lib/render';
import { drawBlock, HOME_ANGLE, spinAt, SPIN_MS } from '../lib/startBlock';

const PAPERS = PATTERNS.filter((p) => p.type === 'wallpaper' && !p.tall);
const HOLD_MS = 6000;
const FADE_MS = 1500;
const PAPER = 120;

/** Wallpaper scrolling and crossfading behind the floating room block. */
function Backdrop({ onTap }: { onTap: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const tapped = useRef(-Infinity);

  useEffect(() => {
    const canvas = ref.current!;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let ctx = setupCanvas(canvas, canvas.clientWidth, canvas.clientHeight);
    let frame = 0;
    const paper = (index: number, offset: number, alpha: number) => {
      const tile = patternTile(PAPERS[index % PAPERS.length]);
      ctx.globalAlpha = alpha;
      for (let x = -PAPER + offset; x < canvas.clientWidth; x += PAPER) {
        for (let y = -PAPER + offset; y < canvas.clientHeight; y += PAPER) ctx.drawImage(tile, x, y, PAPER + 0.5, PAPER + 0.5);
      }
      ctx.globalAlpha = 1;
    };
    const draw = (now: number) => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const t = still ? 0 : now;
      const offset = (t / 60) % PAPER;
      const index = Math.floor(t / HOLD_MS);
      const into = t % HOLD_MS;
      paper(index, offset, 1);
      if (into > HOLD_MS - FADE_MS) paper(index + 1, offset, (into - (HOLD_MS - FADE_MS)) / FADE_MS);
      ctx.fillStyle = window.matchMedia('(prefers-color-scheme: light)').matches ? 'rgba(250, 244, 235, 0.45)' : 'rgba(11, 14, 20, 0.55)';
      ctx.fillRect(0, 0, width, height);
      const spin = spinAt(now - tapped.current);
      const size = Math.min(width * 0.26, height * 0.13, 120);
      const rock = still ? 0 : Math.sin(t / 1600) * 0.28;
      const bob = still ? 0 : Math.sin(t / 900) * size * 0.07;
      const cy = height * 0.22 + bob - spin.lift * size;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.beginPath();
      ctx.ellipse(width / 2, height * 0.22 + size * 1.55, size * (1.1 - spin.lift * 0.5), size * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      drawBlock(ctx, width / 2, cy, size, HOME_ANGLE + rock + spin.angle, shade);
      // With reduced motion the frame only changes while a tap animation runs.
      if (!still || now - tapped.current < SPIN_MS) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    const redraw = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    };
    const resize = new ResizeObserver(() => {
      ctx = setupCanvas(canvas, canvas.clientWidth, canvas.clientHeight);
      redraw();
    });
    resize.observe(canvas);
    canvas.addEventListener('hk-spin', redraw);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      canvas.removeEventListener('hk-spin', redraw);
    };
  }, []);

  const spin = () => {
    tapped.current = performance.now();
    ref.current?.dispatchEvent(new Event('hk-spin'));
    onTap();
  };

  return (
    <>
      <canvas ref={ref} className="start-canvas" aria-hidden="true" />
      <button type="button" className="start-block" aria-label="Spin the room" onClick={spin} />
    </>
  );
}

interface Props {
  hasRoom: boolean;
  onSpin: () => void;
  onContinue: () => void;
  onRooms: () => void;
  onStudio: () => void;
  onCreations: () => void;
  onOptions: () => void;
}

export function StartScreen({ hasRoom, onSpin, onContinue, onRooms, onStudio, onCreations, onOptions }: Props) {
  const buttons = [
    { label: hasRoom ? 'Continue' : 'New Room', icon: hasRoom ? Play : Plus, onClick: onContinue },
    { label: 'Rooms', icon: LayoutDashboard, onClick: onRooms },
    { label: 'Studio', icon: PencilRuler, onClick: onStudio },
    { label: 'Creations', icon: Images, onClick: onCreations },
    { label: 'Options', icon: Settings, onClick: onOptions },
  ];
  return (
    <section className="start-screen" aria-label="Start">
      <Backdrop onTap={onSpin} />
      <nav className="start-menu" aria-label="Start menu">
        {buttons.map(({ label, icon: Icon, onClick }, i) => (
          <button key={i} type="button" className={'start-btn' + (i === 0 ? ' is-primary' : '')} onClick={onClick}>
            <Icon size={19} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </section>
  );
}
