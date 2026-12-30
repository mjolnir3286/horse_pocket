import { Eye, EyeOff, RotateCcw } from 'lucide-react';
import { DEFAULT_VIEW, checkExpression, type View } from '../../lib/graph';
import type { CalculatorProps } from '../types';
import { Plot } from '../Plot';
import { setInputs } from './shared';

const CURVE_COLORS = ['#d4a12a', '#3b82f6', '#dc4c4c', '#2f9e5b'];
const COUNT = 4;

const readView = (saved: Record<string, string>): View => {
  const n = (k: string, d: number) => {
    const v = Number(saved[k]);
    return saved[k] !== undefined && Number.isFinite(v) ? v : d;
  };
  const v = { xMin: n('xMin', DEFAULT_VIEW.xMin), xMax: n('xMax', DEFAULT_VIEW.xMax), yMin: n('yMin', DEFAULT_VIEW.yMin), yMax: n('yMax', DEFAULT_VIEW.yMax) };
  return v.xMin < v.xMax && v.yMin < v.yMax ? v : DEFAULT_VIEW;
};

/** Graphing calculator: up to 4 functions of x, pan, zoom, trace, zeros and intersections. */
export function GraphingCalculator({ data, update, award }: CalculatorProps) {
  const saved = data.inputs.graph ?? {};
  const degrees = saved.degrees !== '0';
  const view = readView(saved);
  const curves = Array.from({ length: COUNT }, (_, i) => ({
    expr: saved['f' + i] ?? (i === 0 ? '' : ''),
    color: CURVE_COLORS[i],
    visible: saved['show' + i] !== '0',
  }));
  const set = (patch: Record<string, string>) => setInputs(update, 'graph', patch);

  return (
    <>
      <div className="card graph-fns">
        {curves.map((c, i) => {
          const error = checkExpression(c.expr, degrees);
          return (
            <div key={i} className="graph-fn">
              <span className="graph-swatch" style={{ background: c.color }} aria-hidden="true" />
              <label className="graph-label" htmlFor={'graph-f' + i}>
                y{i + 1} =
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
                aria-invalid={error ? true : undefined}
                onChange={(e) => {
                  set({ ['f' + i]: e.target.value });
                  if (e.target.value.trim() && !checkExpression(e.target.value, degrees)) award('first-calc');
                }}
              />
              <button
                type="button"
                className="ghost-btn icon-btn"
                aria-label={(c.visible ? 'Hide' : 'Show') + ' y' + (i + 1)}
                title={c.visible ? 'Hide' : 'Show'}
                aria-pressed={c.visible}
                onClick={() => set({ ['show' + i]: c.visible ? '0' : '1' })}
              >
                {c.visible ? <Eye size={17} aria-hidden="true" /> : <EyeOff size={17} aria-hidden="true" />}
              </button>
              {error && (
                <p className="hp-form-error graph-error" role="alert">
                  {error}
                </p>
              )}
            </div>
          );
        })}
      </div>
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
      <Plot
        curves={curves}
        view={view}
        degrees={degrees}
        xLabel={degrees ? 'x (°)' : undefined}
        onView={(v) => set({ xMin: String(v.xMin), xMax: String(v.xMax), yMin: String(v.yMin), yMax: String(v.yMax) })}
      />
    </>
  );
}
