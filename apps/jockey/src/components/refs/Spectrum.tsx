import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { si } from '../../lib/format';
import { LIGHT_SPEED } from '../../lib/link';
import {
  COLORS,
  F_MAX,
  F_MIN,
  IEEE_BANDS,
  ITU_BANDS,
  JUMPS,
  NATO_BANDS,
  PLANCK_EV,
  REGIONS,
  REGION_VIEWS,
  VISIBLE_FROM,
  VISIBLE_TO,
  bandAt,
  nmToHz,
  parsePosition,
  wavelengthColor,
  type Band,
} from '../../lib/spectrum';
import type { ReferenceProps } from '../types';
import { Chips, Row } from '../ui';

/** A view and cursor, as base 10 logarithms of hertz. */
interface State {
  lo: number;
  hi: number;
  at: number;
}

const log = Math.log10;
const ROWS: readonly { label: string; bands: readonly Band[] }[] = [
  { label: 'Type', bands: REGIONS },
  { label: 'ITU', bands: ITU_BANDS },
  { label: 'IEEE', bands: IEEE_BANDS },
  { label: 'NATO', bands: NATO_BANDS },
];

export function Spectrum({ award }: ReferenceProps) {
  const [state, setState] = useState<State>({ lo: log(F_MIN), hi: log(F_MAX), at: log(14.25e9) });
  const current = useRef(state);
  const frame = useRef(0);
  const dragging = useRef(false);
  const [typed, setTyped] = useState('');
  const [error, setError] = useState('');

  const show = (next: State) => {
    current.current = next;
    setState(next);
    if (next.at >= log(VISIBLE_FROM) && next.at < log(VISIBLE_TO)) award('visible');
  };
  const stop = () => cancelAnimationFrame(frame.current);
  useEffect(() => stop, []);

  /** Glides the view and cursor to a target. */
  const goTo = (target: State) => {
    stop();
    setError('');
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return show(target);
    const from = current.current;
    const started = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - started) / 550);
      const e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      const mix = (a: number, b: number) => (t === 1 ? b : a + (b - a) * e);
      show({ lo: mix(from.lo, target.lo), hi: mix(from.hi, target.hi), at: mix(from.at, target.at) });
      if (t < 1) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  };

  const scrub = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = Math.min(0.99999, Math.max(0, (e.clientX - box.left) / box.width));
    const { lo, hi } = current.current;
    show({ lo, hi, at: lo + x * (hi - lo) });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const step = (e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0) * (e.shiftKey ? 0.1 : 0.01);
    if (!step) return;
    e.preventDefault();
    const { lo, hi, at } = current.current;
    show({ lo, hi, at: Math.min(hi, Math.max(lo, at + step * (hi - lo))) });
  };

  const jumpTo = () => {
    const parsed = parsePosition(typed);
    if (!parsed.ok) return setError(parsed.error);
    const at = log(parsed.hz);
    const visible = parsed.hz >= VISIBLE_FROM * 0.999 && parsed.hz <= VISIBLE_TO * 1.001;
    // About a decade and a half around the typed value, or the whole visible range for a color.
    goTo(
      visible
        ? { lo: log(VISIBLE_FROM), hi: log(VISIBLE_TO), at }
        : { lo: Math.max(log(F_MIN), at - 0.75), hi: Math.min(log(F_MAX), at + 0.75), at }
    );
  };

  const hz = 10 ** state.at;
  const nm = (LIGHT_SPEED / hz) * 1e9;
  const itu = bandAt(ITU_BANDS, hz);
  const ieee = bandAt(IEEE_BANDS, hz);
  const nato = bandAt(NATO_BANDS, hz);
  const region = bandAt(REGIONS, hz);
  const color = region?.name === 'Visible' ? wavelengthColor(Math.min(750, Math.max(380, nm))) : null;
  const colorName = color ? COLORS.find((c) => nm >= c.fromNm - 0.5 && nm < c.toNm)?.name : null;
  const uses = color ? region?.use : (ieee?.use ?? itu?.use ?? region?.use);
  const span = state.hi - state.lo;
  const place = (f: number) => ((log(Math.max(f, F_MIN / 10)) - state.lo) / span) * 100;
  const cursor = ((state.at - state.lo) / span) * 100;
  const inVisibleView = state.lo >= log(VISIBLE_FROM) - 0.01 && state.hi <= log(VISIBLE_TO) + 0.01;
  const activeView = REGION_VIEWS.find((r) => Math.abs(log(r.from) - state.lo) < 1e-6 && Math.abs(log(r.to) - state.hi) < 1e-6)?.id ?? null;

  const gradient = () => {
    const stops = [];
    for (let i = 0; i <= 24; i++) {
      const f = VISIBLE_FROM * (VISIBLE_TO / VISIBLE_FROM) ** (i / 24);
      const w = Math.min(750, Math.max(380, (LIGHT_SPEED / f) * 1e9));
      stops.push(`${wavelengthColor(w)} ${(i / 24) * 100}%`);
    }
    return `linear-gradient(90deg, ${stops.join(', ')})`;
  };

  const ticks = [];
  for (let d = Math.ceil(state.lo); d <= Math.floor(state.hi); d += span > 9 ? 3 : 1) {
    ticks.push({ at: ((d - state.lo) / span) * 100, label: si(10 ** d, 'Hz', 3) });
  }
  if (ticks.length < 2) {
    for (const x of [0.2, 0.5, 0.8]) {
      const f = 10 ** (state.lo + x * span);
      ticks.push({ at: x * 100, label: inVisibleView ? `${Math.round((LIGHT_SPEED / f) * 1e9)} nm` : si(f, 'Hz', 2) });
    }
  }

  return (
    <div className="spectrum">
      <div className="card readout" aria-live="polite">
        <div className="readout-top">
          <strong className="out-big">{si(hz, 'Hz')}</strong>
          <span className="readout-wave">{si(LIGHT_SPEED / hz, 'm')}</span>
          {color && <span className="swatch" style={{ background: color }} aria-hidden="true" />}
        </div>
        <p className="readout-sub">
          {region?.name}
          {color ? ` · ${colorName} ${color}` : ''} · period {si(1 / hz, 's', 3)} · {si(hz * PLANCK_EV, 'eV', 3)}
        </p>
        <div className="readout-bands">
          {(
            [
              ['ITU', itu],
              ['IEEE', ieee],
              ['NATO', nato],
            ] as const
          ).map(([name, b]) => (
            <span key={name}>
              <small>{name}</small>
              <b>{b?.name ?? '—'}</b>
            </span>
          ))}
        </div>
        <p className="readout-use">{uses ?? ''}</p>
      </div>

      <div
        className="track"
        role="slider"
        tabIndex={0}
        aria-label="Frequency"
        aria-valuemin={state.lo}
        aria-valuemax={state.hi}
        aria-valuenow={state.at}
        aria-valuetext={si(hz, 'Hz')}
        onKeyDown={onKeyDown}
        onPointerDown={(e) => {
          stop();
          dragging.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          scrub(e);
        }}
        onPointerMove={(e) => dragging.current && scrub(e)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
      >
        {ROWS.map((row) => (
          <div key={row.label} className="track-row">
            {row.bands.map((b) => {
              const left = Math.max(0, place(b.from));
              const right = Math.min(100, place(Math.min(b.to, F_MAX)));
              if (right - left <= 0) return null;
              const visible = b.name === 'Visible';
              return (
                <div
                  key={b.name}
                  className={`seg${visible ? ' seg-visible' : ''}${hz >= b.from && hz < b.to ? ' is-on' : ''}`}
                  style={{ left: `${left}%`, width: `${right - left}%`, ...(visible ? { backgroundImage: gradient() } : null) }}
                >
                  {right - left > Math.max(5, b.name.length * 2.6) ? (visible && inVisibleView ? '' : b.name) : ''}
                </div>
              );
            })}
            <span className="row-tag">{row.label}</span>
          </div>
        ))}
        <div className="crosshair" style={{ left: `${cursor}%`, display: cursor < 0 || cursor > 100 ? 'none' : undefined }} />
      </div>
      <div className="ticks" aria-hidden="true">
        {ticks.map((t) => (
          <span key={t.label + t.at} style={{ left: `${Math.min(92, Math.max(8, t.at))}%` }}>
            {t.label}
          </span>
        ))}
      </div>

      <Chips
        label="Zoom"
        wrap
        items={REGION_VIEWS.map((r) => ({ id: r.id, label: r.label }))}
        active={activeView}
        onPick={(id) => {
          const view = REGION_VIEWS.find((r) => r.id === id)!;
          const lo = log(view.from);
          const hi = log(view.to);
          const { at } = current.current;
          const green = log(nmToHz(532));
          goTo({ lo, hi, at: at >= lo && at <= hi ? at : id === 'visible' ? green : (lo + hi) / 2 });
        }}
      />
      <Chips
        label="Jump to band"
        items={JUMPS.map((j) => ({ id: j.label, label: j.label }))}
        active={null}
        onPick={(id) => {
          const j = JUMPS.find((x) => x.label === id)!;
          goTo({ lo: log(j.from), hi: log(j.to), at: log(j.hz) });
        }}
      />
      <form
        className="jump-form"
        onSubmit={(e) => {
          e.preventDefault();
          jumpTo();
        }}
      >
        <input
          className="hp-input"
          aria-label="Jump to a frequency or wavelength"
          placeholder="14.25 GHz or 532 nm"
          autoComplete="off"
          value={typed}
          onChange={(e) => {
            setTyped(e.target.value);
            setError('');
          }}
        />
        <button type="submit" className="primary-btn icon-btn" aria-label="Jump">
          <ArrowRight size={18} aria-hidden="true" />
        </button>
      </form>
      {error && (
        <p className="hp-form-error" role="alert">
          {error}
        </p>
      )}
      {color && (
        <div className="card">
          <Row label="Color">
            {colorName} · {Math.round(nm)} nm · {color}
          </Row>
          <p className="muted small">Screen colors only approximate real light.</p>
        </div>
      )}
    </div>
  );
}
