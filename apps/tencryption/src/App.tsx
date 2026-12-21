import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Menu as MenuIcon, CalendarDays, ChevronLeft, ChevronRight, Copy, FolderOpen, Lock, NotebookPen, Pencil, Play, Sparkles, Stamp, Volume2, VolumeX } from 'lucide-react';
import {
  AboutSheet,
  HelpSheet,
  LegalNotice,
  ModalSheet,
  SaveFailureBanner,
  SideMenu,
  StartupScreen,
  TabBar,
  acknowledgeLegalNotice,
  createResetPlan,
  discussionsCategoryUrl,
  hasAcknowledgedLegalNotice,
  openAppDatabase,
  registerServiceWorker,
  useInstallPrompt,
  useMediaQuery,
  useStartupLoad,
  type AppDatabase,
  type TabDef,
  type ValidBackup,
} from '@hp/shared';
import { APP_ID, BASE_PATH, LEGAL_DETAILS, SITE } from './config/site';
import { HELP } from './config/help';
import { bonusBrief, campaignBrief, dailyBrief } from './config/briefs';
import { AnyPuzzle } from './components/AnyPuzzle';
import { Intro } from './components/Intro';
import { TitleReveal } from './components/TitleReveal';
import {
  DATA_STORE,
  DATA_VERSION,
  EMPTY_DATA,
  isLevelOpen,
  isRevealUnlocked,
  markBonusDone,
  markDailyDone,
  markSolved,
  sanitizeData,
  startRun,
  type AppData,
} from './lib/data';
import { EXPLAINERS, SEED_NOTE } from './lib/explainers';
import { newRunSeed } from './lib/newSeed';
import { BONUS_FILES, FINAL_LEVEL, KIND_LABEL, LEVELS, bonusPuzzle, campaignPuzzle, dailyPuzzle, type BonusId, type CipherKind } from './lib/puzzles';
import { formatSeed, localDateKey, parseSeed } from './lib/random';

type TabKey = 'files' | 'daily' | 'notebook';

const TABS: readonly TabDef<TabKey>[] = [
  { key: 'files', label: 'Files', icon: FolderOpen },
  { key: 'daily', label: 'Daily', icon: CalendarDays },
  { key: 'notebook', label: 'Notebook', icon: NotebookPen },
];

const RESET_PLAN = createResetPlan({ appId: APP_ID, basePath: BASE_PATH });

interface Loaded {
  database: AppDatabase;
  data: AppData;
}

async function load(): Promise<Loaded> {
  const database = await openAppDatabase({ appId: APP_ID, stores: [DATA_STORE] });
  let data = await loadData(database);
  if (!data.seed) {
    data = { ...data, seed: newRunSeed() };
    await database.saveFields(DATA_STORE, { ...data });
  }
  return { database, data };
}

async function loadData(database: AppDatabase): Promise<AppData> {
  return sanitizeData(await database.loadFields(DATA_STORE)) ?? EMPTY_DATA;
}

function dateLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

export default function App() {
  const startup = useStartupLoad(load);
  if (startup.status === 'ready') return <MainApp database={startup.value.database} initialData={startup.value.data} />;
  return <StartupScreen appName={SITE.name} failure={startup.status === 'failed' ? { unavailable: startup.unavailable } : undefined} />;
}

