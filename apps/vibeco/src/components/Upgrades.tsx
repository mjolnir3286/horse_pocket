import { Hexagon, Zap } from 'lucide-react';
import { COLLECT_ALL_COST, EDITIONS, STAGES, speedPayIndex } from '../lib/config';
import { formatBuyMult } from '../lib/bulk';
import {
  canPayRecipe, curIndex, editionRecipe, formatHud, formatTimer, nextAppRecipe, quoteBotUpgrade, quoteSpeed, recipeList, type BotUpgrade,
} from '../lib/economy';
import type { GameState } from '../lib/types';
import { AppIcon, BotSprite } from './Art';
import { CurrencyAmount } from './CurrencyIcon';

export type UpgradeTab = 'stages' | 'bots' | 'apps';
const SUBTABS: readonly [UpgradeTab, string][] = [['stages', 'Stages'], ['bots', 'AI Bots'], ['apps', 'Apps']];

function RecipeText({ recipe }: { recipe: ReturnType<typeof recipeList> }) {
  return (
    <span className="vc-recipe">
      {recipe.map((x, n) => (
        <span key={x.currency}>{n > 0 && ' + '}<CurrencyAmount index={curIndex(x.currency)} amount={x.amount} size={11} /></span>
      ))}
    </span>
  );
}

