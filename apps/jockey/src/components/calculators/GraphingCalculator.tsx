import { ColorSelect, useBackToClose } from '@hp/shared';
import { ChevronDown, ChevronUp, Eye, EyeOff, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { DEFAULT_VIEW, checkExpression, type View } from '../../lib/graph';
import { GRAPH_COLORS, GRAPH_MAX, addSlot, readCorner, readSlots, saveSlots, slotLabel, type GraphSlot } from '../../lib/graphSlots';
import type { CalculatorProps } from '../types';
import { Plot } from '../Plot';
import { setInputs } from './shared';

const readView = (saved: Record<string, string>): View => {
  const n = (k: string, d: number) => {
    const v = Number(saved[k]);
    return saved[k] !== undefined && Number.isFinite(v) ? v : d;
  };
  const v = { xMin: n('xMin', DEFAULT_VIEW.xMin), xMax: n('xMax', DEFAULT_VIEW.xMax), yMin: n('yMin', DEFAULT_VIEW.yMin), yMax: n('yMax', DEFAULT_VIEW.yMax) };
  return v.xMin < v.xMax && v.yMin < v.yMax ? v : DEFAULT_VIEW;
};

/** Graphing calculator: up to 8 functions of x, pan, zoom, trace, zeros and intersections. */
export function GraphingCalculator({ data, update, award }: CalculatorProps) {
  const saved = data.inputs.graph ?? {};
  const degrees = saved.degrees === '1';
  const view = readView(saved);
  const curves = readSlots(saved);
  const [open, setOpen] = useState(false);
  const pull = useRef<{ y: number; handled: boolean } | null>(null);
  const suppress = useRef(false);
  useBackToClose(open, () => setOpen(false));

  const set = (patch: Record<string, string>) => setInputs(update, 'graph', patch);
  const setSlots = (fn: (slots: GraphSlot[]) => GraphSlot[]) =>
    update((d) => {
      const current = d.inputs.graph ?? {};
      return { ...d, inputs: { ...d.inputs, graph: saveSlots(current, fn(readSlots(current))) } };
    });
  const change = (i: number, patch: Partial<GraphSlot>) => setSlots((slots) => slots.map((s, k) => (k === i ? { ...s, ...patch } : s)));

  return (
    <>
      <Plot
        curves={curves}
        view={view}
        degrees={degrees}
        xLabel={degrees ? 'x (°)' : undefined}
        corner={readCorner(saved.corner)}
        onCorner={(corner) => set({ corner })}
        onView={(v) => set({ xMin: String(v.xMin), xMax: String(v.xMax), yMin: String(v.yMin), yMax: String(v.yMax) })}
      />
      <div className="graph-tools">
        <button type="button" className="chip" aria-pressed={degrees} onClick={() => set({ degrees: degrees ? '0' : '1' })}>
          {degrees ? 'DEG' : 'RAD'}
        </button>
        <button
          type="button"
          className="ghost-btn icon-btn"
          aria-label="Reset view"
          title="Reset view"
          onClick={() => set({ xMin: String(DEFAULT_VIEW.xMin), xMax: String(DEFAULT_VIEW.xMax), yMin: String(DEFAULT_VIEW.yMin), yMax: String(DEFAULT_VIEW.yMax) })}
        >
          <RotateCcw size={17} aria-hidden="true" />
        </button>
      </div>
      <section className={'graph-drawer' + (open ? ' is-open' : '')} aria-label="Equations">
        <div
          className="graph-drawer-head"
          onPointerDown={(e) => {
            pull.current = { y: e.clientY, handled: false };
          }}
          onPointerUp={(e) => {
            const p = pull.current;
            pull.current = null;
            if (!p) return;
            const dy = e.clientY - p.y;
            if (Math.abs(dy) > 24) {
              setOpen(dy < 0);
              suppress.current = true;
              window.setTimeout(() => {
                suppress.current = false;
              }, 300);
            }
          }}
          onPointerCancel={() => {
            pull.current = null;
          }}
        >
          <button
            type="button"
            className="graph-drawer-handle"
            aria-expanded={open}
            aria-controls="graph-equations"
            onClick={() => {
              if (suppress.current) {
                suppress.current = false;
                return;
              }
              setOpen(!open);
            }}
          >
            <span className="graph-drawer-grip" aria-hidden="true" />
            <span>Equations</span>
            {open ? <ChevronDown size={18} aria-hidden="true" /> : <ChevronUp size={18} aria-hidden="true" />}
          </button>
          <button
            type="button"
            className="secondary-btn icon-btn"
            aria-label="Add equation"
            title="Add equation"
            disabled={curves.length >= GRAPH_MAX}
            onClick={() => {
              setSlots(addSlot);
              setOpen(true);
            }}
          >
            <Plus size={18} aria-hidden="true" />
          </button>
        </div>
        <div id="graph-equations" className="graph-fns" hidden={!open}>
          {curves.map((c, i) => {
            const error = checkExpression(c.expr, degrees);
            const name = slotLabel(c, i);
            return (
              <div key={i} className="graph-fn">
                <div className="graph-fn-top">
                  <input
                    className="hp-input graph-custom-label"
                    type="text"
                    autoComplete="off"
                    maxLength={24}
                    placeholder={'y' + (i + 1)}
                    aria-label={'Label for y' + (i + 1)}
                    value={c.label}
                    onChange={(e) => change(i, { label: e.target.value })}
                  />
                  <ColorSelect value={c.color} options={GRAPH_COLORS} label={'Color for ' + name} onChange={(color) => change(i, { color })} />
                  <button
                    type="button"
                    className="ghost-btn icon-btn"
                    aria-label={(c.visible ? 'Hide ' : 'Show ') + name}
                    title={c.visible ? 'Hide' : 'Show'}
                    aria-pressed={c.visible}
                    onClick={() => change(i, { visible: !c.visible })}
                  >
                    {c.visible ? <Eye size={17} aria-hidden="true" /> : <EyeOff size={17} aria-hidden="true" />}
                  </button>
                  <button
                    type="button"
                    className="ghost-btn icon-btn"
                    aria-label={'Delete ' + name}
                    title="Delete"
                    onClick={() => setSlots((slots) => slots.filter((_, k) => k !== i))}
                  >
                    <Trash2 size={17} aria-hidden="true" />
                  </button>
                </div>
                <div className="graph-fn-eq">
                  <label className="graph-label" htmlFor={'graph-f' + i}>
                    y =
                  </label>
                  <input
                    id={'graph-f' + i}
                    className="hp-input mono"
                    type="text"
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    maxLength={200}
                    placeholder={i === 0 ? '2 sin(x) + 1' : ''}
                    value={c.expr}
                    aria-label={'Equation for ' + name}
                    aria-invalid={error ? true : undefined}
                    onChange={(e) => {
                      change(i, { expr: e.target.value });
                      if (e.target.value.trim() && !checkExpression(e.target.value, degrees)) award('first-calc');
                    }}
                  />
                </div>
                {error && (
                  <p className="hp-form-error graph-error" role="alert">
                    {error}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
