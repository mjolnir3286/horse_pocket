import { useState } from 'react';
import { fix, fmt, si } from '../../lib/format';
import { BAND_COLORS, bandColor, resistance } from '../../lib/resistor';
import { AWG, PCIE_GENERATIONS, PCIE_LANES, PCIE_SLOTS, PREFIXES, RAM } from '../../lib/tables';
import type { ReferenceProps } from '../types';
import { Chips, Row, SelectField } from '../ui';

export function RamPcie() {
  return (
    <>
      <h3 className="ref-heading">RAM generations</h3>
      {RAM.map((gen) => (
        <div key={gen.name} className="card">
          <h4 className="card-title">{gen.name}</h4>
          {gen.rows.map(([label, value]) => (
            <Row key={label} label={label}>
              {value}
            </Row>
          ))}
        </div>
      ))}
      <h3 className="ref-heading">PCIe bandwidth, GB/s each way</h3>
      <table className="ref-table">
        <thead>
          <tr>
            <th>Generation</th>
            {PCIE_LANES.map((l) => (
              <th key={l}>x{l}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {PCIE_GENERATIONS.map(([name, gts, perLane]) => (
            <tr key={name}>
              <th scope="row">
                {name}
                <span className="muted small"> {gts} GT/s</span>
              </th>
              {PCIE_LANES.map((l) => (
                <td key={l}>{fmt(perLane * l, 3)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <h3 className="ref-heading">PCIe slots</h3>
      <table className="ref-table">
        <thead>
          <tr>
            <th>Slot</th>
            <th>Length</th>
            <th>Power</th>
          </tr>
        </thead>
        <tbody>
          {PCIE_SLOTS.map(([slot, length, power]) => (
            <tr key={slot}>
              <th scope="row">{slot}</th>
              <td>{length}</td>
              <td>{power}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">A shorter card works in a longer slot, and newer and older generations work together at the slower speed.</p>
    </>
  );
}

const START: Record<4 | 5, string[]> = { 4: ['Yellow', 'Violet', 'Red', 'Gold'], 5: ['Brown', 'Black', 'Black', 'Brown', 'Brown'] };
const options = (pick: (c: (typeof BAND_COLORS)[number]) => number | undefined, format: (n: number) => string) =>
  BAND_COLORS.filter((c) => pick(c) !== undefined).map((c) => ({ value: c.name, label: `${c.name} (${format(pick(c)!)})` }));

export function Resistor({ award }: ReferenceProps) {
  const [count, setCount] = useState<4 | 5>(4);
  const [both, setBoth] = useState(START);
  const bands = both[count];
  const r = resistance(bands);
  const set = (i: number, name: string) => {
    setBoth({ ...both, [count]: bands.map((b, j) => (j === i ? name : b)) });
    award('resistor');
  };
  const labels = count === 4 ? ['1st digit', '2nd digit', 'Multiplier', 'Tolerance'] : ['1st digit', '2nd digit', '3rd digit', 'Multiplier', 'Tolerance'];
  const choices = (i: number) =>
    i === count - 1
      ? options((c) => c.tolerance, (n) => `±${n}%`)
      : i === count - 2
        ? options((c) => c.multiplier, (n) => `× ${si(n, '', 3).trim()}`)
        : options((c) => c.digit, String);
  const x = count === 4 ? [78, 108, 138, 234] : [74, 100, 126, 152, 236];
  return (
    <>
      <Chips label="Bands" items={[{ id: '4', label: '4 band' }, { id: '5', label: '5 band' }]} active={String(count)} onPick={(id) => setCount(id === '5' ? 5 : 4)} />
      <div className="card readout" aria-live="polite">
        <div className="readout-top">
          <strong className="out-big">{si(r.ohms, 'Ω', 4)}</strong>
          <span className="readout-wave">±{r.tolerance}%</span>
        </div>
        <p className="readout-sub">
          {si(r.min, 'Ω', 4)} to {si(r.max, 'Ω', 4)}
        </p>
      </div>
      <svg className="resistor-svg" viewBox="0 0 320 90" role="img" aria-label={`Resistor with bands ${bands.join(', ')}`}>
        <rect x="0" y="42" width="320" height="6" fill="#9aa3ae" />
        <rect x="52" y="16" width="216" height="58" rx="22" fill="#d9bd8c" />
        {bands.map((name, i) => (
          <rect key={i} x={x[i]} y="16" width="14" height="58" fill={bandColor(name).hex} />
        ))}
      </svg>
      <div className="card form-grid">
        {bands.map((name, i) => (
          <div key={`${count}-${i}`} className="band-field">
            <span className="band-dot" style={{ background: bandColor(name).hex }} aria-hidden="true" />
            <SelectField label={labels[i]} value={name} onChange={(v) => set(i, v)} options={choices(i)} />
          </div>
        ))}
      </div>
    </>
  );
}

export function AwgTable() {
  const [query, setQuery] = useState('');
  const q = query.trim().replace(/^awg\s*/i, '');
  const rows = AWG.filter((w) => !q || w.name === q || (q.length > 1 && w.name.startsWith(q)));
  return (
    <>
      <input type="search" className="hp-input" aria-label="Find a gauge" placeholder="Find a gauge, like 12 or 00" value={query} onChange={(e) => setQuery(e.target.value)} />
      {rows.length === 0 ? (
        <p className="muted">No matches.</p>
      ) : (
        <div className="table-scroll">
          <table className="ref-table">
            <thead>
              <tr>
                <th>AWG</th>
                <th>mm</th>
                <th>in</th>
                <th>Ω/1000 ft</th>
                <th>Ω/km</th>
                <th>Chassis A</th>
                <th>Power A</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((w) => (
                <tr key={w.name}>
                  <th scope="row">{w.name}</th>
                  <td>{fmt(w.mm, 3)}</td>
                  <td>{fix(w.inch, 4)}</td>
                  <td>{fmt(w.ohmPer1000ft, 3)}</td>
                  <td>{fmt(w.ohmPerKm, 3)}</td>
                  <td>{w.chassis}</td>
                  <td>{w.power}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted small">
        Copper at 20 °C. Ampacity is a typical guide: chassis wiring (short, in free air) and power transmission (conservative). It does not replace an electrical code.
      </p>
    </>
  );
}

export function Prefixes() {
  return (
    <table className="ref-table">
      <thead>
        <tr>
          <th>Prefix</th>
          <th>Symbol</th>
          <th>Value</th>
        </tr>
      </thead>
      <tbody>
        {PREFIXES.map(([name, symbol, value]) => (
          <tr key={name}>
            <th scope="row">{name}</th>
            <td>{symbol}</td>
            <td>{value.replace(/\^(-?\d+)/, (_, n) => [...n].map((c: string) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(c)] ?? '⁻').join(''))}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
