import { useState } from 'react';
import { fix, fmt, si } from '../../lib/format';
import { dbToPowerRatio, dbToVoltageRatio, dbmToWatts, mismatch } from '../../lib/rf';
import { COAX, WAVEGUIDES } from '../../lib/tables';
import { Row } from '../ui';

const DBM_STEPS = [-30, -20, -10, 0, 10, 20, 30, 40, 50, 60];
const RATIOS = [-20, -10, -6, -3, 0, 1, 3, 6, 10, 20, 30];

export function DbChart() {
  const [dbm, setDbm] = useState(30);
  const watts = dbmToWatts(dbm);
  return (
    <>
      <div className="card readout pinned" aria-live="polite">
        <div className="readout-top">
          <strong className="out-big">{dbm} dBm</strong>
          <span className="readout-wave">{si(watts, 'W', 4)}</span>
        </div>
        <p className="readout-sub">
          {dbm - 30} dBW · {fmt(watts * 1000, 4)} mW · {si(Math.sqrt(watts * 50), 'V', 3)} RMS into 50 Ω
        </p>
      </div>
      <input type="range" className="scrub" aria-label="Power in dBm" min={-30} max={60} step={1} value={dbm} onChange={(e) => setDbm(Number(e.target.value))} />
      <table className="ref-table">
        <thead>
          <tr>
            <th>dBm</th>
            <th>dBW</th>
            <th>Power</th>
          </tr>
        </thead>
        <tbody>
          {DBM_STEPS.map((d) => (
            <tr key={d} className={d === dbm ? 'is-on' : undefined} onClick={() => setDbm(d)}>
              <td>
                <button type="button" className="row-btn">
                  {d}
                </button>
              </td>
              <td>{d - 30}</td>
              <td>{si(dbmToWatts(d), 'W', 3)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <table className="ref-table">
        <thead>
          <tr>
            <th>Gain or loss</th>
            <th>Power</th>
            <th>Voltage</th>
          </tr>
        </thead>
        <tbody>
          {RATIOS.map((d) => (
            <tr key={d}>
              <td>{d > 0 ? `+${d}` : d} dB</td>
              <td>× {fmt(dbToPowerRatio(d), 3)}</td>
              <td>× {fmt(dbToVoltageRatio(d), 3)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

const VSWR_ROWS = [1, 1.1, 1.2, 1.5, 2, 3, 5, 10];

export function VswrChart() {
  const [vswr, setVswr] = useState(1.5);
  const m = mismatch(vswr);
  return (
    <>
      <div className="card readout pinned" aria-live="polite">
        <div className="readout-top">
          <strong className="out-big">{vswr.toFixed(1)}:1</strong>
          <span className="readout-wave">{vswr === 1 ? '∞' : fix(m.returnLossDb)} dB return loss</span>
        </div>
        <div className="meter" aria-hidden="true">
          <div className="meter-fill" style={{ width: `${m.transmittedPercent}%` }} />
        </div>
        <Row label="Reflection coefficient (Γ)">{fix(m.gamma, 3)}</Row>
        <Row label="Reflected power">{fix(m.reflectedPercent)}%</Row>
        <Row label="Transmitted power">{fix(m.transmittedPercent)}%</Row>
        <Row label="Mismatch loss">{fix(m.mismatchLossDb, 3)} dB</Row>
      </div>
      <input type="range" className="scrub" aria-label="VSWR" min={1} max={10} step={0.1} value={vswr} onChange={(e) => setVswr(Number(e.target.value))} />
      <table className="ref-table">
        <thead>
          <tr>
            <th>VSWR</th>
            <th>Return loss</th>
            <th>Reflected</th>
          </tr>
        </thead>
        <tbody>
          {VSWR_ROWS.map((s) => {
            const x = mismatch(s);
            return (
              <tr key={s} className={s === vswr ? 'is-on' : undefined} onClick={() => setVswr(s)}>
                <td>
                  <button type="button" className="row-btn">
                    {s.toFixed(1)}:1
                  </button>
                </td>
                <td>{s === 1 ? '∞' : `${fix(x.returnLossDb, 1)} dB`}</td>
                <td>{fix(x.reflectedPercent, 1)}%</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}

export function WaveguideCoax() {
  return (
    <>
      <h3 className="ref-heading">Rectangular waveguide</h3>
      <div className="table-scroll">
        <table className="ref-table">
          <thead>
            <tr>
              <th>Size</th>
              <th>Range GHz</th>
              <th>Cutoff GHz</th>
              <th>Inside in</th>
            </tr>
          </thead>
          <tbody>
            {WAVEGUIDES.map(([name, from, to, cutoff, a, b]) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>
                  {from}–{to}
                </td>
                <td>{cutoff}</td>
                <td>
                  {a} × {b}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3 className="ref-heading">Coax, loss in dB per 100 ft</h3>
      <div className="table-scroll">
        <table className="ref-table">
          <thead>
            <tr>
              <th>Cable</th>
              <th>Ω</th>
              <th>VF</th>
              <th>100 MHz</th>
              <th>1 GHz</th>
              <th>2.4 GHz</th>
            </tr>
          </thead>
          <tbody>
            {COAX.map(([name, ohms, vf, a, b, c]) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>{ohms}</td>
                <td>{vf}</td>
                <td>{a}</td>
                <td>{b}</td>
                <td>{c}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">Typical values. Check the maker&apos;s datasheet for the exact cable.</p>
    </>
  );
}
