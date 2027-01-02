import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Info } from 'lucide-react';
import {
  ACTIVITY_LEVELS,
  cmToFtIn,
  computeEnergy,
  ftInToCm,
  kgToLb,
  lbToKg,
  MAX_DEFICIT_SHARE,
  MIN_TARGET,
  moveMacroHandle,
  type Activity,
  type Goal,
  type GoalMode,
  type Pace,
  type Profile,
  type Sex,
  type Units,
} from '../lib/energy';
import { MAX_GOAL_FL_OZ, type WaterSettings } from '../lib/water';
import type { ProfilePoint } from '../lib/profileHistory';
import type { LogEntry } from '../lib/storage';
import { kcalByDay, monthDayKeys, monthLabel, rollingAverage, shiftMonth, weightSeries } from '../lib/profileGraphs';
import { Segmented } from './Segmented';

interface ProfileViewProps {
  profile: Profile;
  onChange: (p: Profile) => void;
  onCommit: () => void;
  waterSettings: WaterSettings;
  onWaterSettingsChange: (s: WaterSettings) => void;
  history: readonly ProfilePoint[];
  log: readonly LogEntry[];
  today: string;
}

const toNum = (s: string): number | null => {
  const n = Number(s.replace(',', '.'));
  return s.trim() !== '' && Number.isFinite(n) ? n : null;
};
const show = (n: number | null, digits = 0): string =>
  n == null ? '' : String(Math.round(n * 10 ** digits) / 10 ** digits);

function UnitField({
  label,
  ariaLabel,
  unit,
  value,
  inputMode,
  onChange,
}: {
  label: string;
  ariaLabel?: string;
  unit: string;
  value: string;
  inputMode: 'numeric' | 'decimal';
  onChange: (value: string) => void;
}) {
  return (
    <label className="field unit-field">
      {label ? <span className="field-label">{label}</span> : null}
      <span className="unit-input">
        <input className="input" inputMode={inputMode} aria-label={ariaLabel || label || unit} value={value} onChange={(e) => onChange(e.target.value)} />
        <span className="unit-suffix">{unit}</span>
      </span>
    </label>
  );
}

