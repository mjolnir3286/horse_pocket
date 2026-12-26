import { LINK_RATES, TRAVEL_BENCHMARKS, TRAVEL_UNITS, bitRate, byteRate, speedIn } from '../../lib/speed';

const travel = (id: string) => TRAVEL_UNITS.find((u) => u.value === id)!;

/** Travel speed benchmarks and common link and interface rates in bits and bytes per second. */
export function SpeedReference() {
  return (
    <>
      <h3 className="ref-heading">Travel Speed Benchmarks</h3>
      <div className="table-scroll">
        <table className="ref-table">
          <thead>
            <tr>
              <th>What</th>
              <th>mph</th>
              <th>km/h</th>
              <th>m/s</th>
            </tr>
          </thead>
          <tbody>
            {TRAVEL_BENCHMARKS.map((b) => (
              <tr key={b.name}>
                <th scope="row">{b.name}</th>
                <td>{speedIn(b.ms, travel('mph'), 4)}</td>
                <td>{speedIn(b.ms, travel('kmh'), 4)}</td>
                <td>{speedIn(b.ms, travel('ms'), 4)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">Approximate typical speeds. Mach 1 is the sea-level standard, 340.29 m/s.</p>

      <h3 className="ref-heading">Link and Interface Rates</h3>
      <div className="table-scroll">
        <table className="ref-table">
          <thead>
            <tr>
              <th>Link</th>
              <th>Bits/s</th>
              <th>Bytes/s</th>
            </tr>
          </thead>
          <tbody>
            {LINK_RATES.map((l) => (
              <tr key={l.name}>
                <th scope="row">{l.name}</th>
                <td>{bitRate(l.bps)}</td>
                <td>{byteRate(l.bps)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">Peak rates before overhead. Real transfers are slower. Bytes are decimal, so 8 bits = 1 byte and 1 Gbps = 125 MB/s.</p>
    </>
  );
}
