import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Copy, Minus, Plus, Redo2, RotateCw, Trash2, Undo2, type LucideIcon } from 'lucide-react';
import { blockFaces, STARTERS, turnedBoxes } from '../lib/blocks';
import { clampBlock, MAX_BLOCKS, type Block } from '../lib/data';
import { footprint, project, ROTATION_NAMES } from '../lib/iso';
import { drawBlocks, fitVolume, setupCanvas, type View } from '../lib/render';
import { inside, type Pt } from '../lib/stroke';
import { PALETTE, type useHistory } from './history';

export interface Build {
  /** Footprint in tiles. */
  w: number;
  d: number;
  blocks: Block[];
}

const FOOTPRINTS = [0.5, 1, 1.5, 2, 3];
const STEP = 0.1;
const AXES = [
  ['x', 'X'],
  ['y', 'Y'],
  ['z', 'Z (up)'],
  ['w', 'Width (X)'],
  ['d', 'Depth (Y)'],
  ['h', 'Height'],
] as const;

/** Stacks boxes into a piece, with a live 3/4 view that turns four ways. */
export function BlockBuilder({ history }: { history: ReturnType<typeof useHistory<Build>> }) {
  const { value, set } = history;
  const { w, d, blocks } = value;
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef<View>({ scale: 1, dx: 0, dy: 0 });
  const [width, setWidth] = useState(0);
  const [rot, setRot] = useState(0);
  const [picked, setPicked] = useState(0);
  const chosen = blocks.length ? Math.min(picked, blocks.length - 1) : -1;
  const block = blocks[chosen];

  useEffect(() => {
    const el = canvas.current!;
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!width) return;
    const height = canvas.current!.clientHeight;
    const ctx = setupCanvas(canvas.current!, width, height);
    const fp = footprint(w, d, rot);
    const tall = Math.max(1.4, ...blocks.map((b) => b.z + b.h));
    view.current = fitVolume(ctx, { x0: 0, y0: 0, z0: 0, x1: fp.w, y1: fp.d, z1: tall }, width, height, 14);
    const line = (a: [number, number, number], b: [number, number, number]) => {
      const p = project(...a);
      const q = project(...b);
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
    };
    // The footprint the piece takes on the floor, in half tiles.
    ctx.beginPath();
    for (let x = 0; x <= fp.w; x += 0.5) line([x, 0, 0], [x, fp.d, 0]);
    for (let y = 0; y <= fp.d; y += 0.5) line([0, y, 0], [fp.w, y, 0]);
    ctx.strokeStyle = 'rgba(98, 164, 232, 0.6)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    drawBlocks(ctx, blockFaces(turnedBoxes(blocks, w, d, rot)));
    if (chosen >= 0) {
      // The selected block shows through the others.
      const [b] = turnedBoxes([blocks[chosen]], w, d, rot);
      ctx.beginPath();
      for (const z of [b.z0, b.z1]) {
        line([b.x0, b.y0, z], [b.x1, b.y0, z]);
        line([b.x1, b.y0, z], [b.x1, b.y1, z]);
        line([b.x1, b.y1, z], [b.x0, b.y1, z]);
        line([b.x0, b.y1, z], [b.x0, b.y0, z]);
      }
      for (const [x, y] of [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]]) line([x, y, b.z0], [x, y, b.z1]);
      ctx.setLineDash([3, 2]);
      ctx.strokeStyle = '#1d6fd1';
      ctx.lineWidth = 1.6 / Math.max(1, view.current.scale / 2);
      ctx.stroke();
    }
  }, [w, d, blocks, rot, chosen, width]);

  const commit = (next: Block[]) => set({ ...value, blocks: next });
  const patch = (changes: Partial<Block>) => commit(blocks.map((b, i) => (i === chosen ? clampBlock({ ...b, ...changes }, w, d) : b)));
  const resize = (nw: number, nd: number) => set({ w: nw, d: nd, blocks: blocks.map((b) => clampBlock(b, nw, nd)) });
  const addBlock = (from: Block) => {
    commit([...blocks, from]);
    setPicked(blocks.length);
  };
  const add = () => {
    const size = Math.min(0.5, w, d);
    // On top of the selected block, so pieces stack.
    const z = block ? block.z + block.h : 0;
    addBlock(clampBlock({ x: block ? block.x : (w - size) / 2, y: block ? block.y : (d - size) / 2, z, w: size, d: size, h: size, color: block?.color ?? PALETTE[12] }, w, d));
  };

  /** Tapping the preview picks the block under the finger. */
  const tap = (e: PointerEvent<HTMLCanvasElement>) => {
    const box = canvas.current!.getBoundingClientRect();
    const v = view.current;
    const at: Pt = [(e.clientX - box.left - v.dx) / v.scale, (e.clientY - box.top - v.dy) / v.scale];
    const hit = blockFaces(turnedBoxes(blocks, w, d, rot))
      .reverse()
      .find((f) => inside(at, f.pts.map(([x, y, z]): Pt => [project(x, y, z).x, project(x, y, z).y])));
    if (hit) setPicked(hit.owner);
  };

  const button = (label: string, Icon: LucideIcon, onClick: () => void, disabled = false) => (
    <button type="button" className="hk-tool" aria-label={label} title={label} disabled={disabled} onClick={onClick}>
      <Icon size={18} aria-hidden="true" />
    </button>
  );
  const footprintSelect = (label: string, current: number, onChange: (n: number) => void) => (
    <label className="hk-select">
      <span>{label}</span>
      <select className="hp-input" value={current} onChange={(e) => onChange(Number(e.target.value))}>
        {(FOOTPRINTS.includes(current) ? FOOTPRINTS : [...FOOTPRINTS, current]).map((n) => (
          <option key={n} value={n}>
            {n} {n === 1 ? 'tile' : 'tiles'}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="hk-pad hk-builder">
      <div className="hk-chips" role="group" aria-label="Starters">
        {STARTERS.map((s) => (
          <button
            key={s.name}
            type="button"
            className="pill-btn"
            onClick={() => {
              set({ w: s.w, d: s.d, blocks: s.blocks });
              setPicked(0);
            }}
          >
            {s.name}
          </button>
        ))}
      </div>
      <canvas ref={canvas} className="hk-model" role="img" aria-label={`3D preview, ${ROTATION_NAMES[rot]}, ${blocks.length} blocks`} onPointerDown={tap} />
      <div className="hk-tools" role="toolbar" aria-label="Blocks">
        {button('Rotate', RotateCw, () => setRot((rot + 1) % 4))}
        {button('Add block', Plus, add, blocks.length >= MAX_BLOCKS)}
        {button('Duplicate block', Copy, () => addBlock(clampBlock({ ...block, x: block.x + STEP * 2, y: block.y + STEP * 2 }, w, d)), !block || blocks.length >= MAX_BLOCKS)}
        {button(
          'Delete block',
          Trash2,
          () => {
            commit(blocks.filter((_, i) => i !== chosen));
            setPicked(Math.max(0, chosen - 1));
          },
          !block
        )}
        {button('Undo', Undo2, history.undo, !history.canUndo)}
        {button('Redo', Redo2, history.redo, !history.canRedo)}
      </div>
      {blocks.length === 0 && <p className="muted small">Pick a starter or add a block.</p>}
      <div className="hk-blocks" role="group" aria-label="Choose a block">
        {blocks.map((b, i) => (
          <button key={i} type="button" className="hk-swatch hk-block" style={{ background: b.color }} aria-label={`Block ${i + 1}`} aria-pressed={i === chosen} onClick={() => setPicked(i)}>
            {i + 1}
          </button>
        ))}
      </div>
      {block && (
        <>
          <div className="hk-steppers">
            {AXES.map(([key, label]) => (
              <div key={key} className="hk-stepper" role="group" aria-label={label}>
                <span>{label}</span>
                {button(`Less ${label}`, Minus, () => patch({ [key]: block[key] - STEP }))}
                <output>{block[key].toFixed(2).replace(/0$/, '')}</output>
                {button(`More ${label}`, Plus, () => patch({ [key]: block[key] + STEP }))}
              </div>
            ))}
          </div>
          <div className="hk-palette" role="group" aria-label="Color">
            {PALETTE.map((c) => (
              <button key={c} type="button" className="hk-swatch" style={{ background: c }} aria-label={'Color ' + c} aria-pressed={c === block.color} onClick={() => patch({ color: c })} />
            ))}
            <input type="color" className="hk-swatch" aria-label="Custom color" value={block.color} onChange={(e) => patch({ color: e.target.value })} />
          </div>
        </>
      )}
      <div className="hk-selects hk-footprint">
        {footprintSelect('Floor width', w, (n) => resize(n, d))}
        {footprintSelect('Floor depth', d, (n) => resize(w, n))}
      </div>
    </div>
  );
}
