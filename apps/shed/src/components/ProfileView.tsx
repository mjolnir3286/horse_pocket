import React, { useEffect, useState } from 'react';
import { ChevronDown, Info } from 'lucide-react';
import {
  ACTIVITY_LEVELS,
  cmToFtIn,
  computeEnergy,
  ftInToCm,
  kgToLb,
  lbToKg,
  MAX_DEFICIT_SHARE,
  MIN_TARGET,
  type Activity,
  type Goal,
  type Pace,
  type Profile,
  type Sex,
  type Units,
} from '../lib/energy';
import { SITE } from '../config/site';
import { MAX_GOAL_FL_OZ, type WaterSettings } from '../lib/water';
import type { ProfilePoint } from '../lib/profileHistory';
import { Segmented } from './Segmented';

interface ProfileViewProps {
  profile: Profile;
  onChange: (p: Profile) => void;
  onCommit: () => void;
  waterSettings: WaterSettings;
  onWaterSettingsChange: (s: WaterSettings) => void;
  history: readonly ProfilePoint[];
}

const toNum = (s: string): number | null => {
  const n = Number(s.replace(',', '.'));
  return s.trim() !== '' && Number.isFinite(n) ? n : null;
};
const show = (n: number | null, digits = 0): string =>
  n == null ? '' : String(Math.round(n * 10 ** digits) / 10 ** digits);

function HistoryGraph({ points, imperial }: { points: readonly ProfilePoint[]; imperial: boolean }) {
  if (points.length === 0) return <p className="muted">Edits on this tab will show up here.</p>;
  const weights = points.map((p) => p.weightKg).filter((n): n is number => n != null);
  const targets = points.map((p) => p.target).filter((n): n is number => n != null);
  const wMin = weights.length ? Math.min(...weights) : 0;
  const wMax = weights.length ? Math.max(...weights) : 1;
  const tMin = targets.length ? Math.min(...targets) : 0;
  const tMax = targets.length ? Math.max(...targets) : 1;
  const x = (i: number) => (points.length === 1 ? 160 : 8 + (i / (points.length - 1)) * 304);
  const yW = (v: number) => (wMax === wMin ? 50 : 90 - ((v - wMin) / (wMax - wMin)) * 80);
  const yT = (v: number) => (tMax === tMin ? 42 : 90 - ((v - tMin) / (tMax - tMin)) * 80);
  const wPath = points
    .map((p, i) => (p.weightKg == null ? null : `${x(i)},${yW(p.weightKg)}`))
    .filter(Boolean)
    .join(' ');
  const tPath = points
    .map((p, i) => (p.target == null ? null : `${x(i)},${yT(p.target)}`))
    .filter(Boolean)
    .join(' ');
  const last = points[points.length - 1];
  return (
    <div className="profile-graph">
      <svg viewBox="0 0 320 100" role="img" aria-label="Weight and calorie target over time">
        {wPath && <polyline fill="none" stroke="var(--accent)" strokeWidth="1.5" points={wPath} />}
        {tPath && <polyline fill="none" stroke="var(--jr-med-1)" strokeWidth="1.5" points={tPath} />}
        {points.map((p, i) => (
          <g key={p.id}>
            {p.weightKg != null && <circle cx={x(i)} cy={yW(p.weightKg)} r="2.4" fill="var(--accent)" />}
            {p.target != null && <circle cx={x(i)} cy={yT(p.target)} r="2.4" fill="var(--jr-med-1)" />}
          </g>
        ))}
      </svg>
      <p className="muted small">
        <span className="jr-dot" style={{ background: 'var(--accent)' }} aria-hidden="true" /> Weight{' '}
        {last.weightKg == null ? '–' : imperial ? `${Math.round(kgToLb(last.weightKg))} lb` : `${last.weightKg} kg`}
        {' · '}
        <span className="jr-dot" style={{ background: 'var(--jr-med-1)' }} aria-hidden="true" /> Target{' '}
        {last.target == null ? '–' : `${last.target.toLocaleString()} kcal`}
      </p>
    </div>
  );
}

