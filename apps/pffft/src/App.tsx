import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Images, ListOrdered, RotateCcw, Save, Sparkles, Trash2, Trophy } from 'lucide-react';
import {
  ACHIEVEMENTS_STORE,
  AboutSheet,
  AppChrome,
  AchievementToast,
  AchievementsMenuEntry,
  AchievementsScreen,
  HelpSheet,
  LegalNotice,
  ModalSheet,
  SaveFailureBanner,
  SideMenu,
  StartupScreen,
  Toast,
  acknowledgeLegalNotice,
  useBackToClose,
  createAchievements,
  createResetPlan,
  discussionsCategoryUrl,
  hasAcknowledgedLegalNotice,
  openAppDatabase,
  registerServiceWorker,
  useInstallPrompt,
  useStartupLoad,
  useToast,
  type AppDatabase,
  type ValidBackup,
} from '@hp/shared';
import { APP_ID, BASE_PATH, SITE } from './config/site';
import { HELP } from './config/help';
import { PlayArea, type PlayAreaHandle } from './components/PlayArea';
import { LevelsSheet } from './components/LevelsSheet';
import { CreationsSheet } from './components/CreationsSheet';
import { OptionsSheet } from './components/OptionsSheet';
import { ResultSheet } from './components/ResultSheet';
import { StartScreen } from './components/StartScreen';
import { PFFFT_ACHIEVEMENTS, type PffftAchievementId } from './lib/achievements';
import { COLORS, emptyScene, newId, sceneFromSaved, serializeScene, type ColorId, type Scene } from './lib/balloon';
import {
  CREATIONS_STORE,
  DATA_STORE,
  DATA_VERSION,
  EMPTY_DATA,
  NAME_MAX_LENGTH,
  continueTarget,
  defaultCreationName,
  isUnlocked,
  nextLevelId,
  recordResult,
  sanitizeBackup,
  sanitizeCreations,
  sanitizeData,
  toBackup,
  type AppData,
  type Creation,
  type Mode,
} from './lib/data';
import { LEVELS, levelById } from './lib/levels';
import { captureCreation, restoreCreationAt } from './lib/undo';
import { COLOR_NAMES, PALETTE } from './lib/render';
import { scoreChallenge, type ChallengeScore } from './lib/scoring';
import { music } from './lib/music';
import { sfx } from './lib/sfx';

const RESET_PLAN = createResetPlan({ appId: APP_ID, basePath: BASE_PATH });
const ALL_STORES = [DATA_STORE, CREATIONS_STORE, ACHIEVEMENTS_STORE] as const;
const SAVE_DELAY_MS = 500;

interface Loaded {
  database: AppDatabase;
  data: AppData;
  creations: Creation[];
}

async function loadData(database: AppDatabase): Promise<AppData> {
  return sanitizeData(await database.loadFields(DATA_STORE)) ?? EMPTY_DATA;
}

async function loadCreations(database: AppDatabase): Promise<Creation[]> {
  return sanitizeCreations(await database.loadList(CREATIONS_STORE));
}

async function load(): Promise<Loaded> {
  const database = await openAppDatabase({ appId: APP_ID, stores: [...ALL_STORES] });
  const [data, creations] = await Promise.all([loadData(database), loadCreations(database)]);
  return { database, data, creations };
}

export default function App() {
  const startup = useStartupLoad(load);
  if (startup.status === 'ready') return <MainApp {...startup.value} />;
  return <StartupScreen appName={SITE.name} failure={startup.status === 'failed' ? { unavailable: startup.unavailable } : undefined} />;
}

