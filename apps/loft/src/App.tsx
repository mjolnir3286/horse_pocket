import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookMarked, CalendarClock, CheckCircle2, Circle, Compass, UserRound } from 'lucide-react';
import {
  ACHIEVEMENTS_STORE,
  AboutSheet,
  AppChrome,
  ConfirmSheet,
  AlertsSheet,
  HeaderAlertsButton,
  AchievementToast,
  AchievementsMenuEntry,
  AchievementsScreen,
  FloatingAddButton,
  HeaderSearch,
  HelpSheet,
  discussionsCategoryUrl,
  LegalNotice,
  SaveFailureBanner,
  SideMenu,
  ALL_LISTS,
  ALL_OPTION,
  ListManagerSheet,
  ListPickerSheet,
  ListsMenuEntry,
  SelectionActionBar,
  useMultiSelect,
  addItemsToLists,
  createList,
  removeItemsFromAllLists,
  visibleItemsForList,
  type NamedList,
  type SharedList,
  StartupScreen,
  Toast,
  useToast,
  acknowledgeLegalNotice,
  addDeletedAlertIds,
  mergeAlerts,
  dispatchLocalNotification,
  getNotificationPermission,
  requestNotificationPermission,
  createAchievements,
  createResetPlan,
  hasAcknowledgedLegalNotice,
  migrateFromLocalStorage,
  openAppDatabase,
  splitDocStore,
  assetUrl,
  registerServiceWorker,
  useInstallPrompt,
  useMediaQuery,
  useStartupLoad,
  type AlertsRange,
  type FloatingPosition,
  type AppDatabase,
  type NotificationSupportState,
  type TabDef,
  type ValidBackup,
} from '@hp/shared';
import { APP_ID, BASE_PATH, LEGAL_DETAILS, SITE } from './config/site';
import { HELP } from './config/help';
import {
  DATA_VERSION,
  backupVersionError,
  followAuthor,
  hasPersonalData,
  importSummary,
  setFinished,
  setOnReadlist,
  updateItem,
  type Book,
  type FollowedAuthor,
  type LibraryItem,
} from './lib/books';
import { TTL, getCachedJson, getJson } from './lib/client';
import { authorsWorksUrl, parseSearchResponse, recentBooksUrl } from './lib/openLibrary';
import { LISTS_FILE, freshBooks, parsePrebuiltFile, resolveList, upcomingFromFile, type LoftListsFile } from './lib/prebuilt';
import { DB_VERSION, LEGACY_KEY_LIST, STORE_NAMES, STORES, VIEW_SPLIT_MARK, copyLegacyData, viewFields, loadLoftData, saveFollows as saveFollowsTo, saveLibrary as saveLibraryTo, saveLists as saveListsTo, saveView as saveViewTo, type LoftData } from './lib/persist';
import {
  READLIST_LIST_TYPE,
  listsHolding,
  mergeImportedReadlist,
  parseSharedBook,
  readLoftBackup,
  planListRemoval,
  planListsRemoval,
  toSharedBook,
  type SharedBook,
} from './lib/lists';
import type { BookListActions } from './components/BookActionsMenu';
import { ListDetailContent } from './components/ListDetailContent';
import { useAutoSave } from './lib/useAutoSave';
import { firstSeen, latestByAuthor, sanitizeView, type LoftView } from './lib/views';
import { loftBadges } from './lib/tabBadges';
import { LOFT_ACHIEVEMENTS, achievementsFor, type LoftAchievementEvent } from './lib/achievements';
import { followedChunkUrls, joinCachedChunks } from './lib/cachedFollowed';
import {
  authorAlertCandidates,
  readAlerts,
  readAlertsRange,
  readDeletedAlertIds,
  writeAlerts,
  writeAlertsRange,
  writeDeletedAlertIds,
  type LoftAlert,
} from './lib/alerts';
import { loadAddButton, saveAddButton } from './lib/addButton';
import {
  captureFollowedAuthor,
  captureMemberships,
  captureReadlistBook,
  captureRemovedAlerts,
  forgetRemovedAlertIds,
  restoreFollowedAuthor,
  restoreMemberships,
  restoreReadlistBook,
  restoreReadlistBooks,
  type RemovedMemberships,
  type RemovedReadlistBooks,
  restoreRemovedAlerts,
} from './lib/undo';
import { AddBookSheet } from './components/AddBookSheet';
import { AuthorsView, type AuthorSearch } from './components/AuthorsView';
import { BookDetail } from './components/BookDetail';
import { DiscoverView } from './components/DiscoverView';
import { ReadlistView } from './components/ReadlistView';
import { UpcomingView } from './components/UpcomingView';

type TabKey = 'upcoming' | 'discover' | 'readlist' | 'authors';

// Couch's nav order: Upcoming, Discover, Readlist (Watchlist), Authors (in Platforms' slot).
const TABS: readonly TabDef<TabKey>[] = [
  { key: 'upcoming', label: 'Upcoming', icon: CalendarClock },
  { key: 'discover', label: 'Discover', icon: Compass },
  { key: 'readlist', label: 'Readlist', icon: BookMarked },
  { key: 'authors', label: 'Authors', icon: UserRound },
];

const RESET_PLAN = createResetPlan({ appId: APP_ID, basePath: BASE_PATH });

/** Like Couch: Upcoming first, or the tab named in `?tab=`. */
function initialTab(): TabKey {
  const fromUrl = new URLSearchParams(window.location.search).get('tab');
  return TABS.some((t) => t.key === fromUrl) ? (fromUrl as TabKey) : 'upcoming';
}

const BrandMark = () => <img className="brand-mark" src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width={30} height={30} />;

type Load = { status: 'idle' | 'loading' | 'done' | 'error'; data: Book[]; error?: unknown };
const IDLE: Load = { status: 'idle', data: [] };