function MainApp({ database, initialData }: { database: AppDatabase; initialData: AppData }) {
  const [tab, setTab] = useState<TabKey>('files');
  const [data, setData] = useState<AppData>(initialData);
  const [level, setLevel] = useState<number | null>(null);
  const [bonus, setBonus] = useState<BonusId | null>(null);
  const [revealOpen, setRevealOpen] = useState(false);
  // "Play again" restarts the open puzzle for this visit only; saved progress stays.
  const [replay, setReplay] = useState<{ key: string; count: number }>({ key: '', count: 0 });
  const [today, setToday] = useState(() => localDateKey(new Date()));
  const [menuOpen, setMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [seedOpen, setSeedOpen] = useState(false);
  const [seedDraft, setSeedDraft] = useState('');
  const [seedError, setSeedError] = useState('');
  const [explain, setExplain] = useState<CipherKind | null>(null);
  const [introOpen, setIntroOpen] = useState(!initialData.introSeen);
  const [acknowledged, setAcknowledged] = useState(() => hasAcknowledgedLegalNotice(APP_ID));
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const isPhone = useMediaQuery('(max-width: 767px)');
  const { install, installed } = useInstallPrompt(SITE.fullName);

  useEffect(() => {
    void registerServiceWorker(BASE_PATH, { dev: import.meta.env.DEV });
  }, []);

  // The daily changes at local midnight: check again whenever the app comes back into view.
  useEffect(() => {
    const check = () => setToday(localDateKey(new Date()));
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const updateData = useCallback(
    (next: AppData) => {
      setData(next);
      void database.saveFields(DATA_STORE, { ...next });
    },
    [database]
  );

  // Another tab saved: show its changes here, so this tab doesn't save over them (#152).
  useEffect(
    () =>
      database.onChangedElsewhere((stores) => {
        if (stores.has(DATA_STORE)) void loadData(database).then(setData);
      }),
    [database]
  );

  const menuProps = useMemo(
    () => ({
      exportData: () => ({ version: DATA_VERSION, data }),
      // Only the shared checks have run. Check the version, then rebuild from known fields.
      prepareImport: (backup: ValidBackup) => {
        if (backup.dataVersion > DATA_VERSION) {
          return { ok: false as const, error: 'This backup is from a newer ' + SITE.name + '. Update the app and try again.' };
        }
        const next = sanitizeData(backup.data);
        if (!next) return { ok: false as const, error: 'That backup has no usable ' + SITE.name + ' data.' };
        const withSeed = next.seed ? next : { ...next, seed: data.seed };
        return {
          ok: true as const,
          pending: {
            summary: 'This replaces your ' + SITE.name + ' data on this device with the backup' + (backup.exportedAt ? ' from ' + backup.exportedAt : '') + '.',
            apply: () => {
              setLevel(null);
              setBonus(null);
              endReplay();
              updateData(withSeed);
            },
          },
        };
      },
    }),
    [data, updateData]
  );

  const handleInstall = async () => {
    const result = await install();
    if (result.outcome !== 'accepted') showToast(result.message);
  };

  const filesPuzzle = useMemo(() => (level === null ? null : campaignPuzzle(data.seed, level)), [data.seed, level]);
  const bonusFile = useMemo(() => (bonus === null ? null : bonusPuzzle(data.seed, bonus)), [data.seed, bonus]);
  const bonusInfo = BONUS_FILES.find((b) => b.id === bonus);
  const daily = useMemo(() => dailyPuzzle(today), [today]);
  const dailyDone = data.dailyDone.includes(today);

  const filesKey = data.seed + ':' + level;
  const bonusKey = data.seed + ':' + bonus;
  const dailyKey = 'daily:' + today;
  // A replay only counts for the puzzle it was started on, so leaving it, switching tabs, files or seeds ends it.
  const replaying = (key: string) => replay.key === key && replay.count > 0;
  const replayCount = (key: string) => (replay.key === key ? replay.count : 0);
  const startReplay = (key: string) => setReplay({ key, count: replayCount(key) + 1 });
  // Leaving the puzzle (back to Files, next file, another tab, a new seed or an import) ends a replay,
  // so opening the puzzle again shows it solved.
  const endReplay = () => setReplay({ key: '', count: 0 });

  const openSeedSheet = () => {
    setSeedDraft(formatSeed(data.seed));
    setSeedError('');
    setSeedOpen(true);
  };

  const copySeed = async () => {
    try {
      await navigator.clipboard.writeText(formatSeed(data.seed));
      showToast('Seed copied.');
    } catch {
      showToast('Couldn’t copy the seed.');
    }
  };

  const nextLevel = level !== null && level < LEVELS.length ? level + 1 : null;

  return (
    <div className="app-shell">
      <div className="top-chrome">
        <header className="app-header">
          <div className="header-row">
            <div className="header-left">
              <button
                ref={menuButtonRef}
                type="button"
                className="menu-btn"
                aria-label="Open menu"
                aria-haspopup="dialog"
                aria-expanded={menuOpen}
                aria-controls="app-menu"
                onClick={() => setMenuOpen(true)}
              >
                <MenuIcon size={20} aria-hidden="true" />
              </button>
              <div className="brand-identity">
                <img className="app-mark" src={import.meta.env.BASE_URL + 'favicon.svg'} alt="" width="28" height="28" />
                <div className="brand-text">
                  <h1 className="brand-title">{SITE.name}</h1>
                  <span className="brand-byline">{SITE.brandLine}</span>
                </div>
              </div>
            </div>
            <div className="header-actions">
              <button
                type="button"
                className="menu-btn"
                aria-label="Sound"
                aria-pressed={data.sound}
                onClick={() => updateData({ ...data, sound: !data.sound })}
              >
                {data.sound ? <Volume2 size={20} aria-hidden="true" /> : <VolumeX size={20} aria-hidden="true" />}
              </button>
            </div>
          </div>
        </header>
        <TabBar tabs={TABS} active={tab} onChange={(t) => { setTab(t); endReplay(); }} swipe={isPhone} />
      </div>

      <main className="app-main">
        {tab === 'files' &&
          (level !== null && filesPuzzle ? (
            <div className="view">
              <button type="button" className="ghost-btn back-btn" onClick={() => { setLevel(null); endReplay(); }}>
                <ChevronLeft size={17} aria-hidden="true" /> Files
              </button>
              <AnyPuzzle
                key={filesKey + ':' + replayCount(filesKey)}
                puzzle={filesPuzzle}
                kicker={'File ' + level + ' · ' + formatSeed(data.seed)}
                title={LEVELS[level - 1].title}
                brief={campaignBrief(level, filesPuzzle)}
                solvedBefore={!replaying(filesKey) && data.solved.includes(level)}
                sound={data.sound}
                onSolve={() => {
                  updateData(markSolved(data, level));
                  // The reveal plays on the first crack; a replay leaves it to the Notebook's Play button.
                  if (level === FINAL_LEVEL && !data.solved.includes(level)) setRevealOpen(true);
                }}
                onReplay={() => startReplay(filesKey)}
                onExplain={() => setExplain(filesPuzzle.kind)}
                next={
                  nextLevel ? (
                    <button type="button" className="primary-btn" onClick={() => { setLevel(nextLevel); endReplay(); }}>
                      Next file <ChevronRight size={17} aria-hidden="true" />
                    </button>
                  ) : (
                    <button type="button" className="primary-btn" onClick={() => { setLevel(null); endReplay(); }}>
                      Back to files
                    </button>
                  )
                }
              />
            </div>
          ) : bonus !== null && bonusFile && bonusInfo ? (
            <div className="view">
              <button type="button" className="ghost-btn back-btn" onClick={() => { setBonus(null); endReplay(); }}>
                <ChevronLeft size={17} aria-hidden="true" /> Files
              </button>
              <AnyPuzzle
                key={bonusKey + ':' + replayCount(bonusKey)}
                puzzle={bonusFile}
                kicker={'Bonus · ' + formatSeed(data.seed)}
                title={bonusInfo.title}
                brief={bonusBrief(bonusInfo.kind)}
                solvedBefore={!replaying(bonusKey) && data.bonusDone.includes(bonus)}
                sound={data.sound}
                onSolve={() => updateData(markBonusDone(data, bonus))}
                onReplay={() => startReplay(bonusKey)}
                onExplain={() => setExplain(bonusInfo.kind)}
                next={
                  <button type="button" className="primary-btn" onClick={() => { setBonus(null); endReplay(); }}>
                    Back to files
                  </button>
                }
              />
            </div>
          ) : (
            <section className="view" aria-labelledby="files-title">
              <h2 id="files-title" className="view-title">
                Files
              </h2>
              <div className="card seed-card">
                <div className="seed-text">
                  <span className="small muted">Run seed</span>
                  <span className="seed-value">{formatSeed(data.seed)}</span>
                </div>
                <button type="button" className="ghost-btn icon-btn copy-icon-btn" aria-label="Copy seed" onClick={() => void copySeed()}>
                  <Copy size={18} aria-hidden="true" />
                </button>
                <button type="button" className="ghost-btn icon-btn" aria-label="Change seed" onClick={openSeedSheet}>
                  <Pencil size={18} aria-hidden="true" />
                </button>
              </div>
              <ol className="file-list">
                {LEVELS.map((l) => {
                  const open = isLevelOpen(data, l.level);
                  const cracked = data.solved.includes(l.level);
                  return (
                    <li key={l.level}>
                      <button type="button" className={'file-card' + (cracked ? ' is-cracked' : '')} disabled={!open} onClick={() => { setLevel(l.level); endReplay(); }}>
                        <span className="file-tab">File {l.level}</span>
                        <span className="file-title">{open ? l.title : 'Classified'}</span>
                        <span className="file-part small muted">{open ? l.part : 'Crack file ' + (l.level - 1) + ' to open.'}</span>
                        {cracked ? (
                          <span className="file-stamp">
                            <Stamp size={14} aria-hidden="true" /> Cracked
                          </span>
                        ) : (
                          !open && <Lock size={18} aria-hidden="true" className="file-lock" />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ol>
              {data.solved.length === LEVELS.length && <p className="small muted">All files cracked on this seed.</p>}
              <h3 className="section-title">Bonus files</h3>
              <ul className="file-list">
                {BONUS_FILES.map((b) => {
                  const cracked = data.bonusDone.includes(b.id);
                  return (
                    <li key={b.id}>
                      <button type="button" className={'file-card' + (cracked ? ' is-cracked' : '')} onClick={() => { setBonus(b.id); endReplay(); }}>
                        <span className="file-tab">Bonus</span>
                        <span className="file-title">{b.title}</span>
                        <span className="file-part small muted">{b.part}</span>
                        {cracked && (
                          <span className="file-stamp">
                            <Stamp size={14} aria-hidden="true" /> Cracked
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}

        {tab === 'daily' && (
          <div className="view">
            <AnyPuzzle
              key={dailyKey + ':' + replayCount(dailyKey)}
              puzzle={daily}
              kicker={'Daily · ' + dateLabel(today)}
              title={KIND_LABEL[daily.kind]}
              brief={dailyBrief(daily.kind, daily)}
              solvedBefore={!replaying(dailyKey) && dailyDone}
              sound={data.sound}
              onSolve={() => updateData(markDailyDone(data, today))}
              onReplay={() => startReplay(dailyKey)}
              onExplain={() => setExplain(daily.kind)}
            />
            <p className="small muted daily-count">
              Days solved: {data.dailyDone.length}
            </p>
          </div>
        )}

        {tab === 'notebook' && (
          <section className="view" aria-labelledby="notebook-title">
            <h2 id="notebook-title" className="view-title">
              Field Notebook
            </h2>
            {LEVELS.map((l) => {
              const e = EXPLAINERS[l.kind];
              return data.notebook.includes(l.level) ? (
                <details className="card note" key={l.level}>
                  <summary>
                    <span className="file-tab">File {l.level}</span> {e.title}
                  </summary>
                  {e.paragraphs.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </details>
              ) : (
                <div className="card note is-blank" key={l.level}>
                  <span className="file-tab">File {l.level}</span> <span className="muted">Not cracked yet.</span>
                </div>
              );
            })}
            {BONUS_FILES.filter((b) => data.bonusDone.includes(b.id)).map((b) => {
              const e = EXPLAINERS[b.kind];
              return (
                <details className="card note" key={b.id}>
                  <summary>
                    <span className="file-tab">Bonus</span> {e.title}
                  </summary>
                  {e.paragraphs.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </details>
              );
            })}
            {(data.notebook.length > 0 || data.bonusDone.length > 0) && (
              <details className="card note">
                <summary>{SEED_NOTE.title}</summary>
                <p>{SEED_NOTE.text}</p>
              </details>
            )}
            {isRevealUnlocked(data) && (
              <div className="card note reveal-note">
                <span>
                  <Sparkles size={16} aria-hidden="true" /> <strong>Title reveal</strong>
                </span>
                <button type="button" className="secondary-btn" onClick={() => setRevealOpen(true)}>
                  <Play size={16} aria-hidden="true" /> Play
                </button>
              </div>
            )}
          </section>
        )}
      </main>

      <ModalSheet
        open={seedOpen}
        onClose={() => setSeedOpen(false)}
        kicker="Run seed"
        title="Change seed"
        intro="Type a friend’s seed to play the same files, or pick a random one. A new seed starts the files over; your notebook and dailies stay."
        dismiss="cancel"
        showDismissButton={false}
        dismissStyle="x"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const seed = parseSeed(seedDraft);
            if (!seed) {
              setSeedError('Seeds are 8 letters and numbers.');
              return;
            }
            if (seed !== data.seed) {
              updateData(startRun(data, seed));
              setLevel(null);
              setBonus(null);
              endReplay();
            }
            setSeedOpen(false);
          }}
        >
          <div className="seed-input-row">
            <input
              className="field seed-input"
              value={seedDraft}
              onChange={(e) => {
                setSeedDraft(e.target.value);
                setSeedError('');
              }}
              aria-label="Seed"
              aria-invalid={seedError ? true : undefined}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              maxLength={12}
            />
            <button type="button" className="secondary-btn" onClick={() => setSeedDraft(formatSeed(newRunSeed()))}>
              Random
            </button>
          </div>
          {seedError && (
            <p className="form-error" role="alert">
              {seedError}
            </p>
          )}
          <div className="hp-form-actions">
            <span className="hp-form-spacer" />
            <button type="button" className="secondary-btn" onClick={() => setSeedOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="primary-btn">
              Start run
            </button>
          </div>
        </form>
      </ModalSheet>

      <ModalSheet
        open={explain !== null}
        onClose={() => setExplain(null)}
        kicker="What you just did"
        title={explain ? EXPLAINERS[explain].title : ''}
        dismissStyle="x"
      >
        {explain && EXPLAINERS[explain].paragraphs.map((p, i) => <p key={i}>{p}</p>)}
      </ModalSheet>

      <SaveFailureBanner appId={APP_ID} exportData={menuProps.exportData} />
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
        extraItems={
          <button
            type="button"
            className="drawer-item"
            onClick={() => {
              setMenuOpen(false);
              setIntroOpen(true);
            }}
          >
            <Play size={17} aria-hidden="true" />
            <span>Replay intro</span>
          </button>
        }
        resetDescription={'This erases your ' + SITE.name + ' data on this device, then reloads.'}
        resetPlan={RESET_PLAN}
        {...menuProps}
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

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      {acknowledged && introOpen && (
        <Intro
          sound={data.sound}
          onDone={() => {
            setIntroOpen(false);
            if (!data.introSeen) updateData({ ...data, introSeen: true });
          }}
        />
      )}

      {revealOpen && isRevealUnlocked(data) && <TitleReveal sound={data.sound} onDone={() => setRevealOpen(false)} />}

      {!acknowledged && (
        <LegalNotice
          appName={SITE.name}
          portalUrl={SITE.portalUrl}
          details={LEGAL_DETAILS}
          onAccept={() => {
            acknowledgeLegalNotice(APP_ID);
            setAcknowledged(true);
          }}
        />
      )}
    </div>
  );
}
