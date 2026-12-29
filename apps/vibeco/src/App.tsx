import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ACHIEVEMENTS_STORE, AboutSheet, AchievementToast, AchievementsMenuEntry, AchievementsScreen, ConfirmSheet, HelpSheet, LegalNotice,
  SaveFailureBanner, SideMenu, StartupScreen, Toast, acknowledgeLegalNotice, createAchievements, createResetPlan,
  discussionsCategoryUrl, hasAcknowledgedLegalNotice, openAppDatabase, registerServiceWorker, useBackToClose, useInstallPrompt, useStartupLoad,
  useToast, ModalSheet, type Achievements, type AppDatabase, type ValidBackup,
} from '@hp/shared';
import { APP_ID, BASE_PATH, LEGAL_DETAILS, SITE } from './config/site';
import { HELP } from './config/help';
import * as actions from './lib/actions';
import { revealAppColor } from './lib/unlocks';
import { ACHIEVEMENTS, earnedIds } from './lib/achievements';
import { playSound, setMusic } from './lib/audio';
import { OFFER_EXPIRE_MS, STAGES } from './lib/config';
import { DATA_STORE, DATA_VERSION, SLOT_COUNT, decodeSave, encodeSave, slotKey, type SlotInfo } from './lib/data';
import { dayKey, hasInputs } from './lib/economy';
import { RUBBER_DUCK_JOKES, isHorsePocket, realApp, sendChat } from './lib/eggs';
import { advance, expireOffer, postChat, type AwaySummary } from './lib/engine';
import { foundStudio, newGame } from './lib/state';
import type { GameState } from './lib/types';
import { AppView } from './components/AppView';
import { AiChat } from './components/Chat';
import { Header, Toolbar, type Tab } from './components/Chrome';
import { GameMenu } from './components/GameMenu';
import { Inbox } from './components/Inbox';
import { Portal, type Joke } from './components/Portal';
import { DeploySheet, OptionsSheet, StudioSheet } from './components/Sheets';
import { StartScreen } from './components/StartScreen';
import { Store } from './components/Store';
import { Terminal, type LogLine } from './components/Terminal';
import { AdPopup, FishFlop } from './components/AdPopup';
import { ADS, LOG_BURST_MAX_LINES, LOG_BURST_MAX_MS, LOG_BURST_MIN_LINES, LOG_BURST_MIN_MS, anyStageRunning, pressAdBait, tapAdLink, tickAdLink } from './lib/ads';
import { TERMINAL_LINES } from './lib/terminalLines';
import { Tutorial } from './components/Tutorial';
import { Upgrades, type UpgradeTab } from './components/Upgrades';

const RESET_PLAN = createResetPlan({ appId: APP_ID, basePath: BASE_PATH });
const LOG_LIMIT = 40;

interface Loaded {
  database: AppDatabase;
  achievements: Achievements;
  game: GameState;
  slot: number;
  slots: SlotInfo[];
}

function slotInfo(slot: number, blob: unknown): SlotInfo | null {
  const g = decodeSave(blob);
  return g ? { slot, studio: g.studio?.name ?? null, apps: g.apps.length, stars: g.stars, savedAt: g.lastSeen } : null;
}

async function load(): Promise<Loaded> {
  const database = await openAppDatabase({ appId: APP_ID, stores: [DATA_STORE, ACHIEVEMENTS_STORE] });
  const achievements = createAchievements({ database, list: ACHIEVEMENTS });
  const fields = await database.loadFields(DATA_STORE);
  const slot = typeof fields.activeSlot === 'number' && fields.activeSlot >= 0 && fields.activeSlot < SLOT_COUNT ? fields.activeSlot : 0;
  // The current slot autosaves into `save`; a manual Save copies it into that slot's record.
  const blob = typeof fields.save === 'string' ? fields.save : fields[slotKey(slot)];
  const game = decodeSave(blob) ?? newGame(Date.now());
  const slots = Array.from({ length: SLOT_COUNT }, (_, i) => slotInfo(i, fields[slotKey(i)])).filter((x): x is SlotInfo => x !== null);
  await achievements.load();
  return { database, achievements, game, slot, slots };
}

