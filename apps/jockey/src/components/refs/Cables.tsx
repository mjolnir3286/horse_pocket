import { useState } from 'react';
import { CABLES, type Cable, type CableEnd, type Wire } from '../../lib/pinouts';
import type { ReferenceProps } from '../types';
import { Chips, Row } from '../ui';

const ROW = 34;
const TOP = 30;
const WIDTH = 340;
const PIN_W = 92;
const LEFT = PIN_W;
const RIGHT = WIDTH - PIN_W;
const y = (pin: number) => TOP + (pin - 1) * ROW + ROW / 2;

interface Pick {
  end: 'a' | 'b';
  pin: number;
}

/** Every A-to-B connection the picked pin belongs to. */
function connections(cable: Cable, pick: Pick | null): { a: number; b: number }[] {
  if (!pick || !cable.map) return [];
  return cable.map
    .map((b, i) => ({ a: i + 1, b }))
    .filter((c): c is { a: number; b: number } => c.b !== null && (pick.end === 'a' ? c.a === pick.pin : c.b === pick.pin));
}

export function Cables({ award }: ReferenceProps) {
  const [id, setId] = useState('t568b');
  const [pick, setPick] = useState<Pick | null>(null);
  const cable = CABLES.find((c) => c.id === id) ?? CABLES[0];
  const links = connections(cable, pick);
  const pins = Math.max(cable.a.signals.length, cable.b?.signals.length ?? 0);
  const on = (end: 'a' | 'b', pin: number) =>
    (pick?.end === end && pick.pin === pin) || links.some((c) => c[end] === pin);

  const choose = (end: 'a' | 'b', pin: number) => {
    setPick({ end, pin });
    award('pinout');
  };

  const pinBox = (end: 'a' | 'b', data: CableEnd) =>
    data.signals.map((signal, i) => {
      const pin = i + 1;
      const wire = data.wires?.[i];
      const x = end === 'a' ? 0 : RIGHT;
      return (
        <g
          key={`${end}${pin}`}
          className={`pin${on(end, pin) ? ' is-on' : ''}`}
          role="button"
          tabIndex={0}
          aria-label={`${data.title} pin ${pin}, ${signal}${wire ? ', ' + wire.label : ''}`}
          onClick={() => choose(end, pin)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              choose(end, pin);
            }
          }}
        >
          <rect x={x + 1} y={y(pin) - 15} width={PIN_W - 2} height={30} rx={6} />
          <text x={x + 9} y={y(pin) + 4} className="pin-num">
            {pin}
          </text>
          <text x={x + 24} y={y(pin) + 4} className="pin-signal">
            {signal.length > 11 ? signal.replace(/ \(.*\)/, '') : signal}
          </text>
          {wire && <Swatch wire={wire} x={x + PIN_W - 12} y={y(pin) - 9} />}
        </g>
      );
    });

  const detail = () => {
    if (!pick) return <p className="muted small">Tap a pin to trace it.</p>;
    const data = pick.end === 'a' ? cable.a : cable.b!;
    const other = pick.end === 'a' ? cable.b : cable.a;
    const wire = data.wires?.[pick.pin - 1];
    const far = links.map((c) => (pick.end === 'a' ? c.b : c.a));
    return (
      <>
        <Row label={`${data.title}, pin ${pick.pin}`}>{data.signals[pick.pin - 1]}</Row>
        {wire && !/^Pin /.test(wire.label) && <Row label="Wire color">{wire.label}</Row>}
        {other && (
          <Row label="Far end">{far.length ? far.map((p) => `pin ${p} (${other.signals[p - 1]})`).join(', ') : 'Not connected'}</Row>
        )}
      </>
    );
  };

  return (
    <>
      <Chips
        label="Cable"
        wrap
        items={CABLES.map((c) => ({ id: c.id, label: c.name }))}
        active={id}
        onPick={(next) => {
          setId(next);
          setPick(null);
        }}
      />
      <div className="card readout pinned" aria-live="polite">
        {detail()}
      </div>
      <svg className="pinout-svg" viewBox={`0 0 ${WIDTH} ${TOP + pins * ROW + 4}`} role="group" aria-label={`${cable.name} pinout`}>
        <text x={PIN_W / 2} y={18} className="end-title">
          {cable.a.title}
        </text>
        {cable.b && (
          <text x={RIGHT + PIN_W / 2} y={18} className="end-title">
            {cable.b.title}
          </text>
        )}
        {cable.map?.map((b, i) => {
          if (b === null) return null;
          const a = i + 1;
          const wire = cable.a.wires?.[i] ?? { color: '#8a94a3', label: '' };
          const d = `M ${LEFT} ${y(a)} C ${LEFT + 70} ${y(a)}, ${RIGHT - 70} ${y(b)}, ${RIGHT} ${y(b)}`;
          const dim = pick !== null && !links.some((c) => c.a === a && c.b === b);
          return (
            <g key={a} className={`trace${dim ? ' is-dim' : ''}${pick && !dim ? ' is-on' : ''}`}>
              <path d={d} className="trace-edge" />
              <path d={d} stroke={wire.stripe ? '#f4f4f4' : wire.color} className="trace-wire" />
              {wire.stripe && <path d={d} stroke={wire.color} className="trace-wire trace-stripe" />}
            </g>
          );
        })}
        {pinBox('a', cable.a)}
        {cable.b && pinBox('b', cable.b)}
      </svg>
      <p className="muted small">{cable.note}</p>
    </>
  );
}

function Swatch({ wire, x, y }: { wire: Wire; x: number; y: number }) {
  return (
    <>
      <rect x={x} y={y} width={7} height={18} rx={2} className="swatch-rect" style={{ fill: wire.stripe ? '#f4f4f4' : wire.color }} />
      {wire.stripe && <rect x={x} y={y + 6} width={7} height={6} style={{ fill: wire.color }} />}
    </>
  );
}
