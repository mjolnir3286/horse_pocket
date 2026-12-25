import { Compass } from 'lucide-react';
import { cleanCode, sanitizeInputs, type LinkPreset, type Satellite, type Site } from '../../lib/data';
import { fix, fmt } from '../../lib/format';
import { lookAngles } from '../../lib/geo';
import { LINK_DEFAULTS, solveLink, type LinkValues } from '../../lib/linkForm';
import { SavedPicker } from '../SavedPicker';
import type { CalculatorProps } from '../types';
import { Row, SelectField, TextField } from '../ui';
import { setInputs } from './shared';

const opts = (...values: string[]) => values.map((value) => ({ value, label: value }));
const db = (n: number, unit = 'dB') => `${fix(n)} ${unit}`;

export function LinkBudgetCalculator({ data, update, award, showToast, openCalculator }: CalculatorProps) {
  const typed = data.inputs.link ?? {};
  const v: LinkValues = { ...LINK_DEFAULTS, ...typed };
  const solved = solveLink(v);

  const set = (patch: LinkValues) => {
    setInputs(update, 'link', patch);
    const next = solveLink({ ...v, ...patch });
    if (next.ok && next.result.margin !== null && next.result.margin >= 0) award('link');
  };
  const field = (key: string) => ({ value: v[key] ?? '', onChange: (x: string) => set({ [key]: x }) });

  /** Fills elevation and range from a saved site and satellite, once both are picked. */
  const applyPath = (site: Site | undefined, sat: Satellite | undefined, patch: LinkValues) => {
    if (site && sat) {
      const look = lookAngles({ lat: site.lat, lon: site.lon, alt: site.alt, satLon: sat.lon, inclination: sat.inclination });
      if (look.elevation <= 0) showToast('That satellite is below the horizon.');
      set({ ...patch, elevation: look.elevation.toFixed(2), range: String(Math.round(look.rangeKm)) });
    } else set(patch);
  };
  const site = data.sites.find((s) => s.id === v.siteId);
  const sat = data.satellites.find((s) => s.id === v.satId);

  const r = solved.ok ? solved.result : null;
  return (
    <>
      <div className="card">
        <h3 className="card-title">Saved setups</h3>
        <SavedPicker<LinkPreset>
          noun="setup"
          items={data.links}
          selectedId={v.presetId ?? ''}
          showToast={showToast}
          onApply={(p) => set({ ...LINK_DEFAULTS, siteId: '', satId: '', ...p.inputs, presetId: p.id, presetName: p.name, presetCode: p.code })}
          save={{
            draft: () => {
              const inputs = sanitizeInputs(v);
              delete inputs.presetId;
              delete inputs.presetName;
              delete inputs.presetCode;
              return { name: v.presetName ?? '', code: v.presetCode ?? '', inputs };
            },
            onSaved: (links, p) => {
              update((d) => ({ ...d, links }));
              set({ presetId: p.id });
            },
            onDeleted: (p) => {
              const index = data.links.findIndex((x) => x.id === p.id);
              update((d) => ({ ...d, links: d.links.filter((x) => x.id !== p.id) }));
              set({ presetId: '' });
              showToast('Deleted setup.', {
                action: { label: 'Undo', onAction: () => update((d) => ({ ...d, links: [...d.links.slice(0, index), p, ...d.links.slice(index)] })) },
              });
            },
          }}
        />
        <div className="form-grid">
          <TextField label="Setup name" maxLength={60} {...field('presetName')} />
          <TextField label="Code" maxLength={5} value={v.presetCode ?? ''} onChange={(x) => set({ presetCode: cleanCode(x) })} />
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <h3 className="card-title">Path</h3>
          <button
            type="button"
            className="ghost-btn icon-btn"
            aria-label="Add sites and satellites in Azimuth & Elevation"
            title="Azimuth & Elevation"
            onClick={() => openCalculator('azel')}
          >
            <Compass size={17} aria-hidden="true" />
          </button>
        </div>
        <SavedPicker<Site>
          noun="site"
          items={data.sites}
          selectedId={v.siteId ?? ''}
          showToast={showToast}
          onApply={(s) => applyPath(s, sat, { siteId: s.id })}
        />
        <SavedPicker<Satellite>
          noun="satellite"
          items={data.satellites}
          selectedId={v.satId ?? ''}
          showToast={showToast}
          onApply={(s) => applyPath(site, s, { satId: s.id })}
        />
        <div className="form-grid">
          <TextField label="Frequency" unit="GHz" numeric {...field('ghz')} />
          <TextField label="Elevation" unit="°" numeric value={v.elevation} onChange={(x) => set({ elevation: x, siteId: '', satId: '' })} />
          <TextField label="Slant range" unit="km" numeric placeholder="From elevation" value={v.range} onChange={(x) => set({ range: x, siteId: '', satId: '' })} />
          <SelectField
            label="Weather fade"
            {...field('weather')}
            options={[
              { value: '0', label: 'Clear (0 dB)' },
              { value: '3', label: 'Light or moderate (3 dB)' },
              { value: '6', label: 'Heavy (6 dB)' },
              { value: 'custom', label: 'Custom' },
            ]}
          />
          {v.weather === 'custom' && <TextField label="Custom fade" unit="dB" numeric {...field('weatherCustom')} />}
          <TextField label="Other losses" unit="dB" numeric {...field('otherLoss')} />
        </div>
      </div>

      <div className="card">
        <h3 className="card-title">Transmit</h3>
        <div className="form-grid">
          <TextField label="TX power" numeric {...field('power')} />
          <SelectField label="Unit" {...field('powerUnit')} options={opts('W', 'dBW')} />
          <SelectField label="Antenna" {...field('txMode')} options={[{ value: 'dish', label: 'Dish size' }, { value: 'gain', label: 'Known gain' }]} />
          {v.txMode === 'dish' ? (
            <>
              <TextField label="Dish diameter" unit="m" numeric {...field('txDish')} />
              <TextField label="Efficiency" unit="%" numeric {...field('txEff')} />
            </>
          ) : (
            <TextField label="Gain" unit="dBi" numeric {...field('txGain')} />
          )}
        </div>
      </div>

      <div className="card">
        <h3 className="card-title">Receive</h3>
        <div className="form-grid">
          <SelectField label="Receiver" {...field('rxMode')} options={[{ value: 'gt', label: 'Known G/T' }, { value: 'gain', label: 'Gain and noise temp' }]} />
          {v.rxMode === 'gt' ? (
            <TextField label="G/T" unit="dB/K" {...field('gt')} />
          ) : (
            <>
              <TextField label="Gain" unit="dBi" numeric {...field('rxGain')} />
              <TextField label="Noise temp" unit="K" numeric {...field('tsys')} />
            </>
          )}
          <TextField label="Bandwidth" numeric {...field('bandwidth')} />
          <SelectField label="Unit" {...field('bandwidthUnit')} options={opts('Hz', 'kHz', 'MHz', 'GHz')} />
          <TextField label="Data rate" numeric {...field('rate')} />
          <SelectField label="Unit" {...field('rateUnit')} options={opts('bps', 'kbps', 'Mbps', 'Gbps')} />
          <TextField label={v.rate.trim() ? 'Required Eb/N0' : 'Required C/N'} unit="dB" numeric {...field('required')} />
        </div>
      </div>

      <div aria-live="polite">
        {!solved.ok && (solved.missing ? <p className="muted small">{solved.error}</p> : <p className="hp-form-error" role="alert">{solved.error}</p>)}
        {solved.ok && r && (
          <div className="card out-card">
            {r.margin !== null ? (
              <div className="out-primary">
                <span className="out-label">Link margin ({r.marginBasis})</span>
                <div className="out-primary-line">
                  <strong className="out-big">{db(r.margin)}</strong>
                  <span className={`badge ${r.margin >= 0 ? 'badge-ok' : 'badge-bad'}`}>{r.margin >= 0 ? 'Closes' : 'Short'}</span>
                </div>
              </div>
            ) : (
              <div className="out-primary">
                <span className="out-label">C/N0</span>
                <strong className="out-big">{db(r.cn0, 'dBHz')}</strong>
              </div>
            )}
            <Row label="TX antenna gain">{db(solved.txGainDbi, 'dBi')}</Row>
            <Row label="EIRP">{db(r.eirpDbw, 'dBW')}</Row>
            <Row label="Free space loss">−{db(r.fsplDb)}</Row>
            <Row label="Clear air loss">−{db(r.atmosphereDb)}</Row>
            <Row label="Weather fade">{solved.weatherDb > 0 ? `−${db(solved.weatherDb)}` : db(0)}</Row>
            <Row label="Range used">{fmt(Math.round(solved.rangeKm))} km</Row>
            <Row label="Received isotropic power">{db(r.isotropicDbw, 'dBW')}</Row>
            {r.carrierDbw !== null && <Row label="Carrier at receiver">{db(r.carrierDbw, 'dBW')}</Row>}
            <Row label="G/T">{db(solved.gOverT, 'dB/K')}</Row>
            <Row label="C/N0">{db(r.cn0, 'dBHz')}</Row>
            {r.cn !== null && <Row label="C/N">{db(r.cn)}</Row>}
            {r.ebn0 !== null && <Row label="Eb/N0">{db(r.ebn0)}</Row>}
            <p className="muted small">One way, for planning. Clear air loss is an approximate sea level value and stops growing below 5° elevation.</p>
          </div>
        )}
      </div>
    </>
  );
}
