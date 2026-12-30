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
import type { CalculatorProps } from '../types';
import { Chips, CopyButton, TextField } from '../ui';
import { setInputs } from './shared';

type Format = 'dd' | 'dms' | 'ddm' | 'mgrs';
const FORMATS: readonly { id: Format; label: string }[] = [
  { id: 'dd', label: 'Decimal degrees' },
  { id: 'dms', label: 'DMS' },
  { id: 'ddm', label: 'DDM' },
  { id: 'mgrs', label: 'MGRS' },
];

const EXAMPLES: Record<Format, string> = {
  dd: '38.8977',
  dms: '38 53 51.7 N',
  ddm: '38 53.862 N',
  mgrs: '',
};

/** A position entered in any of four formats, shown in all four. */
export function CoordinateCalculator({ data, update, award, showToast }: CalculatorProps) {
  const saved = data.inputs.coords ?? {};
  const format: Format = FORMATS.some((f) => f.id === saved.format) ? (saved.format as Format) : 'dd';
  const set = (patch: Record<string, string>) => {
    setInputs(update, 'coords', patch);
    award('first-calc');
  };

  let point: LatLon | null = null;
  let error = '';
  let empty = false;
  if (format === 'mgrs') {
    const text = saved.mgrs ?? '';
    if (!text.trim()) empty = true;
    else {
      const p = parseMgrs(text);
      if (p.ok) point = p.value;
      else error = p.error;
    }
  } else {
    const latText = saved[format + 'Lat'] ?? '';
    const lonText = saved[format + 'Lon'] ?? '';
    if (!latText.trim() || !lonText.trim()) empty = true;
    else {
      const lat = parseAngle(latText, true);
      const lon = parseAngle(lonText, false);
      if (!lat.ok) error = 'Latitude: ' + lat.error;
      else if (!lon.ok) error = 'Longitude: ' + lon.error;
      else point = { lat: lat.value, lon: lon.value };
    }
  }

  const rows = point
    ? [
        { label: 'Decimal degrees', value: formatDecimal(point.lat, true) + ', ' + formatDecimal(point.lon, false) },
        { label: 'Degrees, minutes, seconds', value: formatDms(point.lat, true) + ', ' + formatDms(point.lon, false) },
        { label: 'Degrees, decimal minutes', value: formatDdm(point.lat, true) + ', ' + formatDdm(point.lon, false) },
        { label: 'MGRS', value: mgrsAvailable(point.lat) ? toMgrs(point.lat, point.lon)! : MGRS_UNAVAILABLE },
      ]
    : [];

  return (
    <>
      <Chips
        label="Position format"
        items={FORMATS}
        active={format}
        wrap
        onPick={(id) => {
          // Carry the shown position into the new format's fields.
          if (point && id !== 'mgrs') {
            const f = id === 'dd' ? (v: number, lat: boolean) => formatDecimal(v, lat) : id === 'dms' ? formatDms : formatDdm;
            set({ format: id, [id + 'Lat']: f(point.lat, true), [id + 'Lon']: f(point.lon, false) });
          } else if (point && id === 'mgrs' && mgrsAvailable(point.lat)) {
            set({ format: id, mgrs: toMgrs(point.lat, point.lon)! });
          } else set({ format: id });
        }}
      />
      <div className="card form-grid">
        {format === 'mgrs' ? (
          <TextField label="MGRS" value={saved.mgrs ?? ''} placeholder="18S UJ 23394 07395" onChange={(v) => set({ mgrs: v })} />
        ) : (
          <>
            <TextField label="Latitude" value={saved[format + 'Lat'] ?? ''} placeholder={EXAMPLES[format]} onChange={(v) => set({ [format + 'Lat']: v })} />
            <TextField
              label="Longitude"
              value={saved[format + 'Lon'] ?? ''}
              placeholder={format === 'dd' ? '-77.0365' : format === 'dms' ? '77 02 11.4 W' : '77 02.19 W'}
              onChange={(v) => set({ [format + 'Lon']: v })}
            />
          </>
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
