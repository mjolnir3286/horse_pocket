import { ArrowUp, Plus, Zap } from 'lucide-react';
import { useEffect, useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { useState } from 'react';
import {
  AGENTS_MAX, AUTO_CASH_COST, HW_DEFS, EDITIONS, QOL, HARDWARE, SKILLS, STAGES, STAGE_UPGRADE_BONUS, STAGE_UPGRADE_MAX, TIERS, TOOLS, TOOL_MAX,
  type HwKey, type QolKey, type ToolKey,
} from '../lib/config';
import { agentsCost, boostCost, bucketDone, bucketFraction, ciCount, formatDuration, billingBonusPercent, hwCost, stageCost, tierCost, toolCost } from '../lib/economy';
import { canBuild } from '../lib/engine';
import type { GameState } from '../lib/types';
import { AppIcon, BotSprite } from './Art';
import { Cost } from './Cost';
import { SkillIcon } from './SkillIcon';

export type UpgradeTab = 'hardware' | 'pipeline' | 'bots' | 'apps';
const SUBTABS: readonly [UpgradeTab, string][] = [['pipeline', 'CI Pipeline'], ['hardware', 'Hardware'], ['bots', 'AI Bots'], ['apps', 'Apps']];

export interface UpgradeActions {
  hardware: (key: HwKey, count: number) => void;
  qol: (key: QolKey) => void;
  stage: (i: number) => void;
  buyTen: () => void;
  tool: (key: ToolKey) => void;
  autoCash: () => void;
  promote: (bot: number) => void;
  skills: (bot: number) => void;
  agents: () => void;
  boost: (id: string) => void;
  update: (id: string) => void;
  ship: () => void;
}

/** Hold to keep buying: repeats, speeding up, until release. A drag (scroll) cancels it. */
function useHold(action: () => void) {
  const ref = useRef<{ timer: number; start: number; x: number; y: number; held: boolean } | null>(null);
  const held = useRef(false);
  const latest = useRef(action);
  useEffect(() => {
    latest.current = action;
  });
  const stop = () => {
    const h = ref.current;
    if (h) window.clearTimeout(h.timer);
    ref.current = null;
  };
  useEffect(() => stop, []);
  return {
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0) return;
      stop();
      held.current = false;
      const h = { timer: 0, start: Date.now(), x: e.clientX, y: e.clientY, held: false };
      const step = () => {
        h.held = true;
        held.current = true;
        latest.current();
        const elapsed = Date.now() - h.start;
        h.timer = window.setTimeout(step, elapsed > 3000 ? 60 : elapsed > 1500 ? 110 : 180);
      };
      h.timer = window.setTimeout(step, 420);
      ref.current = h;
    },
    onPointerMove: (e: ReactPointerEvent<HTMLButtonElement>) => {
      const h = ref.current;
      if (h && Math.hypot(e.clientX - h.x, e.clientY - h.y) > 10) stop();
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onClick: () => {
      if (held.current) {
        held.current = false;
        return;
      }
      action();
    },
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
  };
}

function HoldButton({ tut, can, onBuy, children, label }: { tut?: string; can: boolean; onBuy: () => void; children: ReactNode; label: string }) {
  const hold = useHold(onBuy);
  return <button type="button" className="vc-buy" data-tut={tut} disabled={!can} aria-label={label} {...hold}>{children}</button>;
}

function Row({ name, detail, level, price, can, onBuy, unlock, tut }: { name: string; detail: string; level?: string; price: ReactNode; can: boolean; onBuy: () => void; unlock?: boolean; tut?: string }) {
  return (
    <div className={'vc-row' + (unlock ? ' unlock' : '')}>
      {unlock && <span className="vc-tag">UNLOCK</span>}
      <span className="vc-row-name"><strong>{name}</strong> <small>{detail}</small></span>
      {level && <span className="vc-lv">{level}</span>}
      <HoldButton tut={tut} can={can} onBuy={onBuy} label={"Buy " + name}>{price}</HoldButton>
    </div>
  );
}

const HW_MULTS = [1, 5, 10, 0] as const;