/** Newest works for followed authors, 40 per request, paced by the client queue. */
async function loadFollowedWorks(follows: readonly FollowedAuthor[], force = false): Promise<Book[]> {
  const year = new Date().getFullYear();
  const out: Book[] = [];
  for (let i = 0; i < follows.length; i += 40) {
    const url = authorsWorksUrl(follows.slice(i, i + 40).map((f) => f.key), year);
    if (url) out.push(...(await getJson(url, TTL.upcoming, parseSearchResponse, undefined, force)));
  }
  return out;
}

function formatModified(ms: number): string {
  const d = new Date(ms);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

/** Opens the database, moves data saved by earlier versions (localStorage) once, then reads it all. */
async function load(): Promise<{ database: AppDatabase; data: LoftData }> {
  const database = await openAppDatabase({ appId: APP_ID, stores: [...STORE_NAMES, ACHIEVEMENTS_STORE], version: DB_VERSION });
  const moved = await migrateFromLocalStorage({
    appId: APP_ID,
    database,
    keys: LEGACY_KEY_LIST,
    copy: (old) => copyLegacyData(database, old),
  });
  // Starting on an empty database after a failed move would let a later retry overwrite new edits.
  if (moved === 'failed') throw new Error('Could not move saved data');
  // Earlier versions saved the view choices as one document. Move it into field records,
  // checking it loads back the same before the old document is deleted (#152).
  const split = await splitDocStore({
    appId: APP_ID,
    database,
    from: STORES.view,
    mark: VIEW_SPLIT_MARK,
    split: (old) => new Map([[STORES.view, new Map(Object.entries(viewFields(sanitizeView(old))))]]),
    check: async (old) => JSON.stringify((await loadLoftData(database)).view) === JSON.stringify(sanitizeView(old)),
  });
  if (split === 'failed') throw new Error('Could not move saved data');
  return { database, data: await loadLoftData(database) };
}

export default function App() {
  const startup = useStartupLoad(load);
  if (startup.status === 'ready') return <MainApp database={startup.value.database} initial={startup.value.data} />;
  return <StartupScreen appName={SITE.name} failure={startup.status === 'failed' ? { unavailable: startup.unavailable } : undefined} />;
}

function MainApp({ database, initial }: { database: AppDatabase; initial: LoftData }) {
  // Local achievements (#126). Created once; saved records load at start, and nothing is awarded on load.
  const [achievements] = useState(() => createAchievements({ database, list: LOFT_ACHIEVEMENTS }));
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  useEffect(() => {
    void achievements.load();
  }, [achievements]);
  const award = useCallback(
    (event: LoftAchievementEvent) => {
      for (const id of achievementsFor(event)) achievements.earn(id);
    },
    [achievements]
  );
  const [tab, setTab] = useState<TabKey>(initialTab);
  const [library, setLibrary] = useState<LibraryItem[]>(initial.library);
  const [follows, setFollows] = useState<FollowedAuthor[]>(initial.follows);
  const [view, setViewState] = useState<LoftView>(initial.view);
  const viewRef = useRef(view);
  // Custom lists (#444). Saved after the library, so another tab never reads a list ahead of its books.
  const [lists, setLists] = useState<NamedList[]>(initial.lists);
  const listsRef = useRef(lists);
  // eslint-disable-next-line react-hooks/refs -- keeps the ref current for callbacks that need the latest value
  listsRef.current = lists;
  const libraryRef = useRef(library);
  // eslint-disable-next-line react-hooks/refs -- keeps the ref current for callbacks that need the latest value
  libraryRef.current = library;
  const [activeListId, setActiveListId] = useState<string>(ALL_LISTS);
  const [listsOpen, setListsOpen] = useState(false);
  /** The open "Add to…" / "Remove from…" picker, and the books it acts on. */
  const [listSheet, setListSheet] = useState<{ mode: 'add' | 'remove'; keys: string[]; fromSelection: boolean; discover?: boolean; listDetail?: boolean } | null>(null);
  const select = useMultiSelect();
  const { exit: exitSelection, active: selecting } = select;
  /** Discover's own tap-and-hold selection, separate from the Readlist's (#444). */
  const discoverSelect = useMultiSelect();
  const { exit: exitDiscoverSelection } = discoverSelect;
  /** Books seen on Discover, Upcoming, Read Next, and author sheets, by key, so selected or menu-picked unsaved books can be saved. */
  const seenBooksRef = useRef(new Map<string, Book>());
  const discoverSelectProps = (b: Book) => {
    seenBooksRef.current.set(b.key, b);
    return discoverSelect.itemProps(b.key);
  };
  const [detailKey, setDetailKey] = useState<string | null>(null);
  const [detailBook, setDetailBook] = useState<Book | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [fabPosition, setFabPosition] = useState<FloatingPosition | null>(loadAddButton);
  const handleFabMove = (next: FloatingPosition) => {
    setFabPosition(next);
    saveAddButton(next);
  };
  /** A book whose Readlist marker was turned off while it has a rating or notes. */
  const [confirmRemove, setConfirmRemove] = useState<LibraryItem | null>(null);
  /** Header search text. Not saved; HeaderSearch clears it when the tab changes. */
  const [query, setQuery] = useState('');
  const [discoverSubmitted, setDiscoverSubmitted] = useState<{ q: string; nonce: number } | null>(null);
  const [discoverBusy, setDiscoverBusy] = useState(false);
  // Authors tab: Followed only on filters followed authors; off searches all authors online. Not saved.
  const [followedOnly, setFollowedOnly] = useState(true);
  const [authorSearch, setAuthorSearch] = useState<AuthorSearch | null>(null);
  const [authorBusy, setAuthorBusy] = useState(false);
  const [recent, setRecent] = useState<Load>(IDLE);
  const [followedWorks, setFollowedWorks] = useState<Load>(IDLE);
  // Followed-author alerts (#331). Device-local, not in backups; Reset app data clears them.
  const [alerts, setAlerts] = useState<LoftAlert[]>(readAlerts);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [alertsRange, setAlertsRange] = useState<AlertsRange>(readAlertsRange);
  const [alertChecking, setAlertChecking] = useState(false);
  const [permissionState, setPermissionState] = useState<NotificationSupportState>(() => getNotificationPermission());
  const alertsRangeRef = useRef(alertsRange);
  // eslint-disable-next-line react-hooks/refs -- keeps the ref current for callbacks that need the latest value
  alertsRangeRef.current = alertsRange;
  const alertsRef = useRef(alerts);
  // eslint-disable-next-line react-hooks/refs -- keeps the ref current for callbacks that need the latest value
  alertsRef.current = alerts;
  const deletedIdsRef = useRef<string[]>(readDeletedAlertIds());
  const alertCheckingRef = useRef(false);
  const followsRef = useRef(follows);
  // eslint-disable-next-line react-hooks/refs -- keeps the ref current for callbacks that need the latest value
  followsRef.current = follows;
  /** Undefined until the daily file has been fetched. Null means missing, unreadable, or failed. */
  const [listsFile, setListsFile] = useState<LoftListsFile | null | undefined>(undefined);
  const [menuOpen, setMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [acknowledged, setAcknowledged] = useState(() => hasAcknowledgedLegalNotice(APP_ID));
  const { toast, showToast, dismissToast } = useToast();
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const isPhone = useMediaQuery('(max-width: 767px)');
  const { install, installed } = useInstallPrompt(SITE.fullName);
  const handleInstall = () => install().then((result) => showToast(result.message));

  useEffect(() => {
    void registerServiceWorker(BASE_PATH, { dev: import.meta.env.DEV });
  }, []);

  // Shared Upcoming and Popular lists from the relay; Open Library is the fallback.
  useEffect(() => {
    let cancelled = false;
    fetch(LISTS_FILE)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((json: unknown) => {
        if (!cancelled) setListsFile(parsePrebuiltFile(json));
      });
    return () => {
      cancelled = true;
    };
  }, []);


  const saveLibrary = setLibrary;
  const saveFollows = setFollows;
  useAutoSave(library, (v) => saveLibraryTo(database, v));
  useAutoSave(follows, (v) => saveFollowsTo(database, v));
  useAutoSave(view, (v) => saveViewTo(database, v));
  useAutoSave(lists, (v) => saveListsTo(database, v));

  // Another tab saved: show its changes here, so this tab doesn't save over them with an older copy (#152).
  useEffect(
    () =>
      database.onChangedElsewhere((stores) => {
        if (!STORE_NAMES.some((store) => stores.has(store))) return;
        void loadLoftData(database).then((data) => {
          setLibrary(data.library);
          setFollows(data.follows);
          viewRef.current = data.view;
          setViewState(data.view);
          setLists(data.lists);
        });
      }),
    [database]
  );
  useEffect(() => writeAlerts(alerts), [alerts]);
  const saveView = useCallback(
    (next: LoftView) => {
      viewRef.current = next;
      setViewState(next);
    },
    []
  );
  const setView = useCallback(
    <K extends keyof LoftView>(key: K, value: LoftView[K]) => saveView(sanitizeView({ ...viewRef.current, [key]: value })),
    [saveView]
  );

  const byKey = useMemo(() => new Map(library.map((b) => [b.key, b])), [library]);

  // Followed authors' newest works feed the Authors tab and the Followed authors only filter.
  const followKeys = follows.map((f) => f.key).join(',');
  // When the followed authors change (and at start), the works start over: from the 6-hour cache when every chunk
  // is cached (no network request), otherwise idle. Otherwise the lazy fetch (Authors tab, Followed authors filter) loads them, and the
  // badge shows once they are loaded.
  useEffect(() => {
    const cached = follows.length > 0 ? joinCachedChunks(followedChunkUrls(follows, new Date().getFullYear()).map((url) => getCachedJson<Book[]>(url))) : null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preserves existing state synchronization and its timing
    setFollowedWorks(cached ? { status: 'done', data: cached } : IDLE);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [followKeys]);

  const loadFollowed = useCallback(() => {
    setFollowedWorks({ status: 'loading', data: [] });
    loadFollowedWorks(follows)
      .then((data) => setFollowedWorks({ status: 'done', data }))
      .catch((error: unknown) => setFollowedWorks({ status: 'error', data: [], error }));
  }, [follows]);
  const loadRecent = useCallback(() => {
    setRecent({ status: 'loading', data: [] });
    const fromFile = listsFile && upcomingFromFile(listsFile, false) === 'file' ? freshBooks(listsFile.upcoming) : null;
    resolveList(fromFile, () => getJson(recentBooksUrl(new Date().getFullYear()), TTL.upcoming, parseSearchResponse))
      .then((data) => setRecent({ status: 'done', data }))
      .catch((error: unknown) => setRecent({ status: 'error', data: [], error }));
  }, [listsFile]);
  const latest = useMemo(() => latestByAuthor(followedWorks.data), [followedWorks.data]);
  useEffect(() => {
    if (followedWorks.status !== 'done') return;
    const next = firstSeen(follows, latest);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- records newly followed authors when their latest works load
    if (next) saveFollows(next);
  }, [followedWorks.status, latest, follows, saveFollows]);

  const badges = useMemo(
    () =>
      loftBadges({
        libraryCount: library.length,
        followCount: follows.length,
        followedWorks: followedWorks.status === 'done' ? followedWorks.data : null,
        thisYear: new Date().getFullYear(),
      }),
    [library.length, follows.length, followedWorks]
  );
  const tabs = useMemo<readonly TabDef<TabKey>[]>(
    () => TABS.map((t) => ({ ...t, badge: t.key === 'upcoming' ? badges.upcoming : undefined })),
    [badges]
  );

  const openBook = useCallback((b: Book) => {
    setDetailKey(b.key);
    setDetailBook(b);
  }, [setDetailKey, setDetailBook]);
  /**
   * The Readlist marker. Turning it off removes the book; when it has a rating or notes, a confirm comes
   * first unless `confirmed` (the book card asks inline).
   */
  const toggleReadlist = useCallback(
    (book: Book, confirmed = false, askFirst = false) => {
      const had = byKey.get(book.key);
      if (had && (hasPersonalData(had) || askFirst) && !confirmed) {
        setConfirmRemove(had);
        return;
      }
      if (had) {
        // No rating or notes (or the confirm was accepted): remove it, with an Undo toast that puts it back where it was.
        const removed = captureReadlistBook(library, book.key);
        saveLibrary(setOnReadlist(library, book, false));
        showToast(
          `Removed “${book.title}” from your Readlist.`,
          removed ? { action: { label: 'Undo', onAction: () => setLibrary((current) => restoreReadlistBook(current, removed)) } } : undefined
        );
        return;
      }
      saveLibrary(setOnReadlist(library, book, true));
      award({ type: 'readlist-add' });
      showToast(`Added “${book.title}” to your Readlist.`);
    },
    [award, byKey, library, saveLibrary, showToast, setConfirmRemove]
  );
  /** The Finished marker. Marking Finished also adds the book to the Readlist. */
  const toggleFinished = useCallback(
    (book: Book) => {
      const had = byKey.get(book.key);
      const finished = !had?.finished;
      const next = setFinished(library, book, finished);
      saveLibrary(next);
      if (finished) award({ type: 'finished', library: next });
      showToast(
        !finished ? `Unmarked “${book.title}” finished.` : had ? `Marked “${book.title}” finished.` : `Marked “${book.title}” finished. It’s on your Readlist.`
      );
    },
    [award, byKey, library, saveLibrary, showToast]
  );

  /** An Undo toast that puts removed Readlist books and list places back where they were. */
  const showRemovedToast = (message: string, removed: RemovedReadlistBooks, memberships: RemovedMemberships) =>
    showToast(message, {
      action: {
        label: 'Undo',
        onAction: () => {
          setLibrary((prev) => restoreReadlistBooks(prev, removed));
          setLists((prev) => restoreMemberships(prev, memberships));
        },
      },
    });

  /** Takes books off the Readlist, and off every list. */
  const removeFromReadlist = (keys: readonly string[]) => {
    const keySet = new Set(keys);
    const books = libraryRef.current;
    const removed: RemovedReadlistBooks = { books: books.flatMap((item, index) => (keySet.has(item.key) ? [{ item, index }] : [])) };
    if (removed.books.length === 0) return;
    const gone = removed.books.map((b) => b.item.key);
    setLibrary((prev) => prev.filter((b) => !keySet.has(b.key)));
    const memberships = captureMemberships(listsRef.current, gone);
    if (memberships.length) setLists((prev) => removeItemsFromAllLists(prev, gone));
    const what = gone.length === 1 ? `“${removed.books[0].item.title}”` : `${gone.length} books`;
    showRemovedToast(`Removed ${what} from your Readlist.`, removed, memberships);
  };

  /** Takes books off the list being shown. A book on no other list leaves the Readlist too. */
  const removeFromList = (list: NamedList, keys: readonly string[]) => {
    const plan = planListRemoval(libraryRef.current, listsRef.current, list.id, keys);
    if (plan.memberships.length === 0) return;
    const gone = new Set(plan.removed.books.map((b) => b.item.key));
    setLists(plan.lists);
    if (gone.size) setLibrary((prev) => prev.filter((b) => !gone.has(b.key)));
    const ids = plan.memberships[0].entries.map((entry) => entry.item);
    const what = ids.length === 1 ? `“${libraryRef.current.find((b) => b.key === ids[0])?.title ?? ''}”` : `${ids.length} books`;
    const from = gone.size === ids.length ? 'your Readlist' : `“${list.name}”`;
    showRemovedToast(`Removed ${what} from ${from}.`, plan.removed, plan.memberships);
  };

  /** "Remove from…": Readlist takes the books off the Readlist and every list; custom lists follow the list rule. */
  const removeFromChosen = (chosen: readonly string[], keys: readonly string[]) => {
    if (chosen.length === 0 || keys.length === 0) return;
    if (chosen.includes(ALL_OPTION)) {
      removeFromReadlist(keys);
      return;
    }
    const plan = planListsRemoval(libraryRef.current, listsRef.current, chosen, keys);
    if (plan.memberships.length === 0) return;
    const gone = new Set(plan.removed.books.map((b) => b.item.key));
    setLists(plan.lists);
    if (gone.size) setLibrary((prev) => prev.filter((b) => !gone.has(b.key)));
    const ids = [...new Set(plan.memberships.flatMap((m) => m.entries.map((entry) => entry.item)))];
    const what = ids.length === 1 ? `“${libraryRef.current.find((b) => b.key === ids[0])?.title ?? ''}”` : `${ids.length} books`;
    const named = listsRef.current.find((list) => list.id === chosen[0]);
    const from = gone.size === ids.length ? 'your Readlist' : chosen.length === 1 && named ? `“${named.name}”` : `${chosen.length} lists`;
    showRemovedToast(`Removed ${what} from ${from}.`, plan.removed, plan.memberships);
  };

  /** Adds a book to the Readlist if it isn't there, and keeps the ref current for loops. */
  const ensureOnReadlist = (book: Book) => {
    seenBooksRef.current.set(book.key, book);
    if (libraryRef.current.some((b) => b.key === book.key)) return;
    const next = setOnReadlist(libraryRef.current, book, true);
    libraryRef.current = next;
    saveLibrary(next);
    award({ type: 'readlist-add' });
  };

  /** ⋮ menu actions shared by every book (#444). */
  const bookActions: BookListActions = {
    onAddToReadlist: (book) => {
      if (byKey.has(book.key)) return;
      ensureOnReadlist(book);
      showToast(`Added “${book.title}” to your Readlist.`);
    },
    onAddToLists: (book) => {
      seenBooksRef.current.set(book.key, book);
      ensureOnReadlist(book);
      setListSheet({ mode: 'add', keys: [book.key], fromSelection: false });
    },
    onRemoveFromLists: (book) => setListSheet({ mode: 'remove', keys: [book.key], fromSelection: false }),
  };
  const items = { byKey, actions: bookActions, onToggleFinished: toggleFinished };

  /**
   * Bulk Finished for a selection: if every book is finished, unmark them all; otherwise mark them all finished.
   * Unsaved books are saved to the Readlist first. One save for the whole selection.
   */
  const setFinishedForAll = (targets: readonly Book[]) => {
    if (targets.length === 0) return;
    const markFinished = !targets.every(isBookFinished);
    let next = libraryRef.current;
    for (const b of targets) if (!!next.find((x) => x.key === b.key)?.finished !== markFinished) next = setFinished(next, b, markFinished);
    libraryRef.current = next;
    saveLibrary(next);
    if (markFinished) award({ type: 'finished', library: next });
  };
  const selectedBooks = () => select.selectedIds.map((key) => byKey.get(key)).filter((b): b is LibraryItem => !!b);
  const allSelectedFinished = selectedBooks().length > 0 && selectedBooks().every((b) => b.finished);
  /** Bulk Finished on the Readlist: if every selected book is finished, unmark them; otherwise mark them finished. */
  const toggleSelectedFinished = () => setFinishedForAll(selectedBooks());
  const discoverSelectedBooks = () => discoverSelect.selectedIds.map((key) => libraryRef.current.find((b) => b.key === key) ?? seenBooksRef.current.get(key)).filter((b): b is Book => !!b);
  const isBookFinished = (b: Book) => !!libraryRef.current.find((x) => x.key === b.key)?.finished;
  // eslint-disable-next-line react-hooks/refs -- reads titles remembered from earlier renders for bulk selection
  const allDiscoverSelectedFinished = discoverSelect.count > 0 && discoverSelectedBooks().length > 0 && discoverSelectedBooks().every(isBookFinished);
  /** Bulk Finished on Discover: unsaved books are saved to the Readlist first, like the ⋮ menu. */
  const toggleDiscoverSelectedFinished = () => setFinishedForAll(discoverSelectedBooks());
  const discoverSelectedSavedKeys = () => discoverSelect.selectedIds.filter((key) => library.some((b) => b.key === key));
  const listDetailExitRef = useRef<(() => void) | null>(null);
  const onListDetailSelecting = useCallback((selectingNow: boolean, exit: () => void) => {
    listDetailExitRef.current = selectingNow ? exit : null;
  }, []);
  const exitListDetailSelection = () => listDetailExitRef.current?.();

  const listShareItems = (list: NamedList) => visibleItemsForList(library, lists, list.id, (b) => b.key).map(toSharedBook);

  /** Adds one shared list. Nothing already saved is changed or removed. */
  const importList = (shared: SharedList<SharedBook>) => {
    const merged = mergeImportedReadlist(libraryRef.current, listsRef.current, shared);
    libraryRef.current = merged.library;
    listsRef.current = merged.lists;
    saveLibrary(merged.library);
    setLists(merged.lists);
  };
  const setHideFinished = useCallback((hide: boolean) => saveView({ ...viewRef.current, hideFinished: hide }), [saveView]);
  const onQueryChange = useCallback(
    (value: string) => {
      setQuery(value);
      // Clearing the field on Discover goes back to the Popular row, like Couch.
      if (!value.trim()) setDiscoverSubmitted(null);
      if (!value.trim()) setAuthorSearch(null);
    },
    [setQuery, setDiscoverSubmitted, setAuthorSearch]
  );
  const authorSearchOnline = tab === 'authors' && !followedOnly;
  const changeFollowedOnly = useCallback((on: boolean) => {
    setFollowedOnly(on);
    setQuery('');
    setAuthorSearch(null);
  }, [setFollowedOnly, setQuery, setAuthorSearch]);
  useEffect(() => exitSelection(), [tab, activeListId, exitSelection]);
  useEffect(() => exitDiscoverSelection(), [tab, exitDiscoverSelection]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preserves existing state synchronization and its timing
    setListSheet((current) => (current?.fromSelection && !selecting ? null : current));
  }, [selecting]);
  const activeList = lists.find((list) => list.id === activeListId);

  const changeTab = useCallback((next: TabKey) => {
    setTab(next);
    setFollowedOnly(true);
    setAuthorSearch(null);
  }, [setFollowedOnly, setAuthorSearch]);
  /** Unfollows an author, with an Undo toast that puts the author back where they were. */
  const unfollowAuthor = (key: string) => {
    const removed = captureFollowedAuthor(follows, key);
    if (!removed) return;
    saveFollows(follows.filter((f) => f.key !== key));
    showToast(`Unfollowed ${removed.item.name}.`, {
      action: { label: 'Undo', onAction: () => setFollows((current) => restoreFollowedAuthor(current, removed)) },
    });
  };

  const toggleFollow = useCallback(
    (a: { key: string; name: string }) => {
      if (follows.some((f) => f.key === a.key)) {
        unfollowAuthor(a.key);
      } else {
        saveFollows(followAuthor(follows, a));
        award({ type: 'author-followed' });
        showToast(`Following ${a.name}.`);
      }
    },
    [award, follows, saveFollows, showToast]
  );

  // ---- Followed-author alert checks (#331): on open, when the follows change, and on Refresh ----
  const runAlertCheck = useCallback(
    async (manual: boolean) => {
      if (alertCheckingRef.current) return;
      const range = alertsRangeRef.current;
      // Alerts Off: skip alert checks.
      if (range === 'off') return;
      const current = followsRef.current;
      if (current.length === 0) {
        if (manual) showToast('Follow an author first to get new-book alerts.');
        return;
      }
      alertCheckingRef.current = true;
      setAlertChecking(true);
      try {
        // On open, the 6-hour cache answers when it can; manual Refresh asks Open Library again.
        const works = await loadFollowedWorks(current, manual);
        const now = new Date();
        const candidates = authorAlertCandidates(works, followsRef.current, range, now);
        // Shared merge: deleted alerts stay out, listed alerts keep their read state, new ones are unread.
        const merged = mergeAlerts(alertsRef.current, candidates, deletedIdsRef.current);
        alertsRef.current = merged.alerts;
        setAlerts(merged.alerts);
        if (merged.added.length > 0) {
          const first = merged.added[0];
          const body =
            merged.added.length === 1
              ? `“${first.book.title}” by ${first.book.authors.map((a) => a.name).slice(0, 2).join(', ') || 'a followed author'} is new.`
              : `“${first.book.title}” and ${merged.added.length - 1} more from authors you follow.`;
          const delivery = await dispatchLocalNotification({
            title: `${SITE.name}: new books`,
            body,
            tag: `loft-book-${first.id}`,
            icon: assetUrl(BASE_PATH, 'icons/icon-192.png'),
            url: BASE_PATH,
          });
          if (delivery.deliveredVia === 'in-app-only') showToast(body);
        } else if (manual) {
          showToast('No new books in this range.');
        }
      } catch {
        if (manual) showToast('Couldn’t check for new books. Try again later.');
      } finally {
        alertCheckingRef.current = false;
        setAlertChecking(false);
      }
    },
    [showToast, setAlertChecking, setAlerts]
  );

  useEffect(() => {
    void runAlertCheck(false);
  }, [followKeys, runAlertCheck]);

  const changeAlertsRange = (range: AlertsRange) => {
    const changed = range !== alertsRangeRef.current;
    alertsRangeRef.current = range;
    setAlertsRange(range);
    writeAlertsRange(range);
    if (changed && range !== 'off') void runAlertCheck(false);
  };

  /** Deletes one alert, or every read alert with Clear read, with an Undo toast. */
  const removeAlerts = (ids: ReadonlySet<string>, message: string) => {
    const removed = captureRemovedAlerts(alertsRef.current, ids);
    if (removed.alerts.length === 0) return;
    rememberDeleted(removed.alerts.map((a) => a.item.id));
    setAlerts((prev) => prev.filter((a) => !ids.has(a.id)));
    showToast(message, {
      action: {
        label: 'Undo',
        onAction: () => {
          setAlerts((prev) => restoreRemovedAlerts(prev, removed));
          const kept = forgetRemovedAlertIds(deletedIdsRef.current, removed);
          deletedIdsRef.current = kept;
          writeDeletedAlertIds(kept);
        },
      },
    });
  };

  /** Deleted alerts (row trash or Clear read) are remembered so checks don't bring them back. */
  const rememberDeleted = (ids: readonly string[]) => {
    deletedIdsRef.current = addDeletedAlertIds(deletedIdsRef.current, ids);
    writeDeletedAlertIds(deletedIdsRef.current);
  };

  const setAlertsRead = (id: string | null, read: boolean) => setAlerts((prev) => prev.map((a) => (id === null || a.id === id ? { ...a, read } : a)));

  const openAlertItem = (id: string) => {
    setAlertsRead(id, true);
    const alert = alerts.find((a) => a.id === id);
    setAlertsOpen(false);
    if (alert) openBook(alert.book);
  };

  const alertSheetItems = alerts.map((a) => ({
    id: a.id,
    title: a.book.title,
    detail: [a.book.authors.map((x) => x.name).slice(0, 3).join(', '), a.modifiedAt ? `Updated ${formatModified(a.modifiedAt)}` : ''].filter(Boolean).join(' • '),
    read: a.read,
  }));
  const unreadAlerts = alertsRange === 'off' ? 0 : alerts.filter((a) => !a.read).length;

  const handleRequestNotifications = async () => {
    const result = await requestNotificationPermission();
    setPermissionState(result);
  };

  const menuProps = useMemo(
    () => ({
      exportData: () => ({ version: DATA_VERSION, data: { library, follows, view, lists } }),
      // Only the shared checks (size, JSON, unsafe keys, right app) have run. Check the version, then rebuild from known fields.
      prepareImport: (backup: ValidBackup) => {
        const versionError = backupVersionError(backup.dataVersion, SITE.name);
        if (versionError) return { ok: false as const, error: versionError };
        const next = readLoftBackup(backup.data);
        if (!next) return { ok: false as const, error: `That backup has no usable ${SITE.name} data.` };
        return {
          ok: true as const,
          pending: {
            summary: importSummary(next, backup.exportedAt),
            apply: () => {
              saveLibrary(next.library);
              saveFollows(next.follows);
              saveView(sanitizeView(next.view));
              setLists(next.lists);
            },
          },
        };
      },
    }),
    [library, follows, view, lists, saveLibrary, saveFollows, saveView]
  );

  const detailSaved = detailKey ? byKey.get(detailKey) : undefined;
  const shownBook = detailSaved ?? detailBook;

  return (
    <div className="app-shell">
      <AppChrome
        appName={SITE.name}
        byline={SITE.brandLine}
        brandMark={<BrandMark />}
        iconClassName="brand-mark"
        onOpenMenu={() => setMenuOpen(true)}
        menuButtonRef={menuButtonRef}
        menuOpen={menuOpen}
        actions={<HeaderAlertsButton unreadCount={unreadAlerts} alertsOff={alertsRange === 'off'} onOpen={() => setAlertsOpen(true)} />}
        headerBelow={
          <>
          <HeaderSearch
            tabKey={tab}
            mode={tab === 'discover' || authorSearchOnline ? 'online' : 'local'}
            value={query}
            onValueChange={onQueryChange}
            onSubmit={(q) => {
              if (authorSearchOnline) {
                setAuthorSearch({ q: q.slice(0, 200), nonce: Date.now() });
                return;
              }
              setDiscoverSubmitted({ q: q.slice(0, 200), nonce: Date.now() });
              award({ type: 'discover-search' });
            }}
            placeholder={
              tab === 'discover'
                ? 'Search books, authors, or ISBN'
                : tab === 'authors'
                  ? followedOnly
                    ? 'Search your authors'
                    : 'Search all authors'
                  : tab === 'readlist'
                    ? 'Search Readlist'
                    : 'Search upcoming'
            }
            busy={authorSearchOnline ? authorBusy : discoverBusy}
          />
          </>
        }
        tabs={tabs}
        activeTab={tab}
        onTabChange={changeTab}
        swipe={isPhone}
      />


      <main className="app-main">
        {tab === 'upcoming' && (
          <UpcomingView
            view={view.upcoming}
            setView={(v) => setView('upcoming', v)}
            hideFinished={view.hideFinished}
            onHideFinishedChange={setHideFinished}
            query={query}
            library={library}
            follows={follows}
            recent={recent}
            followedWorks={followedWorks}
            generatedAt={listsFile?.generatedAt ?? null}
            listsReady={listsFile !== undefined}
            onLoadRecent={loadRecent}
            onLoadFollowed={loadFollowed}
            onOpen={openBook}
            {...items}
          />
        )}
        {tab === 'discover' && (
          <DiscoverView
            view={view.discover}
            setView={(v) => setView('discover', v)}
            hideFinished={view.hideFinished}
            onHideFinishedChange={setHideFinished}
            submitted={discoverSubmitted}
            onSearchingChange={setDiscoverBusy}
            listsFile={listsFile}
            library={library}
            follows={follows}
            onOpen={openBook}
            onToggleFollow={toggleFollow}
            selectProps={discoverSelectProps}
            {...items}
          />
        )}
        {tab === 'readlist' && (
          <ReadlistView
            view={view.readlist}
            setView={(v) => setView('readlist', v)}
            hideFinished={view.hideFinished}
            onHideFinishedChange={setHideFinished}
            query={query}
            library={library}
            follows={follows}
            onOpen={openBook}
            onReadNextOpen={() => award({ type: 'read-next-open' })}
            lists={lists}
            activeListId={activeListId}
            onListChange={setActiveListId}
            select={select}
            {...items}
          />
        )}
        {tab === 'authors' && (
          <AuthorsView
            view={view.authors}
            setView={(v) => setView('authors', v)}
            query={query}
            followedOnly={followedOnly}
            onFollowedOnlyChange={changeFollowedOnly}
            authorSearch={authorSearch}
            onSearchingChange={setAuthorBusy}
            follows={follows}
            library={library}
            latest={{ status: followedWorks.status, map: latest, error: followedWorks.error }}
            followedWorks={followedWorks.data}
            onLoad={loadFollowed}
            onOpen={openBook}
            onMarkSeen={(authorKey, workKey) => saveFollows(follows.map((f) => (f.key === authorKey ? { ...f, seenLatestKey: workKey } : f)))}
            onToggleFollow={toggleFollow}
            {...items}
            onUnfollow={unfollowAuthor}
          />
        )}
      </main>

      {tab === 'readlist' && (
        <FloatingAddButton
          label="Add a book"
          position={fabPosition}
          onPositionChange={handleFabMove}
          onPress={() => setAddOpen(true)}
        />
      )}

      <AlertsSheet
        open={alertsOpen}
        onClose={() => setAlertsOpen(false)}
        appName={SITE.name}
        items={alertSheetItems}
        range={alertsRange}
        direction="backward"
        onRangeChange={changeAlertsRange}
        onRefresh={() => void runAlertCheck(true)}
        checking={alertChecking}
        permission={permissionState}
        onEnableNotifications={() => void handleRequestNotifications()}
        onMarkAllRead={() => setAlertsRead(null, true)}
        onMarkAllUnread={() => setAlertsRead(null, false)}
        onClearRead={() => removeAlerts(new Set(alertsRef.current.filter((a) => a.read).map((a) => a.id)), 'Cleared read alerts.')}
        onOpenItem={openAlertItem}
        onToggleRead={(id) => {
          const a = alerts.find((x) => x.id === id);
          if (a) setAlertsRead(id, !a.read);
        }}
        onDelete={(id) => removeAlerts(new Set([id]), 'Deleted alert.')}
        restoreFocusRef={menuButtonRef}
      />

      {shownBook && (
        <BookDetail
          book={shownBook}
          saved={detailSaved}
          follows={follows}
          onClose={() => {
            setDetailKey(null);
            setDetailBook(null);
          }}
          actions={bookActions}
          onToggleFinished={toggleFinished}
          onUpdate={(key, patch) => {
            saveLibrary(updateItem(library, key, patch));
            if ('rating' in patch) award({ type: 'rating', rating: patch.rating });
            if (patch.notes !== undefined) award({ type: 'note', notes: patch.notes });
          }}
          onToggleFollow={toggleFollow}
          onToast={showToast}
        />
      )}
      {addOpen && (
        <AddBookSheet
          onClose={() => setAddOpen(false)}
          findInLibrary={(key) => byKey.get(key)}
          onSearchTitle={() => {
            setAddOpen(false);
            setTab('discover');
          }}
          onAdd={(book, finished, source) => {
            const had = byKey.get(book.key);
            const next = setOnReadlist(library, book, true);
            const saved = finished ? setFinished(next, book, true) : next;
            saveLibrary(saved);
            if (!had) award({ type: 'readlist-add' });
            if (source === 'scan') award({ type: 'barcode-add' });
            if (finished && !had?.finished) award({ type: 'finished', library: saved });
            showToast(
              had
                ? `“${book.title}” is already on your Readlist.${finished && !had.finished ? ' Marked finished.' : ''}`
                : finished
                  ? `Added “${book.title}” to your Readlist as finished.`
                  : `Added “${book.title}” to your Readlist.`
            );
          }}
        />
      )}
      <ConfirmSheet
        open={confirmRemove !== null}
        title={confirmRemove ? `Remove “${confirmRemove.title}”?` : ''}
        body="Removing it from your Readlist deletes your rating and notes for it."
        confirmLabel="Remove"
        onCancel={() => setConfirmRemove(null)}
        onConfirm={() => {
          const book = confirmRemove;
          setConfirmRemove(null);
          if (book) toggleReadlist(book, true);
        }}
      />

      <SaveFailureBanner appId={APP_ID} exportData={menuProps.exportData} />

      <SideMenu
        id="app-menu"
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        restoreFocusRef={menuButtonRef}
        appId={APP_ID}
        database={database}
        appName={SITE.name}
        brand={<BrandMark />}
        portalName={SITE.portalName}
        portalUrl={SITE.portalUrl}
        onOpenHelp={() => setHelpOpen(true)}
        onOpenAbout={() => setAboutOpen(true)}
        extraItems={
          <>
            <ListsMenuEntry
              onClick={() => {
                setMenuOpen(false);
                setListsOpen(true);
              }}
            />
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
        installName={SITE.fullName}
        installed={installed}
        resetPlan={RESET_PLAN}
        {...menuProps}
      />
      <HelpSheet open={helpOpen} onClose={() => setHelpOpen(false)} appName={SITE.name} intro={HELP.intro} discussionsUrl={discussionsCategoryUrl(APP_ID)} sections={HELP.sections} restoreFocusRef={menuButtonRef} />
      <AboutSheet
        open={aboutOpen}
        onClose={() => setAboutOpen(false)}
        appName={SITE.fullName}
        description={SITE.description}
        portalName={SITE.portalName}
        portalUrl={SITE.portalUrl}
        makerName={SITE.makerName}
        makerUrl={SITE.makerUrl}
        builtWith={SITE.builtWith}
        restoreFocusRef={menuButtonRef}
      />

      <ListManagerSheet
        open={listsOpen}
        onClose={() => setListsOpen(false)}
        lists={lists}
        onListsChange={setLists}
        appId={APP_ID}
        appName={SITE.name}
        listType={READLIST_LIST_TYPE}
        getShareItems={listShareItems}
        parseItem={parseSharedBook}
        onImport={importList}
        restoreFocusRef={menuButtonRef}
        emptyListText="No books in this list yet."
        renderListContent={(list) => (
          <ListDetailContent
            list={list}
            library={library}
            lists={lists}
            byKey={byKey}
            actions={bookActions}
            onAddSelectedToLists={(keys) => setListSheet({ mode: 'add', keys, fromSelection: true, listDetail: true })}
            onRemoveSelected={(keys) => removeFromList(list, keys)}
            onSelectingChange={onListDetailSelecting}
            onOpen={openBook}
            onToggleFinished={toggleFinished}
            onSetFinishedSelected={setFinishedForAll}
          />
        )}
      />
      <SelectionActionBar
        count={tab === 'readlist' ? select.count : 0}
        onExit={exitSelection}
        primaryLabel="Add to..."
        onPrimary={() => setListSheet({ mode: 'add', keys: select.selectedIds, fromSelection: true })}
        removeLabel="Remove from..."
        onRemove={
          activeList
            ? () => {
                removeFromList(activeList, select.selectedIds);
                exitSelection();
              }
            : () => setListSheet({ mode: 'remove', keys: select.selectedIds, fromSelection: true })
        }
        extraActions={
          <button
            type="button"
            className="secondary-btn icon-btn"
            aria-label={allSelectedFinished ? 'Mark unfinished' : 'Mark finished'}
            title={allSelectedFinished ? 'Mark unfinished' : 'Mark finished'}
            onClick={toggleSelectedFinished}
          >
            {allSelectedFinished ? <Circle size={18} aria-hidden="true" /> : <CheckCircle2 size={18} aria-hidden="true" />}
          </button>
        }
      />
      <SelectionActionBar
        count={tab === 'discover' ? discoverSelect.count : 0}
        onExit={exitDiscoverSelection}
        primaryLabel="Add to..."
        onPrimary={() => setListSheet({ mode: 'add', keys: discoverSelect.selectedIds, fromSelection: true, discover: true })}
        removeLabel="Remove from..."
        onRemove={
          discoverSelectedSavedKeys().length > 0
            ? () => setListSheet({ mode: 'remove', keys: discoverSelectedSavedKeys(), fromSelection: true, discover: true })
            : undefined
        }
        extraActions={
          <button
            type="button"
            className="secondary-btn icon-btn"
            aria-label={allDiscoverSelectedFinished ? 'Mark unfinished' : 'Mark finished'}
            title={allDiscoverSelectedFinished ? 'Mark unfinished' : 'Mark finished'}
            onClick={toggleDiscoverSelectedFinished}
          >
            {allDiscoverSelectedFinished ? <Circle size={18} aria-hidden="true" /> : <CheckCircle2 size={18} aria-hidden="true" />}
          </button>
        }
      />
      <ListPickerSheet
        open={listSheet?.mode === 'add'}
        title="Add to..."
        onClose={() => setListSheet(null)}
        lists={lists}
        onCreate={(name) => {
          const made = createList(listsRef.current, name);
          if (!made) return null;
          listsRef.current = made.lists;
          setLists(made.lists);
          return made.list.id;
        }}
        allOptionLabel={listSheet?.discover ? 'Readlist' : undefined}
        onDone={(listIds) => {
          if (listSheet?.discover) {
            for (const key of listSheet.keys) {
              const book = seenBooksRef.current.get(key);
              if (book) ensureOnReadlist(book);
            }
          }
          const customIds = listIds.filter((id) => id !== ALL_OPTION);
          if (listSheet && customIds.length) setLists((prev) => addItemsToLists(prev, customIds, listSheet.keys));
          const fromSelection = listSheet?.fromSelection;
          const fromDiscover = listSheet?.discover;
          const fromListDetail = listSheet?.listDetail;
          setListSheet(null);
          if (fromSelection) (fromDiscover ? exitDiscoverSelection : fromListDetail ? exitListDetailSelection : exitSelection)();
        }}
      />
      <ListPickerSheet
        open={listSheet?.mode === 'remove'}
        title="Remove from..."
        onClose={() => setListSheet(null)}
        lists={listSheet ? listsHolding(lists, listSheet.keys) : []}
        onCreate={() => null}
        hideNewList
        allOptionLabel="Readlist"
        onDone={(chosen) => {
          if (listSheet) removeFromChosen(chosen, listSheet.keys);
          const fromSelection = listSheet?.fromSelection;
          const fromDiscover = listSheet?.discover;
          const fromListDetail = listSheet?.listDetail;
          setListSheet(null);
          if (fromSelection) (fromDiscover ? exitDiscoverSelection : fromListDetail ? exitListDetailSelection : exitSelection)();
        }}
      />
      <Toast toast={toast} onDismiss={dismissToast} />
      <AchievementToast achievements={achievements} />
      <AchievementsScreen achievements={achievements} open={achievementsOpen} onClose={() => setAchievementsOpen(false)} restoreFocusRef={menuButtonRef} />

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
