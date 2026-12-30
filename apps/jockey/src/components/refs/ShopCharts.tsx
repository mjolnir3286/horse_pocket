import { FRACTIONS, METRIC_TAPS, METRIC_TORQUE, SAE_TORQUE, SAE_UNF_TORQUE, UNC_TAPS, UNF_TAPS, type TapRow } from '../../lib/shop';

export function FractionsChart() {
  return (
    <>
      <div className="table-scroll">
        <table className="ref-table">
          <thead>
            <tr>
              <th>Fraction</th>
              <th>Decimal (in)</th>
              <th>mm</th>
            </tr>
          </thead>
          <tbody>
            {FRACTIONS.map((f) => (
              <tr key={f.fraction}>
                <th scope="row">{f.fraction}</th>
                <td>{f.decimal}</td>
                <td>{f.mm}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">1 inch = 25.4 mm exactly.</p>
    </>
  );
}

function TapTable({ title, rows }: { title: string; rows: readonly TapRow[] }) {
  return (
    <>
      <h3 className="ref-heading">{title}</h3>
      <div className="table-scroll">
        <table className="ref-table">
          <thead>
            <tr>
              <th>Thread</th>
              <th>Tap drill</th>
              <th>Clearance drill</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.thread}>
                <th scope="row">{r.thread}</th>
                <td>{r.tap}</td>
                <td>{r.clearance}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function DrillTapChart() {
  return (
    <>
      <TapTable title="UNC coarse" rows={UNC_TAPS} />
      <TapTable title="UNF fine" rows={UNF_TAPS} />
      <TapTable title="Metric coarse" rows={METRIC_TAPS} />
      <p className="muted small">Tap drills give about 75% thread. Clearance drills are normal fit. A dash means no standard clearance size is listed.</p>
    </>
  );
}

function TorqueTable({ title, a, b, rows }: { title: string; a: string; b: string; rows: readonly { size: string; a: string; b: string }[] }) {
  return (
    <>
      <h3 className="ref-heading">{title}</h3>
      <div className="table-scroll">
        <table className="ref-table">
          <thead>
            <tr>
              <th>Size</th>
              <th>{a}</th>
              <th>{b}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.size}>
                <th scope="row">{r.size}</th>
                <td>{r.a}</td>
                <td>{r.b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function BoltTorqueChart() {
  return (
    <>
      <h3 className="ref-heading">SAE, dry (ft-lb)</h3>
      <div className="table-scroll">
        <table className="ref-table torque-sae">
          <thead>
            <tr>
              <th rowSpan={2}>Size</th>
              <th colSpan={2}>UNC</th>
              <th colSpan={2}>UNF</th>
            </tr>
            <tr>
              <th>Grade 5</th>
              <th>Grade 8</th>
              <th>Grade 5</th>
              <th>Grade 8</th>
            </tr>
          </thead>
          <tbody>
            {SAE_TORQUE.map((r, i) => (
              <tr key={r.size}>
                <th scope="row">
                  {r.size.split('-')[0]}
                  <small>
                    {r.size.split('-')[1]} / {SAE_UNF_TORQUE[i].size.split('-')[1]} TPI
                  </small>
                </th>
                <td>{r.a}</td>
                <td>{r.b}</td>
                <td>{SAE_UNF_TORQUE[i].a}</td>
                <td>{SAE_UNF_TORQUE[i].b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <TorqueTable title="Metric, dry (N·m)" a="8.8" b="10.9" rows={METRIC_TORQUE} />
      <p className="muted small">Torque varies with lubrication and plating.</p>
    </>
  );
}
