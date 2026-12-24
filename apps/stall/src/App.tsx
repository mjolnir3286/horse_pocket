import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { History, ListTodo, Share2 } from 'lucide-react';
import {
  ACHIEVEMENTS_STORE,
  AboutSheet,
  AppChrome,
  AchievementToast,
  AchievementsMenuEntry,
  AchievementsScreen,
  AlertsSheet,
  HeaderAlertsButton,
  HelpSheet,
  discussionsCategoryUrl,
  LegalNotice,
  SaveFailureBanner,
  SideMenu,
  SelectionActionBar,
  TrashDeleteButton,
  useMultiSelect,
  canShareFile,
  downloadTextFile,
  shareFile,
  FloatingAddButton,
  HeaderSearch,
  StartupScreen,
  Toast,
  acknowledgeLegalNotice,
  addDeletedAlertIds,
  mergeAlerts,
  alertsWindowEdge,
  dispatchLocalNotification,
  getNotificationPermission,
  requestNotificationPermission,
  createAchievements,
  createResetPlan,
  hasAcknowledgedLegalNotice,
  openAppDatabase,
  splitDocStore,
  registerServiceWorker,
  useInstallPrompt,
  useMediaQuery,
  useStartupLoad,
  useToast,
  type AlertsRange,
  type AppDatabase,
  type FloatingPosition,
  type NotificationSupportState,
  type TabDef,
  type ValidBackup,
} from '@hp/shared';
import { loadAddButton, saveAddButton } from './lib/addButton';
import { loadAlertsRange, loadDeletedAlertIds, saveAlertsRange, saveDeletedAlertIds } from './lib/alertsRange';
import { APP_ID, BASE_PATH, SITE } from './config/site';
import { HELP } from './config/help';
import { DATA_STORE, DATA_VERSION, newId, sanitizeData, type AppData } from './lib/data';
import { ALERT_ITEMS_STORE, DB_VERSION, EVENTS_STORE, joinData, splitData } from './lib/stores';
import { STALL_ACHIEVEMENTS, achievementsFor, type StallAchievementEvent } from './lib/achievements';
import { alertBody, alertCandidates, pruneAlertItems, pruneDeletedAlertIds, sanitizeAlertItems, type StallAlert } from './lib/alerts';
import { RANGES, autoColor, dateString, formatListed, eventOver, historyList, nextOccurrence, partsOf, timeString, upcomingList, type Listed, type Parts, type Range, type StallEvent } from './lib/events';
import {
  captureDeletedEvent,
  captureRemovedAlerts,
  forgetRemovedAlertIds,
  restoreDeletedEvent,
  restoreEventAlerts,
  restoreEventDeletedIds,
  restoreRemovedAlerts,
  type DeletedEvent,
} from './lib/undo';
import { EventForm, type FormMode } from './components/EventForm';
import { EventList } from './components/EventList';
import { EventDetailsModal } from './components/EventDetailsModal';
import { CalendarSheet } from './components/CalendarSheet';
import { applyMerge, importMessage, mergeEvents, parseImportText } from './lib/shareImport';
import { eventFile, saveEventFile, shareEventFile, type ShareDeps } from './lib/shareFile';

const SHARE_DEPS: ShareDeps = { canShare: canShareFile, share: shareFile, download: downloadTextFile };

type TabKey = 'upcoming' | 'history';

const TABS: readonly TabDef<TabKey>[] = [
  { key: 'upcoming', label: 'Upcoming', icon: ListTodo },
  { key: 'history', label: 'History', icon: History },
];

const RESET_PLAN = createResetPlan({ appId: APP_ID, basePath: BASE_PATH });

interface Loaded {
  database: AppDatabase;
  data: AppData;
  alertItems: StallAlert[];
}

