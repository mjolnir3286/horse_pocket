import { useState } from 'react';
import { Plot, type PlotBand } from '../Plot';
import { Chips, Row, SelectField, TextField } from '../ui';
import { setInputs } from './shared';
import type { CalculatorProps } from '../types';
import type { View } from '../../lib/graph';
import {
  ALUMINUM_ALLOYS,
  MAGNESIUM_FORMS,
  METALS,
  MM_PER_IN,
  PROCESSES,
  gasOptions,
  readMetal,
  readProcess,
  slopeBand,
  weldingSetup,
  type BandPoint,
  type ThicknessUnit,
} from '../../lib/welding';

const AMP = '#dcb65a';
const VOLT = '#7fb3d5';

function fitView(points: readonly BandPoint[], unit: ThicknessUnit, marker: number | undefined): View {
  const k = unit === 'mm' ? MM_PER_IN : 1;
  const xs = points.map((p) => p.t * k);
  let xMin = Math.min(...xs);
  let xMax = Math.max(...xs);
  if (marker !== undefined) {
    xMin = Math.min(xMin, marker);
    xMax = Math.max(xMax, marker);
  }
  const padX = Math.max((xMax - xMin) * 0.08, unit === 'mm' ? 0.2 : 0.01);
  const lo = Math.min(...points.map((p) => p.lo));
  const hi = Math.max(...points.map((p) => p.hi));
  const padY = Math.max((hi - lo) * 0.15, 1);
  return { xMin: Math.max(0, xMin - padX), xMax: xMax + padX, yMin: Math.max(0, lo - padY), yMax: hi + padY };
}

function BandGraph(props: { title: string; points: readonly BandPoint[]; unit: ThicknessUnit; markerIn?: number; color: string; multiPass?: boolean }) {
  const k = props.unit === 'mm' ? MM_PER_IN : 1;
  const end = props.points[props.points.length - 1].t;
  const at = props.markerIn !== undefined && props.multiPass && props.markerIn > end ? end : props.markerIn;
  const marker = at === undefined ? undefined : at * k;
  const [view, setView] = useState<View | null>(null);
  const fitted = fitView(props.points, props.unit, marker);
  const shown = view ?? fitted;
  const bands: PlotBand[] = [
    {
      color: props.color,
      lower: (x) => slopeBand(props.points, 'lo')(x / k),
      upper: (x) => slopeBand(props.points, 'hi')(x / k),
    },
  ];
  return (
    <div className="card weld-graph">
      <h3 className="card-title">{props.title}</h3>
      <div className="weld-plot">
        <span className="weld-axis-y">{props.title === 'Voltage' ? 'Volts' : 'Amps'}</span>
        <Plot curves={[]} bands={bands} view={shown} onView={setView} degrees={false} markerX={marker} edgeTicks />
      </div>
      <p className="weld-axis-x">Thickness ({props.unit === 'mm' ? 'mm' : 'in'})</p>
    </div>
  );
}

export function WeldingCalculator({ data, update }: CalculatorProps) {
  const saved = data.inputs.welding ?? {};
  const process = readProcess(saved.process);
  const metal = readMetal(saved.metal);
  const unit: ThicknessUnit = saved.unit === 'mm' ? 'mm' : 'in';
  const alloy = ALUMINUM_ALLOYS.some((a) => a.id === saved.alloy) ? saved.alloy : '6061';
  const mg = saved.mg === 'cast' ? 'cast' : 'wrought';
  const thickness = saved.thickness ?? '';
  const set = (patch: Record<string, string>) => setInputs(update, 'welding', patch);

  const result = weldingSetup({ process, metal, alloy, mg, thickness, unit, gas: saved.gas });
  const tIn = result && !('error' in result) ? result.thicknessIn ?? null : null;
  const gases = gasOptions(process, metal, tIn);
  const gas = gases.some((g) => g.id === saved.gas) ? saved.gas : gases[0]?.id ?? '';

  return (
    <>
      <div className="card form-grid">
        <SelectField label="Process" value={process} options={PROCESSES.map((p) => ({ value: p.id, label: p.label }))} onChange={(v) => set({ process: v, gas: '' })} />
        <SelectField label="Base metal" value={metal} options={METALS.map((m) => ({ value: m.id, label: m.label }))} onChange={(v) => set({ metal: v, gas: '' })} />
        {metal === 'aluminum' && (
          <SelectField label="Alloy" value={alloy} options={ALUMINUM_ALLOYS.map((a) => ({ value: a.id, label: a.label }))} onChange={(v) => set({ alloy: v })} />
        )}
        {metal === 'magnesium' && (
          <SelectField label="Form" value={mg} options={MAGNESIUM_FORMS.map((a) => ({ value: a.id, label: a.label }))} onChange={(v) => set({ mg: v })} />
        )}
        <div className="weld-thick">
          <TextField label="Thickness" unit={unit} numeric={unit === 'mm'} value={thickness} onChange={(v) => set({ thickness: v })} />
          <Chips
            label="Thickness unit"
            items={[
              { id: 'in', label: 'in' },
              { id: 'mm', label: 'mm' },
            ]}
            active={unit}
            onPick={(id) => set({ unit: id })}
          />
        </div>
        {gases.length > 0 && (
          <div className="weld-gas-field"><SelectField label="Shielding gas" value={gas} options={gases.map((g) => ({ value: g.id, label: g.label }))} onChange={(v) => set({ gas: v })} /></div>
        )}
      </div>
      <div className="results" aria-live="polite">
        {result === null && <p className="muted small">Enter a thickness to see the setup.</p>}
        {result && 'error' in result && (
          <p className="hp-form-error" role="alert">
            {result.error}
          </p>
        )}
        {result && !('error' in result) && result.note && <p className="muted small">{result.note}</p>}
        {result && !('error' in result) && !result.note && (
          <>
            <div className="card out-card">
              <Row label="Filler">{result.filler}</Row>
              {result.alternative && <Row label="Alternative">{result.alternative}</Row>}
              {result.size && <Row label="Size">{result.size}</Row>}
              {result.polarity && <Row label="Polarity">{result.polarity}</Row>}
              {result.amps && <Row label="Amperage">{result.amps}</Row>}
              {result.volts && <Row label="Voltage">{result.volts}</Row>}
              {result.preheat?.map((p) => (
                <Row key={p} label="Preheat">
                  {p}
                </Row>
              ))}
              {result.outside && <p className="muted small">Outside the sourced thickness range.</p>}
              {result.notes?.map((n) => (
                <p key={n} className="muted small">
                  {n}
                </p>
              ))}
              <p className="muted small">Starting points. Adjust on scrap.</p>
            </div>
            {result.ampBand && result.ampBand.length > 0 && (
              <BandGraph title="Amperage" points={result.ampBand} unit={unit} markerIn={result.thicknessIn} color={AMP} multiPass={result.multiPass && Boolean(result.amps)} />
            )}
            {result.voltBand && result.voltBand.length > 0 && (
              <BandGraph title="Voltage" points={result.voltBand} unit={unit} markerIn={result.thicknessIn} color={VOLT} multiPass={result.multiPass} />
            )}
          </>
        )}
      </div>
    </>
  );
}
