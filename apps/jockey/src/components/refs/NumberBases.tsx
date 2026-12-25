import { LIMIT_ROWS, LOOKUP_ROWS, POWER_ROWS } from '../../lib/bases';

/** Dec / Bin / Hex / Oct lookup, powers of 2 and bit weights, and word size limits. */
export function NumberBases() {
  return (
    <>
      <h3 className="ref-heading">0 to 31 in Each Base</h3>
      <div className="table-scroll">
        <table className="ref-table">
          <thead>
            <tr>
              <th>Dec</th>
              <th>Bin</th>
              <th>Hex</th>
              <th>Oct</th>
            </tr>
          </thead>
          <tbody>
            {LOOKUP_ROWS.map((r) => (
              <tr key={r.dec}>
                <th scope="row">{r.dec}</th>
                <td className="mono">{r.bin}</td>
                <td className="mono">{r.hex}</td>
                <td className="mono">{r.oct}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">0 to 15 is one nibble, one hexadecimal digit. Each binary digit is one bit.</p>

      <h3 className="ref-heading">Powers of 2 and Bit Weights</h3>
      <div className="table-scroll">
        <table className="ref-table">
          <thead>
            <tr>
              <th>Power</th>
              <th>Decimal</th>
              <th>Hex</th>
              <th>Note</th>
            </tr>
          </thead>
          <tbody>
            {POWER_ROWS.map((r) => (
              <tr key={r.power}>
                <th scope="row">2^{r.power}</th>
                <td>{r.value}</td>
                <td className="mono">{r.hex}</td>
                <td>{r.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">Bit n of a binary number is worth 2^n, counting from bit 0 on the right.</p>

      <h3 className="ref-heading">Word Size Limits</h3>
      <div className="table-scroll">
        <table className="ref-table">
          <thead>
            <tr>
              <th>Limit</th>
              <th>Decimal</th>
              <th>Hex</th>
            </tr>
          </thead>
          <tbody>
            {LIMIT_ROWS.map((r) => (
              <tr key={r.name}>
                <th scope="row">{r.name}</th>
                <td>{r.dec}</td>
                <td className="mono">{r.hex}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">Signed values use two&apos;s complement, so the most negative value is one past the signed max.</p>
    </>
  );
}
