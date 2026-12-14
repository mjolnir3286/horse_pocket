import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, Download, History, ListTodo, Menu, Plus, Search } from 'lucide-react';
import {
  AboutSheet,
  HelpSheet,
  LegalNotice,
  SaveFailureBanner,
  SideMenu,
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
  type TabDef,
  type ValidBackup,
} from '@hp/shared';
import { APP_ID, BASE_PATH, LEGAL_DETAILS, SITE } from './config/site';
import { HELP } from './config/help';
import { DATA_STORE, DATA_VERSION, EMPTY_DATA, newId, sanitizeData, type AppData } from './lib/data';
import { RANGES, REMINDERS, autoColor, dateString, historyList, timeString, upcomingList, type Range, type StallEvent } from './lib/events';
import { EventForm, type FormMode } from './components/EventForm';
import { EventList } from './components/EventList';

type TabKey = 'upcoming' | 'history';

const TABS: readonly TabDef<TabKey>[] = [
  { key: 'upcoming', label: 'Upcoming', icon: ListTodo },
  { key: 'history', label: 'History', icon: History },
];

const RESET_PLAN = createResetPlan({ appId: APP_ID, basePath: BASE_PATH });

interface Loaded {
  database: AppDatabase;
  data: AppData;
}

async function load(): Promise<Loaded> {
  const database = await openAppDatabase({ appId: APP_ID, stores: [DATA_STORE] });
  const data = sanitizeData(await database.loadDoc(DATA_STORE)) ?? EMPTY_DATA;
  return { database, data };
}

export default function App() {
  const startup = useStartupLoad(load);
  if (startup.status === 'ready') return <MainApp database={startup.value.database} initialData={startup.value.data} />;
  return <StartupScreen appName={SITE.name} failure={startup.status === 'failed' ? { unavailable: startup.unavailable } : undefined} />;
}

interface FormState {
  mode: FormMode;
  initial: StallEvent;
}

function MainApp({ database, initialData }: { database: AppDatabase; initialData: AppData }) {
  const [tab, setTab] = useState<TabKey>('upcoming');
  const [data, setData] = useState<AppData>(initialData);
  const [menuOpen, setMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [acknowledged, setAcknowledged] = useState(() => hasAcknowledgedLegalNotice(APP_ID));
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const isPhone = useMediaQuery('(max-width: 767px)');
  const { install, installed } = useInstallPrompt(SITE.fullName);

  // "Now" is fixed when the app opens, so the due-soon highlight doesn't change while it's open.
  const [openedAt] = useState(() => new Date());
  const [range, setRange] = useState<Range>('all');
  const [query, setQuery] = useState('');
  const [form, setForm] = useState<FormState | null>(null);

  useEffect(() => {
    void registerServiceWorker(BASE_PATH, { dev: import.meta.env.DEV });
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const updateData = useCallback(
    (change: (current: AppData) => AppData) => {
      setData((current) => {
        const next = change(current);
        void database.saveDoc(DATA_STORE, next);
        return next;
      });
    },
    [database]
  );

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
            summary: `This replaces your ${SITE.name} events and setting on this device with the backup${backup.exportedAt ? ` from ${backup.exportedAt}` : ''}.`,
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

  const blankEvent = (): StallEvent => {
    const soon = new Date();
    soon.setMinutes(0, 0, 0);
    soon.setHours(soon.getHours() + 1);
    return {
      id: newId(),
      title: '',
      date: dateString(soon),
      time: timeString(soon),
      repeat: null,
      location: '',
      notes: '',
      color: autoColor(data.events),
      reminder: data.settings.defaultReminder,
    };
  };

  const openAdd = () => setForm({ mode: 'add', initial: blankEvent() });
  const openEdit = (event: StallEvent) => setForm({ mode: 'edit', initial: event });
  const openCopy = (event: StallEvent) => setForm({ mode: 'copy', initial: { ...event, id: newId() } });

  const saveForm = (event: StallEvent) => {
    if (!form) return;
    updateData((current) => ({
      ...current,
      events: form.mode === 'edit' ? current.events.map((e) => (e.id === event.id ? event : e)) : [...current.events, event],
    }));
    setForm(null);
    showToast(form.mode === 'edit' ? 'Event saved.' : 'Event added.');
  };

  const deleteForm = () => {
    if (!form) return;
    const id = form.initial.id;
    updateData((current) => ({ ...current, events: current.events.filter((e) => e.id !== id) }));
    setForm(null);
    showToast('Event deleted.');
  };

  const upcoming = useMemo(() => upcomingList(data.events, openedAt, range, query), [data.events, openedAt, range, query]);
  const history = useMemo(() => historyList(data.events, openedAt, query), [data.events, openedAt, query]);

  const searchBox = (
    <label className="search-box">
      <Search size={16} aria-hidden="true" />
      <input
        className="text-field"
        type="search"
        placeholder="Search"
        aria-label="Search events"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
    </label>
  );

  const addButton = (
    <button type="button" className="primary-btn pill-btn add-btn" onClick={openAdd}>
      <Plus size={15} aria-hidden="true" />
      Add
    </button>
  );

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
        {tab === 'upcoming' ? (
          <section className="view" aria-labelledby="upcoming-title">
            <div className="view-head">
              <h2 id="upcoming-title" className="view-title">
                Upcoming
              </h2>
              {addButton}
            </div>
            <div className="list-tools">
              <div className="range-filter" role="group" aria-label="Show">
                {RANGES.map((r) => (
                  <button
                    key={r.key}
                    type="button"
                    className={`range-btn${range === r.key ? ' active' : ''}`}
                    aria-pressed={range === r.key}
                    onClick={() => setRange(r.key)}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
              {searchBox}
            </div>
            <EventList
              items={upcoming}
              empty={data.events.length === 0 ? 'No events yet. Tap Add to make one.' : 'Nothing coming up here.'}
              openedAt={openedAt}
              highlightDueSoon
              onEdit={openEdit}
              onCopy={openCopy}
            />
          </section>
        ) : (
          <section className="view" aria-labelledby="history-title">
            <div className="view-head">
              <h2 id="history-title" className="view-title">
                History
              </h2>
              {addButton}
            </div>
            <div className="list-tools">{searchBox}</div>
            <EventList
              items={history}
              empty="No past events yet."
              openedAt={openedAt}
              highlightDueSoon={false}
              onEdit={openEdit}
              onCopy={openCopy}
            />
          </section>
        )}
      </main>

      {form && (
        <EventForm
          key={`${form.mode}-${form.initial.id}`}
          mode={form.mode}
          initial={form.initial}
          onSave={saveForm}
          onDelete={deleteForm}
          onClose={() => setForm(null)}
        />
      )}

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
          <label className="drawer-item menu-setting">
            <Bell size={17} aria-hidden="true" />
            <span className="menu-setting-label">Default reminder</span>
            <select
              className="menu-select"
              value={data.settings.defaultReminder === null ? 'none' : String(data.settings.defaultReminder)}
              onChange={(e) => {
                const defaultReminder = e.target.value === 'none' ? null : Number(e.target.value);
                updateData((current) => ({ ...current, settings: { defaultReminder } }));
              }}
            >
              {REMINDERS.map((r) => (
                <option key={String(r.value)} value={r.value === null ? 'none' : String(r.value)}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
        }
        dataNote="Your events are saved on this device only. Clearing app data erases them, so export a backup now and then."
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
