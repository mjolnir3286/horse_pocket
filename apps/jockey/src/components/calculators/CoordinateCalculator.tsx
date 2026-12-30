import { useId } from 'react';
import {
  MGRS_UNAVAILABLE,
  formatDdm,
  formatDecimal,
  formatDms,
  mgrsAvailable,
  parseAngle,
  parseMgrs,
  toMgrs,
  type LatLon,
} from '../../lib/coords';
import {
  coordPattern,
  hemisphere,
  maskAngle,
  maskMgrs,
  maskedPosition,
  parsePastedPosition,
  positionText,
  type AngleFormat,
  type CoordFormat,
} from '../../lib/coordInput';
import type { CalculatorProps } from '../types';
import { Chips, CopyButton } from '../ui';
import { WorldMap } from '../WorldMap';
import { setInputs } from './shared';

const FORMATS: readonly { id: CoordFormat; label: string }[] = [
  { id: 'dd', label: 'Decimal degrees' },
  { id: 'dms', label: 'DMS' },
  { id: 'ddm', label: 'DDM' },
  { id: 'mgrs', label: 'MGRS' },
];

const EXAMPLES: Record<CoordFormat, string> = {
  dd: "Example: 34.0522° N, 77.0361° W",
  dms: "Example: 34° 03' 08\" N, 077° 02' 10\" W",
  ddm: "Example: 34° 03.1333' N, 077° 02.1667' W",
  mgrs: "Example: 4Q FJ 12345 67890",
};

type Saved = Record<string, string>;

/** One saved latitude or longitude field. Values saved before the input masks are read as they were written. */
function readAxis(saved: Saved, format: AngleFormat, isLat: boolean): { text: string; hemi: string } {
  const key = format + (isLat ? 'Lat' : 'Lon');
  const raw = saved[key] ?? '';
  const h = saved[key + 'H'];
  if (h) return { text: raw, hemi: h };
  const p = parseAngle(raw, isLat);
  if (p.ok) return { text: maskedPosition(p.value, format, isLat), hemi: hemisphere(p.value, isLat) };
  return { text: raw, hemi: isLat ? 'N' : 'E' };
}

const signedText = (a: { text: string; hemi: string }) => (a.text.trim() ? a.text + ' ' + a.hemi : '');

function positionPatch(p: LatLon, format: CoordFormat): Saved {
  if (format === 'mgrs') {
    const g = toMgrs(p.lat, p.lon);
    return { format, mgrs: g ?? '', polar: g ? '' : p.lat + ',' + p.lon };
  }
  return {
    format,
    [format + 'Lat']: maskedPosition(p.lat, format, true),
    [format + 'LatH']: hemisphere(p.lat, true),
    [format + 'Lon']: maskedPosition(p.lon, format, false),
    [format + 'LonH']: hemisphere(p.lon, false),
  };
}

/** Removes the digit before an inserted symbol when Backspace deletes only that symbol. */
function editedText(prev: string, next: string, cursor: number, keep: RegExp): string {
  if (next.length < prev.length) {
    const strip = (s: string) => [...s].filter((ch) => keep.test(ch)).join('');
    if (strip(prev) === strip(next)) {
      const before = [...next.slice(0, cursor)];
      let i = before.length - 1;
      while (i >= 0 && !keep.test(before[i])) i--;
      if (i >= 0) {
        before.splice(i, 1);
        return before.join('') + next.slice(cursor);
      }
    }
  }
  return next;
}

function CoordInput(props: {
  label: string;
  value: string;
  placeholder: string;
  decimal?: boolean;
  onChange: (value: string, cursor: number) => void;
  onPaste: (text: string) => boolean;
  hemi?: string;
  onHemi?: () => void;
}) {
  const id = useId();
  const mgrs = props.hemi === undefined;
  return (
    <div className="hp-field">
      <label className="hp-field-label" htmlFor={id}>
        {props.label}
      </label>
      <div className="angle-row coord-input-row">
        <input
          id={id}
          className="hp-input mono coord-input"
          type="text"
          inputMode={mgrs ? 'text' : props.decimal ? 'decimal' : 'numeric'}
          autoComplete="off"
          autoCapitalize={mgrs ? 'characters' : 'off'}
          autoCorrect="off"
          spellCheck={false}
          placeholder={props.placeholder}
          value={props.value}
          onChange={(e) => props.onChange(e.target.value, e.target.selectionStart ?? e.target.value.length)}
          onPaste={(e) => {
            if (props.onPaste(e.clipboardData.getData('text'))) e.preventDefault();
          }}
        />
        {!mgrs && (
          <button type="button" className="secondary-btn hemi-btn" aria-label={props.label + ' hemisphere: ' + props.hemi + '. Tap to switch.'} onClick={props.onHemi}>
            {props.hemi}
          </button>
        )}
      </div>
    </div>
  );
}

