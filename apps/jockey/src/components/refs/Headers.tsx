import { useState } from 'react';
import { HEADERS } from '../../lib/pinouts';
import type { ReferenceProps } from '../types';
import { Chips, Row } from '../ui';

const CELL = 40;
const MAX_WIDTH = 340;

export function Headers({ award }: ReferenceProps) {
  const [id, setId] = useState('atx');
  const [picked, setPicked] = useState<number | null>(null);
  const header = HEADERS.find((h) => h.id === id) ?? HEADERS[0];
  const columns = Math.max(...header.rows.map((r) => r.length));
  // Wide connectors are drawn standing up, so each pin stays big enough to tap.
  const upright = columns > 6;
  const across = upright ? header.rows.length : columns;
  const down = upright ? columns : header.rows.length;
  const cell = Math.min(upright ? 76 : CELL * 1.6, MAX_WIDTH / across);
  const height = upright ? 40 : cell;
  const pin = header.pins.find((p) => p.pin === picked) ?? null;

  const choose = (n: number) => {
    setPicked(n);
    award('pinout');
  };

  return (
    <>
      <Chips
        label="Header"
        wrap
        items={HEADERS.map((h) => ({ id: h.id, label: h.name }))}
        active={id}
        onPick={(next) => {
          setId(next);
          setPicked(null);
        }}
      />
      <div className="card readout pinned" aria-live="polite">
        {pin ? (
          <>
            <Row label={`Pin ${pin.pin}`}>{pin.signal}</Row>
            {pin.note && <p className="muted small">{pin.note}</p>}
          </>
        ) : (
          <p className="muted small">Tap a pin to see what it carries.</p>
        )}
      </div>
      <svg
        className="pinout-svg header-svg"
        style={{ maxWidth: across * cell * 1.1 }}
        viewBox={`0 0 ${across * cell} ${down * height}`}
        role="group"
        aria-label={`${header.name} pinout`}
      >
        {header.rows.map((row, r) =>
          row.map((n, c) => {
            const x = (upright ? r : c) * cell;
            const yy = (upright ? c : r) * height;
            const data = header.pins.find((p) => p.pin === n);
            if (n === null || !data) {
              return <rect key={`${r}-${c}`} x={x + 4} y={yy + 4} width={cell - 8} height={height - 8} rx={6} className="pin-key" />;
            }
            return (
              <g
                key={n}
                className={`pin${picked === n ? ' is-on' : ''}`}
                role="button"
                tabIndex={0}
                aria-label={`Pin ${n}, ${data.signal}`}
                onClick={() => choose(n)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    choose(n);
                  }
                }}
              >
                <rect x={x + 2} y={yy + 2} width={cell - 4} height={height - 4} rx={7} />
                <rect x={x + 6} y={yy + 6} width={5} height={height - 12} rx={2} className="swatch-rect" style={{ fill: data.color }} />
                <text x={x + cell / 2 + 4} y={yy + height / 2 - 2} className="pin-signal is-center">
                  {data.short}
                </text>
                <text x={x + cell / 2 + 4} y={yy + height / 2 + 11} className="pin-num is-center">
                  {n}
                </text>
              </g>
            );
          })
        )}
      </svg>
      <p className="muted small">{header.note}</p>
    </>
  );
}
