import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BellOff, BellRing, Download, History, ListTodo, Menu, RefreshCw, Search } from 'lucide-react';
import {
  AboutSheet,
  HelpSheet,
  LegalNotice,
  SaveFailureBanner,
  SideMenu,
  FloatingAddButton,
  HeaderSearch,
  StartupScreen,
  TabBar,
  acknowledgeLegalNotice,
  createResetPlan,
  hasAcknowledgedLegalNotice,
  openAppDatabase,
  splitDocStore,
  registerServiceWorker,
  useInstallPrompt,
  useMediaQuery,
  useStartupLoad,
  type AppDatabase,
  type FloatingPosition,
  type TabDef,
  type ValidBackup,
} from '@hp/shared';
import { loadAddButton, saveAddButton } from './lib/addButton';
import { APP_ID, BASE_PATH, LEGAL_DETAILS, SITE } from './config/site';
import { HELP } from './config/help';
import { ALERTS_STORE, DATA_STORE, DATA_VERSION, newId, sanitizeAlerted, sanitizeData, type AlertedOccurrence, type AppData } from './lib/data';
import { DB_VERSION, EVENTS_STORE, joinData, splitData } from './lib/stores';
import { alertBody, newAlerts, rememberAlerts } from './lib/alerts';
import {
  dispatchLocalAlertNotification,
  getNotificationPermission,
  requestAlertNotificationPermission,
  type NotificationSupportState,
} from './services/notifications';
import { RANGES, autoColor, dateString, historyList, timeString, upcomingList, type Range, type StallEvent } from './lib/events';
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
  alerted: AlertedOccurrence[];
}

/** Every store. The old `data` store stays listed for the one-time move (#266). */
const ALL_STORES = [DATA_STORE, ALERTS_STORE, EVENTS_STORE];

async function loadData(database: AppDatabase): Promise<AppData> {
  return joinData(await database.loadList<unknown>(EVENTS_STORE));
}

async function load(): Promise<Loaded> {
  const database = await openAppDatabase({ appId: APP_ID, stores: ALL_STORES, version: DB_VERSION });
  // Stall 0.2 saved the events as one document. Move them into one record per event, checking the
  // result loads back the same before the old document is deleted.
  const split = await splitDocStore({
    appId: APP_ID,
    database,
    from: DATA_STORE,
    split: (old) => {
      const data = sanitizeData(old);
      return data ? splitData(data) : null;
    },
    check: async (old) => JSON.stringify(await loadData(database)) === JSON.stringify(sanitizeData(old)),
  });
  if (split === 'failed') throw new Error('Could not move saved data');
  const data = await loadData(database);
  const alerted = sanitizeAlerted(await database.loadCollection(ALERTS_STORE));
  return { database, data, alerted };
}

export default function App() {
  const startup = useStartupLoad(load);
  if (startup.status === 'ready') return <MainApp database={startup.value.database} initialData={startup.value.data} initialAlerted={startup.value.alerted} />;
  return <StartupScreen appName={SITE.name} failure={startup.status === 'failed' ? { unavailable: startup.unavailable } : undefined} />;
}

interface FormState {
  mode: FormMode;
  initial: StallEvent;
}