/** A position entered in any of four formats, shown in all four, with an offline world map. */
export function CoordinateCalculator({ data, update, award, showToast }: CalculatorProps) {
  const saved = data.inputs.coords ?? {};
  const format: CoordFormat = FORMATS.some((f) => f.id === saved.format) ? (saved.format as CoordFormat) : 'dd';
  const set = (patch: Record<string, string>) => {
    setInputs(update, 'coords', patch);
    award('first-calc');
  };

  let point: LatLon | null = null;
  let error = '';
  let empty = false;
  const lat = format === 'mgrs' ? null : readAxis(saved, format, true);
  const lon = format === 'mgrs' ? null : readAxis(saved, format, false);
  if (format === 'mgrs') {
    const text = saved.mgrs ?? '';
    if (saved.polar) {
      const [a, b] = saved.polar.split(',').map(Number);
      if (Number.isFinite(a) && Number.isFinite(b)) point = { lat: a, lon: b };
      else empty = true;
    } else if (!text.trim()) empty = true;
    else {
      const p = parseMgrs(text);
      if (p.ok) point = p.value;
      else error = p.error;
    }
  } else {
    const latText = signedText(lat!);
    const lonText = signedText(lon!);
    if (!latText.trim() || !lonText.trim()) empty = true;
    else {
      const a = parseAngle(latText, true);
      const b = parseAngle(lonText, false);
      if (!a.ok) error = 'Latitude: ' + a.error;
      else if (!b.ok) error = 'Longitude: ' + b.error;
      else point = { lat: a.value, lon: b.value };
    }
  }

  /** Carries whatever can be read in the current format into another angle format. */
  const partialPatch = (id: AngleFormat): Saved => {
    const patch: Saved = { format: id };
    if (format === 'mgrs' || format === id) return patch;
    for (const isLat of [true, false]) {
      const a = readAxis(saved, format, isLat);
      const p = parseAngle(signedText(a), isLat);
      const key = id + (isLat ? 'Lat' : 'Lon');
      if (p.ok) {
        patch[key] = maskedPosition(p.value, id, isLat);
        patch[key + 'H'] = a.hemi;
      }
    }
    return patch;
  };

  const paste = (text: string, isLat: boolean): boolean => {
    const p = parsePastedPosition(text, isLat);
    if (!p) return false;
    if (p.kind === 'pair') {
      set(positionPatch(p.point, p.format));
      return true;
    }
    const base = point ? positionPatch(point, p.format) : partialPatch(p.format);
    const key = p.format + (isLat ? 'Lat' : 'Lon');
    const other = p.format + (isLat ? 'Lon' : 'Lat');
    if (!base[other] && format === p.format) {
      const o = readAxis(saved, p.format, !isLat);
      base[other] = o.text;
      base[other + 'H'] = o.hemi;
    } else if (format !== p.format && !point && !base[other]) {
      base[other] = '';
      base[other + 'H'] = isLat ? 'E' : 'N';
    }
    set({ ...base, format: p.format, [key]: maskedPosition(p.value, p.format, isLat), [key + 'H']: hemisphere(p.value, isLat) });
    return true;
  };

  const rows = point
    ? [
        { label: 'Decimal degrees', value: formatDecimal(point.lat, true) + ', ' + formatDecimal(point.lon, false) },
        { label: 'Degrees, minutes, seconds', value: formatDms(point.lat, true) + ', ' + formatDms(point.lon, false) },
        { label: 'Degrees, decimal minutes', value: formatDdm(point.lat, true) + ', ' + formatDdm(point.lon, false) },
        { label: 'MGRS', value: mgrsAvailable(point.lat) ? toMgrs(point.lat, point.lon)! : MGRS_UNAVAILABLE },
      ]
    : [];

  const mapValue = point ? positionText(point, format) : null;

  return (
    <>
      <div className="world-map-wrap">
        <WorldMap point={point} onPlace={(p) => set(positionPatch(p, format))} />
        <div className="world-map-readout">
          <span>{point ? (mapValue ?? MGRS_UNAVAILABLE) : '—'}</span>
          {mapValue && <CopyButton text={mapValue} showToast={showToast} label="Copy map position" />}
        </div>
      </div>
      <Chips
        label="Position format"
        items={FORMATS}
        active={format}
        wrap
        onPick={(id) => {
          // Carry the shown position into the new format's fields.
          if (point) set(positionPatch(point, id));
          else if (id !== 'mgrs') set(partialPatch(id));
          else set({ format: id });
        }}
      />
      <div className="card form-grid coord-fields">
        <p className="muted small coord-example">{EXAMPLES[format]}</p>
        {format === 'mgrs' ? (
          <CoordInput
            label="MGRS"
            value={saved.mgrs ?? ''}
            placeholder="4Q FJ 12345 67890"
            onPaste={(text) => paste(text, !/[EW]/i.test(text) || /[NS]/i.test(text))}
            onChange={(v, cursor) => {
              const prev = saved.mgrs ?? '';
              const next = editedText(prev, v, cursor, /[A-Za-z0-9]/);
              set({ mgrs: maskMgrs(next), polar: '' });
            }}
          />
        ) : (
          [true, false].map((isLat) => {
            const a = isLat ? lat! : lon!;
            const key = format + (isLat ? 'Lat' : 'Lon');
            return (
              <CoordInput
                key={key}
                label={isLat ? 'Latitude' : 'Longitude'}
                value={a.text}
                placeholder={coordPattern(format, isLat)}
                decimal={format === 'dd'}
                hemi={a.hemi}
                onHemi={() => {
                  const next = isLat ? (a.hemi === 'N' ? 'S' : 'N') : a.hemi === 'E' ? 'W' : 'E';
                  set({ [key]: a.text, [key + 'H']: next });
                }}
                onPaste={(text) => paste(text, isLat)}
                onChange={(v, cursor) => {
                  const next = editedText(a.text, v, cursor, format === 'dd' ? /[\d.]/ : /\d/);
                  set({ [key]: maskAngle(next, format, isLat), [key + 'H']: a.hemi });
                }}
              />
            );
          })
        )}
      </div>
      <div className="results" aria-live="polite">
        {error && (
          <p className="hp-form-error" role="alert">
            {error}
          </p>
        )}
        {empty && !error && <p className="muted small">Enter a position.</p>}
        {point && (
          <div className="card out-card">
            {rows.map((r) => (
              <div key={r.label} className="out-row is-wide coord-row">
                <span className="out-label">{r.label}</span>
                <span className="coord-line">
                  <span className="out-value">{r.value}</span>
                  {r.value !== MGRS_UNAVAILABLE && <CopyButton text={r.value} showToast={showToast} label={'Copy ' + r.label} />}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