function MacroTargets({ profile, onChange }: { profile: Profile; onChange: (p: Partial<Profile>) => void }) {
  const split = { protein: profile.macroProtein, carbs: profile.macroCarbs, fat: profile.macroFat };
  const setHandle = (which: 0 | 1, delta: number) => {
    const next = moveMacroHandle(split, which, delta);
    onChange({ macroProtein: next.protein, macroCarbs: next.carbs, macroFat: next.fat });
  };
  const onPointer = (which: 0 | 1, event: React.PointerEvent<HTMLButtonElement>) => {
    const bar = event.currentTarget.parentElement;
    if (!bar) return;
    const move = (ev: PointerEvent) => {
      const rect = bar.getBoundingClientRect();
      const pct = Math.round(((ev.clientX - rect.left) / rect.width) * 100);
      if (which === 0) {
        const protein = Math.min(split.protein + split.carbs, Math.max(0, pct));
        onChange({ macroProtein: protein, macroCarbs: split.protein + split.carbs - protein, macroFat: split.fat });
      } else {
        const boundary = Math.min(100, Math.max(split.protein, pct));
        onChange({ macroProtein: split.protein, macroCarbs: boundary - split.protein, macroFat: 100 - boundary });
      }
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  return (
    <div className="macro-targets">
      <div className="macro-targets-head">
        <span className="field-label">Macro targets</span>
        <label className="macro-switch">
          <input
            type="checkbox"
            role="switch"
            checked={profile.macrosOn}
            aria-label="Macro targets"
            onChange={(e) => onChange({ macrosOn: e.target.checked })}
          />
        </label>
      </div>
      {profile.macrosOn && (
        <>
          <div className="macro-stack macro-target-bar">
            <span className="macro-seg" style={{ width: `${split.protein}%`, background: 'var(--jr-med-0)' }} />
            <span className="macro-seg" style={{ width: `${split.carbs}%`, background: 'var(--jr-med-1)' }} />
            <span className="macro-seg" style={{ width: `${split.fat}%`, background: 'var(--jr-med-2)' }} />
            <button
              type="button"
              className="macro-handle"
              style={{ left: `${split.protein}%` }}
              aria-label="Protein and carbs boundary"
              onPointerDown={(e) => onPointer(0, e)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                  e.preventDefault();
                  setHandle(0, -1);
                }
                if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                  e.preventDefault();
                  setHandle(0, 1);
                }
              }}
            />
            <button
              type="button"
              className="macro-handle"
              style={{ left: `${split.protein + split.carbs}%` }}
              aria-label="Carbs and fat boundary"
              onPointerDown={(e) => onPointer(1, e)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                  e.preventDefault();
                  setHandle(1, -1);
                }
                if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                  e.preventDefault();
                  setHandle(1, 1);
                }
              }}
            />
          </div>
          <div className="macro-legend macro-target-legend">
            <div className="macro-legend-col macro-legend-protein">
              <span>
                <span className="jr-dot" style={{ background: 'var(--jr-med-0)' }} aria-hidden="true" /> Protein {split.protein}%
              </span>
            </div>
            <div className="macro-legend-col macro-legend-carbs">
              <span>
                <span className="jr-dot" style={{ background: 'var(--jr-med-1)' }} aria-hidden="true" /> Carbs {split.carbs}%
              </span>
            </div>
            <div className="macro-legend-col macro-legend-fat">
              <span>
                <span className="jr-dot" style={{ background: 'var(--jr-med-2)' }} aria-hidden="true" /> Fat {split.fat}%
              </span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function MonthGraphs({
  month,
  onMonth,
  log,
  history,
  target,
  imperial,
}: {
  month: string;
  onMonth: (month: string) => void;
  log: readonly LogEntry[];
  history: readonly ProfilePoint[];
  target: number | null;
  imperial: boolean;
}) {
  const days = monthDayKeys(month);
  const kcal = kcalByDay(log, days);
  const avg = rollingAverage(log, days);
  const weights = weightSeries(history, days);
  const kcalMax = Math.max(target ?? 0, ...kcal, ...avg.map((n) => n ?? 0), 1);
  const wVals = weights.map((p) => (imperial ? kgToLb(p.weightKg) : p.weightKg));
  const wMin = wVals.length ? Math.min(...wVals) : 0;
  const wMax = wVals.length ? Math.max(...wVals) : 1;
  const xDay = (day: string) => {
    const i = Math.max(0, days.indexOf(day));
    return 28 + (i / Math.max(1, days.length - 1)) * 270;
  };
  const yK = (v: number) => 52 - (v / kcalMax) * 40;
  const yW = (v: number) => (wMax === wMin ? 28 : 52 - ((v - wMin) / (wMax - wMin)) * 40);
  const avgPath = avg
    .map((v, i) => (v == null ? null : `${xDay(days[i])},${yK(v)}`))
    .filter(Boolean)
    .join(' ');
  const wPath = weights.map((p) => `${xDay(p.day)},${yW(imperial ? kgToLb(p.weightKg) : p.weightKg)}`).join(' ');
  return (
    <div className="profile-graphs">
      <div className="jr-nav">
        <button type="button" className="secondary-btn icon-btn" aria-label="Previous month" onClick={() => onMonth(shiftMonth(month, -1))}>
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <h3 className="jr-nav-title">{monthLabel(month)}</h3>
        <button type="button" className="secondary-btn icon-btn" aria-label="Next month" onClick={() => onMonth(shiftMonth(month, 1))}>
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      </div>
      <p className="muted small graph-caption">Calories</p>
      <svg className="profile-mini-graph" viewBox="0 0 320 70" role="img" aria-label="Calories eaten">
        <text x="2" y="14" className="graph-axis">{Math.round(kcalMax)}</text>
        <text x="2" y="52" className="graph-axis">0</text>
        {kcal.map((v, i) => (
          <rect key={days[i]} x={xDay(days[i]) - 2} y={yK(v)} width="4" height={Math.max(0, 52 - yK(v))} fill="var(--accent)" />
        ))}
        {avgPath && <polyline fill="none" stroke="var(--text)" strokeWidth="1.2" points={avgPath} />}
        {target != null && <line x1="28" x2="298" y1={yK(target)} y2={yK(target)} stroke="var(--text-muted)" strokeDasharray="3 3" strokeWidth="1" />}
        <text x="28" y="66" className="graph-axis">{days[0].slice(8)}</text>
        <text x="286" y="66" className="graph-axis">{days[days.length - 1].slice(8)}</text>
      </svg>
      <p className="muted small graph-caption">Weight</p>
      <svg className="profile-mini-graph" viewBox="0 0 320 70" role="img" aria-label="Weight">
        <text x="2" y="14" className="graph-axis">{Math.round(wMax)}</text>
        {wMax !== wMin && <text x="2" y="52" className="graph-axis">{Math.round(wMin)}</text>}
        {wPath && <polyline fill="none" stroke="var(--accent)" strokeWidth="1.5" points={wPath} />}
        {weights.map((p) => (
          <circle key={`${p.day}-${p.weightKg}`} cx={xDay(p.day)} cy={yW(imperial ? kgToLb(p.weightKg) : p.weightKg)} r="2.2" fill="var(--accent)" />
        ))}
        <text x="28" y="66" className="graph-axis">{days[0].slice(8)}</text>
        <text x="286" y="66" className="graph-axis">{days[days.length - 1].slice(8)}</text>
      </svg>
    </div>
  );
}

