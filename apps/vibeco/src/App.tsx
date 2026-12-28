import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ACHIEVEMENTS_STORE, AboutSheet, AchievementToast, AchievementsMenuEntry, AchievementsScreen, ConfirmSheet, HelpSheet, LegalNotice,
  SaveFailureBanner, SideMenu, StartupScreen, Toast, acknowledgeLegalNotice, createAchievements, createResetPlan,
  discussionsCategoryUrl, hasAcknowledgedLegalNotice, openAppDatabase, registerServiceWorker, useBackToClose, useInstallPrompt, useStartupLoad,
  useToast, ModalSheet, type Achievements, type AppDatabase, type ValidBackup,
} from '@hp/shared';
import { APP_ID, BASE_PATH, LEGAL_DETAILS, SITE } from './config/site';
import { HELP } from './config/help';
import * as actions from './lib/actions';
import { nextBuyMult } from './lib/bulk';
import { ACHIEVEMENTS, earnedIds } from './lib/achievements';
import { playSound, setMusic } from './lib/audio';
import { nextBotSelection, tapKeepsBotSelection } from './lib/botSelect';
import { RETRAIN_TOKENS, type SkillId } from './lib/config';
import { DATA_STORE, DATA_VERSION, encodeSave, sanitizeData } from './lib/data';
import { devEnabled, devGrant, devOffer, devShip, devWarp } from './lib/dev';
import { bucketDone } from './lib/economy';
import { isHorsePocket, realApp, sendChat } from './lib/eggs';
import { advance, canBuild, checkIn, type AwaySummary } from './lib/engine';
import { foundStudio, newGame } from './lib/state';
import { advanceTutorial, aimAtNewApp, grantTutorialSlot, type TutorialUi } from './lib/tutorial';
import type { GameState } from './lib/types';
import { BetaTest } from './components/BetaTest';
import { Bots } from './components/Bots';
import { DevBar, type DevAction } from './components/DevBar';
import { Header, Toolbar, type Tab } from './components/Chrome';
import { GameMenu } from './components/GameMenu';
import { Portal, type Joke } from './components/Portal';
import { AwaySheet, CashSheet, OfferSheet, OptionsSheet, ShipSheet, StudioSheet } from './components/Sheets';
import { SkillSheet } from './components/SkillSheet';
import { StartScreen } from './components/StartScreen';
import { Terminal } from './components/Terminal';
import { Tutorial } from './components/Tutorial';
import { Upgrades, type UpgradeActions, type UpgradeTab } from './components/Upgrades';

const DEV = devEnabled(window.location.search);
const RESET_PLAN = createResetPlan({ appId: APP_ID, basePath: BASE_PATH });

interface Loaded {
  database: AppDatabase;
  achievements: Achievements;
  game: GameState;
  damaged: boolean;
}

/** Reads the save. A save that fails its checks is set aside, not overwritten. */
async function readSave(database: AppDatabase, onDamaged?: () => void): Promise<GameState> {
  const fields = await database.loadFields(DATA_STORE);
  if (typeof fields.save !== 'string') return newGame(Date.now());
  const game = sanitizeData(fields);
  if (game) return game;
  await database.writeMeta('damaged_save', fields.save);
  onDamaged?.();
  return newGame(Date.now());
}

async function load(): Promise<Loaded> {
  const database = await openAppDatabase({ appId: APP_ID, stores: [DATA_STORE, ACHIEVEMENTS_STORE] });
  const achievements = createAchievements({ database, list: ACHIEVEMENTS });
  let damaged = false;
  const game = await readSave(database, () => (damaged = true));
  await achievements.load();
  return { database, achievements, game, damaged };
}

/** While playing, Back returns to the title screen. Rendered before any sheet so sheets close first. */
function BackToTitle({ onBack }: { onBack: () => void }) {
  useBackToClose(true, onBack);
  return null;
}

export default function App() {
  const startup = useStartupLoad(load);
  if (startup.status === 'ready') return <Game {...startup.value} />;
  return <StartupScreen appName={SITE.name} failure={startup.status === 'failed' ? { unavailable: startup.unavailable } : undefined} />;
}