function MainApp({ database, initialData, initialAlerted }: { database: AppDatabase; initialData: AppData; initialAlerted: AlertedOccurrence[] }) {
  const [tab, setTab] = useState<TabKey>('upcoming');
  const [data, setData] = useState<AppData>(initialData);
  const [menuOpen, setMenuOpen] = useState(false);
  const [fabPosition, setFabPosition] = useState<FloatingPosition | null>(loadAddButton);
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
        // Only changed events are written, so two tabs editing different events keep both (#152).
        void database.saveList(EVENTS_STORE, next.events, (event) => event.id);
        return next;
      });
    },
    [database]
  );

  // Another tab saved events: show them here, so this tab doesn't save over them (#152).
  useEffect(
    () =>
      database.onChangedElsewhere((stores) => {
        if (stores.has(EVENTS_STORE)) void loadData(database).then(setData);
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

  // ---- Alerts, like Couch's new-episode alerts: on open, and when the user taps "Check now" ----
  const [permissionState, setPermissionState] = useState<NotificationSupportState>(() => getNotificationPermission());
  const [checking, setChecking] = useState(false);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const alertedRef = useRef<AlertedOccurrence[]>(initialAlerted);
  const checkingRef = useRef(false);
  const eventsRef = useRef(data.events);
  const rangeRef = useRef(range);
  useEffect(() => {
    eventsRef.current = data.events;
    rangeRef.current = range;
  }, [data.events, range]);

  const runAlertCheck = useCallback(
    async (manual: boolean) => {
      if (checkingRef.current) return;
      checkingRef.current = true;
      setChecking(true);
      try {
        const now = new Date();
        const alerts = newAlerts(eventsRef.current, now, rangeRef.current, alertedRef.current);
        setLastCheckedAt(now.toISOString());
        if (alerts.length > 0) {
          const next = rememberAlerts(alertedRef.current, alerts, now);
          alertedRef.current = next;
          void database.saveCollection(ALERTS_STORE, next, (a) => a.key, { quiet: true });
          const body = alertBody(alerts);
          const delivery = await dispatchLocalAlertNotification({ title: `${SITE.name}: coming up`, body, tag: 'stall-alert' });
          if (delivery.deliveredVia === 'in-app-only') showToast(body);
        } else if (manual) {
          showToast('Nothing new coming up in this range.');
        }
      } finally {
        checkingRef.current = false;
        setChecking(false);
      }
    },
    [database, showToast]
  );

  const checkedOnOpen = useRef(false);
  useEffect(() => {
    if (checkedOnOpen.current) return;
    checkedOnOpen.current = true;
    void runAlertCheck(false);
  }, [runAlertCheck]);

  const handleRequestNotifications = async () => {
    const result = await requestAlertNotificationPermission();
    setPermissionState(result);
    if (result === 'granted') showToast('Event alerts turned on.');
    else if (result === 'denied') showToast('Notifications are blocked. Alerts will still show in Stall.');
  };

  const permissionLabel =
    permissionState === 'granted'
      ? 'On'
      : permissionState === 'denied'
        ? 'Blocked (alerts still show here)'
        : permissionState === 'unsupported'
          ? 'Not supported (alerts still show here)'
          : 'Off';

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
      endDate: '',
      endTime: '',
      location: '',
      notes: '',
      color: autoColor(data.events),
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
    showToast('Removed event.');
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
                <img className="stall-mark" src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="28" height="28" />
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
        {/* History search sits in the header like the other apps (part of #247). Hidden on Upcoming, which keeps its in-body search.
            Kept mounted so a remount cannot miss a tab change. tabKey is fixed so switching tabs keeps the search text, as before. */}
        <div className="header-below" hidden={tab !== 'history'}>
          <HeaderSearch tabKey="stall" mode="local" value={query} onValueChange={setQuery} placeholder="Search" label="Search events" />
        </div>
        <TabBar tabs={TABS} active={tab} onChange={setTab} swipe={isPhone} />
      </div>

      <main className="app-main">
        {tab === 'upcoming' ? (
          <section className="view" aria-labelledby="upcoming-title">
            <div className="view-head">
              <h2 id="upcoming-title" className="view-title">
                Upcoming
              </h2>
            </div>
            <div className="card alerts-card">
              <div className="panel-row">
                <div>
                  <div className="panel-title">
                    {permissionState === 'granted' ? <BellRing size={17} aria-hidden="true" /> : <BellOff size={17} aria-hidden="true" />}
                    Event alerts: {permissionLabel}
                  </div>
                  <div className="muted small">
                    Stall checks your events in the selected range each time you open it.
                    {lastCheckedAt ? ` Last checked ${new Date(lastCheckedAt).toLocaleString()}.` : ''}
                  </div>
                </div>
                <div className="button-row">
                  {permissionState === 'default' && (
                    <button type="button" className="secondary-btn" onClick={() => void handleRequestNotifications()}>
                      <Bell size={15} aria-hidden="true" /> Turn on
                    </button>
                  )}
                  <button type="button" className="primary-btn" disabled={checking || data.events.length === 0} onClick={() => void runAlertCheck(true)}>
                    <RefreshCw size={15} aria-hidden="true" />
                    {checking ? 'Checking…' : 'Check now'}
                  </button>
                </div>
              </div>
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
            </div>
            <EventList
              items={history}
              empty="No past events yet."
              openedAt={openedAt}
              highlightDueSoon={false}
              showCalendar={false}
              onEdit={openEdit}
              onCopy={openCopy}
            />
          </section>
        )}
      </main>

      <FloatingAddButton label="Add" position={fabPosition} onPositionChange={handleFabMove} onPress={openAdd} />

      {form && (
        <EventForm
          key={`${form.mode}-${form.initial.id}`}
          mode={form.mode}
          initial={form.initial}
          events={data.events}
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
        dataNote="Your events are saved on this device only. Clearing app data erases them, so export a backup now and then. Events you add to a calendar app are kept by that app, under its own privacy terms."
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
