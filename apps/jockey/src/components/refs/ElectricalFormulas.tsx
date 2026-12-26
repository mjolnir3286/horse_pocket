import { OHM_FORMULAS, QUANTITY_INFO } from '../../lib/ohms';

const SERIES_PARALLEL: readonly [string, string, string][] = [
  ['Resistors in series', 'R = R1 + R2 + R3 + …', 'Adds up'],
  ['Resistors in parallel', '1/R = 1/R1 + 1/R2 + …', 'Two: R = R1 × R2 / (R1 + R2)'],
  ['Capacitors in series', '1/C = 1/C1 + 1/C2 + …', 'Two: C = C1 × C2 / (C1 + C2)'],
  ['Capacitors in parallel', 'C = C1 + C2 + C3 + …', 'Adds up'],
];

const VOLTAGES: readonly [string, string][] = [
  ['USB power', '5 V DC'],
  ['USB-C PD', '5 to 20 V DC'],
  ['AA / AAA cell', '1.5 V DC'],
  ['Li-ion cell', '3.7 V DC nominal'],
  ['Car battery', '12 V DC'],
  ['Truck / large vehicle', '24 V DC'],
  ['PoE', '44 to 57 V DC'],
  ['US household outlet', '120 V AC, 60 Hz'],
  ['US dryer, range, EV charger', '240 V AC split-phase'],
  ['US commercial three-phase', '208 V or 480 V AC'],
];

const BREAKERS: readonly [string, string, string][] = [
  ['15 A', '14 AWG', 'Lights, general outlets'],
  ['20 A', '12 AWG', 'Kitchen, bathroom, laundry'],
  ['30 A', '10 AWG', 'Dryer, small AC'],
  ['40 A', '8 AWG', 'Range, large AC'],
  ['50 A', '6 AWG', 'Range, EV charger'],
  ['60 A', '6 AWG', 'Subpanel feed'],
  ['100 A', '3 AWG', 'Small service panel'],
];

/** Ohm's Law and Power formulas, series and parallel rules, and common voltages and breaker sizes. */
export function ElectricalFormulas() {
  return (
    <>
      <h3 className="ref-heading">Ohm&apos;s Law and Power</h3>
      <div className="formula-grid">
        {OHM_FORMULAS.map((g) => (
          <div key={g.q} className="card">
            <h4 className="card-title">
              {QUANTITY_INFO[g.q].name} ({QUANTITY_INFO[g.q].symbol})
            </h4>
            {g.formulas.map((f) => (
              <div key={f} className="formula">
                {f}
              </div>
            ))}
          </div>
        ))}
      </div>
      <p className="muted small">V in volts, I in amps, R in ohms, P in watts.</p>

      <h3 className="ref-heading">Series and Parallel</h3>
      {SERIES_PARALLEL.map(([name, rule, note]) => (
        <div key={name} className="out-row is-wide formula-rule">
          <span className="out-label">{name}</span>
          <span className="out-value">
            {rule}
            <span className="muted small"> · {note}</span>
          </span>
        </div>
      ))}
      <p className="muted small">Parallel resistance is always less than the smallest resistor. Series capacitance is always less than the smallest capacitor.</p>

      <h3 className="ref-heading">Common Voltages</h3>
      <table className="ref-table">
        <tbody>
          {VOLTAGES.map(([name, v]) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3 className="ref-heading">US Breakers and Copper Wire</h3>
      <div className="table-scroll">
        <table className="ref-table">
          <thead>
            <tr>
              <th>Breaker</th>
              <th>Minimum wire</th>
              <th>Typical use</th>
            </tr>
          </thead>
          <tbody>
            {BREAKERS.map(([a, wire, use]) => (
              <tr key={a}>
                <th scope="row">{a}</th>
                <td>{wire}</td>
                <td>{use}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">Typical copper sizes for common breakers. Long runs, heat and bundled cables can need larger wire. Not a substitute for the electrical code.</p>
    </>
  );
}