function MainApp({ database, data: initialData, creations: initialCreations }: Loaded) {
  const [data, setData] = useState<AppData>(initialData);
  const [creations, setCreations] = useState<Creation[]>(initialCreations);
  const [creativeScene, setCreativeScene] = useState<Scene>(() => sceneFromSaved(initialData.workspace));
  const [challengeScene, setChallengeScene] = useState<Scene>(emptyScene);
  const [sceneKey, setSceneKey] = useState(0);
  const [pumpOpen, setPumpOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  // The start screen is the landing view; Challenge, Creative and Creations open from it.
  const [view, setView] = useState<'start' | 'play'>('start');
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [levelsOpen, setLevelsOpen] = useState(false);
  const [creationsOpen, setCreationsOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [startOverOpen, setStartOverOpen] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [result, setResult] = useState<{ score: ChallengeScore; newBest: boolean } | null>(null);
  const [counted, setCounted] = useState<{ key: string; n: number } | null>(null);
  const [acknowledged, setAcknowledged] = useState(() => hasAcknowledgedLegalNotice(APP_ID));
  const { toast, showToast, dismissToast } = useToast();
  const saveTimer = useRef<number | undefined>(undefined);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const playRef = useRef<PlayAreaHandle>(null);
  const dataRef = useRef(data);
  const { install, installed } = useInstallPrompt(SITE.fullName);

  const achievements = useMemo(() => createAchievements({ database, list: PFFFT_ACHIEVEMENTS }), [database]);

  useEffect(() => {
    void registerServiceWorker(BASE_PATH, { dev: import.meta.env.DEV });
    void achievements.load();
  }, [achievements]);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  const mode = data.mode;
  const level = levelById(data.levelId) ?? LEVELS[0];
  const levelIndex = LEVELS.indexOf(level);
  const scene = mode === 'creative' ? creativeScene : challengeScene;
  const onStart = view === 'start';
  const continueTo = continueTarget(mode, creativeScene.balloons.length, challengeScene.balloons.length);

  // Back from play returns to the start screen; Back on the start screen itself is the normal
  // browser Back. Levels, Creations, Options and other popups stack on top of this entry.
  useBackToClose(!onStart, () => setView('start'));
  const goToStart = () => {
    if (!onStart) window.history.back();
  };

  // Title music: starts on the first tap or key press, pauses while hidden, and plays softer in play.
  useEffect(() => {
    music.listen();
  }, []);
  useEffect(() => {
    music.setEnabled(data.music);
  }, [data.music]);
  useEffect(() => {
    sfx.setEnabled(data.sound);
  }, [data.sound]);
  useEffect(() => {
    music.setGameplay(!onStart);
  }, [onStart]);

  const updateData = useCallback(
    (change: (current: AppData) => AppData) => {
      const next = change(dataRef.current);
      dataRef.current = next;
      setData(next);
      void database.saveFields(DATA_STORE, { ...next });
    },
    [database]
  );

  const creationsRef = useRef(creations);
  useEffect(() => {
    creationsRef.current = creations;
  }, [creations]);

  const updateCreations = useCallback(
    (next: Creation[]) => {
      creationsRef.current = next;
      setCreations(next);
      void database.saveList(CREATIONS_STORE, next, (c) => c.id);
    },
    [database]
  );

  // Deleting a saved creation shows an Undo toast that puts it back where it was.
  const deleteCreation = (id: string) => {
    const deleted = captureCreation(creationsRef.current, id);
    updateCreations(creationsRef.current.filter((c) => c.id !== id));
    if (!deleted) return;
    showToast('Deleted “' + deleted.item.name + '”.', {
      action: { label: 'Undo', onAction: () => updateCreations(restoreCreationAt(creationsRef.current, deleted.item, deleted.index)) },
    });
  };

  // The Creative workspace saves a moment after it changes.
  const saveWorkspaceSoon = useCallback(
    (s: Scene) => {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(() => updateData((d) => ({ ...d, workspace: serializeScene(s) })), SAVE_DELAY_MS);
    },
    [updateData]
  );

  useEffect(() => () => window.clearTimeout(saveTimer.current), []);

  const playKey = mode + ':' + level.id + ':' + sceneKey;
  // The scene is changed in place by the play area, so its balloon count is kept here for the Check button.
  const balloonCount = counted?.key === playKey ? counted.n : scene.balloons.length;

  const onSceneChange = useCallback(() => {
    setCounted({ key: playKey, n: scene.balloons.length });
    if (mode === 'creative') saveWorkspaceSoon(scene);
  }, [mode, playKey, scene, saveWorkspaceSoon]);

  const earn = useCallback((id: PffftAchievementId) => achievements.earn(id), [achievements]);

  const replaceCreative = useCallback(
    (next: Scene) => {
      window.clearTimeout(saveTimer.current);
      setCreativeScene(next);
      setSceneKey((k) => k + 1);
      updateData((d) => ({ ...d, workspace: serializeScene(next) }));
    },
    [updateData]
  );

  // Another tab saved: show its changes here, so this tab doesn't save over them (#152).
  useEffect(
    () =>
      database.onChangedElsewhere((stores) => {
        if (stores.has(DATA_STORE)) {
          void loadData(database).then((d) => {
            dataRef.current = d;
            setData(d);
            setCreativeScene(sceneFromSaved(d.workspace));
            setSceneKey((k) => k + 1);
          });
        }
        if (stores.has(CREATIONS_STORE)) void loadCreations(database).then(setCreations);
      }),
    [database]
  );

  const closePump = () => {
    playRef.current?.settlePump();
    setPumpOpen(false);
  };

  const switchMode = (next: Mode) => {
    setMenuOpen(false);
    if (next === mode) return;
    closePump();
    updateData((d) => ({ ...d, mode: next }));
  };

  const playLevel = (levelId: string) => {
    closePump();
    setView('play');
    setLevelsOpen(false);
    setResult(null);
    setChallengeScene(emptyScene());
    setSceneKey((k) => k + 1);
    updateData((d) => ({ ...d, mode: 'challenge', levelId }));
  };

  const check = () => {
    closePump();
    const score = scoreChallenge(level, challengeScene);
    const { progress, newBest } = recordResult(data.progress, level.id, score.score, score.stars);
    updateData((d) => ({ ...d, progress }));
    if (score.stars === 3) earn('gold-star');
    if (score.stars >= 1) sfx.play('win');
    setResult({ score, newBest });
  };

  const nextId = nextLevelId(level.id);
  const nextOpen = nextId !== null && isUnlocked(data.progress, levelIndex + 1);

  const saveCreation = (e: React.FormEvent) => {
    e.preventDefault();
    const name = saveName.trim().slice(0, NAME_MAX_LENGTH) || defaultCreationName(creations);
    const creation: Creation = { id: newId('c'), name, savedAt: new Date().toISOString(), scene: serializeScene(creativeScene) };
    updateCreations([creation, ...creations]);
    setSaveOpen(false);
    earn('gallery');
    showToast('Saved ' + name + '.');
  };

  const openCreation = (id: string) => {
    const c = creations.find((x) => x.id === id);
    if (!c) return;
    closePump();
    setCreationsOpen(false);
    setView('play');
    if (mode !== 'creative') updateData((d) => ({ ...d, mode: 'creative' }));
    replaceCreative(sceneFromSaved(c.scene));
  };

  // Clears the balloons in the current mode and stays in it. An Undo toast puts the cleared balloons back.
  const clearBalloons = () => {
    playRef.current?.settlePump();
    const clearedMode = mode;
    const clearedLevel = level.id;
    // The play area changes the scene in place, so keep a saved copy to restore.
    const before = serializeScene(scene);
    if (before.balloons.length === 0) return;
    if (clearedMode === 'creative') replaceCreative(emptyScene());
    else {
      setChallengeScene(emptyScene());
      setSceneKey((k) => k + 1);
    }
    showToast('Cleared balloons.', {
      action: {
        label: 'Undo',
        onAction: () => {
          const restored = sceneFromSaved(before);
          if (clearedMode === 'creative') {
            replaceCreative(restored);
            if (dataRef.current.mode !== 'creative') updateData((d) => ({ ...d, mode: 'creative' }));
          } else {
            setChallengeScene(restored);
            setSceneKey((k) => k + 1);
            if (dataRef.current.mode !== 'challenge' || dataRef.current.levelId !== clearedLevel) {
              updateData((d) => ({ ...d, mode: 'challenge', levelId: clearedLevel }));
            }
          }
        },
      },
    });
  };

  const startOver = () => {
    closePump();
    setStartOverOpen(false);
    if (mode === 'creative') replaceCreative(emptyScene());
    else {
      setChallengeScene(emptyScene());
      setSceneKey((k) => k + 1);
    }
  };

  const menuProps = useMemo(
    () => ({
      exportData: () => ({ version: DATA_VERSION, data: toBackup({ ...data, workspace: serializeScene(creativeScene) }, creations) }),
      // Only the shared checks have run. Check the version, then rebuild from known fields.
      prepareImport: (backup: ValidBackup) => {
        if (backup.dataVersion > DATA_VERSION) {
          return { ok: false as const, error: 'This backup is from a newer ' + SITE.name + '. Update the app and try again.' };
        }
        const next = sanitizeBackup(backup.data);
        if (!next) return { ok: false as const, error: 'That backup has no usable ' + SITE.name + ' data.' };
        return {
          ok: true as const,
          pending: {
            summary: 'This replaces your ' + SITE.name + ' data on this device with the backup' + (backup.exportedAt ? ' from ' + backup.exportedAt : '') + '.',
            apply: () => {
              closePump();
              updateData(() => next.data);
              updateCreations(next.creations);
              setCreativeScene(sceneFromSaved(next.data.workspace));
              setChallengeScene(emptyScene());
              setSceneKey((k) => k + 1);
            },
          },
        };
      },
    }),
    [data, creations, creativeScene, updateData, updateCreations]
  );

  const exportData = menuProps.exportData;

  const handleInstall = async () => {
    const r = await install();
    if (r.outcome !== 'accepted') showToast(r.message);
  };

  const openFromMenu = (open: (v: boolean) => void) => {
    setMenuOpen(false);
    open(true);
  };

  const menuItems = (
    <>
      <AchievementsMenuEntry achievements={achievements} onOpen={() => openFromMenu(setAchievementsOpen)} />
      <h3 className="drawer-section-heading menu-heading">Mode</h3>
      <button type="button" className="drawer-item" aria-pressed={mode === 'creative'} onClick={() => switchMode('creative')}>
        <Sparkles size={17} aria-hidden="true" />
        <span className="menu-grow">Creative</span>
        {mode === 'creative' && <Check size={17} aria-hidden="true" className="menu-check" />}
      </button>
      <button type="button" className="drawer-item" aria-pressed={mode === 'challenge'} onClick={() => switchMode('challenge')}>
        <Trophy size={17} aria-hidden="true" />
        <span className="menu-grow">Challenge</span>
        {mode === 'challenge' && <Check size={17} aria-hidden="true" className="menu-check" />}
      </button>
      {mode === 'challenge' ? (
        <button type="button" className="drawer-item" onClick={() => openFromMenu(setLevelsOpen)}>
          <ListOrdered size={17} aria-hidden="true" />
          <span>Levels</span>
        </button>
      ) : (
        <>
          <button
            type="button"
            className="drawer-item"
            disabled={creativeScene.balloons.length === 0}
            onClick={() => {
              setSaveName(defaultCreationName(creations));
              openFromMenu(setSaveOpen);
            }}
          >
            <Save size={17} aria-hidden="true" />
            <span>Save creation</span>
          </button>
          <button type="button" className="drawer-item" onClick={() => openFromMenu(setCreationsOpen)}>
            <Images size={17} aria-hidden="true" />
            <span>Creations</span>
          </button>
        </>
      )}
      <button type="button" className="drawer-item" onClick={() => openFromMenu(setStartOverOpen)}>
        <RotateCcw size={17} aria-hidden="true" />
        <span>Start over</span>
      </button>
    </>
  );

  const openCreative = () => {
    closePump();
    if (mode !== 'creative') updateData((d) => ({ ...d, mode: 'creative' }));
    setView('play');
  };

  const continuePlay = () => {
    if (continueTo === null) return;
    closePump();
    if (continueTo !== mode) updateData((d) => ({ ...d, mode: continueTo }));
    setView('play');
  };

  return (
    <div className="app-shell pffft-shell">
      <AppChrome
        appName={SITE.name}
        byline={SITE.brandLine}
        iconSrc={import.meta.env.BASE_URL + 'favicon.svg'}
        onOpenMenu={() => setMenuOpen(true)}
        menuButtonRef={menuButtonRef}
        menuOpen={menuOpen}
      />

      <main className="app-main play-main">
        {onStart ? (
          <StartScreen
            continueTo={continueTo}
            onContinue={continuePlay}
            onChallenge={() => setLevelsOpen(true)}
            onCreative={openCreative}
            onCreations={() => setCreationsOpen(true)}
            onOptions={() => setOptionsOpen(true)}
          />
        ) : (
          <>
        <PlayArea
          ref={playRef}
          scene={scene}
          sceneKey={playKey}
          pumpOpen={pumpOpen}
          color={data.color}
          level={mode === 'challenge' ? level : null}
          hint={mode === 'creative' ? 'Pull up the pump to blow up a balloon.' : null}
          onChange={onSceneChange}
          onEarn={earn}
          onPumpOpen={() => setPumpOpen(true)}
          onPumpClose={closePump}
        />
        <div className="play-hud">
          <button type="button" className="icon-btn back-start-btn" aria-label="Back to start screen" title="Back" onClick={goToStart}>
            <ArrowLeft size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-btn clear-btn"
            aria-label="Clear balloons"
            title="Clear balloons"
            disabled={balloonCount === 0}
            onClick={clearBalloons}
          >
            <Trash2 size={18} aria-hidden="true" />
          </button>
          {mode === 'challenge' && (
            <div className="hud-row">
              <button type="button" className="pill-btn level-pill" onClick={() => setLevelsOpen(true)}>
                {levelIndex + 1}. {level.name}
              </button>
              <button type="button" className="primary-btn check-btn" disabled={balloonCount === 0} onClick={check}>
                Check
              </button>
            </div>
          )}
          {pumpOpen && (
            <div className="swatches" role="radiogroup" aria-label="Balloon color">
              {COLORS.map((c: ColorId) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={data.color === c}
                  aria-label={COLOR_NAMES[c]}
                  className="swatch"
                  style={{ background: PALETTE[c].base, borderColor: PALETTE[c].dark }}
                  onClick={() => updateData((d) => ({ ...d, color: c }))}
                />
              ))}
            </div>
          )}
        </div>
          </>
        )}
      </main>


      <OptionsSheet
        open={optionsOpen}
        onClose={() => setOptionsOpen(false)}
        music={data.music}
        sound={data.sound}
        onMusicChange={(on) => updateData((d) => ({ ...d, music: on }))}
        onSoundChange={(on) => updateData((d) => ({ ...d, sound: on }))}
        onBackup={() => {
          setOptionsOpen(false);
          setMenuOpen(true);
        }}
        onReset={() => {
          setOptionsOpen(false);
          setMenuOpen(true);
        }}
      />
      <LevelsSheet
        open={levelsOpen}
        onClose={() => setLevelsOpen(false)}
        progress={data.progress}
        currentId={level.id}
        onPick={playLevel}
        restoreFocusRef={menuButtonRef}
      />
      <CreationsSheet
        open={creationsOpen}
        onClose={() => setCreationsOpen(false)}
        creations={creations}
        onOpenCreation={openCreation}
        onDelete={deleteCreation}
        restoreFocusRef={menuButtonRef}
      />
      <ResultSheet
        open={result !== null}
        onClose={() => setResult(null)}
        level={level}
        levelNumber={levelIndex + 1}
        result={result?.score ?? null}
        best={data.progress[level.id]?.best ?? 0}
        newBest={result?.newBest ?? false}
        onNext={nextOpen && nextId ? () => playLevel(nextId) : null}
        restoreFocusRef={menuButtonRef}
      />
      <ModalSheet
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        kicker="Creative"
        title="Save creation"
        dismiss="cancel"
        dismissStyle="x"
        restoreFocusRef={menuButtonRef}
      >
        <form onSubmit={saveCreation}>
          <label htmlFor="creation-name">Name</label>
          <input
            id="creation-name"
            className="text-field"
            maxLength={NAME_MAX_LENGTH}
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
            autoComplete="off"
          />
          <div className="hp-form-actions">
            <button type="button" className="secondary-btn" onClick={() => setSaveOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="primary-btn">
              Save
            </button>
          </div>
        </form>
      </ModalSheet>
      <ModalSheet
        open={startOverOpen}
        onClose={() => setStartOverOpen(false)}
        kicker={mode === 'creative' ? 'Creative' : 'Challenge'}
        title="Start over?"
        intro={mode === 'creative' ? 'This clears the workspace. Saved creations stay.' : 'This clears the balloons on this level.'}
        dismiss="cancel"
        dismissStyle="x"
        restoreFocusRef={menuButtonRef}
      >
        <div className="hp-form-actions">
          <button type="button" className="secondary-btn" onClick={() => setStartOverOpen(false)}>
            Cancel
          </button>
          <button type="button" className="primary-btn" onClick={startOver}>
            Start over
          </button>
        </div>
      </ModalSheet>

      <SaveFailureBanner appId={APP_ID} exportData={exportData} />
      <SideMenu
        id="app-menu"
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        restoreFocusRef={menuButtonRef}
        appId={APP_ID}
        appName={SITE.name}
        installName={SITE.fullName}
        database={database}
        portalName={SITE.portalName}
        portalUrl={SITE.portalUrl}
        onOpenHelp={() => setHelpOpen(true)}
        onOpenAbout={() => setAboutOpen(true)}
        onInstall={() => void handleInstall()}
        installed={installed}
        extraItems={menuItems}
        resetPlan={RESET_PLAN}
        {...menuProps}
      />
      <AchievementsScreen
        open={achievementsOpen}
        achievements={achievements}
        onClose={() => setAchievementsOpen(false)}
        restoreFocusRef={menuButtonRef}
      />
      <HelpSheet
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        appName={SITE.name}
        intro={HELP.intro}
        discussionsUrl={discussionsCategoryUrl(APP_ID)}
        sections={HELP.sections}
        restoreFocusRef={menuButtonRef}
      />
      <AboutSheet
        open={aboutOpen}
        onClose={() => setAboutOpen(false)}
        appName={SITE.fullName}
        description={SITE.description}
        portalName={SITE.portalName}
        portalUrl={SITE.portalUrl}
        makerName={SITE.makerName}
        makerUrl={SITE.makerUrl}
        disclaimer={SITE.disclaimer}
        restoreFocusRef={menuButtonRef}
      />
      <AchievementToast achievements={achievements} />

      <Toast toast={toast} onDismiss={dismissToast} />

      {!acknowledged && (
        <LegalNotice
          appName={SITE.name}
          portalUrl={SITE.portalUrl}
          onAccept={() => {
            acknowledgeLegalNotice(APP_ID);
            setAcknowledged(true);
          }}
        />
      )}
    </div>
  );
}
