import { cleanCode, type Satellite, type Site } from '../../lib/data';
import { fix, fmt, num } from '../../lib/format';
import { lookAngles } from '../../lib/geo';
import { SavedPicker } from '../SavedPicker';
import type { CalculatorProps } from '../types';
import { AngleField, CopyButton, Row, TextField } from '../ui';
import { setInputs } from './shared';

const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const compass = (deg: number) => COMPASS[Math.round(deg / 22.5) % 16];

export function AzElCalculator({ data, update, award, showToast }: CalculatorProps) {
  const v = data.inputs.azel ?? {};
  const set = (patch: Record<string, string>) => setInputs(update, 'azel', patch);

  const lat = num(v.lat);
  const lon = num(v.lon);
  const alt = v.alt?.trim() ? num(v.alt) : 0;
  const satLon = num(v.satLon);
  const inclination = v.inc?.trim() ? num(v.inc) : 0;
  let error = '';
  if (lat !== null && Math.abs(lat) > 90) error = 'Latitude is 0 to 90°.';
  else if ((lon !== null && Math.abs(lon) > 180) || (satLon !== null && Math.abs(satLon) > 180)) error = 'Longitude is 0 to 180°.';
  else if (inclination === null || inclination < 0 || inclination > 30) error = 'Inclination is 0 to 30°.';
  else if (alt === null) error = "Altitude isn't a number.";
  const look =
    !error && lat !== null && lon !== null && satLon !== null
      ? lookAngles({ lat, lon, alt: alt!, satLon, inclination: inclination! })
      : null;

  const siteDraft = (): Omit<Site, 'id'> | string => {
    if (lat === null || lon === null || Math.abs(lat) > 90 || Math.abs(lon) > 180) return 'Enter a latitude and longitude.';
    if (alt === null || alt < -500 || alt > 100000) return "Altitude isn't valid.";
    return { name: v.siteName ?? '', code: v.siteCode ?? '', lat, lon, alt };
  };
  const satDraft = (): Omit<Satellite, 'id'> | string => {
    if (satLon === null || Math.abs(satLon) > 180) return 'Enter the satellite longitude.';
    if (inclination === null || inclination < 0 || inclination > 30) return 'Inclination is 0 to 30°.';
    return { name: v.satName ?? '', code: v.satCode ?? '', lon: satLon, inclination };
  };

  return (
    <>
      <div className="card">
        <h3 className="card-title">Ground site</h3>
        <SavedPicker
          noun="site"
          items={data.sites}
          selectedId={v.siteId ?? ''}
          showToast={showToast}
          onApply={(s) => set({ siteId: s.id, siteName: s.name, siteCode: s.code, lat: String(s.lat), lon: String(s.lon), alt: s.alt ? String(s.alt) : '' })}
          save={{
            draft: siteDraft,
            onSaved: (sites, s) => {
              update((d) => ({ ...d, sites }));
              set({ siteId: s.id });
              award('site');
            },
            onDeleted: (s) => {
              const index = data.sites.findIndex((x) => x.id === s.id);
              update((d) => ({ ...d, sites: d.sites.filter((x) => x.id !== s.id) }));
              set({ siteId: '' });
              showToast('Deleted site.', {
                action: { label: 'Undo', onAction: () => update((d) => ({ ...d, sites: [...d.sites.slice(0, index), s, ...d.sites.slice(index)] })) },
              });
            },
          }}
        />
        <div className="form-grid">
          <TextField label="Site name" value={v.siteName ?? ''} maxLength={60} onChange={(x) => set({ siteName: x })} />
          <TextField label="Code" placeholder="HOME" value={v.siteCode ?? ''} maxLength={5} onChange={(x) => set({ siteCode: cleanCode(x) })} />
          <AngleField label="Latitude" positive="N" negative="S" value={v.lat ?? ''} onChange={(x) => set({ lat: x })} />
          <AngleField label="Longitude" positive="E" negative="W" value={v.lon ?? ''} onChange={(x) => set({ lon: x })} />
          <TextField label="Altitude" unit="m" numeric placeholder="0" value={v.alt ?? ''} onChange={(x) => set({ alt: x })} />
        </div>
      </div>

      <div className="card">
        <h3 className="card-title">Satellite</h3>
        <SavedPicker
          noun="satellite"
          items={data.satellites}
          selectedId={v.satId ?? ''}
          showToast={showToast}
          onApply={(s) => set({ satId: s.id, satName: s.name, satCode: s.code, satLon: String(s.lon), inc: s.inclination ? String(s.inclination) : '' })}
          save={{
            draft: satDraft,
            onSaved: (satellites, s) => {
              update((d) => ({ ...d, satellites }));
              set({ satId: s.id });
              award('satellite');
            },
            onDeleted: (s) => {
              const index = data.satellites.findIndex((x) => x.id === s.id);
              update((d) => ({ ...d, satellites: d.satellites.filter((x) => x.id !== s.id) }));
              set({ satId: '' });
              showToast('Deleted satellite.', {
                action: { label: 'Undo', onAction: () => update((d) => ({ ...d, satellites: [...d.satellites.slice(0, index), s, ...d.satellites.slice(index)] })) },
              });
            },
          }}
        />
        <div className="form-grid">
          <TextField label="Satellite name" value={v.satName ?? ''} maxLength={60} onChange={(x) => set({ satName: x })} />
          <TextField label="Code" placeholder="WGS7" value={v.satCode ?? ''} maxLength={5} onChange={(x) => set({ satCode: cleanCode(x) })} />
          <AngleField label="Longitude" positive="E" negative="W" value={v.satLon ?? ''} onChange={(x) => set({ satLon: x })} />
          <TextField label="Inclination" unit="°" numeric placeholder="0" value={v.inc ?? ''} onChange={(x) => set({ inc: x })} />
        </div>
      </div>

      <div aria-live="polite">
        {error && (
          <p className="hp-form-error" role="alert">
            {error}
          </p>
        )}
        {!error && !look && <p className="muted small">Enter the site and satellite positions.</p>}
        {look && (
          <div className="card out-card">
            <p className={`badge ${look.elevation > 0 ? 'badge-ok' : 'badge-bad'}`}>
              {look.elevation > 0 ? 'Visible' : look.visible ? 'Visible part of the day' : 'Below the horizon'}
            </p>
            <div className="big-pair">
              <div>
                <span className="out-label">Azimuth (true)</span>
                <strong className="out-big">{fix(look.azimuth)}°</strong>
                <span className="muted small">{compass(look.azimuth)}</span>
              </div>
              <div>
                <span className="out-label">Elevation</span>
                <strong className="out-big">{fix(look.elevation)}°</strong>
              </div>
              <CopyButton showToast={showToast} text={`Az ${fix(look.azimuth)}° El ${fix(look.elevation)}°`} />
            </div>
            <Row label="Slant range">{fmt(Math.round(look.rangeKm))} km</Row>
            <Row label="Polarization skew">
              {fix(Math.abs(look.skew), 1)}° {Math.abs(look.skew) < 0.05 ? '' : look.skew > 0 ? 'clockwise' : 'counterclockwise'}
            </Row>
            {inclination! > 0 && (
              <>
                <Row label="Elevation over a day">
                  {fix(look.minElevation)}° to {fix(look.maxElevation)}°
                </Row>
                <Row label="Azimuth over a day">
                  {fix(look.azimuthFrom)}° to {fix(look.azimuthTo)}°
                </Row>
              </>
            )}
            <p className="muted small">
              Skew is seen from behind the dish, for the satellite&apos;s vertical polarization. Subtract your compass declination for a magnetic heading.
            </p>
          </div>
        )}
      </div>
    </>
  );
}