function Game({ database, achievements, game: initial, damaged }: Loaded) {
  const [game, setGame] = useState(initial);
  const latest = useRef(initial);
  const [now, setNow] = useState(() => Date.now());
  const [screen, setScreen] = useState<'title' | 'game'>('title');
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('portal');
  const [upgradeTab, setUpgradeTab] = useState<UpgradeTab>('pipeline');
  const [skillBot, setSkillBot] = useState<number | null>(null);
  const [selectedBot, setSelectedBot] = useState<number | null>(null);
  const [ci, setCi] = useState(0);
  const [focus, setFocus] = useState<number | null>(null);
  const [openApp, setOpenApp] = useState<string | null>(null);
  const [shipOpen, setShipOpen] = useState(false);
  const [cashOpen, setCashOpen] = useState(false);
  const [offerOpen, setOfferOpen] = useState(true);
  const [away, setAway] = useState<AwaySummary | null>(null);
  const [joke, setJoke] = useState<Joke | null>(null);
  const [bubble, setBubble] = useState<string | null>(null);
  const [retrainAsk, setRetrainAsk] = useState<{ bot: number; skill: SkillId } | null>(null);
  const [acceptAsk, setAcceptAsk] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuView, setMenuView] = useState<'root' | 'acquisition'>('root');
  const [helpOpen, setHelpOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const [acknowledged, setAcknowledged] = useState(() => hasAcknowledgedLegalNotice(APP_ID));
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const { toast, showToast, dismissToast } = useToast();
  const { installed, install } = useInstallPrompt(SITE.fullName);

  useEffect(() => {
    if (damaged) showToast('Save couldn’t be read.');
  }, [damaged, showToast]);

  const save = useCallback(() => void database.saveFields(DATA_STORE, { save: encodeSave(latest.current) }), [database]);
  const commit = useCallback(
    (next: GameState) => {
      latest.current = next;
      setGame(next);
      for (const id of earnedIds(next)) achievements.earn(id);
    },
    [achievements]
  );
  /** Applies a change to a copy of the state. */
  const act = useCallback(
    <T,>(change: (state: GameState) => T): T => {
      const next = structuredClone(latest.current);
      const result = change(next);
      commit(next);
      return result;
    },
    [commit]
  );

  const ui: TutorialUi = { tab, upgradeTab, selectedBot };
  // AI Chat drops messages that scrolled off the top; this doesn't touch the tutorial or save.
  const trimChat = useCallback((count: number) => act((s) => { s.chat.splice(0, Math.min(count, s.chat.length - 1)); }), [act]);
  // With a bot selected in AI Chat, a tap anywhere but a bot or a CI pipeline clears the selection.
  // Listening for click (not pointerdown) leaves scrolling alone, and not stopping the event lets
  // whatever was tapped still do its job.
  useEffect(() => {
    if (tab !== 'bots' || selectedBot === null) return;
    const onClick = (event: MouseEvent) => {
      const node = event.target;
      const target = node instanceof Element ? node : node instanceof Node ? node.parentElement : null;
      if (!tapKeepsBotSelection(target)) setSelectedBot(null);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [tab, selectedBot]);
  /** An action from a tap: apply it, move the tutorial on, save, and play a sound if it worked. */
  const run = (change: (state: GameState) => unknown, sound: 'buy' | 'ship' | 'key' | 'bug' | null = 'buy', nextUi: Partial<TutorialUi> = {}) => {
    const ok = act((s) => {
      const inTutorial = s.tutorial >= 0;
      const result = change(s);
      if (inTutorial) advanceTutorial(s, { ...ui, ...nextUi });
      grantTutorialSlot(s);
      if (inTutorial && s.tutorial < 0) aimAtNewApp(s);
      return result;
    });
    if (ok !== false && sound && latest.current.settings.sfx) playSound(sound);
    save();
    return ok;
  };

  useEffect(() => {
    void registerServiceWorker(BASE_PATH, { dev: import.meta.env.DEV });
  }, []);

  // The game clock, check-in, bot alerts and autosave. It rests on the title screen, so
  // Continue catches up on the time away in one go.
  const playing = screen === 'game';
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) save();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', save);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', save);
    };
  }, [save]);
  useEffect(() => {
    if (!playing) return;
    let beats = 0;
    let lastAlert = latest.current.chat.filter((m) => m.alert).length;
    let bubbleTimer = 0;
    const beat = () => {
      if (document.hidden) return;
      const at = Date.now();
      const before = latest.current.chat[latest.current.chat.length - 1];
      const result = act((s) => {
        const summary = advance(s, at);
        return { summary, tokens: checkIn(s, at) };
      });
      setNow(at);
      const returned = result.summary && result.summary.ms > 120_000 ? result.summary : null;
      // Back after a while, the check-in is listed in the summary; otherwise it gets a toast.
      if (returned) setAway({ ...returned, checkIn: result.tokens });
      else if (result.tokens > 0) showToast(`Daily check-in: +${result.tokens} Tokens`);
      const last = latest.current.chat[latest.current.chat.length - 1];
      const alerts = latest.current.chat.filter((m) => m.alert).length;
      if (last?.alert && (last.text !== before?.text || alerts > lastAlert)) {
        setBubble(last.from);
        window.clearTimeout(bubbleTimer);
        bubbleTimer = window.setTimeout(() => setBubble(null), 4500);
      }
      lastAlert = alerts;
      if (++beats % 8 === 0) save();
    };
    const first = window.setTimeout(beat, 0);
    const timer = window.setInterval(beat, 250);
    document.addEventListener('visibilitychange', beat);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      window.clearTimeout(bubbleTimer);
      document.removeEventListener('visibilitychange', beat);
      save();
    };
  }, [playing, act, save, showToast]);

  // Another tab saved while this one was in the background: take its game.
  useEffect(
    () =>
      database.onChangedElsewhere((stores) => {
        if (document.hidden && stores.has(DATA_STORE)) void readSave(database).then(commit);
      }),
    [database, commit]
  );

  useEffect(() => {
    setMusic(game.settings.music);
    return () => setMusic(false);
  }, [game.settings.music]);

  const play = () => {
    // Land where the tutorial is pointing, so its target is on screen.
    const step = latest.current.tutorial;
    if (step === 0) setTab('portal');
    else if (step === 1) setTab('terminal');
    else if (step === 5 || step === 6) {
      setTab('bots');
      if (step === 6) setSelectedBot(0);
    } else if (step === 8 || step === 9) {
      setTab('upgrades');
      if (step === 9) setUpgradeTab('pipeline');
    } else if (step === 7) {
      setTab('terminal');
    }
    setOfferOpen(true);
    setScreen('game');
  };
  const toTitle = () => {
    setOpenApp(null);
    setCashOpen(false);
    setShipOpen(false);
    setJoke(null);
    setBubble(null);
    setRetrainAsk(null);
    setSkillBot(null);
    setAcceptAsk(false);
    setScreen('title');
  };
  const setting = (key: 'sfx' | 'music') => run((s) => (s.settings[key] = !s.settings[key]), null);

  const goTab = (next: Tab) => {
    if (next === 'menu') setMenuView('root');
    setTab(next);
    setOpenApp(null);
    if (next === 'bots') setBubble(null);
    run((s) => {
      if (next === 'bots') s.unread = 0;
    }, null, { tab: next });
  };

  const newReady = canBuild(game, 'new') && bucketDone(game, 'new');
  const founded = game.studio !== null;
  const showShip = founded && newReady && (shipOpen || game.tutorial === 2 || game.tutorial === 1);
  const showOffer = founded && game.tutorial < 0 && game.prestige.offer !== null && offerOpen && !away;
  const app = game.apps.find((a) => a.id === openApp) ?? null;

  const enter = (heldRepeat = false) => {
    const index = Math.min(ci, game.cis.length - 1);
    const ok = run((s) => actions.pressEnter(s, index, Date.now(), heldRepeat === true), 'key');
    if (ok) setFocus(null);
  };

  const secret = (egg: string, message?: string) => {
    if (message) showToast(message);
    run((s) => actions.findEgg(s, egg), null);
  };

  const upgradeActions: UpgradeActions = {
    hardware: (key, mult) => run((s) => actions.buyHardware(s, key, mult)),
    qol: (key) => run((s) => actions.unlockQol(s, key)),
    stage: (i) => run((s) => actions.buyStage(s, i, s.settings.buyMult)),
    cycleMult: () => run((s) => (s.settings.buyMult = nextBuyMult(s.settings.buyMult)), null),
    tool: (key) => run((s) => actions.buyTool(s, key, s.settings.buyMult)),
    autoCash: () =>
      run((s) => {
        if (!s.autoCashUnlocked) return actions.unlockAutoCash(s);
        s.autoCashOn = !s.autoCashOn;
        return true;
      }),
    promote: (bot) => run((s) => actions.promoteBot(s, bot)),
    skills: setSkillBot,
    agents: () => run((s) => actions.buyAgents(s, s.settings.buyMult)),
    boost: (id) => run((s) => actions.boostApp(s, id, Date.now())),
    update: (id) => run((s) => actions.updateApp(s, id), 'ship'),
    ship: () => setShipOpen(true),
  };

  const dev = (action: DevAction) => {
    const index = Math.min(ci, latest.current.cis.length - 1);
    if (action === 'warp') {
      const summary = act((s) => devWarp(s, Date.now()));
      if (summary) setAway(summary);
      save();
    } else if (action === 'ship') {
      const result = run((s) => devShip(s, index) ?? false, 'ship');
      if (result === 'ready') setShipOpen(true);
    } else if (action === 'offer') {
      run(devOffer, null);
      setOfferOpen(true);
    } else run((s) => devGrant(s, action), 'buy');
  };

  const accept = () => {
    setAcceptAsk(false);
    setTab('portal');
    setCi(0);
    setSelectedBot(null);
    commit(actions.acceptOffer(latest.current, Date.now()));
    save();
  };

  const menuProps = useMemo(
    () => ({
      exportData: () => ({ version: DATA_VERSION, data: { save: encodeSave(latest.current) } }),
      prepareImport: (backup: ValidBackup) => {
        if (backup.dataVersion > DATA_VERSION) {
          return { ok: false as const, error: 'This backup is from a newer ' + SITE.name + '. Update the app and try again.' };
        }
        const next = sanitizeData(backup.data);
        if (!next) return { ok: false as const, error: 'That backup has no usable ' + SITE.name + ' data.' };
        return {
          ok: true as const,
          pending: {
            summary: 'This replaces your studio on this device with the backup' + (backup.exportedAt ? ' from ' + backup.exportedAt : '') + '.',
            apply: () => {
              // No catch-up for the time since the backup, and today's check-in can't be claimed twice.
              const current = latest.current;
              next.lastSeen = Date.now();
              next.maxSeen = Math.max(current.maxSeen, next.lastSeen);
              if (current.checkin.day > next.checkin.day) next.checkin = current.checkin;
              setSelectedBot(null);
              setOpenApp(null);
              setCi(0);
              commit(next);
              save();
            },
          },
        };
      },
    }),
    [commit, save]
  );

  const handleInstall = async () => {
    const result = await install();
    if (result.outcome !== 'accepted') showToast(result.message);
  };

  return (
    <div className={'vc-app bg-' + game.unlocks.bg + ' crt-' + game.unlocks.crt}>
      {playing && <BackToTitle onBack={toTitle} />}
      {!playing && (
        <StartScreen studioName={game.studio?.name ?? null} menuRef={menuButtonRef} menuOpen={menuOpen} onOpenMenu={() => setMenuOpen(true)}
          onPlay={play} onOptions={() => setOptionsOpen(true)} />
      )}
      {optionsOpen && (
        <OptionsSheet game={game} onClose={() => setOptionsOpen(false)} onSetting={setting}
          onData={() => { setOptionsOpen(false); setMenuOpen(true); }} />
      )}
      <SaveFailureBanner appId={APP_ID} exportData={menuProps.exportData} />

      {playing && (
      <>
      {DEV && <DevBar onAction={dev} />}
      <Header game={game} menuRef={menuButtonRef} menuOpen={menuOpen} onOpenMenu={() => setMenuOpen(true)} onCashIn={() => game.tutorial < 0 && setCashOpen(true)}
        onPipeline={() => { goTab('upgrades'); setUpgradeTab('pipeline'); }} onHardware={() => { goTab('upgrades'); setUpgradeTab('hardware'); }}
        onAcquisition={() => { goTab('menu'); setMenuView('acquisition'); }} aboveSheet={cashOpen} />
      <main className="vc-main">
        {tab === 'portal' && (
          <Portal game={game} now={now} onPlus={() => { setCi(0); goTab('terminal'); run((s) => actions.retarget(s, 0, 'new'), null, { tab: 'terminal' }); }}
            onOpenApp={setOpenApp} onCashIn={() => setCashOpen(true)} onSecret={secret} onJoke={setJoke}
            onToggleAutoCash={() => run((s) => (s.autoCashOn = !s.autoCashOn), null)} onToggleSniper={() => run((s) => (s.spikeSniperOn = !s.spikeSniperOn), null)} />
        )}
        {tab === 'terminal' && (
          <Terminal game={game} now={now} ci={Math.min(ci, game.cis.length - 1)} focus={focus} skin={game.apps.find((a) => a.id === game.cis[ci]?.target)?.edition ?? 0}
            onCi={setCi} onFocus={(i) => setFocus(i === focus ? null : i)} onRetarget={(target) => run((s) => actions.retarget(s, ci, target), null)}
            onEnter={enter} onShip={() => setShipOpen(true)} onUpdate={upgradeActions.update}
            onAutoAssign={() => run((s) => actions.autoAssign(s, Date.now()) > 0)} onToggleAutoUpdate={() => run((s) => (s.autoUpdateOn = !s.autoUpdateOn), null)}
            onToggleAutoRetarget={() => run((s) => (s.autoRetargetOn = !s.autoRetargetOn), null)} />
        )}
        {tab === 'upgrades' && (
          <Upgrades game={game} now={now} tab={upgradeTab} on={upgradeActions}
            onTab={(next) => { setUpgradeTab(next); run(() => true, null, { upgradeTab: next }); }} />
        )}
        {tab === 'bots' && (
          <Bots game={game} now={now} selected={selectedBot}
            onSelect={(bot) => {
              const next = nextBotSelection(selectedBot, bot);
              setSelectedBot(next);
              run(() => true, null, { selectedBot: next });
            }}
            onAssign={(target) => selectedBot !== null && run((s) => actions.toggleAssign(s, selectedBot, target))}
            onAutoAssign={() => run((s) => actions.autoAssign(s, Date.now()) > 0)}
            onTrimChat={trimChat}
            onSend={(text) => {
              const egg = run((s) => {
                const found = sendChat(s, text, Date.now());
                s.unread = 0;
                return found;
              }, 'key');
              if (egg) showToast('Secret found.');
            }} />
        )}
        {tab === 'menu' && (
          <GameMenu key={menuView} initialView={menuView} game={game} now={now}
            onSetting={setting}
            onTitle={toTitle}
            onStyle={(kind, value) => run((s) => {
              if (kind === 'skin') s.unlocks.skin = Number(value);
              else s.unlocks[kind] = String(value);
            }, null)}
            onPerm={(key) => run((s) => actions.buyPerm(s, key))}
            onRequest={() => run((s) => actions.requestOffer(s, Date.now()))}
            onViewOffer={() => setOfferOpen(true)} />
        )}
      </main>
      <Toolbar tab={tab} unread={game.unread} bubble={tab === 'bots' ? null : bubble} onTab={goTab} />

      {app && (
        <BetaTest key={app.id + app.edition} game={game} app={app} now={now} onClose={() => setOpenApp(null)}
          onBug={(bug) => run((s) => actions.squashBug(s, app.id, bug), 'bug')}
          onShareBug={() => run((s) => actions.squashShareBug(s, app.id, Date.now()) > 0, 'bug')}
          onBoostBug={() => run((s) => actions.squashBoostBug(s, app.id, Date.now()), 'bug')}
          onTarget={(index) => run((s) => actions.retarget(s, index, app.id), null)} />
      )}

      {acknowledged && !founded && (
        <StudioSheet onBack={toTitle} onFound={(name, emblem) => run((s) => {
          foundStudio(s, name, emblem);
          if (isHorsePocket(name)) actions.findEgg(s, 'studio-hp');
        }, 'ship')} />
      )}
      {showShip && (
        <ShipSheet game={game} onClose={() => { setShipOpen(false); if (game.tutorial >= 0) toTitle(); }}
          onShip={(input) => {
            setShipOpen(false);
            setTab('portal');
            const shipped = run((s) => {
              const made = actions.shipApp(s, input, Date.now());
              if (made && realApp(made.name)) actions.findEgg(s, 'app-hp');
              return made !== null;
            }, 'ship', { tab: 'portal' });
            if (shipped && latest.current.apps.length === 1) {
              setBubble(latest.current.bots[0]?.name ?? null);
              window.setTimeout(() => setBubble(null), 6000);
            }
          }} />
      )}
      {skillBot !== null && (
        <SkillSheet game={game} now={now} bot={skillBot} onClose={() => setSkillBot(null)}
          onTrain={(skill) => run((s) => actions.trainSkill(s, skillBot, skill, s.settings.buyMult))}
          onRetrain={(skill) => { setSkillBot(null); setRetrainAsk({ bot: skillBot, skill }); }} />
      )}
      {cashOpen && <CashSheet game={game} now={now} onClose={() => setCashOpen(false)} onBuy={(currency) => run((s) => actions.cashIn(s, currency, Date.now()))} />}
      {away && founded && <AwaySheet summary={away} onClose={() => setAway(null)} />}
      {showOffer && !acceptAsk && (
        <OfferSheet game={game} onClose={() => setOfferOpen(false)} onAccept={() => setAcceptAsk(true)} onDecline={() => run((s) => actions.declineOffer(s), null)} />
      )}
      {joke && (
        <ModalSheet open onClose={() => setJoke(null)} dismissStyle="x" kicker="VibeCo Dev" title={joke.title}>
          <p>{joke.text}</p>
        </ModalSheet>
      )}

      {founded && game.tutorial >= 0 && game.tutorial !== 2 && acknowledged && !showShip && !away && (
        <Tutorial key={game.tutorial} step={game.tutorial}
          onNext={() => run((s) => (s.tutorial += 1), null)}
          onSkip={() => run((s) => (s.tutorial = -1), null)} />
      )}

      </>
      )}

      {!acknowledged && (
        <LegalNotice appName={SITE.name} portalUrl={SITE.portalUrl} details={LEGAL_DETAILS}
          onAccept={() => { acknowledgeLegalNotice(APP_ID); setAcknowledged(true); }} />
      )}
      <ConfirmSheet open={retrainAsk !== null} title={`Retrain for ${RETRAIN_TOKENS} Tokens?`} body="The bot stops for 3 hours." confirmLabel="Retrain" tone="accent"
        onCancel={() => setRetrainAsk(null)}
        onConfirm={() => {
          if (retrainAsk) run((s) => actions.retrain(s, retrainAsk.bot, retrainAsk.skill, Date.now()));
          setRetrainAsk(null);
        }} />
      <ConfirmSheet open={acceptAsk} title="Sell the studio and start over?" confirmLabel="Accept offer" tone="accent" onCancel={() => setAcceptAsk(false)} onConfirm={accept} />

      <SideMenu id="app-menu" open={menuOpen} onClose={() => setMenuOpen(false)} restoreFocusRef={menuButtonRef} appId={APP_ID}
        appName={SITE.name} installName={SITE.fullName} database={database} portalName={SITE.portalName} portalUrl={SITE.portalUrl}
        onOpenHelp={() => setHelpOpen(true)} onOpenAbout={() => setAboutOpen(true)} onInstall={() => void handleInstall()} installed={installed}
        extraItems={<AchievementsMenuEntry achievements={achievements} onOpen={() => { setMenuOpen(false); setAchievementsOpen(true); }} />}
        resetPlan={RESET_PLAN} exportData={menuProps.exportData} prepareImport={menuProps.prepareImport} />
      <AchievementsScreen achievements={achievements} open={achievementsOpen} onClose={() => setAchievementsOpen(false)} restoreFocusRef={menuButtonRef} />
      <AchievementToast achievements={achievements} />
      <HelpSheet open={helpOpen} onClose={() => setHelpOpen(false)} appName={SITE.name} intro={HELP.intro}
        discussionsUrl={discussionsCategoryUrl(APP_ID)} sections={HELP.sections} restoreFocusRef={menuButtonRef} />
      <AboutSheet open={aboutOpen} onClose={() => setAboutOpen(false)} appName={SITE.fullName} description={SITE.description}
        portalName={SITE.portalName} portalUrl={SITE.portalUrl} makerName={SITE.makerName} makerUrl={SITE.makerUrl}
        disclaimer={SITE.disclaimer} restoreFocusRef={menuButtonRef} />
      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
