import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Contact, Network, Users } from 'lucide-react';
import {
  ACHIEVEMENTS_STORE,
  AboutSheet,
  AchievementToast,
  AchievementsMenuEntry,
  AchievementsScreen,
  AlertsSheet,
  AppChrome,
  ConfirmSheet,
  FloatingAddButton,
  HeaderAlertsButton,
  HeaderSearch,
  HelpSheet,
  LegalNotice,
  SaveFailureBanner,
  SideMenu,
  StartupScreen,
  Toast,
  acknowledgeLegalNotice,
  addDeletedAlertIds,
  alertsWindowEdge,
  createAchievements,
  createResetPlan,
  discussionsCategoryUrl,
  dispatchLocalNotification,
  getNotificationPermission,
  hasAcknowledgedLegalNotice,
  mergeAlerts,
  openAppDatabase,
  registerServiceWorker,
  requestNotificationPermission,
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
import { APP_ID, BASE_PATH, SITE } from './config/site';
import { HELP } from './config/help';
import { loadAddButton, saveAddButton } from './lib/addButton';
import { loadAlertsRange, loadDeletedAlertIds, saveAlertsRange, saveDeletedAlertIds } from './lib/alertsRange';
import { ALERT_ITEMS_STORE, DATA_VERSION, PEOPLE_STORE, newId, sanitizeData, type AppData } from './lib/data';
import {
  AVATAR_COLORS,
  allTags,
  blankPerson,
  fullName,
  linkPeople,
  matchesQuery,
  matchesTag,
  nextColor,
  removePerson,
  sortPeople,
  unlinkPeople,
  whenText,
  ymd,
  type NoteKind,
  type Person,
  type PersonNote,
} from './lib/people';
import { alertBody, alertCandidates, alertTitle, pruneAlertItems, pruneDeletedAlertIds, sanitizeAlertItems, type StableAlert } from './lib/alerts';
import { STABLE_ACHIEVEMENTS, achievementsFor, type StableAchievementEvent } from './lib/achievements';
import type { ImportCandidate } from './lib/vcard';
import { PeopleTab } from './components/PeopleTab';
import { ConnectionsTab } from './components/ConnectionsTab';
import { PersonCard } from './components/PersonCard';
import { PersonForm } from './components/PersonForm';
import { LinkSheet } from './components/LinkSheet';
import { NoteSheet } from './components/NoteSheet';
import { ImportSheet } from './components/ImportSheet';

type TabKey = 'people' | 'connections';

const TABS: readonly TabDef<TabKey>[] = [
  { key: 'people', label: 'People', icon: Users },
  { key: 'connections', label: 'Connections', icon: Network },
];

const RESET_PLAN = createResetPlan({ appId: APP_ID, basePath: BASE_PATH });
const ALL_STORES = [PEOPLE_STORE, ALERT_ITEMS_STORE, ACHIEVEMENTS_STORE];

interface Loaded {
  database: AppDatabase;
  data: AppData;
  alertItems: StableAlert[];
}

async function loadData(database: AppDatabase): Promise<AppData> {
  return sanitizeData({ people: await database.loadList<unknown>(PEOPLE_STORE) }) ?? { people: [] };
}

async function load(): Promise<Loaded> {
  const database = await openAppDatabase({ appId: APP_ID, stores: ALL_STORES });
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
  mode: 'add' | 'edit';
  initial: Person;
}

function MainApp({ database, initialData, initialAlertItems }: { database: AppDatabase; initialData: AppData; initialAlertItems: StableAlert[] }) {
  const [achievements] = useState(() => createAchievements({ database, list: STABLE_ACHIEVEMENTS }));
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  useEffect(() => {
    void achievements.load();
  }, [achievements]);
  const award = useCallback(
    (event: StableAchievementEvent) => {
      for (const id of achievementsFor(event)) achievements.earn(id);
    },
    [achievements]
  );

  const [tab, setTab] = useState<TabKey>('people');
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

  // "Today" is fixed when the app opens, so pills and alerts don't shift while it's open.
  const [today] = useState(() => new Date());
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState('');
  /** Open title cards, newest last. Each is its own sheet, so Back closes them one at a time. */
  const [cards, setCards] = useState<string[]>([]);
  const [form, setForm] = useState<FormState | null>(null);
  const [linkFrom, setLinkFrom] = useState<string | null>(null);
  const [editingNote, setEditingNote] = useState<{ personId: string; note: PersonNote } | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Person | null>(null);

  useEffect(() => {
    void registerServiceWorker(BASE_PATH, { dev: import.meta.env.DEV });
  }, []);

  const updatePeople = useCallback(
    (change: (current: Person[]) => Person[]) => {
      setData((current) => {
        const next = { people: change(current.people) };
        // One record per person, so two tabs editing different people keep both (#152).
        void database.saveList(PEOPLE_STORE, next.people, (p) => p.id);
        return next;
      });
    },
    [database]
  );

  useEffect(
    () =>
      database.onChangedElsewhere((stores) => {
        if (stores.has(PEOPLE_STORE)) void loadData(database).then(setData);
      }),
    [database]
  );

  const people = data.people;
  const tags = useMemo(() => allTags(people), [people]);
  // A custom tag that no one has any more falls back to All.
  const activeTag = tags.includes(tag) ? tag : '';
  const shown = useMemo(() => sortPeople(people.filter((p) => matchesTag(p, activeTag) && matchesQuery(p, query))), [people, activeTag, query]);

  const handleFabMove = (position: FloatingPosition) => {
    setFabPosition(position);
    saveAddButton(position);
  };

  const handleInstall = async () => {
    const result = await install();
    if (result.outcome !== 'accepted') showToast(result.message);
  };

  // ---- Alerts: the header bell opens the shared Alerts sheet. Checks run on open and on Refresh. ----
  const [permissionState, setPermissionState] = useState<NotificationSupportState>(() => getNotificationPermission());
  const [checking, setChecking] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [alertsRange, setAlertsRange] = useState<AlertsRange>(loadAlertsRange);
  const [alertItems, setAlertItems] = useState<StableAlert[]>(initialAlertItems);
  const alertsRangeRef = useRef(alertsRange);
  const alertItemsRef = useRef(alertItems);
  const deletedIdsRef = useRef<string[]>(loadDeletedAlertIds());
  const checkingRef = useRef(false);
  const peopleRef = useRef(people);
  useEffect(() => {
    peopleRef.current = people;
  }, [people]);

  const saveAlertItems = useCallback(
    (next: StableAlert[]) => {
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
      const pruned = pruneAlertItems(alertItemsRef.current, peopleRef.current, now);
      if (pruned.length !== alertItemsRef.current.length) saveAlertItems(pruned);
      if (range === 'off') return;
      checkingRef.current = true;
      setChecking(true);
      try {
        const windowEnd = alertsWindowEdge(range, now, 'forward');
        const keptDeleted = pruneDeletedAlertIds(deletedIdsRef.current, peopleRef.current, now);
        if (keptDeleted.length !== deletedIdsRef.current.length) {
          deletedIdsRef.current = keptDeleted;
          saveDeletedAlertIds(keptDeleted);
        }
        const candidates = alertCandidates(peopleRef.current, now, windowEnd);
        const { alerts: merged, added } = mergeAlerts(alertItemsRef.current, candidates, deletedIdsRef.current);
        if (JSON.stringify(merged) !== JSON.stringify(alertItemsRef.current)) saveAlertItems(merged);
        if (added.length > 0) {
          const body = alertBody(added.map((a) => alertTitle(a, peopleRef.current)));
          const delivery = await dispatchLocalNotification({
            title: `${SITE.name}: coming up`,
            body,
            tag: 'stable-alert',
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

  // People edited, deleted, or saved by another tab: drop alerts that no longer apply.
  useEffect(() => {
    const pruned = pruneAlertItems(alertItemsRef.current, people, new Date());
    if (pruned.length !== alertItemsRef.current.length) saveAlertItems(pruned);
  }, [people, saveAlertItems]);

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

  const setAlertsRead = (ids: ReadonlySet<string> | null, read: boolean) =>
    saveAlertItems(alertItemsRef.current.map((a) => (ids === null || ids.has(a.id) ? { ...a, read } : a)));

  /** Deletes one alert, or every read alert with Clear read, with an Undo toast. */
  const removeAlerts = (ids: ReadonlySet<string>, message: string) => {
    const before = alertItemsRef.current;
    const removed = before.filter((a) => ids.has(a.id));
    if (removed.length === 0) return;
    const deletedBefore = deletedIdsRef.current;
    deletedIdsRef.current = addDeletedAlertIds(deletedIdsRef.current, removed.map((a) => a.id));
    saveDeletedAlertIds(deletedIdsRef.current);
    saveAlertItems(before.filter((a) => !ids.has(a.id)));
    showToast(message, {
      action: {
        label: 'Undo',
        onAction: () => {
          const present = new Set(alertItemsRef.current.map((a) => a.id));
          saveAlertItems([...alertItemsRef.current, ...removed.filter((a) => !present.has(a.id))].sort((a, b) => a.on.localeCompare(b.on)));
          deletedIdsRef.current = deletedBefore;
          saveDeletedAlertIds(deletedBefore);
        },
      },
    });
  };

  const openPerson = (id: string) => setCards((cur) => (cur[cur.length - 1] === id ? cur : [...cur.filter((c) => c !== id), id]));
  const closeTopCard = () => setCards((cur) => cur.slice(0, -1));

  const openAlertItem = (id: string) => {
    setAlertsRead(new Set([id]), true);
    const alert = alertItemsRef.current.find((a) => a.id === id);
    if (alert && people.some((p) => p.id === alert.personId)) {
      setAlertsOpen(false);
      openPerson(alert.personId);
    }
  };

  const alertSheetItems = alertItems.map((a) => ({
    id: a.id,
    title: alertTitle(a, people),
    detail: whenText(a.on, new Date(), a.kind),
    read: a.read,
  }));
  const unreadAlerts = alertsRange === 'off' ? 0 : alertItems.filter((a) => !a.read).length;

  // ---- People ----
  const openAdd = () => setForm({ mode: 'add', initial: blankPerson(newId(), new Date(), nextColor(people)) });

  const saveForm = (person: Person) => {
    if (!form) return;
    if (form.mode === 'add') {
      updatePeople((cur) => [...cur, person]);
      award({ type: 'person-added', total: people.length + 1 });
      showToast('Person added.');
    } else {
      updatePeople((cur) => cur.map((p) => (p.id === person.id ? { ...person, links: p.links, notes: p.notes, lastCheckIn: p.lastCheckIn } : p)));
      showToast('Saved.');
    }
    setForm(null);
  };

  /** Deleting a person always asks first (Kale, 2026-12-21). */
  const askDelete = (person: Person) => setConfirmDelete(person);
  const confirmDeletePerson = () => {
    const person = confirmDelete;
    setConfirmDelete(null);
    if (!person) return;
    updatePeople((cur) => removePerson(cur, person.id));
    setCards((cur) => cur.filter((id) => id !== person.id));
    setForm((f) => (f && f.initial.id === person.id ? null : f));
    showToast('Deleted ' + fullName(person) + '.');
  };

  const checkIn = (id: string) => {
    updatePeople((cur) => cur.map((p) => (p.id === id ? { ...p, lastCheckIn: ymd(new Date()) } : p)));
    award({ type: 'checked-in' });
    showToast('Checked in.');
  };

  const link = (aId: string, bId: string, relation: string) => {
    updatePeople((cur) => linkPeople(cur, aId, bId, relation));
    award({ type: 'linked' });
    setLinkFrom(null);
    showToast('Linked.');
  };

  const unlink = (aId: string, bId: string) => {
    const a = people.find((p) => p.id === aId);
    const b = people.find((p) => p.id === bId);
    const aLink = a?.links.find((l) => l.personId === bId);
    const bLink = b?.links.find((l) => l.personId === aId);
    updatePeople((cur) => unlinkPeople(cur, aId, bId));
    showToast('Unlinked.', {
      action: {
        label: 'Undo',
        onAction: () =>
          updatePeople((cur) => {
            if (!cur.some((p) => p.id === aId) || !cur.some((p) => p.id === bId) || !aLink) return cur;
            return cur.map((p) => {
              if (p.id === aId) return { ...p, links: [...p.links.filter((l) => l.personId !== bId), aLink] };
              if (p.id === bId && bLink) return { ...p, links: [...p.links.filter((l) => l.personId !== aId), bLink] };
              return p;
            });
          }),
      },
    });
  };

  const addNote = (personId: string, kind: NoteKind, text: string) => {
    const note: PersonNote = { id: newId(), kind, text, at: new Date().toISOString() };
    updatePeople((cur) => cur.map((p) => (p.id === personId ? { ...p, notes: [...p.notes, note] } : p)));
    award({ type: 'note-added', kind });
  };

  const saveNote = (personId: string, note: PersonNote) => {
    updatePeople((cur) => cur.map((p) => (p.id === personId ? { ...p, notes: p.notes.map((n) => (n.id === note.id ? note : n)) } : p)));
    setEditingNote(null);
    showToast('Saved.');
  };

  const deleteNote = (personId: string, noteId: string) => {
    const note = people.find((p) => p.id === personId)?.notes.find((n) => n.id === noteId);
    if (!note) return;
    updatePeople((cur) => cur.map((p) => (p.id === personId ? { ...p, notes: p.notes.filter((n) => n.id !== noteId) } : p)));
    showToast(note.kind === 'gift' ? 'Deleted gift idea.' : 'Deleted note.', {
      action: {
        label: 'Undo',
        onAction: () => updatePeople((cur) => cur.map((p) => (p.id === personId && !p.notes.some((n) => n.id === note.id) ? { ...p, notes: [...p.notes, note] } : p))),
      },
    });
  };

  const importChosen = (chosen: ImportCandidate[]) => {
    const now = new Date();
    const added: Person[] = chosen.map((c, i) => {
      const person: Person = {
        ...blankPerson(newId(), now, AVATAR_COLORS[(people.length + i) % AVATAR_COLORS.length].value),
        first: c.first,
        last: c.last,
        tags: c.tags,
        phones: c.phones,
        emails: c.emails,
        address: c.address,
        workplace: c.workplace,
        birthday: c.birthday,
        anniversary: c.anniversary,
        notes: c.note ? [{ id: newId(), kind: 'note', text: c.note, at: now.toISOString() }] : [],
      };
      return person;
    });
    const ids = new Set(added.map((p) => p.id));
    updatePeople((cur) => [...cur, ...added]);
    award({ type: 'imported', count: added.length, total: people.length + added.length });
    setImportOpen(false);
    showToast(`Imported ${added.length} ${added.length === 1 ? 'person' : 'people'}.`, {
      action: { label: 'Undo', onAction: () => updatePeople((cur) => cur.filter((p) => !ids.has(p.id))) },
    });
  };

  const menuProps = useMemo(
    () => ({
      // Alert state (range, alert rows, deleted alert IDs) stays on this device and isn't in backups.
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
            summary: `This replaces your ${SITE.name} people on this device with the backup${backup.exportedAt ? ` from ${backup.exportedAt}` : ''}.`,
            apply: () => {
              setCards([]);
              updatePeople(() => next.people);
            },
          },
        };
      },
    }),
    [data, updatePeople]
  );
  const exportData = menuProps.exportData;

  const cardPeople = cards.map((id) => people.find((p) => p.id === id)).filter((p): p is Person => p !== undefined);

  return (
    <div className="app-shell">
      <AppChrome
        appName={SITE.name}
        byline={SITE.brandLine}
        iconSrc={`${import.meta.env.BASE_URL}favicon.svg`}
        iconClassName="stable-mark"
        onOpenMenu={() => setMenuOpen(true)}
        menuButtonRef={menuButtonRef}
        menuOpen={menuOpen}
        actions={<HeaderAlertsButton unreadCount={unreadAlerts} alertsOff={alertsRange === 'off'} onOpen={() => setAlertsOpen(true)} />}
        headerBelow={
          tab === 'people' && people.length > 0 ? (
            <HeaderSearch tabKey="people" mode="local" value={query} onValueChange={setQuery} placeholder="Search people" label="Search people" />
          ) : undefined
        }
        tabs={TABS}
        activeTab={tab}
        onTabChange={setTab}
        swipe={isPhone}
      />

      <main className="app-main">
        {tab === 'people' ? (
          <PeopleTab
            people={people}
            shown={shown}
            tags={tags}
            tag={activeTag}
            onTagChange={setTag}
            today={today}
            onOpen={openPerson}
            onAdd={openAdd}
            onImport={() => setImportOpen(true)}
          />
        ) : (
          <ConnectionsTab people={people} tags={tags} tag={activeTag} onTagChange={setTag} onOpen={openPerson} onLink={(from) => setLinkFrom(from)} />
        )}
      </main>

      <FloatingAddButton label="Add person" position={fabPosition} onPositionChange={handleFabMove} onPress={openAdd} />

      {cardPeople.map((person) => (
        <PersonCard
          key={person.id}
          person={person}
          people={people}
          today={today}
          onClose={closeTopCard}
          onEdit={() => setForm({ mode: 'edit', initial: person })}
          onDelete={() => askDelete(person)}
          onCheckIn={() => checkIn(person.id)}
          onOpenPerson={openPerson}
          onLink={() => setLinkFrom(person.id)}
          onUnlink={(otherId) => unlink(person.id, otherId)}
          onAddNote={(kind, text) => addNote(person.id, kind, text)}
          onEditNote={(note) => setEditingNote({ personId: person.id, note })}
          onDeleteNote={(noteId) => deleteNote(person.id, noteId)}
        />
      ))}

      {form && (
        <PersonForm
          key={`${form.mode}-${form.initial.id}`}
          mode={form.mode}
          initial={form.initial}
          knownTags={tags}
          onSave={saveForm}
          onDelete={form.mode === 'edit' ? () => askDelete(form.initial) : undefined}
          onClose={() => setForm(null)}
        />
      )}

      {linkFrom !== null && <LinkSheet people={people} fromId={linkFrom} onLink={link} onClose={() => setLinkFrom(null)} />}

      {editingNote && (
        <NoteSheet key={editingNote.note.id} note={editingNote.note} onSave={(note) => saveNote(editingNote.personId, note)} onClose={() => setEditingNote(null)} />
      )}

      {importOpen && <ImportSheet people={people} onImport={importChosen} onClose={() => setImportOpen(false)} />}

      <ConfirmSheet
        open={confirmDelete !== null}
        title={confirmDelete ? `Delete ${fullName(confirmDelete)}?` : ''}
        body="Their details, dates, links and notes are removed."
        confirmLabel="Delete"
        onConfirm={confirmDeletePerson}
        onCancel={() => setConfirmDelete(null)}
      />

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
        onClearRead={() => removeAlerts(new Set(alertItemsRef.current.filter((a) => a.read).map((a) => a.id)), 'Cleared read alerts.')}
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
          <>
            <button
              type="button"
              className="drawer-item"
              onClick={() => {
                setMenuOpen(false);
                setImportOpen(true);
              }}
            >
              <Contact size={17} aria-hidden="true" />
              <span>Import contacts</span>
            </button>
            <AchievementsMenuEntry
              achievements={achievements}
              onOpen={() => {
                setMenuOpen(false);
                setAchievementsOpen(true);
              }}
            />
          </>
        }
        onInstall={() => void handleInstall()}
        installed={installed}
        resetDescription={`This erases your ${SITE.name} people and settings on this device, then reloads.`}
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
