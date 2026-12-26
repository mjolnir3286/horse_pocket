import {
  APY_RATES,
  COMPOUNDING,
  FINANCE_FORMULAS,
  MARKUP_ROWS,
  PAY_PERIOD_ROWS,
  RULE_OF_72_RATES,
  doublingYears,
  effectiveApy,
  marginFromMarkup,
  pct,
} from '../../lib/finance';

const COMPOUNDS = COMPOUNDING.filter((c) => c.id !== 'annually');

/** Rule of 72, APR vs APY, markup vs margin, pay periods and key money formulas. */
export function FinanceReference() {
  return (
    <>
      <h3 className="ref-heading">Rule of 72</h3>
      <table className="ref-table">
        <thead>
          <tr>
            <th>Rate</th>
            <th>Years to double (72 ÷ rate)</th>
            <th>Exact</th>
          </tr>
        </thead>
        <tbody>
          {RULE_OF_72_RATES.map((r) => {
            const d = doublingYears(r);
            return (
              <tr key={r}>
                <th scope="row">{r}%</th>
                <td>{d.rule.toFixed(1)}</td>
                <td>{d.exact.toFixed(1)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="muted small">Compounded yearly. The rule is closest around 8%.</p>

      <h3 className="ref-heading">APR vs Effective APY</h3>
      <div className="table-scroll">
        <table className="ref-table">
          <thead>
            <tr>
              <th>APR</th>
              {COMPOUNDS.map((c) => (
                <th key={c.id}>{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {APY_RATES.map((r) => (
              <tr key={r}>
                <th scope="row">{r}%</th>
                {COMPOUNDS.map((c) => (
                  <td key={c.id}>{pct(effectiveApy(r, c.perYear), 3)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">APY is the yearly yield after compounding. Compounded yearly, APY equals APR.</p>

      <h3 className="ref-heading">Markup vs Gross Margin</h3>
      <table className="ref-table">
        <thead>
          <tr>
            <th>Markup</th>
            <th>Gross margin</th>
          </tr>
        </thead>
        <tbody>
          {MARKUP_ROWS.map((m) => (
            <tr key={m}>
              <th scope="row">{pct(m, 1)}</th>
              <td>{pct(marginFromMarkup(m), 1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">Markup is profit over cost. Margin is profit over selling price.</p>

      <h3 className="ref-heading">Pay Periods</h3>
      <table className="ref-table">
        <thead>
          <tr>
            <th>Period</th>
            <th>Per year</th>
            <th>Note</th>
          </tr>
        </thead>
        <tbody>
          {PAY_PERIOD_ROWS.map((p) => (
            <tr key={p.name}>
              <th scope="row">{p.name}</th>
              <td>{p.perYear}</td>
              <td>{p.note}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3 className="ref-heading">Key Formulas</h3>
      {FINANCE_FORMULAS.map((f) => (
        <div key={f.name} className="out-row is-wide formula-rule">
          <span className="out-label">{f.name}</span>
          <span className="out-value">{f.formula}</span>
        </div>
      ))}
      <p className="muted small">P principal, r yearly rate as a decimal, n compounds a year, t years, i rate per period, k periods, C contribution, M payment.</p>
    </>
  );
}
