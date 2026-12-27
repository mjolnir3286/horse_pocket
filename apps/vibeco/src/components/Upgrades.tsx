import { ArrowUp, Plus, Star, Zap } from 'lucide-react';
import { useEffect, useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import {
  AGENTS_MAX, AUTO_CASH_COST, EDITIONS, HARDWARE, QOL, SKILLS, STAGES, STAGE_UPGRADE_BONUS, STAGE_UPGRADE_MAX, TIERS, TOOLS, TOOL_MAX, UNLOCK_GATES,
  type HwKey, type QolKey, type ToolKey,
} from '../lib/config';
import { formatBuyMult, quoteBulk, quoteBulkDual, type BulkQuote, type BuyMult, type DualBulkQuote } from '../lib/bulk';
import {
  agentsCost, boostCost, botLevels, bucketDone, bucketFraction, ciCount, formatDuration, hardwareLevels, hasFreeBotSlot, hwCost, hwGate,
  pipelineLevels, stageCost, tierCost, tierGate, toolCost,
} from '../lib/economy';
import { canBuild } from '../lib/engine';
import type { GameState } from '../lib/types';
import { AppIcon, BotSprite } from './Art';
import { Cost } from './Cost';
import { SkillIcon } from './SkillIcon';

export type UpgradeTab = 'hardware' | 'pipeline' | 'bots' | 'apps';
const SUBTABS: readonly [UpgradeTab, string][] = [['pipeline', 'CI Pipeline'], ['hardware', 'Hardware'], ['bots', 'AI Bots'], ['apps', 'Apps']];

export interface UpgradeActions {
  hardware: (key: HwKey, mult: BuyMult) => void;
  qol: (key: QolKey) => void;
  stage: (i: number) => void;
  cycleMult: () => void;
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
function useHold(action: () => void, can: boolean) {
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
  useEffect(() => {
    if (!can) stop();
  }, [can]);
  return {
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0 || !can) return;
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
  const hold = useHold(onBuy, can);
  return <button type="button" className="vc-buy" data-tut={tut} disabled={!can} aria-label={label} {...hold}>{children}</button>;
}

function Row({ name, label, detail, level, price, can, onBuy, unlock, tut }: { name: ReactNode; label?: string; detail: ReactNode; level?: string; price: ReactNode; can: boolean; onBuy: () => void; unlock?: boolean; tut?: string }) {
  return (
    <div className={'vc-row' + (unlock ? ' unlock' : '')}>
      {unlock && <span className="vc-tag">UNLOCK</span>}
      <span className="vc-row-name"><strong>{name}</strong> <small>{detail}</small></span>
      {level && <span className="vc-lv">{level}</span>}
      <HoldButton tut={tut} can={can} onBuy={onBuy} label={"Buy " + (label ?? (typeof name === 'string' ? name : ''))}>{price}</HoldButton>
    </div>
  );
}

function dualBulkLabel(q: DualBulkQuote, mult: BuyMult, remaining: number): ReactNode {
  if (q.atMax) return 'MAX';
  if (q.exceedsCap) return `${remaining} left`;
  const costEl = <Cost clicks={q.clicks!} shares={q.shares!} />;
  if (mult === 'max' && q.count > 0) {
    return (
      <span className="vc-buy-max">
        {costEl}
        <small>+{q.count}</small>
      </span>
    );
  }
  return costEl;
}

function bulkLabel(q: BulkQuote, mult: BuyMult, currency: 'clicks' | 'shares', remaining: number): ReactNode {
  if (q.atMax) return 'MAX';
  if (q.exceedsCap) return `${remaining} left`;
  const costEl = currency === 'clicks' ? <Cost clicks={q.cost!} /> : <Cost shares={q.cost!} />;
  if (mult === 'max' && q.count > 0) {
    return (
      <span className="vc-buy-max">
        {costEl}
        <small>+{q.count}</small>
      </span>
    );
  }
  return costEl;
}

export function Upgrades({ game, now, tab, onTab, on }: { game: GameState; now: number; tab: UpgradeTab; onTab: (tab: UpgradeTab) => void; on: UpgradeActions }) {
  const afford = (c: { clicks: number; shares: number }) => game.clicks >= c.clicks && game.shares >= c.shares;
  const buyMult = game.settings.buyMult;
  const pipeLv = pipelineLevels(game);
  const hwLv = hardwareLevels(game);
  const botLv = botLevels(game);
  return (
    <div className="vc-upgrades">
      <div className="vc-subtabs-bar">
        <div className="vc-subtabs" role="tablist">
          {SUBTABS.map(([key, label]) => (
            <button key={key} type="button" role="tab" data-tut={'sub-' + key} aria-selected={tab === key} onClick={() => onTab(key)}>{label}</button>
          ))}
        </div>
        <button type="button" className="vc-mult" aria-pressed={buyMult !== 1} aria-label={`Upgrade purchase amount: ${formatBuyMult(buyMult)}`}
          onClick={on.cycleMult}>{formatBuyMult(buyMult)}</button>
      </div>
      <div className="vc-scroll">
        {tab === 'hardware' &&
          HARDWARE.map((group) => (
            <section key={group.group}>
              <h2>{group.group}</h2>
              {group.items.map((def) => {
                const level = game.hw[def.key];
                const effective: BuyMult = def.steps ? 1 : buyMult;
                const q = quoteBulk(level, def.max, game.shares, effective, (lv) => hwCost(game, def.key, lv));
                const gate = hwGate(def.key, level);
                const gated = !q.atMax && hwLv < gate;
                const needSlot = def.key === 'seats' && !q.atMax && !hasFreeBotSlot(game);
                const detail = gated
                  ? `Hardware Lv.${gate}`
                  : needSlot
                    ? 'Needs a free CI'
                    : def.detail;
                return (
                  <Row key={def.key} unlock={!!def.steps} name={def.key === 'stars' ? <span className="vc-starname"><span aria-hidden="true">5<Star size={11} className="c-stars" /> Ratings</span><span className="vc-sr">5 Star Ratings</span></span> : def.name} label={def.name} detail={detail}
                    level={def.steps ? `${level + 1}/${def.max + 1}` : `Lv.${level}/${def.max}`}
                    price={bulkLabel(q, effective, 'shares', def.max - level)} can={q.can && !gated && !needSlot} onBuy={() => on.hardware(def.key, effective)} />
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
              <h2>Stage speed</h2>
              {STAGES.map((s, i) => {
                const level = game.stageLevels[i]!;
                const q = quoteBulk(level, STAGE_UPGRADE_MAX, game.clicks, buyMult, (lv) => stageCost(i, lv));
                return (
                  <Row key={s.id} name={s.name} detail={`Speed +${(STAGE_UPGRADE_BONUS * 100).toFixed(1)}%/lv`} level={`Lv.${level}`} tut={i === 0 ? 'buy-code' : undefined}
                    price={bulkLabel(q, buyMult, 'clicks', STAGE_UPGRADE_MAX - level)} can={q.can} onBuy={() => on.stage(i)} />
                );
              })}
            </section>
            <section>
              <h2>Dev tools</h2>
              {TOOLS.map((t) => {
                const level = game.tools[t.key];
                const q = quoteBulk(level, TOOL_MAX, game.clicks, buyMult, (lv) => toolCost(lv));
                const gated = !q.atMax && pipeLv < UNLOCK_GATES.pipeline.tools;
                return (
                  <Row key={t.key} name={t.name} detail={gated ? `CI Pipeline Lv.${UNLOCK_GATES.pipeline.tools}` : t.detail} level={`Lv.${level}`}
                    price={bulkLabel(q, buyMult, 'clicks', TOOL_MAX - level)} can={q.can && !gated} onBuy={() => on.tool(t.key)} />
                );
              })}
            </section>
          </>
        )}

        {tab === 'bots' &&
          (game.bots.length === 0 ? (
            <p className="vc-muted">Deploy your first app to subscribe to a bot.</p>
          ) : (
            <>
              <section>
                <h2>Team</h2>
                {(() => {
                  const q = quoteBulkDual(game.agents, AGENTS_MAX, game.clicks, game.shares, buyMult, (lv) => agentsCost(lv));
                  const agentsGated = !q.atMax && botLv < UNLOCK_GATES.bots.agents;
                  return (
                    <Row name="AGENTS.md" detail={agentsGated ? `AI Bots Lv.${UNLOCK_GATES.bots.agents}` : 'Collab bonus +1%/lv'} level={`Lv.${game.agents}/${AGENTS_MAX}`}
                      price={dualBulkLabel(q, buyMult, AGENTS_MAX - game.agents)} can={q.can && !agentsGated} onBuy={on.agents} />
                  );
                })()}
              </section>
              {game.bots.map((bot, i) => {
                const next = bot.tier < TIERS.length - 1 ? tierCost(bot.tier + 1) : null;
                const nextGate = next ? tierGate(bot.tier + 1) : 0;
                const tierGated = !!next && botLv < nextGate;
                const busy = bot.retrainUntil > now;
                return (
                  <section key={bot.name} className="vc-botcard">
                    <h2><BotSprite index={i} tier={bot.tier} size={20} />{bot.name}<span className={'vc-pill t' + bot.tier}>{TIERS[bot.tier]!.name}</span></h2>
                    <Row name={next ? 'Promote to ' + TIERS[bot.tier + 1]!.name : 'Top tier'} detail={tierGated ? `AI Bots Lv.${nextGate}` : <span className="vc-promote"><span className="vc-up">▲ Speed</span> <span className="vc-up">▼ Cooldown</span> <span className="vc-down">▲ Tokens</span></span>} price={next ? <Cost {...next} /> : 'MAX'} can={!!next && !tierGated && afford(next)} onBuy={() => on.promote(i)} />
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
              <h2>Shipped apps ({game.apps.length})<span className="vc-saved-boosts" aria-label={`${game.savedBoosts} of ${game.apps.length} saved free boosts`} title="Saved free boosts"><Zap size={12} aria-hidden="true" /> {game.savedBoosts}/{game.apps.length}</span></h2>
              {game.apps.map((app) => {
                const latest = app.edition >= 3;
                const fraction = latest ? 1 : bucketFraction(game, app.id);
                const ready = !latest && bucketDone(game, app.id);
                const price = boostCost(app.edition);
                const priceLabel = `${price.clicks} Clicks and ${price.shares} Shares`;
                const boosting = app.boostUntil > now;
                const hasFree = app.freeBoost || game.savedBoosts > 0;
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
                      <button type="button" className={'vc-boost' + (boosting ? ' active' : '')} disabled={boosting || (!hasFree && !afford(price))} onClick={() => on.boost(app.id)}
                        aria-label={boosting ? `${app.name} boosted` : `Boost ${app.name}, ${hasFree ? 'free' : priceLabel}`} title={hasFree ? 'Free boost' : priceLabel}>
                        <Zap size={15} aria-hidden="true" />
                        {boosting ? <small>{formatDuration(app.boostUntil - now)}</small> : hasFree ? <em>FREE</em> : <small><Cost clicks={price.clicks} /><Cost shares={price.shares} /></small>}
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
