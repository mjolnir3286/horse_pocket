import {
  COMPOUNDING,
  PAY_PERIODS,
  compoundInterest,
  discountSale,
  isCompounding,
  isContributionFreq,
  isPayPeriod,
  isPriceMode,
  isTermUnit,
  loanPayoff,
  markupMargin,
  money,
  monthsText,
  payRates,
  pct,
  tipTaxSplit,
  type PayPeriod,
} from '../../lib/finance';
import type { CalculatorProps } from '../types';
import { Chips, CopyButton, SelectField, TextField } from '../ui';
import { MoneyRow, OutPrimary, OutRow, Status } from './financeShared';
import { setInputs } from './shared';

const TIPS = ['15', '18', '20', '25'] as const;

/** Subtotal, tax, tip and split: tax and tip amounts, total, and each person's share. */
export function TipCalculator({ data, update, award, showToast }: CalculatorProps) {
  const v = data.inputs.tip ?? {};
  const result = tipTaxSplit(v);
  const set = (patch: Record<string, string>) => {
    setInputs(update, 'tip', patch);
    if (tipTaxSplit({ ...v, ...patch })?.ok) award('first-calc');
  };
  const tip = (v.tip ?? '').trim();
  return (
    <>
      <div className="card form-grid">
        <TextField label="Subtotal" unit="$" numeric value={v.subtotal ?? ''} onChange={(x) => set({ subtotal: x })} maxLength={16} />
        <TextField label="Tax" unit="%" numeric value={v.tax ?? ''} onChange={(x) => set({ tax: x })} maxLength={8} />
        <TextField label="Tip" unit="%" numeric value={v.tip ?? ''} onChange={(x) => set({ tip: x })} maxLength={8} />
        <TextField label="Split between" unit="people" numeric value={v.split ?? ''} placeholder="1" onChange={(x) => set({ split: x })} maxLength={6} />
      </div>
      <Chips label="Tip presets" items={TIPS.map((t) => ({ id: t, label: `${t}%` }))} active={TIPS.find((t) => t === tip) ?? null} onPick={(t) => set({ tip: t })} wrap />
      <div className="results" aria-live="polite">
        <Status result={result} prompt="Enter the subtotal." />
        {result?.ok && (
          <div className="card out-card">
            <OutPrimary label={result.value.split > 1 ? 'Each person pays' : 'Total'} value={money(result.value.split > 1 ? result.value.perPerson : result.value.total)} showToast={showToast} />
            <MoneyRow label="Tax" value={result.value.tax} showToast={showToast} />
            <MoneyRow label="Tip" value={result.value.tip} showToast={showToast} />
            <MoneyRow label="Total" value={result.value.total} showToast={showToast} />
            {result.value.split > 1 && <MoneyRow label={`Each of ${result.value.split}`} value={result.value.perPerson} showToast={showToast} />}
            <p className="muted small">Tip is figured on the pre-tax subtotal.</p>
          </div>
        )}
      </div>
    </>
  );
}

const PRICE_MODES = [
  { id: 'discount', label: 'Discount / Sale' },
  { id: 'markup', label: 'Markup & Margin' },
] as const;

const TARGET_KINDS = [
  { value: 'markup', label: 'Markup %' },
  { value: 'margin', label: 'Margin %' },
];