function BackHandler({ onBack }: { onBack: () => void }) {
  useBackToClose(true, onBack);
  return null;
}

export default function App() {
  const startup = useStartupLoad(load);
  if (startup.status === 'ready') return <Game {...startup.value} />;
  return <StartupScreen appName={SITE.name} failure={startup.status === 'failed' ? { unavailable: startup.unavailable } : undefined} />;
}

function Game({ database, achievements, game: initial, slot: initialSlot, slots: initialSlots }: Loaded) {
  const [game, setGame] = useState(initial);
  const latest = useRef(initial);
  const [now, setNow] = useState(() => Date.now());
  const [screen, setScreen] = useState<'title' | 'game'>('title');
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('terminal');
  const [upgradeTab, setUpgradeTab] = useState<UpgradeTab>('stages');
  const [inboxOpen, setInboxOpen] = useState(false);
  const [openApp, setOpenApp] = useState<string | null>(null);
  const [away, setAway] = useState<AwaySummary | null>(null);
  const [bubble, setBubble] = useState<string | null>(null);
  const bubbleTimer = useRef(0);
  const [joke, setJoke] = useState<Joke | null>(null);
  const [acceptAsk, setAcceptAsk] = useState(false);
  const [resetAsk, setResetAsk] = useState(false);
  const [editStudio, setEditStudio] = useState(false);
  const [deployOpen, setDeployOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const [acknowledged, setAcknowledged] = useState(() => hasAcknowledgedLegalNotice(APP_ID));
  const [log, setLog] = useState<LogLine[]>([]);
  const [adOpen, setAdOpen] = useState<number | null>(null);
  const [fish, setFish] = useState(false);
  const adAcc = useRef(0);
  const adClock = useRef(0);
  const adOpenRef = useRef<number | null>(null);
  useEffect(() => { adOpenRef.current = adOpen; }, [adOpen]);
  const [degauss, setDegauss] = useState(false);
  const effectTimers = useRef(new Set<number>());
  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      effectTimers.current.delete(id);
      fn();
    }, ms);
    effectTimers.current.add(id);
  };
  useEffect(() => {
    const timers = effectTimers.current;
    return () => {
      for (const id of timers) window.clearTimeout(id);
      timers.clear();
    };
  }, []);
  const slotRef = useRef(initialSlot);
  const [slots, setSlots] = useState<SlotInfo[]>(initialSlots);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const { toast, showToast, dismissToast } = useToast();
  const { installed, install } = useInstallPrompt(SITE.fullName);
  const rubber = useRef(0);
  const emptyTaps = useRef(0);
  const logTaps = useRef<number[]>([]);

  const pushLog = useCallback((line: string, ad?: number) => {
    setLog((old) => [...old, ad === undefined ? { text: line } : { text: line, ad }].slice(-LOG_LIMIT));
  }, []);
  const pushLines = useCallback((lines: LogLine[]) => {
    setLog((old) => [...old, ...lines].slice(-LOG_LIMIT));
  }, []);

  const save = useCallback(() => {
    void database.saveFields(DATA_STORE, { save: encodeSave(latest.current), activeSlot: slotRef.current });
  }, [database]);

  const commit = useCallback((next: GameState) => {
    latest.current = next;
    setGame(next);
    for (const id of earnedIds(next)) achievements.earn(id);
  }, [achievements]);

  const act = useCallback(<T,>(change: (state: GameState) => T): T => {
    const next = structuredClone(latest.current);
    const result = change(next);
    commit(next);
    return result;
  }, [commit]);

  const run = (change: (state: GameState) => unknown, sound: 'buy' | 'ship' | 'key' | 'bug' | null = 'buy') => {
    const ok = act(change);
    if (ok !== false && sound && latest.current.settings.sfx) playSound(sound);
    save();
    return ok;
  };

  useEffect(() => {
    void registerServiceWorker(BASE_PATH, { dev: import.meta.env.DEV });
  }, []);

  const playing = screen === 'game';
  useEffect(() => () => window.clearTimeout(bubbleTimer.current), [playing]);
  const awayRef = useRef(false);
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) {
        awayRef.current = true;
        save();
      }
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
    const beat = () => {
      const at = Date.now();
      const returning = awayRef.current || at - latest.current.lastSeen > 120_000;
      if (document.hidden && !returning) return;
      const beforeAlert = latest.current.lastChatAt;
      const summary = act((s) => {
        const result = advance(s, at, !returning);
        if (tab === 'bots') s.unread = 0;
        return result;
      });
      awayRef.current = false;
      setNow(at);
      if (returning && summary) {
        setAway(summary);
        setOpenApp(null);
        setInboxOpen(false);
        setTab('terminal');
      }
      if (latest.current.lastChatAt !== beforeAlert) {
        const last = [...latest.current.chat].reverse().find((m) => m.alert);
        if (last && tab !== 'bots') {
          setBubble(last.from);
          window.clearTimeout(bubbleTimer.current);
          bubbleTimer.current = window.setTimeout(() => setBubble(null), 4500);
        }
      }
      if (++beats % 8 === 0) save();
    };
    const first = window.setTimeout(beat, 0);
    const timer = window.setInterval(beat, 250);
    document.addEventListener('visibilitychange', beat);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', beat);
      save();
    };
  }, [playing, act, save, tab]);


  useEffect(() => {
    if (!playing) return;
    let timer = 0;
    const schedule = () => {
      const wait = LOG_BURST_MIN_MS + Math.random() * (LOG_BURST_MAX_MS - LOG_BURST_MIN_MS);
      timer = window.setTimeout(() => {
        if (!document.hidden && anyStageRunning(latest.current)) {
          const count = LOG_BURST_MIN_LINES + Math.floor(Math.random() * (LOG_BURST_MAX_LINES - LOG_BURST_MIN_LINES + 1));
          const lines: LogLine[] = [];
          for (let n = 0; n < count; n++) lines.push({ text: TERMINAL_LINES[Math.floor(Math.random() * TERMINAL_LINES.length)]! });
          pushLines(lines);
        }
        schedule();
      }, wait);
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, [playing, pushLines]);

  useEffect(() => {
    if (!playing) return;
    adClock.current = Date.now();
    const timer = window.setInterval(() => {
      const at = Date.now();
      const elapsed = at - adClock.current;
      adClock.current = at;
      const eligible = tab === 'terminal' && !inboxOpen && adOpenRef.current === null && !document.hidden && anyStageRunning(latest.current);
      const rolled = act((s) => tickAdLink(s, adAcc.current, elapsed, at, eligible));
      adAcc.current = rolled.acc;
      if (rolled.ad !== null) {
        pushLog(ADS[rolled.ad]!.link, rolled.ad);
        save();
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [playing, tab, inboxOpen, act, pushLog, save]);

  useEffect(() => {
    setMusic(game.settings.music);
    return () => setMusic(false);
  }, [game.settings.music]);

  const play = () => {
    setTab('terminal');
    setInboxOpen(false);
    setScreen('game');
  };
  const toTitle = () => {
    setOpenApp(null);
    setInboxOpen(false);
    setAway(null);
    setBubble(null);
    setScreen('title');
    save();
  };
  const setting = (key: 'sfx' | 'music') => run((s) => (s.settings[key] = !s.settings[key]), null);

  const goTab = (next: Tab) => {
    setInboxOpen(false);
    setOpenApp(null);
    const landing = tab === next ? 'terminal' : next;
    setTab(landing);
    if (landing === 'bots') {
      setBubble(null);
      run((s) => {
        s.unread = 0;
      }, null);
    }
  };

  const overlayOpen = tab !== 'terminal' || inboxOpen;
  const tapStage = (i: number) => {
    const s0 = latest.current;
    if (i === 4 && !s0.stages[4]!.running && !hasInputs(s0, 4)) {
      rubber.current++;
      if (rubber.current >= 5) {
        rubber.current = 0;
        pushLog(RUBBER_DUCK_JOKES[Math.floor(Math.random() * RUBBER_DUCK_JOKES.length)]!);
        run((s) => actions.findEgg(s, 'rubber-duck'), null);
      }
      return;
    }
    if (i === 4) rubber.current = 0;
    run((s) => actions.tapStage(s, i), 'key');
  };

  const onLogTap = () => {
    const t = Date.now();
    logTaps.current = [...logTaps.current.filter((x) => t - x < 1500), t];
    if (logTaps.current.length >= 5) {
      logTaps.current = [];
      setDegauss(true);
      later(() => setDegauss(false), 900);
      run((s) => actions.findEgg(s, 'crt-degauss'), null);
    }
  };

  const refreshSlots = async () => {
    const fields = await database.loadFields(DATA_STORE);
    setSlots(Array.from({ length: SLOT_COUNT }, (_, i) => slotInfo(i, fields[slotKey(i)])).filter((x): x is SlotInfo => x !== null));
  };

  const saveSlot = async (target: number) => {
    await database.saveFields(DATA_STORE, { [slotKey(target)]: encodeSave(latest.current) });
    await refreshSlots();
  };
  const loadSlot = async (target: number) => {
    const fields = await database.loadFields(DATA_STORE);
    const g = decodeSave(fields[slotKey(target)]);
    if (!g) return;
    g.lastSeen = Date.now();
    slotRef.current = target;
    commit(g);
    setLog([]);
    setTab('terminal');
    save();
  };

  const menuProps = useMemo(() => ({
    exportData: () => ({ version: DATA_VERSION, data: { save: encodeSave(latest.current) } }),
    prepareImport: (backup: ValidBackup) => {
      if (backup.dataVersion > DATA_VERSION) return { ok: false as const, error: 'This backup is from a newer ' + SITE.name + '. Update the app and try again.' };
      const raw = backup.data && typeof backup.data === 'object' ? (backup.data as Record<string, unknown>).save : null;
      const next = decodeSave(raw);
      if (!next) return { ok: false as const, error: 'That backup has no usable ' + SITE.name + ' data.' };
      return {
        ok: true as const,
        pending: {
          summary: 'This replaces the current slot on this device with the backup' + (backup.exportedAt ? ' from ' + backup.exportedAt : '') + '.',
          apply: () => {
            next.lastSeen = Date.now();
            commit(next);
            save();
          },
        },
      };
    },
  }), [commit, save]);

  const handleInstall = async () => {
    const result = await install();
    if (result.outcome !== 'accepted') showToast(result.message);
  };

  const founded = game.studio !== null;
  const today = dayKey(now);
  useLayoutEffect(() => {
    const offer = latest.current.inbox.offer;
    if (offer && now - offer.arrivedAt >= OFFER_EXPIRE_MS) act((s) => expireOffer(s, now));
  }, [game, now, act]);
  const unread = (game.inbox.offer && now - game.inbox.offer.arrivedAt < OFFER_EXPIRE_MS && game.inbox.readOfferAt !== game.inbox.offer.arrivedAt ? 1 : 0)
    + (actions.bonusAvailable(game, now) && game.inbox.bonusSeenDay !== today ? 1 : 0);
  const app = game.apps.find((a) => a.id === openApp) ?? null;
  const tutStep = game.tutorial;

  return (
    <div className={'vc-app crt-' + game.cosmetics.crt + ' look-' + game.cosmetics.visual + (game.cosmetics.visual === '3' ? ' modern' : ' pixel')}>
      {playing && tab === 'terminal' && !inboxOpen && !app && adOpen === null && <BackHandler onBack={toTitle} />}
      {playing && tab === 'terminal' && !inboxOpen && !app && adOpen === null && away && founded && <BackHandler onBack={() => setAway(null)} />}
      {adOpen !== null && <BackHandler onBack={() => setAdOpen(null)} />}
      {playing && overlayOpen && !app && <BackHandler onBack={() => { setInboxOpen(false); setTab('terminal'); }} />}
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
          <Header game={game} menuRef={menuButtonRef} menuOpen={menuOpen} onOpenMenu={() => setMenuOpen(true)} unread={unread}
            onInbox={() => {
              setInboxOpen(true);
              setTab('terminal');
              emptyTaps.current = 0;
              run((s) => {
                if (s.inbox.offer) s.inbox.readOfferAt = s.inbox.offer.arrivedAt;
                s.inbox.bonusSeenDay = dayKey(Date.now());
              }, null);
            }}
            onCollectAll={() => run((s) => actions.collectAll(s))}
            onToggleAuto={() => run((s) => actions.toggleAutoCollect(s), null)} />
          <main className="vc-main">
            <Terminal game={game} log={log} away={founded ? away : null} onCloseAway={() => setAway(null)} degauss={degauss} onTap={tapStage} onLogTap={onLogTap} onAdLink={(index, ad) => {
                run((s) => tapAdLink(s, Date.now()), null);
                setLog((old) => old.filter((line, i) => i !== index && line.ad === undefined));
                setAdOpen(ad);
              }} />
            {tab === 'store' && (
              <Store game={game} onPerk={(key) => run((s) => actions.buyPerk(s, key))} onBuy={(id) => run((s) => actions.buyCosmetic(s, id))}
                onEquip={(id) => run((s) => actions.equipCosmetic(s, id), null)} onClaim={(egg) => run((s) => actions.claimEgg(s, egg))} />
            )}
            {tab === 'upgrades' && (
              <Upgrades game={game} tab={upgradeTab} onTab={setUpgradeTab}
                onCycleMult={() => run((s) => actions.cycleBuyMult(s), null)}
                onBuySpeed={(i) => run((s) => actions.buySpeed(s, i))}
                onLicense={(i) => run((s) => actions.licenseBot(s, i))}
                onBotUpgrade={(i, kind) => run((s) => actions.buyBotUpgrade(s, i, kind))}
                onDeploy={() => setDeployOpen(true)}
                onEdition={(id) => run((s) => actions.upgradeEdition(s, id), 'ship')}
                onCollectAll={() => run((s) => actions.buyCollectAll(s))}
                onBoost={(id) => run((s) => actions.boostApp(s, id, Date.now()))}
                now={now} />
            )}
            {tab === 'portal' && (
              <Portal game={game} onOpenApp={(id) => { run((s) => revealAppColor(s, id), null); setOpenApp(id); }} onSecret={(egg) => run((s) => actions.findEgg(s, egg), null)} onJoke={setJoke} onOpenUpgrades={() => { setUpgradeTab('apps'); goTab('upgrades'); }} />
            )}
            {tab === 'bots' && (
              <AiChat game={game} now={now}
                onSend={(text) => {
                  const egg = run((s) => sendChat(s, text), 'key');
                  if (egg) showToast('Secret found.');
                }}
                onKudos={(bot) => {
                  run((s) => {
                    if (!actions.kudos(s, bot, Date.now())) return false;
                    postChat(s, STAGES[bot]!.bot, 'Kudos received. Committing this feeling to memory. ★');
                    s.unread = 0;
                    return true;
                  });
                }} />
            )}
            {tab === 'menu' && (
              <GameMenu game={game} slots={slots} onSetting={setting} onEditStudio={() => setEditStudio(true)}
                onSaveSlot={(n) => void saveSlot(n)} onLoadSlot={(n) => void loadSlot(n)} onReset={() => setResetAsk(true)} onTitle={toTitle} />
            )}
            {inboxOpen && (
              <Inbox game={game} now={now} onClose={() => setInboxOpen(false)}
                onClaimBonus={() => run((s) => actions.claimDailyBonus(s, Date.now()))}
                onAccept={() => setAcceptAsk(true)}
                onDecline={() => run((s) => actions.declineOffer(s), null)}
                onEmptyTap={() => {
                  emptyTaps.current++;
                  if (emptyTaps.current >= 5) {
                    emptyTaps.current = 0;
                    run((s) => actions.findEgg(s, 'refresh-anxiety'), null);
                  }
                }} />
            )}
          </main>
          <Toolbar tab={tab} unread={tab === 'bots' ? 0 : game.unread} bubble={tab === 'bots' ? null : bubble} onTab={goTab} />

          {app && (
            <AppView key={app.id + app.edition} app={app} now={now} onClose={() => setOpenApp(null)}
              onBoostBug={() => run((s) => actions.tapBoostBug(s, app.id), 'bug')}
              onStarBug={() => run((s) => actions.tapStarBug(s, app.id), 'bug')}
              onBug={(bug) => run((s) => actions.squashBug(s, app.id, bug), 'bug')}
              onTokenBug={() => run((s) => actions.squashTokenBug(s, app.id, Date.now()), 'bug') as number}
              onCollect={() => {
                const current = latest.current.apps.find((a) => a.id === app.id);
                if (!current || current.pending < 1) return 0;
                return run((s) => actions.collectAppTokens(s, app.id), null) as number;
              }} />
          )}

          {acknowledged && !founded && (
            <StudioSheet onBack={toTitle} onFound={(name, emblem) => run((s) => {
              foundStudio(s, name, emblem);
              if (isHorsePocket(name)) actions.findEgg(s, 'studio-hp');
            }, 'ship')} />
          )}
          {editStudio && game.studio && (
            <StudioSheet initial={game.studio} title="Edit studio name" confirm="Save" onBack={() => setEditStudio(false)} onFound={(name, emblem) => {
              run((s) => {
                if (s.studio) s.studio = { ...s.studio, name: name.trim().slice(0, 28), emblem };
                if (isHorsePocket(name)) actions.findEgg(s, 'studio-hp');
              }, null);
              setEditStudio(false);
            }} />
          )}
          {joke && (
            <ModalSheet open onClose={() => setJoke(null)} dismissStyle="x" kicker="VibeCo Dev" title={joke.title}>
              <p>{joke.text}</p>
            </ModalSheet>
          )}
          {deployOpen && (
            <DeploySheet game={game} onClose={() => setDeployOpen(false)} onDeploy={(input) => {
              const made = run((s) => actions.deployApp(s, input, Date.now()), 'ship') as ReturnType<typeof actions.deployApp>;
              setDeployOpen(false);
              if (made && typeof made === 'object') {
                pushLog(`${made.name} deployed on BitSoft '88`);
                if (realApp(made.name)) run((s) => actions.findEgg(s, 'app-hp'), null);
              }
            }} />
          )}
          {founded && tutStep >= 0 && acknowledged && !away && !deployOpen && (
            <Tutorial game={game} onFinish={() => {
              setTab('terminal');
              setUpgradeTab('stages');
              run((s) => (s.tutorial = -1), null);
            }} />
          )}
        </>
      )}

      {!acknowledged && (
        <LegalNotice appName={SITE.name} portalUrl={SITE.portalUrl} details={LEGAL_DETAILS}
          onAccept={() => { acknowledgeLegalNotice(APP_ID); setAcknowledged(true); }} />
      )}
      <ConfirmSheet open={acceptAsk} title="Accept the buyout and start a new run?" confirmLabel="Accept offer" tone="accent" onCancel={() => setAcceptAsk(false)}
        onConfirm={() => {
          setAcceptAsk(false);
          setInboxOpen(false);
          setTab('terminal');
          run((s) => actions.acceptBuyout(s, Date.now()), 'ship');
          pushLog('Studio sold. A new run begins.');
        }} />
      <ConfirmSheet open={resetAsk} title="Reset the current slot?" body="This clears this slot's studio and starts over." confirmLabel="Reset" tone="danger"
        onCancel={() => setResetAsk(false)}
        onConfirm={() => {
          setResetAsk(false);
          commit(newGame(Date.now()));
          setLog([]);
          setTab('terminal');
          save();
        }} />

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
      {adOpen !== null && (
        <AdPopup ad={adOpen} onClose={() => setAdOpen(null)} onBait={() => {
          setAdOpen(null);
          run((s) => pressAdBait(s), null);
          setFish(true);
          later(() => setFish(false), 1500);
        }} />
      )}
      {fish && <FishFlop />}
      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
