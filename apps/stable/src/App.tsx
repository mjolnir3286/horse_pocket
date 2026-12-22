import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarPlus, ListPlus, Network, Tags, Users } from 'lucide-react';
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
  ItemManagerSheet,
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
import { ALERT_ITEMS_STORE, DATA_VERSION, DB_VERSION, PEOPLE_STORE, SETTINGS_STORE, emptyData, newId, sanitizeData, sanitizePerson, settingsOf, type AppData } from './lib/data';
import {
  AVATAR_COLORS,
  TAG_COLOR_KEYS,
  TAG_MAX,
  NAME_MAX,
  allTags,
  MAX_TAG_DEFS,
  blankPerson,
  fieldCounts,
  fullName,
  linkPeople,
  matchesQuery,
  matchesTag,
  nextColor,
  removeFieldFromPeople,
  removePerson,
  removeTagFromPeople,
  renameTagOnPeople,
  setLinks,
  sortPeople,
  tagCounts,
  unlinkPeople,
  whenText,
  ymd,
  type FieldDef,
  type Person,
  type PersonNote,
  type TagDef,
} from './lib/people';
import { alertBody, alertCandidates, alertTitle, pruneAlertItems, pruneDeletedAlertIds, sanitizeAlertItems, type StableAlert } from './lib/alerts';
import { STABLE_ACHIEVEMENTS, achievementsFor, type StableAchievementEvent } from './lib/achievements';
import type { ImportCandidate } from './lib/vcard';
import { PeopleTab } from './components/PeopleTab';
import { ConnectionsTab } from './components/ConnectionsTab';
import { PersonCard } from './components/PersonCard';
import { PersonForm, type FormSection, type ManagerKind } from './components/PersonForm';
import { LinkSheet } from './components/LinkSheet';
import { NoteSheet } from './components/NoteSheet';
import { ImportSheet } from './components/ImportSheet';
import { AddSheet, type AddStep } from './components/AddSheet';
import type { ImportPreview } from './lib/vcard';

type TabKey = 'people' | 'connections';

const TABS: readonly TabDef<TabKey>[] = [
  { key: 'people', label: 'People', icon: Users },
  { key: 'connections', label: 'Connections', icon: Network },
];

const RESET_PLAN = createResetPlan({ appId: APP_ID, basePath: BASE_PATH });
const ALL_STORES = [PEOPLE_STORE, SETTINGS_STORE, ALERT_ITEMS_STORE, ACHIEVEMENTS_STORE];

/** Tag colors for the shared manager's compact color dropdown: the avatar pastels. */
const TAG_COLOR_OPTIONS = TAG_COLOR_KEYS.map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1), color: `var(--avatar-${value})` }));

const MANAGERS: Record<ManagerKind, { title: string; noun: string; countNoun: [string, string] }> = {
  tags: { title: 'Tags', noun: 'tag', countNoun: ['person', 'people'] },
  fields: { title: 'Custom fields', noun: 'field', countNoun: ['person', 'people'] },
  dates: { title: 'Custom dates', noun: 'date', countNoun: ['person', 'people'] },
};

interface Loaded {
  database: AppDatabase;
  data: AppData;
  alertItems: StableAlert[];
}

async function loadData(database: AppDatabase): Promise<AppData> {
  const [people, settings] = await Promise.all([database.loadList<unknown>(PEOPLE_STORE), database.loadDoc<unknown>(SETTINGS_STORE)]);
  const raw = typeof settings === 'object' && settings !== null ? { ...settings, people } : { people };
  return sanitizeData(raw) ?? emptyData();
}

/** Saves people and settings. Only changed records are written, so this is cheap when nothing changed. */
function saveAll(database: AppDatabase, data: AppData) {
  void database.saveList(PEOPLE_STORE, data.people, (p) => p.id);
  void database.saveDoc(SETTINGS_STORE, settingsOf(data));
}