export const ProfileView: React.FC<ProfileViewProps> = ({ profile, onChange, onCommit, waterSettings, onWaterSettingsChange, history }) => {
  const filled = profile.age != null && profile.heightCm != null && profile.weightKg != null;
  const [aboutOpen, setAboutOpen] = useState(!filled);
  const [historyOpen, setHistoryOpen] = useState(false);
  const imperial = profile.units === 'imperial';
  const [waterGoal, setWaterGoal] = useState(waterSettings.goalFlOz == null ? '' : String(waterSettings.goalFlOz));
  const [age, setAge] = useState(show(profile.age));
  const [heightCm, setHeightCm] = useState(show(profile.heightCm));
  const [ft, setFt] = useState(profile.heightCm ? String(cmToFtIn(profile.heightCm).ft) : '');
  const [inch, setInch] = useState(profile.heightCm ? String(cmToFtIn(profile.heightCm).inch) : '');
  const [weight, setWeight] = useState(profile.weightKg == null ? '' : imperial ? show(kgToLb(profile.weightKg)) : show(profile.weightKg, 1));

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preserves existing state synchronization and its timing
    setAge(show(profile.age));
    setHeightCm(show(profile.heightCm));
    setFt(profile.heightCm ? String(cmToFtIn(profile.heightCm).ft) : '');
    setInch(profile.heightCm ? String(cmToFtIn(profile.heightCm).inch) : '');
    setWeight(profile.weightKg == null ? '' : profile.units === 'imperial' ? show(kgToLb(profile.weightKg)) : show(profile.weightKg, 1));
    setWaterGoal(waterSettings.goalFlOz == null ? '' : String(waterSettings.goalFlOz));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.units, waterSettings.goalFlOz]);

  const update = (patch: Partial<Profile>) => onChange({ ...profile, ...patch });
  const energy = computeEnergy(profile);
  const onWaterGoal = (text: string) => {
    setWaterGoal(text);
    const n = toNum(text);
    onWaterSettingsChange({ goalFlOz: n != null && n > 0 ? Math.min(MAX_GOAL_FL_OZ, n) : null });
  };
  const onHeightImperial = (nextFt: string, nextIn: string) => {
    setFt(nextFt);
    setInch(nextIn);
    const f = toNum(nextFt);
    const i = toNum(nextIn) ?? 0;
    update({ heightCm: f == null ? null : Math.round(ftInToCm(f, i) * 10) / 10 });
  };

  return (
    <div className="view" onBlur={onCommit}>
      <h2 className="view-title">Profile</h2>

      <section className="card form-card" aria-labelledby="profile-body">
        <button type="button" className="summary-toggle meal-toggle" aria-expanded={aboutOpen} onClick={() => setAboutOpen((o) => !o)}>
          <span id="profile-body" className="card-title">
            About you
          </span>
          <ChevronDown size={16} aria-hidden="true" className={`summary-chevron ${aboutOpen ? 'is-open' : ''}`} />
        </button>
        {aboutOpen && (
          <>
            <div className="card-head">
              <Segmented<Units>
                label="Units"
                hideLabel
                value={profile.units}
                onChange={(units) => update({ units })}
                options={[
                  { value: 'imperial', label: 'lb / ft' },
                  { value: 'metric', label: 'kg / cm' },
                ]}
              />
            </div>
            <Segmented<Sex>
              label="Sex (used by the formula)"
              value={profile.sex}
              onChange={(sex) => update({ sex })}
              options={[
                { value: 'female', label: 'Female' },
                { value: 'male', label: 'Male' },
              ]}
            />
            <div className="field-row">
              <label className="field">
                <span className="field-label">Age</span>
                <input
                  className="input"
                  inputMode="numeric"
                  value={age}
                  placeholder="years"
                  onChange={(e) => {
                    setAge(e.target.value);
                    update({ age: toNum(e.target.value) });
                  }}
                />
              </label>
              {imperial ? (
                <div className="field">
                  <span className="field-label" id="height-label">
                    Height
                  </span>
                  <div className="input-pair" role="group" aria-labelledby="height-label">
                    <input className="input" inputMode="numeric" aria-label="Feet" placeholder="ft" value={ft} onChange={(e) => onHeightImperial(e.target.value, inch)} />
                    <input className="input" inputMode="numeric" aria-label="Inches" placeholder="in" value={inch} onChange={(e) => onHeightImperial(ft, e.target.value)} />
                  </div>
                </div>
              ) : (
                <label className="field">
                  <span className="field-label">Height (cm)</span>
                  <input
                    className="input"
                    inputMode="decimal"
                    placeholder="cm"
                    value={heightCm}
                    onChange={(e) => {
                      setHeightCm(e.target.value);
                      update({ heightCm: toNum(e.target.value) });
                    }}
                  />
                </label>
              )}
              <label className="field">
                <span className="field-label">Weight ({imperial ? 'lb' : 'kg'})</span>
                <input
                  className="input"
                  inputMode="decimal"
                  placeholder={imperial ? 'lb' : 'kg'}
                  value={weight}
                  onChange={(e) => {
                    setWeight(e.target.value);
                    const n = toNum(e.target.value);
                    update({ weightKg: n == null ? null : Math.round((imperial ? lbToKg(n) : n) * 10) / 10 });
                  }}
                />
              </label>
            </div>
            <label className="field">
              <span className="field-label">Activity level</span>
              <select className="input" value={profile.activity} onChange={(e) => update({ activity: e.target.value as Activity })}>
                {ACTIVITY_LEVELS.map((a) => (
                  <option key={a.key} value={a.key}>
                    {a.label} — {a.detail}
                  </option>
                ))}
              </select>
            </label>
            <Segmented<Goal>
              label="Goal"
              value={profile.goal}
              onChange={(goal) => update({ goal })}
              options={[
                { value: 'lose', label: 'Lose' },
                { value: 'maintain', label: 'Maintain' },
                { value: 'gain', label: 'Gain' },
              ]}
            />
            {profile.goal !== 'maintain' && (
              <Segmented<Pace>
                label="Pace"
                value={profile.pace}
                onChange={(pace) => update({ pace })}
                options={[
                  { value: 'gentle', label: profile.goal === 'lose' ? 'Gentle (−250/day)' : 'Gentle (+250/day)' },
                  { value: 'steady', label: profile.goal === 'lose' ? 'Steady (−500/day)' : 'Steady (+500/day)' },
                ]}
              />
            )}
            <label className="field">
              <span className="field-label">Water target (fl oz, optional)</span>
              <input className="input" inputMode="numeric" placeholder="e.g. 64" value={waterGoal} onChange={(e) => onWaterGoal(e.target.value.replace(/[^\d]/g, '').slice(0, 3))} />
            </label>
          </>
        )}
      </section>

      <section className="card result-card" aria-labelledby="profile-result" aria-live="polite">
        <h3 id="profile-result" className="card-title">
          Your daily target
        </h3>
        {energy ? (
          <>
            <p className="result-big">
              {energy.target.toLocaleString()} <span className="summary-unit">kcal / day</span>
            </p>
            <dl className="result-grid">
              <div>
                <dt>Resting (BMR)</dt>
                <dd>{energy.bmr.toLocaleString()}</dd>
              </div>
              <div>
                <dt>Maintenance (TDEE)</dt>
                <dd>{energy.tdee.toLocaleString()}</dd>
              </div>
              <div>
                <dt>Goal adjustment</dt>
                <dd>
                  {energy.adjustment > 0 ? '+' : energy.adjustment < 0 ? '−' : ''}
                  {Math.abs(energy.adjustment).toLocaleString()}
                </dd>
              </div>
            </dl>
            {energy.limitedBy === 'deficit-cap' && (
              <p className="note">
                <Info size={14} aria-hidden="true" /> Deficit capped at {Math.round(MAX_DEFICIT_SHARE * 100)}% below maintenance.
              </p>
            )}
            {energy.limitedBy === 'floor' && (
              <p className="note">
                <Info size={14} aria-hidden="true" /> Target kept at or above {MIN_TARGET[profile.sex].toLocaleString()} kcal, a common minimum without medical supervision.
              </p>
            )}
          </>
        ) : (
          <p className="muted">Enter your age, height, and weight to see your target.</p>
        )}
        <p className="disclaimer">{SITE.disclaimer}</p>
      </section>

      <section className="card" aria-labelledby="profile-history">
        <button type="button" className="summary-toggle meal-toggle" aria-expanded={historyOpen} onClick={() => setHistoryOpen((o) => !o)}>
          <span id="profile-history" className="card-title">
            History over time
          </span>
          <ChevronDown size={16} aria-hidden="true" className={`summary-chevron ${historyOpen ? 'is-open' : ''}`} />
        </button>
        {historyOpen && <HistoryGraph points={history} imperial={imperial} />}
      </section>
    </div>
  );
};