export const ProfileView: React.FC<ProfileViewProps> = ({ profile, onChange, onCommit, waterSettings, onWaterSettingsChange, history, log, today }) => {
  const filled = profile.age != null && profile.heightCm != null && profile.weightKg != null;
  const [aboutOpen, setAboutOpen] = useState(!filled);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [month, setMonth] = useState(today.slice(0, 7));
  const imperial = profile.units === 'imperial';
  const [waterGoal, setWaterGoal] = useState(waterSettings.goalFlOz == null ? '' : String(waterSettings.goalFlOz));
  const [age, setAge] = useState(show(profile.age));
  const [heightCm, setHeightCm] = useState(show(profile.heightCm));
  const [ft, setFt] = useState(profile.heightCm ? String(cmToFtIn(profile.heightCm).ft) : '');
  const [inch, setInch] = useState(profile.heightCm ? String(cmToFtIn(profile.heightCm).inch) : '');
  const [weight, setWeight] = useState(profile.weightKg == null ? '' : imperial ? show(kgToLb(profile.weightKg)) : show(profile.weightKg, 1));
  const [customTarget, setCustomTarget] = useState(profile.customTarget == null ? '' : String(profile.customTarget));

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preserves existing state synchronization and its timing
    setAge(show(profile.age));
    setHeightCm(show(profile.heightCm));
    setFt(profile.heightCm ? String(cmToFtIn(profile.heightCm).ft) : '');
    setInch(profile.heightCm ? String(cmToFtIn(profile.heightCm).inch) : '');
    setWeight(profile.weightKg == null ? '' : profile.units === 'imperial' ? show(kgToLb(profile.weightKg)) : show(profile.weightKg, 1));
    setWaterGoal(waterSettings.goalFlOz == null ? '' : String(waterSettings.goalFlOz));
    setCustomTarget(profile.customTarget == null ? '' : String(profile.customTarget));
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
  const custom = profile.goalMode === 'custom';

  return (
    <div className="view profile-view" onBlur={onCommit}>
      <h2 className="view-title">Profile</h2>

      <section className="card form-card profile-compact" aria-labelledby="profile-body">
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
            <label className="field">
              <span className="field-label">Sex</span>
              <select className="input sex-select" value={profile.sex} onChange={(e) => update({ sex: e.target.value as Sex })}>
                <option value="female">F</option>
                <option value="male">M</option>
              </select>
            </label>
            <div className="field-row profile-fields">
              <UnitField label="Age" unit="yrs" inputMode="numeric" value={age} onChange={(v) => { setAge(v); update({ age: toNum(v) }); }} />
              {imperial ? (
                <div className="field">
                  <span className="field-label">Height</span>
                  <span className="height-pair">
                    <UnitField label="" ariaLabel="Feet" unit="ft" inputMode="numeric" value={ft} onChange={(v) => onHeightImperial(v, inch)} />
                    <UnitField label="" ariaLabel="Inches" unit="in" inputMode="numeric" value={inch} onChange={(v) => onHeightImperial(ft, v)} />
                  </span>
                </div>
              ) : (
                <UnitField label="Height" unit="cm" inputMode="decimal" value={heightCm} onChange={(v) => { setHeightCm(v); update({ heightCm: toNum(v) }); }} />
              )}
              <UnitField
                label="Weight"
                unit={imperial ? 'lb' : 'kg'}
                inputMode="decimal"
                value={weight}
                onChange={(v) => {
                  setWeight(v);
                  const n = toNum(v);
                  update({ weightKg: n == null ? null : Math.round((imperial ? lbToKg(n) : n) * 10) / 10 });
                }}
              />
              <UnitField label="Water target" unit="fl oz" inputMode="numeric" value={waterGoal} onChange={(v) => onWaterGoal(v.replace(/[^\d]/g, '').slice(0, 3))} />
            </div>
          </>
        )}
      </section>

      <section className="card form-card profile-compact" aria-label="Calorie goal">
            <Segmented<GoalMode>
              label="Calorie goal"
              hideLabel
              value={profile.goalMode}
              onChange={(goalMode) => update({ goalMode })}
              options={[
                { value: 'calculated', label: 'Calculated' },
                { value: 'custom', label: 'Custom' },
              ]}
            />
            {!custom && (
              <>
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
              </>
            )}
            {custom && (
              <UnitField
                label="Calorie target"
                unit="kcal"
                inputMode="numeric"
                value={customTarget}
                onChange={(v) => {
                  const next = v.replace(/[^\d]/g, '');
                  setCustomTarget(next);
                  update({ customTarget: next === '' ? null : Number(next) });
                }}
              />
            )}
      </section>

      <section className="card result-card result-compact" aria-labelledby="profile-result" aria-live="polite">
        <h3 id="profile-result" className="card-title">
          Your daily target
        </h3>
        {custom && (profile.customTarget == null || profile.customTarget <= 0) ? (
          filled ? (
            <p className="result-big">
              — <span className="summary-unit">kcal / day</span>
            </p>
          ) : (
            <p className="muted">Enter your age, height, and weight to see your target.</p>
          )
        ) : energy ? (
          <>
            <p className="result-big">
              {energy.target.toLocaleString()} <span className="summary-unit">kcal / day</span>
            </p>
            {!custom && (
              <p className="muted small">
                BMR {energy.bmr.toLocaleString()} · Maintenance {energy.tdee.toLocaleString()} · Goal {energy.adjustment > 0 ? '+' : energy.adjustment < 0 ? '−' : ''}
                {Math.abs(energy.adjustment).toLocaleString()}
              </p>
            )}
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
        <MacroTargets profile={profile} onChange={update} />
      </section>

      <section className="card" aria-labelledby="profile-history">
        <button type="button" className="summary-toggle meal-toggle" aria-expanded={historyOpen} onClick={() => setHistoryOpen((o) => !o)}>
          <span id="profile-history" className="card-title">
            History over time
          </span>
          <ChevronDown size={16} aria-hidden="true" className={`summary-chevron ${historyOpen ? 'is-open' : ''}`} />
        </button>
        {historyOpen && <MonthGraphs month={month} onMonth={setMonth} log={log} history={history} target={energy?.target ?? null} imperial={imperial} />}
      </section>
    </div>
  );
};
