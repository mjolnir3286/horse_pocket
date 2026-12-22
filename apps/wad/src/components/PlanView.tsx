import { useId, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import { TrashDeleteButton } from '@hp/shared';
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { MAX_YEARS, emptyPlan, type CompoundFreq, type ContribFreq, type PlanState } from '../lib/data';
import { formatCurrency } from '../lib/money';
import type { PlanCalculator } from '../lib/undo';
import {
  compoundInterest,
  formatPeriodLabel,
  formatShort,
  formatTimeToGoal,
  investmentReturn,
  type InvestmentPoint,
  savingsGoal,
  type YearPoint,
} from '../lib/plan';
import { NumberField, SelectField, ViewHead } from './fields';

const FREQ_OPTIONS: { value: ContribFreq; label: string }[] = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'biweekly', label: 'Bi-Weekly' },
  { value: 'monthly', label: 'Monthly' },
];
const COMPOUND_OPTIONS: { value: CompoundFreq; label: string }[] = [
  { value: 'daily', label: 'Daily' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'annually', label: 'Annually' },
];

const AXIS = { fontSize: 10, fill: 'var(--text-muted)' };
const TOOLTIP = {
  contentStyle: { background: 'var(--bg-elevated)', border: '1px solid var(--border-strong)', borderRadius: 8, fontSize: 12 },
  labelStyle: { fontWeight: 600, color: 'var(--text)' },
  itemStyle: { color: 'var(--text)' },
};

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'positive' | 'negative' }) {
  return (
    <div className="stat">
      <div className="muted small">{label}</div>
      <div className={`stat-value ${tone === 'positive' ? 'amount-positive' : tone === 'negative' ? 'amount-negative' : ''}`}>{value}</div>
    </div>
  );
}

function Calculator({ title, clearLabel, onClear, children }: { title: string; clearLabel: string; onClear: () => void; children: ReactNode }) {
  return (
    <div className="card">
      <div className="calc-head">
        <h3 className="calc-title">{title}</h3>
        <TrashDeleteButton label={clearLabel} onClick={onClear} />
      </div>
      {children}
    </div>
  );
}

/** A chart box; the label is the text alternative for screen readers. */
function Chart({ label, children }: { label: string; children: ReactElement }) {
  return (
    <div className="chart" role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height={180}>
        {children}
      </ResponsiveContainer>
    </div>
  );
}