/** Discount and sale price with tax, or profit, markup and margin from cost and price. */
export function DiscountCalculator({ data, update, award, showToast }: CalculatorProps) {
  const v = data.inputs.discount ?? {};
  const mode = isPriceMode(v.mode) ? v.mode : 'discount';
  const discount = discountSale(v);
  const markup = markupMargin(v);
  const set = (patch: Record<string, string>) => {
    setInputs(update, 'discount', patch);
    const next = { ...v, ...patch };
    if ((mode === 'discount' ? discountSale(next) : markupMargin(next))?.ok) award('first-calc');
  };
  const pctOrDash = (n: number | null) => (n === null ? '—' : pct(n));
  return (
    <>
      <Chips label="Discount or markup" items={PRICE_MODES} active={mode} onPick={(id) => setInputs(update, 'discount', { mode: id })} />
      {mode === 'discount' ? (
        <>
          <div className="card form-grid">
            <TextField label="Original price" unit="$" numeric value={v.original ?? ''} onChange={(x) => set({ original: x })} maxLength={16} />
            <TextField label="Discount" unit="%" numeric value={v.discount ?? ''} onChange={(x) => set({ discount: x })} maxLength={8} />
            <TextField label="Sales tax" unit="%" numeric placeholder="0" value={v.saleTax ?? ''} onChange={(x) => set({ saleTax: x })} maxLength={8} />
          </div>
          <div className="results" aria-live="polite">
            <Status result={discount} prompt="Enter the original price." />
            {discount?.ok && (
              <div className="card out-card">
                <OutPrimary label="Final price" value={money(discount.value.final)} showToast={showToast} />
                <MoneyRow label="You save" value={discount.value.savings} showToast={showToast} />
                <MoneyRow label="Sale price" value={discount.value.sale} showToast={showToast} />
                <MoneyRow label="Sales tax" value={discount.value.tax} showToast={showToast} />
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="card form-grid">
            <TextField label="Cost" unit="$" numeric value={v.cost ?? ''} onChange={(x) => set({ cost: x })} maxLength={16} />
            <TextField label="Selling price" unit="$" numeric value={v.price ?? ''} onChange={(x) => set({ price: x })} maxLength={16} />
            <TextField label="Or target" unit="%" numeric value={v.target ?? ''} onChange={(x) => set({ target: x })} maxLength={8} />
            <SelectField label="Target is" value={v.targetKind === 'margin' ? 'margin' : 'markup'} options={TARGET_KINDS} onChange={(x) => set({ targetKind: x })} />
          </div>
          <div className="results" aria-live="polite">
            <Status result={markup} prompt="Enter the cost and a selling price, or the cost and a target markup or margin." />
            {markup?.ok && (
              <div className="card out-card">
                {markup.value.solved === 'price' ? (
                  <OutPrimary label="Selling price" value={money(markup.value.price)} showToast={showToast} />
                ) : (
                  <OutPrimary label="Profit" value={money(markup.value.profit)} showToast={showToast} />
                )}
                {markup.value.solved === 'price' && <MoneyRow label="Profit" value={markup.value.profit} showToast={showToast} />}
                <OutRow label="Gross margin" value={pctOrDash(markup.value.margin)} showToast={showToast} />
                <OutRow label="Markup" value={pctOrDash(markup.value.markup)} showToast={showToast} />
                {(v.price ?? '').trim() && (v.target ?? '').trim() && <p className="muted small">Using the selling price. Clear it to use the target.</p>}
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}

/** Any pay rate converted to hourly, daily, weekly, biweekly, semi-monthly, monthly and annual. */
export function PayCalculator({ data, update, award, showToast }: CalculatorProps) {
  const v = data.inputs.pay ?? {};
  const from: PayPeriod = isPayPeriod(v.from) ? v.from : 'hourly';
  const result = payRates(v);
  const set = (patch: Record<string, string>) => {
    setInputs(update, 'pay', patch);
    if (payRates({ ...v, ...patch })?.ok) award('first-calc');
  };
  return (
    <>
      <div className="card form-grid pay-basis">
        <TextField label="Hours per week" numeric placeholder="40" value={v.hoursWeek ?? ''} onChange={(x) => set({ hoursWeek: x })} maxLength={6} />
        <TextField label="Weeks per year" numeric placeholder="52" value={v.weeksYear ?? ''} onChange={(x) => set({ weeksYear: x })} maxLength={6} />
      </div>
      <div className="card base-fields">
        {PAY_PERIODS.map((p) => {
          const isSource = p.id === from;
          const value = isSource || !result?.ok ? (isSource ? (v[from] ?? '') : '') : money(result.value.rates[p.id]).slice(1);
          return (
            <div key={p.id} className={`base-row${isSource ? '' : ' is-derived'}`}>
              <div className="hp-field">
                <label className="hp-field-label" htmlFor={`pay-${p.id}`}>
                  {p.label} ($)
                </label>
                <input
                  id={`pay-${p.id}`}
                  className="hp-input"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  maxLength={20}
                  value={value}
                  onChange={(e) => set({ from: p.id, [p.id]: e.target.value })}
                />
              </div>
              <CopyButton text={result?.ok ? money(result.value.rates[p.id]) : ''} showToast={showToast} label={`Copy ${p.label.toLowerCase()} pay`} />
            </div>
          );
        })}
      </div>
      <div className="results" aria-live="polite">
        <Status result={result} prompt="Enter a pay rate in any row." />
        {result?.ok && (
          <p className="muted small">
            Based on {result.value.basis.hoursWeek} hours a week, {result.value.basis.weeksYear} weeks a year, and a 5-day week. Biweekly is 26 pays a year, semi-monthly 24.
          </p>
        )}
      </div>
    </>
  );
}

const TERM_UNITS = [
  { id: 'years', label: 'Years' },
  { id: 'months', label: 'Months' },
] as const;

/** Monthly payment, total interest and payoff time for a fixed-rate loan, with an optional extra payment. */
export function LoanCalculator({ data, update, award, showToast }: CalculatorProps) {
  const v = data.inputs.loan ?? {};
  const unit = isTermUnit(v.termUnit) ? v.termUnit : 'years';
  const result = loanPayoff(v);
  const set = (patch: Record<string, string>) => {
    setInputs(update, 'loan', patch);
    if (loanPayoff({ ...v, ...patch })?.ok) award('first-calc');
  };
  return (
    <>
      <div className="card form-grid">
        <TextField label="Loan amount" unit="$" numeric value={v.principal ?? ''} onChange={(x) => set({ principal: x })} maxLength={16} />
        <TextField label="APR" unit="%" numeric placeholder="0" value={v.apr ?? ''} onChange={(x) => set({ apr: x })} maxLength={8} />
        <TextField label="Term" unit={unit} numeric value={v.term ?? ''} onChange={(x) => set({ term: x })} maxLength={8} />
        <TextField label="Extra monthly" unit="$" numeric placeholder="0" value={v.extra ?? ''} onChange={(x) => set({ extra: x })} maxLength={16} />
      </div>
      <Chips label="Term unit" items={TERM_UNITS} active={unit} onPick={(id) => setInputs(update, 'loan', { termUnit: id })} />
      <div className="results" aria-live="polite">
        <Status result={result} prompt="Enter the loan amount and term." />
        {result?.ok && (
          <>
            <div className="card out-card">
              <OutPrimary label="Monthly payment" value={money(result.value.payment)} showToast={showToast} />
              <MoneyRow label="Total interest" value={result.value.totalInterest} showToast={showToast} />
              <MoneyRow label="Total paid" value={result.value.totalPaid} showToast={showToast} />
              <OutRow label="Term" value={monthsText(result.value.months)} showToast={showToast} />
            </div>
            {result.value.extra > 0 && (
              <div className="card out-card">
                <h3 className="card-title">With {money(result.value.extra)} extra a month</h3>
                <OutRow label="Monthly payment" value={money(result.value.payment + result.value.extra)} showToast={showToast} />
                <OutRow label="Paid off in" value={monthsText(result.value.payoffMonths)} showToast={showToast} />
                <MoneyRow label="Total interest" value={result.value.payoffInterest} showToast={showToast} />
                <MoneyRow label="Total paid" value={result.value.payoffPaid} showToast={showToast} />
                <OutRow label="Time saved" value={monthsText(result.value.months - result.value.payoffMonths)} showToast={showToast} />
                <MoneyRow label="Interest saved" value={result.value.interestSaved} showToast={showToast} />
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}

const CONTRIB_FREQS = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'annual', label: 'Yearly' },
];

/** Future balance, contributions, interest earned and APY with optional regular contributions. */
export function CompoundCalculator({ data, update, award, showToast }: CalculatorProps) {
  const v = data.inputs.compound ?? {};
  const comp = isCompounding(v.compounding) ? v.compounding : 'monthly';
  const freq = isContributionFreq(v.contribFreq) ? v.contribFreq : 'monthly';
  const result = compoundInterest(v);
  const set = (patch: Record<string, string>) => {
    setInputs(update, 'compound', patch);
    if (compoundInterest({ ...v, ...patch })?.ok) award('first-calc');
  };
  return (
    <>
      <div className="card form-grid">
        <TextField label="Starting amount" unit="$" numeric placeholder="0" value={v.principal ?? ''} onChange={(x) => set({ principal: x })} maxLength={16} />
        <TextField label="Contribution" unit="$" numeric placeholder="0" value={v.contribution ?? ''} onChange={(x) => set({ contribution: x })} maxLength={16} />
        <SelectField label="Contribution every" value={freq} options={CONTRIB_FREQS} onChange={(x) => set({ contribFreq: x })} />
        <TextField label="Annual rate" unit="%" numeric placeholder="0" value={v.rate ?? ''} onChange={(x) => set({ rate: x })} maxLength={8} />
        <SelectField label="Compounded" value={comp} options={COMPOUNDING.map((c) => ({ value: c.id, label: c.label }))} onChange={(x) => set({ compounding: x })} />
        <TextField label="Years" numeric value={v.years ?? ''} onChange={(x) => set({ years: x })} maxLength={8} />
      </div>
      <div className="results" aria-live="polite">
        <Status result={result} prompt="Enter a starting amount or contribution, and the years." />
        {result?.ok && (
          <div className="card out-card">
            <OutPrimary label="Final balance" value={money(result.value.balance)} showToast={showToast} />
            <MoneyRow label="Total contributed" value={result.value.contributed} showToast={showToast} />
            <MoneyRow label="Interest earned" value={result.value.interest} showToast={showToast} />
            <OutRow label="Effective APY" value={pct(result.value.apy, 3)} showToast={showToast} />
            <p className="muted small">Contributions are added at the end of each {freq === 'monthly' ? 'month' : 'year'}. Total contributed includes the starting amount.</p>
          </div>
        )}
      </div>
    </>
  );
}