export function Upgrades({ game, tab, onTab, onCycleMult, onBuySpeed, onLicense, onBotUpgrade, onDeploy, onEdition, onCollectAll, onBoost, now }: {
  game: GameState;
  tab: UpgradeTab;
  onTab: (tab: UpgradeTab) => void;
  onCycleMult: () => void;
  onBuySpeed: (i: number) => void;
  onLicense: (i: number) => void;
  onBotUpgrade: (i: number, kind: BotUpgrade) => void;
  onDeploy: () => void;
  onEdition: (id: string) => void;
  onCollectAll: () => void;
  onBoost: (id: string) => void;
  now: number;
}) {
  const mult = game.settings.buyMult;
  const next = nextAppRecipe(game);
  return (
    <div className="vc-overlay-view vc-upgrades">
      <div className="vc-subtabs-bar">
        <div className="vc-subtabs" role="tablist" aria-label="Upgrade sections">
          {SUBTABS.map(([key, label]) => (
            <button key={key} type="button" role="tab" data-tut={'sub-' + key} aria-selected={tab === key} onClick={() => onTab(key)}>{label}</button>
          ))}
        </div>
        <button type="button" className="vc-mult" aria-label={`Buy multiplier ${formatBuyMult(mult)}`} onClick={onCycleMult}>{formatBuyMult(mult)}</button>
      </div>
      <div className="vc-scroll">
        {tab === 'stages' && STAGES.map((stage, i) => {
          const q = quoteSpeed(game, i, mult);
          return (
            <div key={stage.name} className="vc-row">
              <span className="vc-row-name"><strong>{stage.name}</strong> <small>Speed +10%/lv</small></span>
              <span className="vc-lv">Lv.{game.speed[i]}</span>
              <button type="button" className="vc-buy" data-tut={'buy-stage-' + i} disabled={!q.can} onClick={() => onBuySpeed(i)} aria-label={`Upgrade ${stage.name} speed`}>
                {q.cost === null ? 'MAX' : <><CurrencyAmount index={speedPayIndex(i)} amount={q.cost} size={11} />{q.tokens > 0 && <small className="vc-tok"><Hexagon size={9} aria-hidden="true" />{formatHud(q.tokens)}</small>}{q.count > 1 && <small>×{q.count}</small>}</>}
              </button>
            </div>
          );
        })}

        {tab === 'bots' && STAGES.map((stage, i) => {
          const bot = game.bots[i]!;
          const kinds: BotUpgrade[] = i === 0 ? ['out', 'speed'] : ['out', 'eff'];
          return (
            <section key={stage.name} className="vc-botblock">
              <div className="vc-row">
                <span className="vc-row-name vc-botname"><BotSprite index={i} tier={game.cosmetics.sprite} size={22} /><strong>{stage.bot}</strong> <small>{stage.name}</small></span>
                {!bot.licensed && (
                  <button type="button" className="vc-buy" disabled={game.tokens < stage.license} onClick={() => onLicense(i)} aria-label={`License ${stage.bot}`}>
                    <Hexagon size={10} aria-hidden="true" /> {formatHud(stage.license)}
                  </button>
                )}
                {bot.licensed && <span className="vc-lv">Licensed</span>}
              </div>
              {bot.licensed && kinds.map((kind) => {
                const q = quoteBotUpgrade(game, i, kind, mult);
                const label = kind === 'out' ? 'Output +10%/lv' : kind === 'speed' ? 'Speed +5%/lv' : 'Input cost −3%/lv';
                return (
                  <div key={kind} className="vc-row vc-subrow">
                    <span className="vc-row-name"><small>{label}</small></span>
                    <span className="vc-lv">Lv.{bot[kind]}</span>
                    <button type="button" className="vc-buy" disabled={!q.can} onClick={() => onBotUpgrade(i, kind)} aria-label={`${stage.bot} ${label}`}>
                      {q.cost === null ? 'MAX' : <><Hexagon size={10} aria-hidden="true" /> {formatHud(q.cost)}</>}
                    </button>
                  </div>
                );
              })}
            </section>
          );
        })}

        {tab === 'apps' && (
          <>
            <div className="vc-row">
              <span className="vc-row-name"><strong>Collect All</strong> <small>Adds a Collect All button to the resource bar</small></span>
              {game.collectAll ? <span className="vc-lv">Owned</span> : (
                <button type="button" className="vc-buy" disabled={game.tokens < COLLECT_ALL_COST} onClick={onCollectAll}>
                  <Hexagon size={10} aria-hidden="true" /> {formatHud(COLLECT_ALL_COST)}
                </button>
              )}
            </div>
            {next && (
              <div className="vc-row">
                <span className="vc-row-name"><strong>Deploy App {game.apps.length + 1}</strong> <small><RecipeText recipe={recipeList(next)} /></small></span>
                <button type="button" className="vc-buy" data-tut="deploy" disabled={!canPayRecipe(game, next)} onClick={onDeploy}>Deploy</button>
              </div>
            )}
            <h2>Editions{game.apps.length > 0 && <span className="vc-saved-boosts" aria-label={`${game.savedBoosts} of ${game.apps.length} saved free boosts`} title="Saved free boosts"><Zap size={12} aria-hidden="true" /> {game.savedBoosts}/{game.apps.length}</span>}</h2>
            {game.apps.length === 0 && <p className="vc-muted">No apps deployed yet.</p>}
            {game.apps.map((app, k) => {
              const recipe = app.edition < 3 ? editionRecipe(k, app.edition + 1) : null;
              return (
                <div key={app.id} className="vc-row">
                  <span className="vc-row-name vc-botname"><AppIcon app={app} size={24} /><strong>{app.name}</strong> <small>BitSoft {EDITIONS[app.edition]}{recipe && <> → {EDITIONS[app.edition + 1]} · <RecipeText recipe={recipeList(recipe)} /></>}</small></span>
                  {(() => {
                    const boosting = app.boostUntil > now;
                    const hasFree = app.freeBoost || game.savedBoosts > 0;
                    return (
                      <button type="button" className={'vc-boost' + (boosting ? ' active' : '')} disabled={boosting || !hasFree} onClick={() => onBoost(app.id)}
                        aria-label={boosting ? `${app.name} boosted` : `Boost ${app.name}${hasFree ? ', free' : ''}`} title={hasFree ? 'Free boost' : undefined}>
                        <Zap size={15} aria-hidden="true" />
                        {boosting ? <small>{formatTimer((app.boostUntil - now) / 1000)}</small> : hasFree ? <em>FREE</em> : null}
                      </button>
                    );
                  })()}
                  {recipe ? (
                    <button type="button" className="vc-buy" disabled={!canPayRecipe(game, recipe)} onClick={() => onEdition(app.id)}>Upgrade</button>
                  ) : <span className="vc-lv">Latest</span>}
                </div>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}