function SavingsGoal({
  state,
  onChange,
  onClear,
}: {
  state: PlanState['savingsGoal'];
  onChange: (next: PlanState['savingsGoal']) => void;
  onClear?: (key: PlanCalculator) => void;
}) {
  const gradient = useId();
  const result = savingsGoal(state);
  const data = result.points.map((p) => ({ label: formatPeriodLabel(p.period, state.freq), balance: p.balance }));
  return (
    <Calculator title="Savings goal" clearLabel="Clear Savings goal" onClear={() => {
      onClear?.('savingsGoal');
      onChange(emptyPlan().savingsGoal);
    }}>
      <div className="form-grid">
        <NumberField id="sg-goal" label="Goal amount" prefix="$" step="1" value={state.goal} onChange={(goal) => onChange({ ...state, goal })} />
        <NumberField id="sg-contribution" label="Contribution" prefix="$" step="1" value={state.contribution} onChange={(contribution) => onChange({ ...state, contribution })} />
        <SelectField id="sg-freq" label="Frequency" value={state.freq} options={FREQ_OPTIONS} onChange={(freq) => onChange({ ...state, freq })} />
        <NumberField id="sg-rate" label="Annual interest" prefix="%" step="0.1" max={100} value={state.rate} onChange={(rate) => onChange({ ...state, rate })} />
      </div>
      {data.length > 1 && (
        <>
          <Chart label={`Savings growth toward ${formatCurrency(state.goal)}`}>
            <AreaChart data={data} margin={{ top: 4, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--success)" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="var(--success)" stopOpacity={0.03} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} interval="preserveStartEnd" />
              <YAxis tickFormatter={formatShort} tick={AXIS} tickLine={false} axisLine={false} width={48} />
              <Tooltip {...TOOLTIP} formatter={(v) => [formatCurrency(Number(v ?? 0)), 'Balance']} />
              <ReferenceLine y={state.goal} stroke="var(--accent-bright)" strokeDasharray="4 4" label={{ value: 'Goal', fill: 'var(--accent-bright)', fontSize: 10, position: 'insideTopRight' }} />
              <Area type="monotone" dataKey="balance" stroke="var(--success)" strokeWidth={2} fill={`url(#${gradient})`} />
            </AreaChart>
          </Chart>
          <div className="stats">
            <Stat label="Time to goal" value={formatTimeToGoal(result.periods, state.freq)} tone="positive" />
            <Stat label="Total contributed" value={formatCurrency(result.contributed)} />
            {state.rate > 0 && <Stat label="Interest earned" value={formatCurrency(result.interest)} tone="positive" />}
          </div>
        </>
      )}
    </Calculator>
  );
}

function GrowthChart({ points, label, valueName, baseName }: { points: YearPoint[]; label: string; valueName: string; baseName: string }) {
  const gradient = useId();
  const data = points.map((p) => ({ year: p.year === 0 ? 'Now' : `${p.year}y`, value: p.value, baseline: p.baseline }));
  return (
    <Chart label={label}>
      <AreaChart data={data} margin={{ top: 4, right: 12, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--success)" stopOpacity={0.35} />
            <stop offset="95%" stopColor="var(--success)" stopOpacity={0.03} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis dataKey="year" tick={AXIS} tickLine={false} axisLine={false} interval="preserveStartEnd" />
        <YAxis tickFormatter={formatShort} tick={AXIS} tickLine={false} axisLine={false} width={48} />
        <Tooltip {...TOOLTIP} formatter={(v, name) => [formatCurrency(Number(v ?? 0)), name === 'value' ? valueName : baseName]} />
        <Area type="monotone" dataKey="baseline" stroke="var(--text-muted)" strokeWidth={1.5} strokeDasharray="4 4" fill="none" />
        <Area type="monotone" dataKey="value" stroke="var(--success)" strokeWidth={2} fill={`url(#${gradient})`} />
      </AreaChart>
    </Chart>
  );
}

function CompoundInterest({
  state,
  onChange,
  onClear,
}: {
  state: PlanState['compoundInterest'];
  onChange: (next: PlanState['compoundInterest']) => void;
  onClear?: (key: PlanCalculator) => void;
}) {
  const result = compoundInterest(state);
  return (
    <Calculator title="Compound interest" clearLabel="Clear Compound interest" onClear={() => {
      onClear?.('compoundInterest');
      onChange(emptyPlan().compoundInterest);
    }}>
      <div className="form-grid">
        <NumberField id="ci-principal" label="Starting amount" prefix="$" step="1" value={state.principal} onChange={(principal) => onChange({ ...state, principal })} />
        <NumberField id="ci-rate" label="Annual rate" prefix="%" step="0.1" max={100} value={state.rate} onChange={(rate) => onChange({ ...state, rate })} />
        <SelectField id="ci-freq" label="Compounding" value={state.compFreq} options={COMPOUND_OPTIONS} onChange={(compFreq) => onChange({ ...state, compFreq })} />
        <NumberField id="ci-years" label="Years" step="1" max={MAX_YEARS} value={state.years} onChange={(years) => onChange({ ...state, years: Math.floor(years) })} />
      </div>
      {result.points.length > 1 && (
        <>
          <GrowthChart points={result.points} label="Balance with interest compared with the starting amount" valueName="With interest" baseName="Starting amount" />
          <div className="stats">
            <Stat label="Final balance" value={formatCurrency(result.final)} tone="positive" />
            <Stat label="Starting amount" value={formatCurrency(result.baseline)} />
            <Stat label="Interest earned" value={formatCurrency(result.gain)} tone="positive" />
          </div>
        </>
      )}
    </Calculator>
  );
}

const TOOLTIP_BOX: CSSProperties = { ...TOOLTIP.contentStyle, padding: '6px 10px' };

interface TipRow {
  year: string;
  value: number;
  baseline: number;
  range: [number, number];
}

/** Tooltip for the Investment Return chart: main value, what-if low/high, and contributed. */
function InvestmentTooltip({ active, payload }: { active?: boolean; payload?: readonly { payload?: TipRow }[] }) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div style={TOOLTIP_BOX}>
      <div style={TOOLTIP.labelStyle}>{row.year}</div>
      <div>Value: {formatCurrency(row.value)}</div>
      <div className="muted">
        Low–High: {formatCurrency(row.range[0])} – {formatCurrency(row.range[1])}
      </div>
      <div>Contributed: {formatCurrency(row.baseline)}</div>
    </div>
  );
}

