import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Disc3, Download, Menu, Vibrate } from 'lucide-react';
import {
  AboutSheet,
  HelpSheet,
  LegalNotice,
  SaveFailureBanner,
  SideMenu,
  StartupScreen,
  TabBar,
  ACHIEVEMENTS_STORE,
  AchievementToast,
  AchievementsMenuEntry,
  AchievementsScreen,
  DieIcon,
  acknowledgeLegalNotice,
  createAchievements,
  createResetPlan,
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
import {
  DATA_STORE,
  DATA_VERSION,
  EMPTY_DATA,
  MAX_LISTS,
  deleteList,
  rememberEntries,
  renameList,
  sanitizeData,
  saveList,
  starterData,
  type AppData,
} from './lib/data';
import { changeCount, groupSize, type DieKind, type DieRoll, type GroupCounts } from './lib/dice';
import { countD20Crit } from './lib/stats';
import { shakeTarget } from './lib/shake';
import { earnsFullyLoaded } from './lib/fullyLoaded';
import { TURN_ACHIEVEMENTS, rollAchievements, savedListAchievements, spinAchievements, type TurnAchievementId } from './lib/achievements';
import type { RollSource } from './components/RollCard';
import type { SpinSource } from './components/SpinnerView';
import { useShake } from './hooks/useShake';
import { TabletopView } from './components/TabletopView';
import { RollCard, type RollTarget } from './components/RollCard';
import { SpinnerView } from './components/SpinnerView';
import { EditListSheet } from './components/EditListSheet';

type TabKey = 'tabletop' | 'spinner';

const TABS: readonly TabDef<TabKey>[] = [
  { key: 'tabletop', label: 'Tabletop', icon: DieIcon },
  { key: 'spinner', label: 'Spinner', icon: Disc3 },
];

/** A short random id for a saved list (not a result, so it needn't be unbiased). */
function newListId(): string {
  return crypto.randomUUID().slice(0, 13);
}

/** IndexedDB version of `turn_data`. 1: data. 2: plus the achievements store. */
const DB_VERSION = 2;

const RESET_PLAN = createResetPlan({ appId: APP_ID, basePath: BASE_PATH });

interface Loaded {
  database: AppDatabase;
  data: AppData;
}

/**
 * Opens the app's database and reads the saved data. An app that has older localStorage data
 * runs `migrateFromLocalStorage` between these two steps (see the shared README) and throws if it fails.
 */
async function load(): Promise<Loaded> {
  // Version 2 adds the achievements store (#220). The upgrade only creates missing stores, so saved data stays.
  const database = await openAppDatabase({ appId: APP_ID, stores: [DATA_STORE, ACHIEVEMENTS_STORE], version: DB_VERSION });
  const stored = await database.loadDoc(DATA_STORE);
  // Nothing saved yet (first visit, or after Reset): start with the starter lists (#246).
  const data = stored === undefined ? starterData() : (sanitizeData(stored) ?? EMPTY_DATA);
  return { database, data };
}

export default function App() {
  const startup = useStartupLoad(load);
  if (startup.status === 'ready') return <MainApp database={startup.value.database} initialData={startup.value.data} />;
  return <StartupScreen appName={SITE.name} failure={startup.status === 'failed' ? { unavailable: startup.unavailable } : undefined} />;
}

function MainApp({ database, initialData }: { database: AppDatabase; initialData: AppData }) {
  const [tab, setTab] = useState<TabKey>('tabletop');
  const [data, setData] = useState<AppData>(initialData);
  const [menuOpen, setMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [acknowledged, setAcknowledged] = useState(() => hasAcknowledgedLegalNotice(APP_ID));
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const isPhone = useMediaQuery('(max-width: 767px)');
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const editButtonRef = useRef<HTMLElement>(null);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const [achievements] = useState(() => createAchievements({ database, list: TURN_ACHIEVEMENTS }));
  useEffect(() => {
    void achievements.load();
  }, [achievements]);
  const earn = useCallback((ids: readonly TurnAchievementId[]) => ids.forEach((id) => achievements.earn(id)), [achievements]);

  // Tabletop state. Results live in memory only: never saved or backed up (#158).
  const [counts, setCounts] = useState<GroupCounts>({});
  const [rollCard, setRollCard] = useState<{ target: RollTarget; signal: number; key: number; shake?: boolean } | null>(null);
  const [lastByDie, setLastByDie] = useState<Partial<Record<DieKind, number>>>({});
  const [lastGroup, setLastGroup] = useState<number | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const { install, installed } = useInstallPrompt(SITE.fullName);

  useEffect(() => {
    void registerServiceWorker(BASE_PATH, { dev: import.meta.env.DEV });
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const updateData = useCallback((change: (current: AppData) => AppData) => setData(change), []);

  const firstSave = useRef(true);
  useEffect(() => {
    // The loaded data is already stored.
    if (firstSave.current) {
      firstSave.current = false;
      return;
    }
    void database.saveDoc(DATA_STORE, data);
  }, [data, database]);

  const openDie = useCallback((die: DieKind) => setRollCard({ target: { kind: 'single', die }, signal: 0, key: Date.now() }), []);
  const rollGroupNow = useCallback((shake = false) => {
    if (groupSize(counts) === 0) return;
    setRollCard({ target: { kind: 'group', counts }, signal: 1, key: Date.now(), shake });
  }, [counts]);
  const changeGroup = useCallback((next: GroupCounts) => {
    setCounts(next);
    setLastGroup(null);
  }, []);

  const onLanded = useCallback(
    (rolls: DieRoll[], total: number, source: RollSource) => {
      earn(rollAchievements(rolls, source));
      if (rollCard?.target.kind === 'single') {
        const die = rollCard.target.die;
        setLastByDie((last) => ({ ...last, [die]: total }));
      } else if (rolls.length > 0) {
        setLastGroup(total);
      }
      // d20 critical counters (#250): single d20 rolls only, saved with the app data.
      if (rollCard?.target.kind === 'single' && rollCard.target.die === 'd20' && (total === 20 || total === 1)) {
        updateData((current) => ({ ...current, d20Crits: countD20Crit(current.d20Crits, total) }));
      }
    },
    [rollCard, earn, updateData]
  );

  // A shake rolls the open card, else the group, else nothing.
  const shake = useShake(() => {
    if (tab !== 'tabletop' || menuOpen || helpOpen || aboutOpen || editOpen) return;
    const what = shakeTarget(rollCard !== null, groupSize(counts));
    if (what === 'card') setRollCard((card) => (card ? { ...card, signal: card.signal + 1, shake: true } : card));
    else if (what === 'group') rollGroupNow(true);
  });

  const menuProps = useMemo(
    () => ({
      exportData: () => ({ version: DATA_VERSION, data }),
      // Only the shared checks have run. Check the version, then rebuild from known fields.
      prepareImport: (backup: ValidBackup) => {
        if (backup.dataVersion > DATA_VERSION) {
          return { ok: false as const, error: `This backup is from a newer ${SITE.name}. Update the app and try again.` };
        }
        const next = sanitizeData(backup.data);
        if (!next) return { ok: false as const, error: `That backup has no usable ${SITE.name} data.` };
        return {
          ok: true as const,
          pending: {
            summary: `This replaces your ${SITE.name} data on this device with the backup${backup.exportedAt ? ` from ${backup.exportedAt}` : ''}.`,
            apply: () => updateData(() => next),
          },
        };
      },
    }),
    [data, updateData]
  );

  const exportData = menuProps.exportData;

  const handleInstall = async () => {
    const result = await install();
    if (result.outcome !== 'accepted') showToast(result.message);
  };

  const spinnerHandlers = {
    onWheelChange: (wheel: string[]) => {
      // The user's own edit in the wheel editor: the only change that can unlock Fully Loaded.
      if (earnsFullyLoaded('editor', wheel.length)) earn(['fully-loaded']);
      updateData((current) => ({ ...current, wheel }));
    },
    onSaveList: (name: string, entries: string[]) => {
      if (!name.trim()) return 'Give the list a name.';
      const lists = saveList(data.lists, name, entries, newListId());
      if (!lists) return `You can keep up to ${MAX_LISTS} lists. Delete one first.`;
      updateData((current) => ({ ...current, lists }));
      earn(savedListAchievements());
      return null;
    },
    onRenameList: (id: string, name: string) => {
      const lists = renameList(data.lists, id, name);
      if (!lists) return name.trim() ? 'Another list already has that name.' : 'Give the list a name.';
      updateData((current) => ({ ...current, lists }));
      return null;
    },
    onDeleteList: (id: string) => updateData((current) => ({ ...current, lists: deleteList(current.lists, id) })),
  };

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
                <Menu size={20} aria-hidden="true" />
              </button>
              <div className="brand-identity">
                <img className="turn-mark" src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="28" height="28" />
                <div className="brand-text">
                  <h1 className="brand-title">{SITE.name}</h1>
                  <span className="brand-byline">{SITE.brandLine}</span>
                </div>
              </div>
            </div>
            {!installed && (
              <div className="header-actions">
                <button type="button" className="secondary-btn pill-btn" onClick={() => void handleInstall()} title={`Install ${SITE.fullName}`}>
                  <Download size={13} aria-hidden="true" />
                  Install
                </button>
              </div>
            )}
          </div>
        </header>
        <TabBar tabs={TABS} active={tab} onChange={setTab} swipe={isPhone} />
      </div>

      <main className="app-main">
        {tab === 'tabletop' ? (
          <TabletopView
            counts={counts}
            onCountChange={(die, delta) => changeGroup(changeCount(counts, die, delta))}
            onClear={() => changeGroup({})}
            onOpenDie={openDie}
            onRollGroup={rollGroupNow}
            lastByDie={lastByDie}
            lastGroup={lastGroup}
            shake={{ supported: shake.supported, on: shake.on, onChange: shake.setOn }}
          />
        ) : (
          <SpinnerView
            entries={data.wheel}
            reducedMotion={reducedMotion}
            onEdit={() => {
              editButtonRef.current = document.activeElement as HTMLElement | null;
              setEditOpen(true);
            }}
            onSpun={(source: SpinSource) => {
              earn(spinAchievements(source));
              updateData((current) => ({ ...current, recent: rememberEntries(current.recent, current.wheel) }));
            }}
            vibrate={data.settings.vibrate}
          />
        )}
      </main>

      {rollCard && (
        <RollCard
          key={rollCard.key}
          target={rollCard.target}
          rollSignal={rollCard.signal}
          shakeSignal={rollCard.shake}
          reducedMotion={reducedMotion}
          onLanded={onLanded}
          onClose={() => setRollCard(null)}
          vibrate={data.settings.vibrate}
          d20Crits={data.d20Crits}
        />
      )}
      <EditListSheet
        open={editOpen}
        onClose={() => setEditOpen(false)}
        data={data}
        restoreFocusRef={editButtonRef}
        {...spinnerHandlers}
      />

      <AchievementsScreen achievements={achievements} open={achievementsOpen} onClose={() => setAchievementsOpen(false)} restoreFocusRef={menuButtonRef} />
      <AchievementToast achievements={achievements} />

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
        extraItems={
          <>
          <AchievementsMenuEntry
            achievements={achievements}
            onOpen={() => {
              setMenuOpen(false);
              setAchievementsOpen(true);
            }}
          />
          <label className="drawer-item menu-setting">
            <Vibrate size={17} aria-hidden="true" />
            <span className="menu-setting-label">Vibrate when a roll or spin lands</span>
            <input
              type="checkbox"
              role="switch"
              className="switch"
              checked={data.settings.vibrate}
              onChange={(e) => {
                const vibrate = e.target.checked;
                updateData((current) => ({ ...current, settings: { ...current.settings, vibrate } }));
              }}
            />
          </label>
          </>
        }
        dataNote="Your spinner lists are saved on this device only. Clearing app data erases them, so export a backup now and then."
        resetDescription={`This erases your ${SITE.name} data on this device, then reloads.`}
        resetPlan={RESET_PLAN}
        {...menuProps}
      />
      <HelpSheet
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        appName={SITE.name}
        intro={HELP.intro}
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
        devNotice={SITE.devNotice}
        credits={[...SITE.credits]}
        disclaimer={SITE.disclaimer}
        restoreFocusRef={menuButtonRef}
      />

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}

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