export function Upgrades({ game, now, tab, onTab, on }: { game: GameState; now: number; tab: UpgradeTab; onTab: (tab: UpgradeTab) => void; on: UpgradeActions }) {
  const [hwMult, setHwMult] = useState(0);
  const afford = (c: { clicks: number; shares: number }) => game.clicks >= c.clicks && game.shares >= c.shares;
  const count = game.settings.buyTen ? 10 : 1;
  const hwCount = HW_MULTS[hwMult]!;
  const bulk = (key: HwKey): number | null => {
    const def = HW_DEFS[key];
    const level = game.hw[key];
    if (level >= def.max) return null;
    if (def.steps) return hwCost(game, key);
    let total = 0;
    let bought = 0;
    const limit = hwCount === 0 ? def.max - level : Math.min(hwCount, def.max - level);
    while (bought < limit) {
      const c = hwCost(game, key, level + bought)!;
      if (total + c > game.shares && hwCount === 0) break;
      total += c;
      bought++;
    }
    return bought === 0 ? hwCost(game, key) : total;
  };
  return (
    <div className="vc-upgrades">
      <div className="vc-subtabs" role="tablist">
        {SUBTABS.map(([key, label]) => (
          <button key={key} type="button" role="tab" data-tut={'sub-' + key} aria-selected={tab === key} onClick={() => onTab(key)}>{label}</button>
        ))}
      </div>
      <div className="vc-scroll">
        {tab === 'hardware' &&
          HARDWARE.map((group, gi) => (
            <section key={group.group}>
              <h2>{group.group}{gi === 0 && (
                <span className="vc-mults" role="group" aria-label="Hardware purchase amount">
                  {HW_MULTS.map((m, i) => (
                    <button key={i} type="button" className="vc-mult" aria-pressed={hwMult === i} onClick={() => setHwMult(i)}>{m === 0 ? 'MAX' : '×' + m}</button>
                  ))}
                </span>
              )}</h2>
              {group.items.map((def) => {
                const level = game.hw[def.key];
                const cost = def.steps ? hwCost(game, def.key) : bulk(def.key);
                const next = hwCost(game, def.key);
                return (
                  <Row key={def.key} unlock={!!def.steps} name={def.name} detail={def.key === 'billing' ? `${def.detail} +${billingBonusPercent(game)}%` : def.detail}
                    level={def.steps ? `${level + 1}/${def.max + 1}` : `Lv.${level}/${def.max}`}
                    price={cost === null ? 'MAX' : <Cost shares={cost} />} can={next !== null && game.shares >= next} onBuy={() => on.hardware(def.key, def.steps ? 1 : hwCount === 0 ? 1e6 : hwCount)} />
                );
              })}
            </section>
          ))}

        {tab === 'pipeline' && (
          <>
            <section>
              <h2>Automation</h2>
              {game.autoCashUnlocked ? (
                <div className="vc-row">
                  <span className="vc-row-name"><strong>Auto Cash-In</strong> <small>Switch on the Portal Token Value ticker</small></span>
                  <span className="vc-lv">Unlocked</span>
                </div>
              ) : (
                <Row unlock name="Auto Cash-In" detail="On/off switch" price={<Cost clicks={AUTO_CASH_COST} />} can={game.clicks >= AUTO_CASH_COST} onBuy={on.autoCash} />
              )}
              {QOL.map((q) =>
                game.qol[q.key] ? (
                  <div key={q.key} className="vc-row">
                    <span className="vc-row-name"><strong>{q.name}</strong> <small>{q.detail}</small></span>
                    <span className="vc-lv">Unlocked</span>
                  </div>
                ) : (
                  <Row key={q.key} unlock name={q.name} detail={q.detail} price={<Cost clicks={q.cost} />} can={game.clicks >= q.cost} onBuy={() => on.qol(q.key)} />
                )
              )}
            </section>
            <section>
              <h2>Stage speed<button type="button" className="vc-mult" aria-pressed={game.settings.buyTen} onClick={on.buyTen}>×{count}</button></h2>
              {STAGES.map((s, i) => {
                const level = game.stageLevels[i]!;
                const max = level >= STAGE_UPGRADE_MAX;
                let cost = 0;
                for (let n = 0; n < Math.min(count, STAGE_UPGRADE_MAX - level); n++) cost += stageCost(i, level + n);
                return (
                  <Row key={s.id} name={s.name} detail={`+${(level * STAGE_UPGRADE_BONUS * 100).toFixed(1)}%`} level={`Lv.${level}`} tut={i === 0 ? 'buy-code' : undefined}
                    price={max ? 'MAX' : <Cost clicks={cost} />} can={!max && game.clicks >= stageCost(i, level)} onBuy={() => on.stage(i)} />
                );
              })}
            </section>
            <section>
              <h2>Dev tools</h2>
              {TOOLS.map((t) => {
                const level = game.tools[t.key];
                const max = level >= TOOL_MAX;
                return <Row key={t.key} name={t.name} detail={t.detail} level={`Lv.${level}`} price={max ? 'MAX' : <Cost clicks={toolCost(level)} />} can={!max && game.clicks >= toolCost(level)} onBuy={() => on.tool(t.key)} />;
              })}
            </section>
          </>
        )}

        {tab === 'bots' &&
          (game.bots.length === 0 ? (
            <p className="vc-muted">Deploy your first app to hire a bot.</p>
          ) : (
            <>
              <section>
                <h2>Team</h2>
                <Row name="AGENTS.md" detail="Stacked bots work better" level={`Lv.${game.agents}/${AGENTS_MAX}`}
                  price={game.agents >= AGENTS_MAX ? 'MAX' : <Cost {...agentsCost(game.agents)} />} can={game.agents < AGENTS_MAX && afford(agentsCost(game.agents))} onBuy={on.agents} />
              </section>
              {game.bots.map((bot, i) => {
                const next = bot.tier < TIERS.length - 1 ? tierCost(bot.tier + 1) : null;
                const busy = bot.retrainUntil > now;
                return (
                  <section key={bot.name} className="vc-botcard">
                    <h2><BotSprite index={i} tier={bot.tier} size={20} />{bot.name}<span className={'vc-pill t' + bot.tier}>{TIERS[bot.tier]!.name}</span></h2>
                    <Row name={next ? 'Promote to ' + TIERS[bot.tier + 1]!.name : 'Top tier'} detail="Faster, shorter cooldowns" price={next ? <Cost {...next} /> : 'MAX'} can={!!next && afford(next)} onBuy={() => on.promote(i)} />
                    <div className="vc-row">
                      <span className="vc-row-name vc-equipped">
                        {bot.skill && <SkillIcon skill={bot.skill} size={14} />}
                        <span className="mono">{bot.skill ? SKILLS.find((k) => k.id === bot.skill)!.file : 'None'}</span>
                        <small>{busy ? 'Retraining, ' + formatDuration(bot.retrainUntil - now) : bot.skill ? 'Lv.' + bot.skillLevel : ''}</small>
                      </span>
                      <button type="button" className="vc-buy" aria-haspopup="dialog" aria-label={`Agent Skill for ${bot.name}`} onClick={() => on.skills(i)}>Agent Skill…</button>
                    </div>
                  </section>
                );
              })}
            </>
          ))}

        {tab === 'apps' && (
          <>
            <section>
              <h2>Shipped apps<span>{game.apps.length} apps</span></h2>
              {game.apps.map((app) => {
                const latest = app.edition >= 3;
                const fraction = latest ? 1 : bucketFraction(game, app.id);
                const ready = !latest && bucketDone(game, app.id);
                const price = boostCost(app.edition);
                const priceLabel = `${price.clicks} Clicks and ${price.shares} Shares`;
                const boosting = app.boostUntil > now;
                return (
                  <div key={app.id} className="vc-approw">
                    <AppIcon app={app} size={30} />
                    <div>
                      <span><strong>{app.name}</strong> <span className={'vc-pill e' + app.edition}>BitSoft {EDITIONS[app.edition]}</span></span>
                      <span className="vc-approw-bar">
                        <span className="vc-prog"><em style={{ width: fraction * 100 + '%' }} /></span>
                        <small>{latest ? 'Latest' : Math.floor(fraction * 100) + '%'}</small>
                        {game.cis.slice(0, ciCount(game)).map((c, i) => c.target === app.id && !latest && <span key={i} className="vc-ci-tag">CI {i + 1}</span>)}
                      </span>
                    </div>
                    {ready ? (
                      <button type="button" className="vc-update" onClick={() => on.update(app.id)} aria-label={`Update ${app.name} to BitSoft ${EDITIONS[app.edition + 1]}`}>
                        <ArrowUp size={13} aria-hidden="true" />{EDITIONS[app.edition + 1]}
                      </button>
                    ) : (
                      <button type="button" className={'vc-boost' + (boosting ? ' active' : '')} disabled={boosting || (!app.freeBoost && !afford(price))} onClick={() => on.boost(app.id)}
                        aria-label={boosting ? `${app.name} boosted` : `Boost ${app.name}, ${app.freeBoost ? 'free' : priceLabel}`} title={app.freeBoost ? 'Free boost' : priceLabel}>
                        <Zap size={15} aria-hidden="true" />
                        {boosting ? <small>{formatDuration(app.boostUntil - now)}</small> : app.freeBoost ? <em>FREE</em> : <small><Cost clicks={price.clicks} /><Cost shares={price.shares} /></small>}
                      </button>
                    )}
                  </div>
                );
              })}
            </section>
            <section>
              <h2>Next new app</h2>
              <div className="vc-approw new">
                <Plus size={22} aria-hidden="true" />
                <div>
                  <span><strong>{canBuild(game, 'new') ? `New App #${game.apps.length + 1}` : 'No free app slot'}</strong></span>
                  <span className="vc-approw-bar">
                    <span className="vc-prog"><em style={{ width: bucketFraction(game, 'new') * 100 + '%' }} /></span>
                    <small>{Math.floor(bucketFraction(game, 'new') * 100)}%</small>
                    {game.cis.slice(0, ciCount(game)).map((c, i) => c.target === 'new' && canBuild(game, 'new') && <span key={i} className="vc-ci-tag">CI {i + 1}</span>)}
                  </span>
                </div>
                {canBuild(game, 'new') && bucketDone(game, 'new') && <button type="button" className="vc-update" onClick={on.ship}>Ship</button>}
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