/** Every store. The old `data` store stays listed for the one-time move (#266). */
// The old alerts store (already-alerted occurrences) stays listed so existing databases keep opening; it is no longer read.
const ALL_STORES = ['alerts', DATA_STORE, EVENTS_STORE, ALERT_ITEMS_STORE, ACHIEVEMENTS_STORE];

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
  const alertItems = sanitizeAlertItems(await database.loadCollection(ALERT_ITEMS_STORE));
  return { database, data, alertItems };
}

export default function App() {
  const startup = useStartupLoad(load);
  if (startup.status === 'ready') return <MainApp database={startup.value.database} initialData={startup.value.data} initialAlertItems={startup.value.alertItems} />;
  return <StartupScreen appName={SITE.name} failure={startup.status === 'failed' ? { unavailable: startup.unavailable } : undefined} />;
}

interface FormState {
  mode: FormMode;
  initial: StallEvent;
}

function MainApp({ database, initialData, initialAlertItems }: { database: AppDatabase; initialData: AppData; initialAlertItems: StallAlert[] }) {
  // Local achievements (#327). Created once; saved records load at start, and nothing is awarded on load.
  const [achievements] = useState(() => createAchievements({ database, list: STALL_ACHIEVEMENTS }));
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  useEffect(() => {
    void achievements.load();
  }, [achievements]);
  const award = useCallback(
    (event: StallAchievementEvent) => {
      for (const id of achievementsFor(event)) achievements.earn(id);
    },
    [achievements]
  );
  const [tab, setTab] = useState<TabKey>('upcoming');
  const [data, setData] = useState<AppData>(initialData);
  const [menuOpen, setMenuOpen] = useState(false);
  const [fabPosition, setFabPosition] = useState<FloatingPosition | null>(loadAddButton);
  const [helpOpen, setHelpOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [acknowledged, setAcknowledged] = useState(() => hasAcknowledgedLegalNotice(APP_ID));
  const { toast, showToast, dismissToast } = useToast();
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const isPhone = useMediaQuery('(max-width: 767px)');
  const { install, installed } = useInstallPrompt(SITE.fullName);

  // "Now" is fixed when the app opens, so the due-soon highlight doesn't change while it's open.
  const [openedAt] = useState(() => new Date());
  const [range, setRange] = useState<Range>('all');
  const [query, setQuery] = useState('');
  const [form, setForm] = useState<FormState | null>(null);
  // The open details card, by event id, so it follows edits and closes when the event is deleted.
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [calendarId, setCalendarId] = useState<string | null>(null);
  const select = useMultiSelect();

  useEffect(() => {
    void registerServiceWorker(BASE_PATH, { dev: import.meta.env.DEV });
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

  const handleInstall = async () => {
    const result = await install();
    if (result.outcome !== 'accepted') showToast(result.message);
  };

  // ---- Alerts (#330): the header bell opens the shared Alerts sheet. Checks run on open and on Refresh. ----
  const [permissionState, setPermissionState] = useState<NotificationSupportState>(() => getNotificationPermission());
  const [checking, setChecking] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [alertsRange, setAlertsRange] = useState<AlertsRange>(loadAlertsRange);
  const [alertItems, setAlertItems] = useState<StallAlert[]>(initialAlertItems);
  const alertsRangeRef = useRef(alertsRange);
  const alertItemsRef = useRef(alertItems);
  const deletedIdsRef = useRef<string[]>(loadDeletedAlertIds());
  const checkingRef = useRef(false);
  const eventsRef = useRef(data.events);
  useEffect(() => {
    eventsRef.current = data.events;
  }, [data.events]);

  const saveAlertItems = useCallback(
    (next: StallAlert[]) => {
      alertItemsRef.current = next;
      setAlertItems(next);
      void database.saveCollection(ALERT_ITEMS_STORE, next, (a) => a.id, { quiet: true });
    },
    [database]
  );

  const runAlertCheck = useCallback(
    async (manual: boolean) => {
      if (checkingRef.current) return;
      const range = alertsRangeRef.current;
      const now = new Date();
      // Past events drop off the list either way.
      const pruned = pruneAlertItems(alertItemsRef.current, eventsRef.current, now);
      if (pruned.length !== alertItemsRef.current.length) saveAlertItems(pruned);
      if (range === 'off') return;
      checkingRef.current = true;
      setChecking(true);
      try {
        const windowEnd = alertsWindowEdge(range, now, 'forward');
        const keptDeleted = pruneDeletedAlertIds(deletedIdsRef.current, eventsRef.current, now);
        if (keptDeleted.length !== deletedIdsRef.current.length) {
          deletedIdsRef.current = keptDeleted;
          saveDeletedAlertIds(keptDeleted);
        }
        // Shared merge: deleted alerts stay out, listed alerts keep their read state, new ones are unread.
        const candidates = alertCandidates(eventsRef.current, now, windowEnd);
        const { alerts: merged, added } = mergeAlerts(alertItemsRef.current, candidates, deletedIdsRef.current);
        if (JSON.stringify(merged) !== JSON.stringify(alertItemsRef.current)) saveAlertItems(merged);
        const alerts = added;
        if (alerts.length > 0) {
          const body = alertBody(alerts.map((a) => ({ event: { title: eventsRef.current.find((e) => e.id === a.eventId)?.title ?? '' } })));
          const delivery = await dispatchLocalNotification({
            title: `${SITE.name}: coming up`,
            body,
            tag: 'stall-alert',
            icon: `${BASE_PATH}icons/icon-192.png`,
            url: BASE_PATH,
          });
          if (delivery.deliveredVia === 'in-app-only') showToast(body);
        } else if (manual) {
          showToast('Nothing coming up in this range.');
        }
      } finally {
        checkingRef.current = false;
        setChecking(false);
      }
    },
    [saveAlertItems, showToast]
  );

  const checkedOnOpen = useRef(false);
  useEffect(() => {
    if (checkedOnOpen.current) return;
    checkedOnOpen.current = true;
    void runAlertCheck(false);
  }, [runAlertCheck]);

  // Events edited, deleted, or saved by another tab: drop alerts whose event is gone or past.
  useEffect(() => {
    const pruned = pruneAlertItems(alertItemsRef.current, data.events, new Date());
    if (pruned.length !== alertItemsRef.current.length) saveAlertItems(pruned);
  }, [data.events, saveAlertItems]);

  const changeAlertsRange = useCallback(
    (range: AlertsRange) => {
      const changed = range !== alertsRangeRef.current;
      alertsRangeRef.current = range;
      setAlertsRange(range);
      saveAlertsRange(range);
      if (changed && range !== 'off') void runAlertCheck(false);
    },
    [runAlertCheck]
  );

  const handleRequestNotifications = async () => {
    const result = await requestNotificationPermission();
    setPermissionState(result);
    award({ type: 'notifications', permission: result });
  };

  /** Deleted alerts (row trash or Clear read) are remembered so checks don't bring them back. */
  const rememberDeleted = (ids: readonly string[]) => {
    deletedIdsRef.current = addDeletedAlertIds(deletedIdsRef.current, ids);
    saveDeletedAlertIds(deletedIdsRef.current);
  };

  const setAlertsRead = (ids: ReadonlySet<string> | null, read: boolean, onlyRead?: boolean) =>
    saveAlertItems(
      alertItemsRef.current.map((a) => (ids === null || ids.has(a.id) ? (onlyRead === undefined || a.read === onlyRead ? { ...a, read } : a) : a))
    );

  const openAlertItem = (id: string) => {
    setAlertsRead(new Set([id]), true);
    const alert = alertItemsRef.current.find((a) => a.id === id);
    const event = alert && data.events.find((e) => e.id === alert.eventId);
    if (event) {
      setAlertsOpen(false);
      setDetailsId(event.id);
    }
  };

  const alertWhen = (alert: StallAlert): string => {
    const event = data.events.find((e) => e.id === alert.eventId);
    const d = new Date(alert.at);
    const when: Parts = { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate(), h: d.getHours(), min: d.getMinutes() };
    return event ? formatListed({ event, when }) : '';
  };

  const alertSheetItems = alertItems.map((a) => ({
    id: a.id,
    title: data.events.find((e) => e.id === a.eventId)?.title ?? '',
    detail: alertWhen(a),
    read: a.read,
  }));
  const unreadAlerts = alertsRange === 'off' ? 0 : alertItems.filter((a) => !a.read).length;

  // Shared events (.json without the backup format) and calendar files (.ics) are added to the saved events,
  // skipping ones already there. Backups keep the menu's restore, which replaces the data.
  const importAdded = useRef<StallEvent[] | null>(null);
  const prepareFileImport = useCallback((text: string) => {
    const parsed = parseImportText(text);
    if (!parsed) return null;
    if (!parsed.ok) return { ok: false as const, error: parsed.error };
    importAdded.current = parsed.events;
    return {
      ok: true as const,
      message: importMessage(mergeEvents(data.events, parsed.events)),
      apply: () => {
        const incoming = importAdded.current ?? [];
        updateData((current) => applyMerge(current, incoming).data);
      },
    };
  }, [data.events, updateData]);

  const menuProps = useMemo(
    () => ({
      // Alert state (range, alert rows, deleted alert IDs) stays on this device and isn't in backups.
      exportData: () => ({ version: DATA_VERSION, data }),
      importAccept: 'application/json,.json,text/calendar,.ics',
      prepareFileImport,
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
            apply: () => {
              updateData(() => next);
            },
          },
        };
      },
    }),
    [data, updateData, prepareFileImport]
  );

  const exportData = menuProps.exportData;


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
    award({ type: 'form-saved', mode: form.mode, event });
    setForm(null);
    showToast(form.mode === 'edit' ? 'Event saved.' : 'Event added.');
  };

  /** Deletes an event, from the edit form or a History row, with an Undo toast that brings back its prior state. */
  const deleteEventById = (id: string) => {
    const deleted = captureDeletedEvent(data, id, alertItemsRef.current, deletedIdsRef.current);
    updateData((current) => ({ ...current, events: current.events.filter((e) => e.id !== id) }));
    if (deleted) showToast('Removed event.', { action: { label: 'Undo', onAction: () => undoDeleteEvent(deleted) } });
    else showToast('Removed event.');
  };

  const undoDeleteEvent = (deleted: DeletedEvent) => {
    updateData((current) => restoreDeletedEvent(current, deleted));
    const alerts = restoreEventAlerts(alertItemsRef.current, deleted);
    if (alerts.length !== alertItemsRef.current.length) saveAlertItems(alerts);
    const ids = restoreEventDeletedIds(deletedIdsRef.current, deleted);
    if (ids.length !== deletedIdsRef.current.length) {
      deletedIdsRef.current = ids;
      saveDeletedAlertIds(ids);
    }
  };

  const deleteForm = () => {
    if (!form) return;
    deleteEventById(form.initial.id);
    setForm(null);
  };

  const deleteEvent = (event: StallEvent) => {
    deleteEventById(event.id);
    if (detailsId === event.id) setDetailsId(null);
  };

  /** Share one event or several as a Stall file through the browser's share sheet, or download it where files can't be shared. Resolves false on a cancelled share. */
  const shareEvents = async (events: StallEvent[]): Promise<boolean> => {
    if (events.length === 0) return false;
    try {
      return await shareEventFile(eventFile(events, SITE.name), SHARE_DEPS);
    } catch {
      showToast("Couldn't share the file.");
      return false;
    }
  };

  /** Save one event or several as a Stall file download. */
  const saveEvents = (events: StallEvent[]) => {
    if (events.length === 0) return;
    try {
      saveEventFile(eventFile(events, SITE.name), SHARE_DEPS);
    } catch {
      showToast("Couldn't save the file.");
    }
  };

  const deleteSelected = () => {
    const ids = new Set(select.selectedIds);
    const deleted = [...ids].flatMap((id) => {
      const d = captureDeletedEvent(data, id, alertItemsRef.current, deletedIdsRef.current);
      return d ? [d] : [];
    });
    if (deleted.length === 0) return;
    updateData((current) => ({ ...current, events: current.events.filter((e) => !ids.has(e.id)) }));
    select.exit();
    const message = deleted.length === 1 ? 'Removed event.' : 'Removed ' + deleted.length + ' events.';
    showToast(message, {
      action: {
        label: 'Undo',
        onAction: () => {
          for (const d of [...deleted].sort((a, b) => a.index - b.index)) {
            updateData((current) => restoreDeletedEvent(current, d));
            const alerts = restoreEventAlerts(alertItemsRef.current, d);
            if (alerts.length !== alertItemsRef.current.length) saveAlertItems(alerts);
            const kept = restoreEventDeletedIds(deletedIdsRef.current, d);
            deletedIdsRef.current = kept;
            saveDeletedAlertIds(kept);
          }
        },
      },
    });
  };

  /** Deletes one alert, or every read alert with Clear read, with an Undo toast. */
  const removeAlerts = (ids: ReadonlySet<string>, message: string) => {
    const removed = captureRemovedAlerts(alertItemsRef.current, ids);
    if (removed.alerts.length === 0) return;
    rememberDeleted(removed.alerts.map((a) => a.item.id));
    saveAlertItems(alertItemsRef.current.filter((a) => !ids.has(a.id)));
    showToast(message, {
      action: {
        label: 'Undo',
        onAction: () => {
          saveAlertItems(restoreRemovedAlerts(alertItemsRef.current, removed));
          const kept = forgetRemovedAlertIds(deletedIdsRef.current, removed);
          deletedIdsRef.current = kept;
          saveDeletedAlertIds(kept);
        },
      },
    });
  };

  const upcoming = useMemo(() => upcomingList(data.events, openedAt, range, query), [data.events, openedAt, range, query]);
  const history = useMemo(() => historyList(data.events, openedAt, query), [data.events, openedAt, query]);
  const { prune } = select;
  useEffect(() => prune((tab === 'upcoming' ? upcoming : history).map((l) => l.event.id)), [tab, upcoming, history, prune]);

  return (
    <div className="app-shell">
      <AppChrome
        appName={SITE.name}
        byline={SITE.brandLine}
        iconSrc={`${import.meta.env.BASE_URL}favicon.svg`}
        iconClassName="stall-mark"
        onOpenMenu={() => setMenuOpen(true)}
        menuButtonRef={menuButtonRef}
        menuOpen={menuOpen}
        actions={<HeaderAlertsButton unreadCount={unreadAlerts} alertsOff={alertsRange === 'off'} onOpen={() => setAlertsOpen(true)} />}
        headerBelow={
          <>
            {/* Search sits in the header on both Upcoming and History (#404). tabKey is fixed so switching tabs keeps the search text. */}
            <HeaderSearch
              tabKey="stall"
              mode="local"
              value={query}
              onValueChange={(value) => {
                setQuery(value);
                award({ type: 'search', query: value });
              }}
              placeholder="Search"
              label="Search events"
            />
          </>
        }
        tabs={TABS}
        activeTab={tab}
        onTabChange={(next) => {
          select.exit();
          setTab(next);
        }}
        swipe={isPhone}
      />

      <main className="app-main">
        {tab === 'upcoming' ? (
          <section className="view" aria-labelledby="upcoming-title">
            <div className="view-head">
              <h2 id="upcoming-title" className="view-title">
                Upcoming
              </h2>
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
            </div>
            <EventList
              items={upcoming}
              empty={data.events.length === 0 ? 'No events yet. Tap Add to make one.' : 'Nothing coming up here.'}
              openedAt={openedAt}
              highlightDueSoon
              upcoming
              select={select}
              onOpen={(event) => setDetailsId(event.id)}
              onEdit={openEdit}
              onCopy={openCopy}
              onShare={(event) => void shareEvents([event])}
              onSave={(event) => saveEvents([event])}
              onCalendar={(event) => setCalendarId(event.id)}
              onDelete={deleteEvent}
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
              upcoming={false}
              select={select}
              onOpen={(event) => setDetailsId(event.id)}
              onEdit={openEdit}
              onCopy={openCopy}
              onShare={(event) => void shareEvents([event])}
              onSave={(event) => saveEvents([event])}
              onCalendar={(event) => setCalendarId(event.id)}
              onDelete={deleteEvent}
            />
          </section>
        )}
      </main>

      <FloatingAddButton label="Add" position={fabPosition} onPositionChange={handleFabMove} onPress={openAdd} />

      <SelectionActionBar
        count={select.count}
        onExit={select.exit}
        showPrimary={false}
        extraActions={
          <>
            <button
              type="button"
              className="secondary-btn icon-btn"
              aria-label="Share"
              title="Share"
              onClick={() => {
                void shareEvents(data.events.filter((e) => select.selectedIds.includes(e.id))).then((done) => {
                  if (done) select.exit();
                });
              }}
            >
              <Share2 size={18} aria-hidden="true" />
            </button>
            <TrashDeleteButton label="Delete" title="Delete" onClick={deleteSelected} />
          </>
        }
      />

      {detailsId &&
        (() => {
          const event = data.events.find((e) => e.id === detailsId);
          if (!event) return null;
          const listed = [...upcoming, ...history].find((l) => l.event.id === event.id);
          const item: Listed = listed ?? { event, when: nextOccurrence(event, openedAt) ?? partsOf(event) };
          const upcomingEvent = !!event.repeat || eventOver(event) > openedAt.getTime();
          return (
            <EventDetailsModal
              item={item}
              openedAt={openedAt}
              upcoming={upcomingEvent}
              onClose={() => setDetailsId(null)}
              onEdit={openEdit}
              onCopy={openCopy}
              onShare={(e) => void shareEvents([e])}
              onSave={(e) => saveEvents([e])}
              onCalendar={(e) => setCalendarId(e.id)}
              onDelete={deleteEvent}
            />
          );
        })()}

      {calendarId &&
        (() => {
          const event = data.events.find((e) => e.id === calendarId);
          return event ? <CalendarSheet event={event} onClose={() => setCalendarId(null)} onCalendar={() => award({ type: 'calendar' })} /> : null;
        })()}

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

      <AlertsSheet
        open={alertsOpen}
        onClose={() => setAlertsOpen(false)}
        appName={SITE.name}
        items={alertSheetItems}
        range={alertsRange}
        direction="forward"
        onRangeChange={changeAlertsRange}
        onRefresh={() => void runAlertCheck(true)}
        checking={checking}
        permission={permissionState}
        onEnableNotifications={() => void handleRequestNotifications()}
        onMarkAllRead={() => setAlertsRead(null, true)}
        onMarkAllUnread={() => setAlertsRead(null, false)}
        onClearRead={() =>
          removeAlerts(new Set(alertItemsRef.current.filter((a) => a.read).map((a) => a.id)), 'Cleared read alerts.')
        }
        onOpenItem={openAlertItem}
        onToggleRead={(id) => {
          const a = alertItemsRef.current.find((x) => x.id === id);
          if (a) setAlertsRead(new Set([id]), !a.read);
        }}
        onDelete={(id) => removeAlerts(new Set([id]), 'Deleted alert.')}
        restoreFocusRef={menuButtonRef}
      />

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
        extraItems={
          <AchievementsMenuEntry
            achievements={achievements}
            onOpen={() => {
              setMenuOpen(false);
              setAchievementsOpen(true);
            }}
          />
        }
        onInstall={() => void handleInstall()}
        installed={installed}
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
        restoreFocusRef={menuButtonRef}
      />

      <Toast toast={toast} onDismiss={dismissToast} />
      <AchievementToast achievements={achievements} />
      <AchievementsScreen achievements={achievements} open={achievementsOpen} onClose={() => setAchievementsOpen(false)} restoreFocusRef={menuButtonRef} />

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