async function load(): Promise<Loaded> {
  const database = await openAppDatabase({ appId: APP_ID, stores: ALL_STORES, version: DB_VERSION });
  const data = await loadData(database);
  // Data from 0.1.0 is brought forward on load (tags, custom fields and dates); save it so ids stay put.
  saveAll(database, data);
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
  focus?: FormSection;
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
  /** Contacts read from the mini add card, shown in the review sheet. */
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(null);
  /** The + button's mini add card (Add person or Import contacts, then From phone or Choose file), like Shed's two-step one. Null when closed. */
  const [addStep, setAddStep] = useState<AddStep | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Person | null>(null);

  useEffect(() => {
    void registerServiceWorker(BASE_PATH, { dev: import.meta.env.DEV });
  }, []);

  const updateData = useCallback(
    (change: (current: AppData) => AppData) => {
      setData((current) => {
        const next = change(current);
        // One record per person, so two tabs editing different people keep both (#152).
        if (next.people !== current.people) void database.saveList(PEOPLE_STORE, next.people, (p) => p.id);
        if (next.tags !== current.tags || next.fields !== current.fields || next.dateFields !== current.dateFields || next.meName !== current.meName) {
          void database.saveDoc(SETTINGS_STORE, settingsOf(next));
        }
        return next;
      });
    },
    [database]
  );
  const updatePeople = useCallback((change: (current: Person[]) => Person[]) => updateData((d) => ({ ...d, people: change(d.people) })), [updateData]);

  useEffect(
    () =>
      database.onChangedElsewhere((stores) => {
        if (stores.has(PEOPLE_STORE) || stores.has(SETTINGS_STORE)) void loadData(database).then(setData);
      }),
    [database]
  );

  const people = data.people;
  const tags = useMemo(() => allTags(data.tags, people), [data.tags, people]);
  // A tag that was deleted or renamed falls back to All.
  const activeTag = tags.includes(tag) ? tag : '';
  const shown = useMemo(() => sortPeople(people.filter((p) => matchesTag(p, activeTag) && matchesQuery(p, query, data))), [people, activeTag, query, data]);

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
  const dateFieldsRef = useRef(data.dateFields);
  useEffect(() => {
    peopleRef.current = people;
    dateFieldsRef.current = data.dateFields;
  }, [people, data.dateFields]);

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
          const body = alertBody(added.map((a) => alertTitle(a, peopleRef.current, dateFieldsRef.current)));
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
    title: alertTitle(a, people, data.dateFields),
    detail: whenText(a.on, new Date(), a.kind),
    read: a.read,
  }));
  const unreadAlerts = alertsRange === 'off' ? 0 : alertItems.filter((a) => !a.read).length;

  // ---- People ----
  const openAdd = () => openForm({ mode: 'add', initial: blankPerson(newId(), new Date(), nextColor(people)) });

  /** Tags renamed or deleted while the form is open, so its save follows them. Keyed by lowercase old name; null means deleted. */
  const tagChangesRef = useRef(new Map<string, string | null>());
  const openForm = (next: FormState) => {
    tagChangesRef.current = new Map();
    setForm(next);
  };

  const saveForm = (draft: Person) => {
    if (!form) return;
    const changes = tagChangesRef.current;
    const person: Person = {
      ...draft,
      tags: draft.tags.flatMap((t) => {
        const change = changes.get(t.toLowerCase());
        return change === undefined ? [t] : change === null ? [] : [change];
      }),
    };
    const before = people.find((p) => p.id === person.id);
    const { links, ...rest } = person;
    if (form.mode === 'add') {
      updatePeople((cur) => setLinks([...cur, { ...rest, links: [] }], person.id, links));
      award({ type: 'person-added', total: people.length + 1 });
      showToast('Person added.');
    } else {
      updatePeople((cur) => setLinks(cur.map((p) => (p.id === person.id ? { ...rest, links: p.links, lastCheckIn: p.lastCheckIn } : p)), person.id, links));
      showToast('Saved.');
    }
    if (links.some((l) => !before?.links.some((b) => b.personId === l.personId))) award({ type: 'linked' });
    if (person.notes.length > (before?.notes.length ?? 0)) award({ type: 'note-added' });
    if (person.dates.length > (before?.dates.length ?? 0)) award({ type: 'custom-date' });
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

  const addNote = (personId: string, text: string) => {
    const note: PersonNote = { id: newId(), text, at: new Date().toISOString() };
    updatePeople((cur) => cur.map((p) => (p.id === personId ? { ...p, notes: [...p.notes, note] } : p)));
    award({ type: 'note-added' });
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
    showToast('Deleted note.', {
      action: {
        label: 'Undo',
        onAction: () => updatePeople((cur) => cur.map((p) => (p.id === personId && !p.notes.some((n) => n.id === note.id) ? { ...p, notes: [...p.notes, note] } : p))),
      },
    });
  };

  const importChosen = (chosen: ImportCandidate[]) => {
    const now = new Date();
    // Workplace and anniversary from a contact go into the Workplace field and the Anniversary date, like older data.
    const defs = { fields: [...data.fields], dateFields: [...data.dateFields] };
    const added: Person[] = chosen
      .filter((c) => !c.merge)
      .flatMap((c, i) => {
        const person = sanitizePerson(
          {
            ...blankPerson(newId(), now, AVATAR_COLORS[(people.length + i) % AVATAR_COLORS.length].value),
            first: c.first,
            last: c.last,
            role: c.role,
            tags: c.tags,
            phones: c.phones,
            emails: c.emails,
            address: c.address,
            workplace: c.workplace,
            birthday: c.birthday,
            anniversary: c.anniversary,
            notes: c.note ? [{ id: newId(), text: c.note, at: now.toISOString() }] : [],
          },
          defs
        );
        return person ? [person] : [];
      });
    // Updates add only what the matching person doesn't have yet, and leave everything else as it is.
    const before = new Map<string, Person>();
    const after = new Map<string, Person>();
    const tags = [...data.tags];
    for (const c of chosen) {
      const m = c.merge;
      if (!m) continue;
      const current = after.get(m.personId) ?? people.find((p) => p.id === m.personId);
      if (!current) continue;
      const merged = sanitizePerson(
        {
          ...current,
          role: current.role || m.role,
          tags: [...current.tags, ...m.tags],
          phones: [...current.phones, ...m.phones],
          emails: [...current.emails, ...m.emails],
          address: current.address || m.address,
          birthday: current.birthday || m.birthday,
          workplace: m.workplace,
          anniversary: m.anniversary,
          notes: m.note ? [...current.notes, { id: newId(), text: m.note, at: now.toISOString() }] : current.notes,
        },
        defs
      );
      if (!merged) continue;
      // Keep fields and dates the person already has, even if the card carried a different value.
      merged.fields = [...current.fields, ...merged.fields.filter((f) => !current.fields.some((x) => x.fieldId === f.fieldId))];
      merged.dates = [...current.dates, ...merged.dates.filter((d) => !current.dates.some((x) => x.fieldId === d.fieldId))];
      for (const t of merged.tags) {
        if (!tags.some((d) => d.name.toLowerCase() === t.toLowerCase()) && tags.length < MAX_TAG_DEFS) tags.push({ id: newId(), name: t, color: null });
      }
      if (!before.has(current.id)) before.set(current.id, current);
      after.set(current.id, merged);
    }
    const ids = new Set(added.map((p) => p.id));
    updateData((d) => ({
      ...d,
      tags,
      fields: defs.fields,
      dateFields: defs.dateFields,
      people: [...d.people.map((p) => after.get(p.id) ?? p), ...added],
    }));
    award({ type: 'imported', count: added.length, total: people.length + added.length });
    setImportPreview(null);
    const parts = [added.length > 0 && `Imported ${added.length} ${added.length === 1 ? 'person' : 'people'}`, after.size > 0 && `Updated ${after.size} ${after.size === 1 ? 'person' : 'people'}`].filter(
      Boolean
    );
    showToast(`${parts.join('. ')}.`, {
      action: {
        label: 'Undo',
        onAction: () => updatePeople((cur) => cur.filter((p) => !ids.has(p.id)).map((p) => before.get(p.id) ?? p)),
      },
    });
  };

  // ---- Tags, Custom fields and Custom dates: the shared manager, from the menu or the Edit person form ----
  const [managerState, setManagerState] = useState<{ kind: ManagerKind; fromMenu: boolean } | null>(null);
  const manager = managerState?.kind ?? null;
  const managerFromMenu = managerState?.fromMenu ?? false;
  const setManager = (kind: null) => setManagerState(kind);
  const openManager = (kind: ManagerKind, fromMenu: boolean) => {
    if (fromMenu) setMenuOpen(false);
    setManagerState({ kind, fromMenu });
  };

  const tagItems = useMemo(() => {
    const counts = tagCounts(people);
    return data.tags.map((t) => ({ ...t, count: counts.get(t.name.toLowerCase()) ?? 0 }));
  }, [data.tags, people]);
  const fieldItems = useMemo(() => {
    const counts = fieldCounts(people, 'fields');
    return data.fields.map((f) => ({ ...f, count: counts.get(f.id) ?? 0 }));
  }, [data.fields, people]);
  const dateItems = useMemo(() => {
    const counts = fieldCounts(people, 'dates');
    return data.dateFields.map((f) => ({ ...f, count: counts.get(f.id) ?? 0 }));
  }, [data.dateFields, people]);

  const changeTag = (item: TagDef) => {
    const old = data.tags.find((t) => t.id === item.id);
    if (!old) return;
    const next: TagDef = { id: item.id, name: item.name.slice(0, TAG_MAX), color: item.color ?? null };
    if (old.name !== next.name) {
      tagChangesRef.current.set(old.name.toLowerCase(), next.name);
      if (tag === old.name) setTag(next.name);
    }
    updateData((d) => ({
      ...d,
      tags: d.tags.map((t) => (t.id === next.id ? next : t)),
      people: old.name !== next.name ? renameTagOnPeople(d.people, old.name, next.name) : d.people,
    }));
  };

  /** Deleting a tag takes it off everyone, with Undo, like deleting a tag in Bleat. */
  const deleteTag = (item: TagDef) => {
    const before = data;
    const index = data.tags.findIndex((t) => t.id === item.id);
    const had = new Set(people.filter((p) => p.tags.some((t) => t.toLowerCase() === item.name.toLowerCase())).map((p) => p.id));
    tagChangesRef.current.set(item.name.toLowerCase(), null);
    updateData((d) => ({ ...d, tags: d.tags.filter((t) => t.id !== item.id), people: removeTagFromPeople(d.people, item.name) }));
    showToast(`Deleted tag “${item.name}”.`, {
      action: {
        label: 'Undo',
        onAction: () => {
          tagChangesRef.current.delete(item.name.toLowerCase());
          updateData((d) => {
            if (d.tags.some((t) => t.name.toLowerCase() === item.name.toLowerCase())) return d;
            const restored = before.tags[index] ?? { id: item.id, name: item.name, color: item.color ?? null };
            const tagsNext = [...d.tags];
            tagsNext.splice(Math.min(index, tagsNext.length), 0, restored);
            return { ...d, tags: tagsNext, people: d.people.map((p) => (had.has(p.id) && !p.tags.includes(item.name) ? { ...p, tags: [...p.tags, item.name] } : p)) };
          });
        },
      },
    });
  };

  const fieldKey = (kind: 'fields' | 'dates') => (kind === 'fields' ? 'fields' : 'dateFields');

  const createField = (kind: 'fields' | 'dates', name: string): FieldDef | null => {
    const clean = name.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
    if (!clean) return null;
    const list = data[fieldKey(kind)];
    const existing = list.find((f) => f.name.toLowerCase() === clean.toLowerCase());
    if (existing) return existing;
    const def: FieldDef = { id: newId(), name: clean, isDefault: false };
    updateData((d) => ({ ...d, [fieldKey(kind)]: [...d[fieldKey(kind)], def] }));
    return def;
  };

  const changeField = (kind: 'fields' | 'dates', item: FieldDef) =>
    updateData((d) => ({ ...d, [fieldKey(kind)]: d[fieldKey(kind)].map((f) => (f.id === item.id ? { id: item.id, name: item.name.slice(0, NAME_MAX), isDefault: !!item.isDefault } : f)) }));

  /** Deleting a custom field or date removes it from everyone, with Undo. */
  const deleteField = (kind: 'fields' | 'dates', item: FieldDef) => {
    const key = fieldKey(kind);
    const personKey = kind === 'fields' ? 'fields' : 'dates';
    const index = data[key].findIndex((f) => f.id === item.id);
    const def = data[key][index];
    if (!def) return;
    const values = new Map(people.flatMap((p) => {
      const list = p[personKey] as readonly { fieldId: string }[];
      const v = list.find((f) => f.fieldId === item.id);
      return v ? [[p.id, v] as const] : [];
    }));
    updateData((d) => ({ ...d, [key]: d[key].filter((f) => f.id !== item.id), people: removeFieldFromPeople(d.people, personKey, item.id) }));
    showToast(`Deleted ${kind === 'fields' ? 'field' : 'date'} “${item.name}”.`, {
      action: {
        label: 'Undo',
        onAction: () =>
          updateData((d) => {
            if (d[key].some((f) => f.id === def.id)) return d;
            const defsNext = [...d[key]];
            defsNext.splice(Math.min(index, defsNext.length), 0, def);
            return {
              ...d,
              [key]: defsNext,
              people: d.people.map((p) => {
                const v = values.get(p.id);
                return v ? { ...p, [personKey]: [...(p[personKey] as readonly { fieldId: string }[]), v] } : p;
              }),
            };
          }),
      },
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
            summary: `This replaces your ${SITE.name} people, tags, custom fields and custom dates on this device with the backup${backup.exportedAt ? ` from ${backup.exportedAt}` : ''}.`,
            apply: () => {
              setCards([]);
              updateData(() => next);
            },
          },
        };
      },
    }),
    [data, updateData]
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

      <main className={tab === 'connections' ? 'app-main app-main-graph' : 'app-main'}>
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
            onImport={() => setAddStep('import')}
          />
        ) : (
          <ConnectionsTab
            people={people}
            tags={tags}
            tag={activeTag}
            onTagChange={setTag}
            onOpen={openPerson}
            onLink={(from) => setLinkFrom(from)}
            meName={data.meName}
            onMeNameChange={(meName) => updateData((d) => ({ ...d, meName }))}
          />
        )}
      </main>

      <FloatingAddButton label="Add" position={fabPosition} onPositionChange={handleFabMove} onPress={() => setAddStep('choose')} />

      {cardPeople.map((person) => (
        <PersonCard
          key={person.id}
          person={person}
          people={people}
          tags={data.tags}
          fields={data.fields}
          dateFields={data.dateFields}
          meName={data.meName}
          today={today}
          onClose={closeTopCard}
          onEdit={(focus) => openForm({ mode: 'edit', initial: person, focus })}
          onDelete={() => askDelete(person)}
          onCheckIn={() => checkIn(person.id)}
          onOpenPerson={openPerson}
          onUnlink={(otherId) => unlink(person.id, otherId)}
          onAddNote={(text) => addNote(person.id, text)}
          onEditNote={(note) => setEditingNote({ personId: person.id, note })}
          onDeleteNote={(noteId) => deleteNote(person.id, noteId)}
        />
      ))}

      {form && (
        <PersonForm
          key={`${form.mode}-${form.initial.id}`}
          mode={form.mode}
          initial={form.initial}
          people={people}
          tags={data.tags}
          fields={data.fields}
          dateFields={data.dateFields}
          focusSection={form.focus}
          onOpenManager={(kind) => openManager(kind, false)}
          onCreateField={createField}
          onSave={saveForm}
          onDelete={form.mode === 'edit' ? () => askDelete(form.initial) : undefined}
          onClose={() => setForm(null)}
        />
      )}

      {linkFrom !== null && <LinkSheet people={people} fromId={linkFrom} onLink={link} onClose={() => setLinkFrom(null)} />}

      {editingNote && (
        <NoteSheet key={editingNote.note.id} note={editingNote.note} onSave={(note) => saveNote(editingNote.personId, note)} onClose={() => setEditingNote(null)} />
      )}

      {addStep && (
        <AddSheet
          step={addStep}
          onStep={setAddStep}
          onAddPerson={() => {
            setAddStep(null);
            openAdd();
          }}
          people={people}
          tagNames={tags}
          defs={{ fields: data.fields, dateFields: data.dateFields }}
          onPreview={(preview) => {
            setAddStep(null);
            setImportPreview(preview);
          }}
          onClose={() => setAddStep(null)}
        />
      )}

      {importPreview && <ImportSheet preview={importPreview} onImport={importChosen} onClose={() => setImportPreview(null)} />}

      {manager === 'tags' && (
        <ItemManagerSheet
          open
          onClose={() => setManager(null)}
          kicker={managerFromMenu ? 'Menu' : 'Edit person'}
          title={MANAGERS.tags.title}
          itemNoun="tag"
          colors={TAG_COLOR_OPTIONS}
          maxLength={TAG_MAX}
          items={tagItems}
          countLabel={(n) => (n === 1 ? '1 person' : `${n} people`)}
          onAdd={(item) => updateData((d) => ({ ...d, tags: [...d.tags, { id: item.id, name: item.name.slice(0, TAG_MAX), color: item.color ?? null }] }))}
          onChange={changeTag}
          onDelete={deleteTag}
          restoreFocusRef={managerFromMenu ? menuButtonRef : undefined}
          className="stable-manager"
        />
      )}
      {(manager === 'fields' || manager === 'dates') && (
        <ItemManagerSheet
          open
          onClose={() => setManager(null)}
          kicker={managerFromMenu ? 'Menu' : 'Edit person'}
          title={MANAGERS[manager].title}
          itemNoun={MANAGERS[manager].noun}
          showDefault
          maxLength={NAME_MAX}
          items={manager === 'fields' ? fieldItems : dateItems}
          countLabel={(n) => (n === 1 ? '1 person' : `${n} people`)}
          onAdd={(item) => {
            const key = manager === 'fields' ? 'fields' : 'dateFields';
            updateData((d) => ({ ...d, [key]: [...d[key], { id: item.id, name: item.name.slice(0, NAME_MAX), isDefault: !!item.isDefault }] }));
          }}
          onChange={(item) => changeField(manager, item)}
          onDelete={(item) => deleteField(manager, item)}
          restoreFocusRef={managerFromMenu ? menuButtonRef : undefined}
          className="stable-manager"
        />
      )}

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
            <button type="button" className="drawer-item" onClick={() => openManager('tags', true)}>
              <Tags size={17} aria-hidden="true" />
              <span>Tags</span>
            </button>
            <button type="button" className="drawer-item" onClick={() => openManager('fields', true)}>
              <ListPlus size={17} aria-hidden="true" />
              <span>Custom fields</span>
            </button>
            <button type="button" className="drawer-item" onClick={() => openManager('dates', true)}>
              <CalendarPlus size={17} aria-hidden="true" />
              <span>Custom dates</span>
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
