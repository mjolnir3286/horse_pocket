import { ALUMINUM_PAIRINGS, GASES, RODS, TUNGSTENS, TUNGSTEN_SIZES } from '../../lib/welding';

export function WeldRodsChart() {
  return (
    <div className="table-scroll">
      <table className="ref-table weld-table">
        <thead>
          <tr>
            <th>AWS class</th>
            <th>Typical use</th>
            <th>Positions</th>
            <th>Polarity</th>
          </tr>
        </thead>
        <tbody>
          {RODS.map((r) => (
            <tr key={r.aws}>
              <th scope="row">{r.aws}</th>
              <td>{r.use}</td>
              <td>{r.positions}</td>
              <td>{r.polarity}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function WeldGasesChart() {
  return (
    <div className="table-scroll">
      <table className="ref-table weld-table">
        <thead>
          <tr>
            <th>Metal</th>
            <th>Process</th>
            <th>Gas</th>
          </tr>
        </thead>
        <tbody>
          {GASES.map((r) => (
            <tr key={r.metal + r.process}>
              <th scope="row">{r.metal}</th>
              <td>{r.process}</td>
              <td>{r.gas}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function WeldAluminumChart() {
  return (
    <div className="table-scroll">
      <table className="ref-table weld-table">
        <thead>
          <tr>
            <th>Alloy</th>
            <th>Filler</th>
            <th>Alternative</th>
          </tr>
        </thead>
        <tbody>
          {ALUMINUM_PAIRINGS.map((r) => (
            <tr key={r.alloy}>
              <th scope="row">{r.alloy}</th>
              <td>{r.filler}</td>
              <td>{r.alternative}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function WeldTungstenChart() {
  return (
    <>
      <div className="table-scroll">
        <table className="ref-table weld-table">
          <thead>
            <tr>
              <th>AWS</th>
              <th>Type</th>
              <th>Color</th>
              <th>Current</th>
            </tr>
          </thead>
          <tbody>
            {TUNGSTENS.map((r) => (
              <tr key={r.aws}>
                <th scope="row">{r.aws}</th>
                <td>{r.type}</td>
                <td>{r.color}</td>
                <td>{r.current}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">Common sizes: {TUNGSTEN_SIZES.join(', ')}.</p>
    </>
  );
}
