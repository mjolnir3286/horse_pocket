import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { House, Menu, Square } from 'lucide-react';
import {
  AboutSheet,
  HelpSheet,
  ModalSheet,
  discussionsCategoryUrl,
  LegalNotice,
  SaveFailureBanner,
  SideMenu,
  FloatingAddButton,
  StartupScreen,
  TabBar,
  acknowledgeLegalNotice,
  createResetPlan,
  hasAcknowledgedLegalNotice,
  openAppDatabase,
  registerServiceWorker,
  useInstallPrompt,
  useMediaQuery,
  useStartupLoad,
  type AppDatabase,
  type FloatingPosition,
  type TabDef,
  type ValidBackup,
} from '@hp/shared';
import { APP_ID, BASE_PATH, SITE } from './config/site';
import { HELP } from './config/help';
import { loadAddButton, saveAddButton } from './lib/addButton';
import { DATA_STORE, DATA_VERSION, EMPTY_DATA, NOTE_MAX_LENGTH, sanitizeData, type AppData } from './lib/data';

type TabKey = 'home' | 'second';

// Replace these placeholder tabs with your app's tabs.
const TABS: readonly TabDef<TabKey>[] = [
  { key: 'home', label: 'Home', icon: House },
  { key: 'second', label: 'Second', icon: Square },
];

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
  const database = await openAppDatabase({ appId: APP_ID, stores: [DATA_STORE] });
  return { database, data: await loadData(database) };
}

async function loadData(database: AppDatabase): Promise<AppData> {
  return sanitizeData(await database.loadFields(DATA_STORE)) ?? EMPTY_DATA;
}

export default function App() {
  const startup = useStartupLoad(load);
  if (startup.status === 'ready') return <MainApp database={startup.value.database} initialData={startup.value.data} />;
  return <StartupScreen appName={SITE.name} failure={startup.status === 'failed' ? { unavailable: startup.unavailable } : undefined} />;
}

function MainApp({ database, initialData }: { database: AppDatabase; initialData: AppData }) {
  const [tab, setTab] = useState<TabKey>('home');
  const [data, setData] = useState<AppData>(initialData);
  const [menuOpen, setMenuOpen] = useState(false);
  const [fabPosition, setFabPosition] = useState<FloatingPosition | null>(loadAddButton);
  const [helpOpen, setHelpOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [draftNote, setDraftNote] = useState('');
  const [acknowledged, setAcknowledged] = useState(() => hasAcknowledgedLegalNotice(APP_ID));
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const isPhone = useMediaQuery('(max-width: 767px)');
  const { install, installed } = useInstallPrompt(SITE.fullName);

  useEffect(() => {
    void registerServiceWorker(BASE_PATH, { dev: import.meta.env.DEV });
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

  const handleFabMove = (position: FloatingPosition) => {
    setFabPosition(position);
    saveAddButton(position);
  };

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
            apply: () => updateData(next),
          },
        };
      },
    }),
    [data, updateData]
  );

  const exportData = menuProps.exportData;

  // Like the other apps: toast only when the install isn't accepted.
  const handleInstall = async () => {
    const result = await install();
    if (result.outcome !== 'accepted') showToast(result.message);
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
                <img className="app-mark" src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="28" height="28" />
                <div className="brand-text">
                  <h1 className="brand-title">{SITE.name}</h1>
                  <span className="brand-byline">{SITE.brandLine}</span>
                </div>
              </div>
            </div>
          </div>
        </header>
        <TabBar tabs={TABS} active={tab} onChange={setTab} swipe={isPhone} />
      </div>

      <main className="app-main">
        {tab === 'home' ? (
          <section className="view" aria-labelledby="home-title">
            <h2 id="home-title" className="view-title">
              Home
            </h2>
            <div className="card">
              <label htmlFor="note">Example note (saved on this device; delete this when you add real data)</label>
              <textarea
                id="note"
                className="field"
                maxLength={NOTE_MAX_LENGTH}
                value={data.note}
                onChange={(e) => updateData({ note: e.target.value })}
              />
            </div>
          </section>
        ) : (
          <section className="view" aria-labelledby="second-title">
            <h2 id="second-title" className="view-title">
              Second
            </h2>
            <p className="muted">Another empty tab.</p>
          </section>
        )}
      </main>

      {/* The app's Add action: the shared floating add button, as in Shed. Replace the toast with your app's add form. */}
      <FloatingAddButton
        label="Add"
        position={fabPosition}
        onPositionChange={handleFabMove}
        onPress={() => {
          setDraftNote('');
          setAddOpen(true);
        }}
      />

      <ModalSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        kicker="New"
        title="Add item"
        dismiss="cancel"
        showDismissButton={false}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const text = draftNote.trim();
            if (text) updateData({ ...data, note: data.note ? `${data.note}\n${text}` : text });
            setAddOpen(false);
            showToast('Saved.');
          }}
        >
          <textarea
            className="field"
            placeholder="Write something…"
            value={draftNote}
            onChange={(e) => setDraftNote(e.target.value)}
            aria-label="New item"
          />
          <div className="hp-form-actions">
            <span className="hp-form-spacer" />
            <button type="button" className="secondary-btn" onClick={() => setAddOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="primary-btn">
              Save
            </button>
          </div>
        </form>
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
        resetDescription={`This erases your ${SITE.name} data on this device, then reloads.`}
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
