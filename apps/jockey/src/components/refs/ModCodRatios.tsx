import { fix } from '../../lib/format';
import { MODCODS, bandwidthHz, ebn0OffsetDb, symbolFactor } from '../../lib/modcod';

/** A multiplier of TDR as a whole number or fraction, like "1", "1/2" or "4/3". */
function times(f: number): string {
  const known: [number, string][] = [
    [0.5, '1/2'],
    [2 / 3, '2/3'],
    [1, '1'],
    [4 / 3, '4/3'],
    [2, '2'],
    [8 / 3, '8/3'],
    [4, '4'],
  ];
  const text = known.find(([n]) => Math.abs(n - f) < 1e-9)?.[1] ?? fix(f, 3);
  return text === '1' ? 'TDR' : `${text} × TDR`;
}

/** "+ 0 dB", "+ 3.01 dB" or "− 3.01 dB", to follow "Eb/N0 = C/N". */
const offset = (n: number) => (Math.abs(n) < 0.005 ? '+ 0 dB' : `${n > 0 ? '+' : '−'} ${fix(Math.abs(n))} dB`);

const BPSK = MODCODS.filter((m) => m.phases === 2);
const QPSK = MODCODS.filter((m) => m.phases === 4);
const RATES = ['Uncoded', '1/2 Rate', '3/4 Rate'];

const EQUATIONS: readonly [string, string][] = [
  ['Symbol rate', 'ICSR = (2 / Ø) × (1 / Rc) × TDR'],
  ['Bandwidth', 'Bandwidth = 2 × ICSR'],
  ['C/N from (C+N)/N', 'C/N = 10 × log10(10^(((C+N)/N) / 10) − 1)'],
  ['(C+N)/N from C/N', '(C+N)/N = 10 × log10(10^(C/N / 10) + 1)'],
  ['C/N from Eb/N0', 'C/N = Eb/N0 − 10 × log10(ICSR / TDR)'],
  ['Eb/N0 from C/N', 'Eb/N0 = C/N + 10 × log10((2 / Ø) × (1 / Rc))'],
  ['C/kT from Eb/N0', 'C/kT = Eb/N0 + 10 × log10(TDR)'],
  ['C/kT from C/N', 'C/kT = C/N + 10 × log10(ICSR)'],
  ['C/kT from C/N', 'C/kT = C/N + 10 × log10(3 dB Bandwidth)'],
];

const LEGEND: readonly [string, string][] = [
  ['Ø', 'Number of phases (BPSK = 2, QPSK/OQPSK = 4)'],
  ['Rc', 'Coded rate (uncoded = 1, 1/2 = 0.5, 3/4 = 0.75)'],
  ['ICSR', 'Channel symbol rate in pps'],
  ['TDR', 'Total data rate in bps'],
];

export function ModCodRatios() {
  return (
    <>
      <h3 className="ref-heading">Data Rate Conversion Chart</h3>
      <div className="table-scroll">
        <table className="ref-table">
          <thead>
            <tr>
              <th>MOD/COD</th>
              <th>Symbol rate (ICSR)</th>
              <th>Bandwidth</th>
            </tr>
          </thead>
          <tbody>
            {MODCODS.map((m) => (
              <tr key={m.id}>
                <th scope="row">{m.label}</th>
                <td>{times(symbolFactor(m))}</td>
                <td>{times(bandwidthHz(symbolFactor(m)))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">Bandwidth is always double the symbol rate. The 3 dB bandwidth equals the channel symbol rate (ICSR).</p>

      <h3 className="ref-heading">C/N and Eb/N0 Relationship</h3>
      <div className="table-scroll">
        <table className="ref-table">
          <thead>
            <tr>
              <th>Coding</th>
              <th>BPSK Eb/N0</th>
              <th>QPSK/OQPSK Eb/N0</th>
            </tr>
          </thead>
          <tbody>
            {RATES.map((rate, i) => (
              <tr key={rate}>
                <th scope="row">{rate}</th>
                <td>C/N {offset(ebn0OffsetDb(BPSK[i]))}</td>
                <td>C/N {offset(ebn0OffsetDb(QPSK[i]))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3 className="ref-heading">C/N, Eb/N0 and C/kT Equations</h3>
      <div className="card out-card">
        {EQUATIONS.map(([label, eq]) => (
          <div key={eq} className="out-row is-wide">
            <span className="out-label">{label}</span>
            <span className="out-value">{eq}</span>
          </div>
        ))}
      </div>
      <p className="muted small">C/N from (C+N)/N only works when (C+N)/N is above 0 dB. Rates in the C/kT equations are in bps, pps and Hz.</p>

      <h3 className="ref-heading">Legend</h3>
      <table className="ref-table">
        <tbody>
          {LEGEND.map(([sym, meaning]) => (
            <tr key={sym}>
              <th scope="row">{sym}</th>
              <td>{meaning}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
