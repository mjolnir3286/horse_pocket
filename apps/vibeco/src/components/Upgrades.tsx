import { ArrowUp, Plus, Zap } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  AGENTS_MAX, AUTO_CASH_COST, EDITIONS, HARDWARE, SKILLS, STAGES, STAGE_UPGRADE_BONUS, STAGE_UPGRADE_MAX, TIERS, TOOLS, TOOL_MAX,
  type HwKey, type ToolKey,
} from '../lib/config';
import { agentsCost, boostCost, bucketDone, bucketFraction, ciCount, formatDuration, hwCost, stageCost, tierCost, toolCost } from '../lib/economy';
import { canBuild } from '../lib/engine';
import type { GameState } from '../lib/types';
import { AppIcon, BotSprite } from './Art';
import { Cost } from './Cost';
import { SkillIcon } from './SkillIcon';

export type UpgradeTab = 'hardware' | 'pipeline' | 'bots' | 'apps';
const SUBTABS: readonly [UpgradeTab, string][] = [['pipeline', 'CI Pipeline'], ['hardware', 'Hardware'], ['bots', 'AI Bots'], ['apps', 'Apps']];

export interface UpgradeActions {
  hardware: (key: HwKey) => void;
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

function Row({ name, detail, level, price, can, onBuy, unlock, tut }: { name: string; detail: string; level?: string; price: ReactNode; can: boolean; onBuy: () => void; unlock?: boolean; tut?: string }) {
  return (
    <div className={'vc-row' + (unlock ? ' unlock' : '')}>
      {unlock && <span className="vc-tag">UNLOCK</span>}
      <span className="vc-row-name"><strong>{name}</strong> <small>{detail}</small></span>
      {level && <span className="vc-lv">{level}</span>}
      <button type="button" className="vc-buy" data-tut={tut} disabled={!can} onClick={onBuy}><span className="vc-sr">Buy {name} </span>{price}</button>
    </div>
  );
}

export function Upgrades({ game, now, tab, onTab, on }: { game: GameState; now: number; tab: UpgradeTab; onTab: (tab: UpgradeTab) => void; on: UpgradeActions }) {
  const afford = (c: { clicks: number; shares: number }) => game.clicks >= c.clicks && game.shares >= c.shares;
  const count = game.settings.buyTen ? 10 : 1;
  return (
    <div className="vc-upgrades">
      <div className="vc-subtabs" role="tablist">
        {SUBTABS.map(([key, label]) => (
          <button key={key} type="button" role="tab" data-tut={'sub-' + key} aria-selected={tab === key} onClick={() => onTab(key)}>{label}</button>
        ))}
      </div>
      <div className="vc-scroll">
        {tab === 'hardware' &&
          HARDWARE.map((group) => (
            <section key={group.group}>
              <h2>{group.group}</h2>
              {group.items.map((def) => {
                const level = game.hw[def.key];
                const cost = hwCost(game, def.key);
                return (
                  <Row key={def.key} unlock={!!def.steps} name={def.name} detail={def.detail}
                    level={def.steps ? `${level + 1}/${def.max + 1}` : `Lv.${level}/${def.max}`}
                    price={cost === null ? 'MAX' : <Cost shares={cost} />} can={cost !== null && game.shares >= cost} onBuy={() => on.hardware(def.key)} />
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
                  <span className="vc-row-name"><strong>Auto Cash-In</strong> <small>Buys Tokens when low</small></span>
                  <button type="button" className="vc-buy" role="switch" aria-checked={game.autoCashOn} onClick={on.autoCash}>{game.autoCashOn ? 'ON' : 'OFF'}</button>
                </div>
              ) : (
                <Row unlock name="Auto Cash-In" detail="On/off switch" price={<Cost clicks={AUTO_CASH_COST} />} can={game.clicks >= AUTO_CASH_COST} onBuy={on.autoCash} />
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
