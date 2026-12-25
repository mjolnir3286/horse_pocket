import { useRef, useState } from 'react';
import { fmt, num } from '../../lib/format';
import { ipv4Text, maskFromPrefix, usableHosts } from '../../lib/ip';
import { findCidrRow } from '../../lib/cidr';
import { PORTS, SPECIAL_RANGES } from '../../lib/tables';
import { Chips, Row } from '../ui';

const QUICK = ['8', '16', '24', '30', '32'];
const PREFIXES = Array.from({ length: 33 }, (_, i) => i);

export function CidrChart() {
  const [prefix, setPrefix] = useState(24);
  const [query, setQuery] = useState('');
  const box = useRef<HTMLDivElement>(null);

  /** Highlights a row and scrolls the table (not the page) to it. */
  const pick = (next: number) => {
    setPrefix(next);
    const scroller = box.current;
    const row = scroller?.querySelector<HTMLElement>(`[data-prefix="${next}"]`);
    if (scroller && row) scroller.scrollTo({ top: row.offsetTop - scroller.clientHeight / 2 + row.offsetHeight, behavior: 'smooth' });
  };

  return (
    <>
      <div className="card readout" aria-live="polite">
        <div className="readout-top">
          <strong className="out-big">/{prefix}</strong>
          <span className="readout-wave">{ipv4Text(maskFromPrefix(prefix))}</span>
        </div>
        <Row label="Usable hosts">{fmt(usableHosts(prefix), 12)}</Row>
        <Row label="Addresses">{fmt(2 ** (32 - prefix), 12)}</Row>
        <Row label="Wildcard">{ipv4Text(~maskFromPrefix(prefix) >>> 0)}</Row>
      </div>
      <input type="range" className="scrub" aria-label="Prefix length" min={0} max={32} value={prefix} onChange={(e) => pick(num(e.target.value) ?? 24)} />
      <Chips label="Common prefixes" items={QUICK.map((q) => ({ id: q, label: `/${q}` }))} active={String(prefix)} onPick={(q) => pick(Number(q))} />
      <input
        className="hp-input"
        aria-label="Find by mask or host count"
        placeholder="Mask, /prefix, or hosts needed"
        autoComplete="off"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          const found = findCidrRow(e.target.value);
          if (found !== null) pick(found);
        }}
      />
      {query.trim() !== '' && findCidrRow(query) === null && <p className="muted small">No matching row.</p>}
      <div className="cidr-scroll" ref={box}>
        <table className="ref-table">
          <thead>
            <tr>
              <th>CIDR</th>
              <th>Mask</th>
              <th>Hosts</th>
            </tr>
          </thead>
          <tbody>
            {PREFIXES.map((p) => (
              <tr key={p} data-prefix={p} className={p === prefix ? 'is-on' : undefined} onClick={() => setPrefix(p)}>
                <td>
                  <button type="button" className="row-btn">
                    /{p}
                  </button>
                </td>
                <td>{ipv4Text(maskFromPrefix(p))}</td>
                <td>{fmt(usableHosts(p), 12)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function IpPorts() {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const match = (cells: readonly string[]) => !q || cells.join(' ').toLowerCase().includes(q);
  const ranges = SPECIAL_RANGES.filter(match);
  const ports = PORTS.filter(match);
  return (
    <>
      <input type="search" className="hp-input" aria-label="Filter" placeholder="Filter by address, port, or name" value={query} onChange={(e) => setQuery(e.target.value)} />
      {ranges.length === 0 && ports.length === 0 && <p className="muted">No matches.</p>}
      {ranges.length > 0 && (
        <>
          <h3 className="ref-heading">Special IP ranges</h3>
          <ul className="range-list">
            {ranges.map(([range, name, note]) => (
              <li key={range}>
                <div>
                  <code>{range}</code>
                  <strong>{name}</strong>
                </div>
                <span className="muted small">{note}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {ports.length > 0 && (
        <>
          <h3 className="ref-heading">Common ports</h3>
          <table className="ref-table">
            <thead>
              <tr>
                <th>Port</th>
                <th>Type</th>
                <th>Service</th>
              </tr>
            </thead>
            <tbody>
              {ports.map(([port, proto, name]) => (
                <tr key={port}>
                  <th scope="row">{port}</th>
                  <td>{proto}</td>
                  <td>{name}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </>
  );
}