function InvestmentChart({ points, real }: { points: InvestmentPoint[]; real: boolean }) {
  const data: TipRow[] = points.map((p) => ({
    year: p.year === 0 ? 'Now' : `${p.year}y`,
    value: p.value,
    baseline: p.baseline,
    range: [p.low, p.high],
  }));
  const label = `Investment value${real ? " (inflation-adjusted)" : ''} compared with the amount contributed, with a shaded range for annual returns 2 percentage points lower and higher`;
  return (
    <Chart label={label}>
      <AreaChart data={data} margin={{ top: real ? 18 : 4, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis dataKey="year" tick={AXIS} tickLine={false} axisLine={false} interval="preserveStartEnd" />
        <YAxis
          tickFormatter={formatShort}
          tick={AXIS}
          tickLine={false}
          axisLine={false}
          width={48}
          label={
            real
              ? {
                  value: 'Inflation-adjusted',
                  position: 'top',
                  // Left-aligned with the axis edge so the longer text isn't clipped at the chart's left.
                  content: ({ viewBox }) => {
                    const box = viewBox as { x?: number; y?: number } | undefined;
                    return (
                      <text x={box?.x ?? 0} y={(box?.y ?? 0) - 8} textAnchor="start" fill="var(--text-muted)" fontSize={10}>
                        Inflation-adjusted
                      </text>
                    );
                  },
                }
              : undefined
          }
        />
        <Tooltip content={<InvestmentTooltip />} />
        <Area type="monotone" dataKey="range" stroke="none" fill="var(--success)" fillOpacity={0.14} activeDot={false} isAnimationActive={false} />
        <Area type="monotone" dataKey="baseline" stroke="var(--text-muted)" strokeWidth={1.5} strokeDasharray="4 4" fill="none" />
        <Area type="monotone" dataKey="value" stroke="var(--success)" strokeWidth={2} fill="none" />
      </AreaChart>
    </Chart>
  );
}

function InvestmentReturn({
  state,
  onChange,
  onClear,
}: {
  state: PlanState['investmentReturn'];
  onChange: (next: PlanState['investmentReturn']) => void;
  onClear?: (key: PlanCalculator) => void;
}) {
  const result = investmentReturn(state);
  return (
    <Calculator title="Investment return" clearLabel="Clear Investment return" onClear={() => {
      onClear?.('investmentReturn');
      onChange(emptyPlan().investmentReturn);
    }}>
      <div className="form-grid">
        <NumberField id="ir-initial" label="Initial investment" prefix="$" step="1" value={state.initial} onChange={(initial) => onChange({ ...state, initial })} />
        <NumberField id="ir-monthly" label="Monthly contribution" prefix="$" step="1" value={state.monthly} onChange={(monthly) => onChange({ ...state, monthly })} />
        <NumberField id="ir-rate" label="Annual return" prefix="%" step="0.1" max={100} value={state.rate} onChange={(rate) => onChange({ ...state, rate })} />
        <NumberField id="ir-years" label="Years" step="1" max={MAX_YEARS} value={state.years} onChange={(years) => onChange({ ...state, years: Math.floor(years) })} />
        <NumberField id="ir-inflation" label="Annual inflation" prefix="%" step="0.1" max={100} value={state.inflation} onChange={(inflation) => onChange({ ...state, inflation })} />
      </div>
      {result.points.length > 1 && (
        <>
          <InvestmentChart points={result.points} real={result.real} />
          <div className="stats">
            <Stat label="Future value" value={formatCurrency(result.final)} tone="positive" />
            <Stat label="Total contributed" value={formatCurrency(result.baseline)} />
            <Stat label="Total return" value={formatCurrency(result.gain)} tone={result.gain >= 0 ? 'positive' : 'negative'} />
          </div>
        </>
      )}
    </Calculator>
  );
}

export default function PlanView({
  plan,
  onChange,
  onClear,
}: {
  plan: PlanState;
  onChange: (plan: PlanState) => void;
  /** Called when a calculator's clear button is tapped, before it is cleared, so the app can offer Undo. */
  onClear?: (key: PlanCalculator) => void;
}) {
  return (
    <section className="view" aria-labelledby="plan-title">
      <ViewHead id="plan-title" title="Plan" />
      <p className="muted small">These calculators work on their own. They don't change your budget.</p>
      <SavingsGoal state={plan.savingsGoal} onChange={(savingsGoal) => onChange({ ...plan, savingsGoal })} onClear={onClear} />
      <CompoundInterest state={plan.compoundInterest} onChange={(compoundInterest) => onChange({ ...plan, compoundInterest })} onClear={onClear} />
      <InvestmentReturn state={plan.investmentReturn} onChange={(investmentReturn) => onChange({ ...plan, investmentReturn })} onClear={onClear} />
    </section>
  );
}
