import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, Eye, EyeOff, Film, Layers, Rss } from 'lucide-react';
import {
  AboutSheet,
  AppChrome,
  AlertsSheet,
  HeaderAlertsButton,
  AchievementToast,
  AchievementsMenuEntry,
  AchievementsScreen,
  HeaderSearch,
  HelpSheet,
  discussionsCategoryUrl,
  LegalNotice,
  SaveFailureBanner,
  SideMenu,
  ListManagerSheet,
  ListPickerSheet,
  ALL_OPTION,
  ListsMenuEntry,
  SelectionActionBar,
  useMultiSelect,
  addItemsToLists,
  createList,
  removeItemsFromAllLists,
  visibleItemsForList,
  ALL_LISTS,
  type NamedList,
  type SharedList,
  StartupScreen,
  acknowledgeLegalNotice,
  alertsWindowEdge,
  addDeletedAlertIds,
  mergeAlerts,
  dispatchLocalNotification,
  getNotificationPermission,
  requestNotificationPermission,
  createAchievements,
  hasAcknowledgedLegalNotice,
  migrateFromLocalStorage,
  openAppDatabase,
  splitDocStore,
  registerServiceWorker,
  reportSaveResult,
  useInstallPrompt,
  useMediaQuery,
  useStartupLoad,
  Toast,
  useToast,
  type AlertsRange,
  type NotificationSupportState,
  type TabDef,
  type AppDatabase,
  type ValidBackup,
  assetUrl,
  safeHttpUrl,
} from '@hp/shared';
import { PlatformPage } from './components/PlatformPage';
import { ResultCard } from './components/ResultCard';
import { TitleDetailModal, type DetailItem } from './components/TitleDetailModal';
import { ListDetailContent } from './components/ListDetailContent';
import { HideWatchedToggle } from './components/HideWatchedToggle';
import { WatchNext } from './components/WatchNext';
import { DiscoverHome } from './components/DiscoverHome';
import { loadMyServices, MyServicesContext, providerIdsFor, sanitizeMyServices, saveMyServices } from './services/myServices';
import {
  findWatched,
  isCaughtUpForHide,
  isTitleWatched,
  loadHideWatched,
  sanitizeWatched,
  saveHideWatched,
  setEpisodesWatched,
  setTitleWatched,
  watchedSources,
  type EpisodeRef,
  type WatchedRef,
  type WatchedStore,
} from './services/watched';
import { getLatestAiredEpisode, getShowEpisodeRefs, peekShowEpisodeRefs, type TvmazeEpisode } from './services/tvmaze';
import { UpcomingView } from './components/UpcomingView';
import { getUpcomingMovies, type UpcomingMovie } from './lib/upcomingMovies';
import { WelcomeModal } from './components/WelcomeModal';
import { readWelcomeDismissed } from './lib/welcome';
import { WatchlistView } from './components/WatchlistView';
import type { TitleListActions } from './components/TitleActionsMenu';
import {
  applyCouchSettingsToStorage,
  buildCouchData,
  DATA_VERSION,
  readAlertsRange,
  writeAlertsRange,
  readDeletedAlertIds,
  writeDeletedAlertIds,
  readCouchData,
  type DiscoverTypeFilter,
} from './services/backup';
import { COUCH_RESET_PLAN } from './services/reset';
import {
  checkFollowedShows,
  followKey,
  readLastCheck,
  resolveTvmazeId,
  type FollowedTitle,
} from './services/follows';
import { RelayError, peekWatchOptions, searchCacheKey, searchTitles, type TmdbTitle, type WatchOptions } from './services/tmdb';
import { APP_ID, BASE_PATH, LEGAL_DETAILS, SITE } from './config/site';
import { HELP } from './config/help';
import { PLATFORMS } from './data/platforms';
import type { DailyListsOutput, UpcomingReleaseLead } from './types/dailyLists';
import type { NewEpisodeAlert, PlatformId, StreamingPlatform } from './types/streaming';
import { setSaveReporter } from './lib/saveReport';
import { useAutoSave } from './lib/useAutoSave';
import { ACH, COUCH_ACHIEVEMENTS, achievementsForWatchedMark } from './lib/achievements';
import {
  captureMemberships,
  captureRemovedAlerts,
  captureRemovedFollows,
  restoreMemberships,
  forgetRemovedAlertIds,
  restoreRemovedAlerts,
  restoreWatchlistFollows,
  restoreWatchlistLeadNames,
  type RemovedMemberships,
  type RemovedWatchlist,
} from './lib/undo';
import { listsHolding, mergeImportedWatchlist, parseSharedTitle, planListRemoval, planListsRemoval, toSharedTitle, WATCHLIST_LIST_TYPE, type SharedTitle } from './services/lists';
import {
  LEGACY_KEY_LIST,
  STORE_NAMES,
  DB_VERSION,
  LEADS_SPLIT_MARK,
  STORES,
  copyLegacyData,
  leadFields,
  leadsFromFields,
  loadCouchLists,
  saveAlerts,
  saveFollows,
  saveLeadNames,
  saveLists,
  saveWatched,
  type CouchLists,
} from './services/persist';

function formatAirdate(iso: string | null | undefined): string {
  if (!iso) return 'TBA';
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

type TabId = 'discover' | 'upcoming' | 'watchlist' | 'platforms';
const TABS: TabId[] = ['upcoming', 'discover', 'watchlist', 'platforms'];

/** Accessible name for a tab that shows a number badge. */
function normalizeTitle(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function initialTab(): TabId {
  const fromUrl = new URLSearchParams(window.location.search).get('tab');
  return TABS.includes(fromUrl as TabId) ? (fromUrl as TabId) : 'upcoming';
}

const CouchMarkIcon: React.FC = () => (
  <img className="couch-mark-svg" src={import.meta.env.BASE_URL + 'favicon.svg'} alt="" width={34} height={34} />
);

setSaveReporter(reportSaveResult);

/** Opens the database, moves data saved by earlier versions (localStorage) once, then reads it all. */
async function load(): Promise<{ database: AppDatabase; lists: CouchLists }> {
  const database = await openAppDatabase({ appId: APP_ID, stores: STORE_NAMES, version: DB_VERSION });
  const moved = await migrateFromLocalStorage({
    appId: APP_ID,
    database,
    keys: LEGACY_KEY_LIST,
    copy: (old) => copyLegacyData(database, old),
  });
  // Starting on an empty database after a failed move would let a later retry overwrite new edits.
  if (moved === 'failed') throw new Error('Could not move saved data');
  // Earlier versions saved the followed lead names as one document. Move it into field records,
  // checking it loads back the same before the old document is deleted (#152).
  const split = await splitDocStore({
    appId: APP_ID,
    database,
    from: STORES.leads,
    mark: LEADS_SPLIT_MARK,
    split: (old) => new Map([[STORES.leads, new Map(Object.entries(leadFields(leadsFromFields({ doc: old }))))]]),
    check: async (old) =>
      JSON.stringify((await loadCouchLists(database)).followedLeadNames) === JSON.stringify(leadsFromFields({ doc: old })),
  });
  if (split === 'failed') throw new Error('Could not move saved data');
  return { database, lists: await loadCouchLists(database) };
}

export const App: React.FC = () => {
  const startup = useStartupLoad(load);
  if (startup.status === 'ready') return <MainApp database={startup.value.database} initial={startup.value.lists} />;
  return <StartupScreen appName={SITE.name} failure={startup.status === 'failed' ? { unavailable: startup.unavailable } : undefined} />;
};

const MainApp: React.FC<{ database: AppDatabase; initial: CouchLists }> = ({ database, initial }) => {
  const [activeTab, setActiveTab] = useState<TabId>(initialTab);
  const platforms = PLATFORMS;
  const [dailyListsData, setDailyListsData] = useState<DailyListsOutput | null>(null);
  const [dailyListsUnavailable, setDailyListsUnavailable] = useState(false);
  const [upcomingMovies, setUpcomingMovies] = useState<UpcomingMovie[]>([]);

  const [queryText, setQueryText] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<DiscoverTypeFilter>('all');
  const [results, setResults] = useState<TmdbTitle[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [optionsByKey, setOptionsByKey] = useState<Record<string, WatchOptions | null>>({});
  const searchAbort = useRef<AbortController | null>(null);
  const [selected, setSelected] = useState<DetailItem | null>(null);
  const [watched, setWatched] = useState<WatchedStore>(initial.watched);
  const [myServices, setMyServices] = useState<PlatformId[]>(loadMyServices);
  const myServicesValue = useMemo(() => ({ ids: myServices, providerIds: providerIdsFor(myServices) }), [myServices]);
  const isPhone = useMediaQuery('(max-width: 767px)');
  const [hideWatched, setHideWatched] = useState<boolean>(loadHideWatched);

  const [follows, setFollows] = useState<FollowedTitle[]>(initial.follows);
  const [followedLeadNames, setFollowedLeadNames] = useState<string[]>(initial.followedLeadNames);
  const [alerts, setAlerts] = useState<NewEpisodeAlert[]>(initial.alerts);
  const [checking, setChecking] = useState(false);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(readLastCheck);
  const [permissionState, setPermissionState] = useState<NotificationSupportState>(() => getNotificationPermission());
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [alertsRange, setAlertsRange] = useState<AlertsRange>(readAlertsRange);
  const alertsRangeRef = useRef(alertsRange);
  // eslint-disable-next-line react-hooks/refs -- keeps the ref current for callbacks that need the latest value
  alertsRangeRef.current = alertsRange;
  const alertsRef = useRef(alerts);
  // eslint-disable-next-line react-hooks/refs -- keeps the ref current for callbacks that need the latest value
  alertsRef.current = alerts;
  const deletedIdsRef = useRef<string[]>(readDeletedAlertIds());
  const { install, installed } = useInstallPrompt(SITE.fullName);
  const [acknowledged, setAcknowledged] = useState(() => hasAcknowledgedLegalNotice(APP_ID));
  const { toast, showToast, dismissToast } = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState(() => !readWelcomeDismissed());
  const [helpOpen, setHelpOpen] = useState(false);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  // Local achievements (#127). Not in backups; Reset clears them with the database.
  const achievements = useMemo(() => createAchievements({ database, list: COUCH_ACHIEVEMENTS }), [database]);
  const earn = achievements.earn;
  useEffect(() => {
    void achievements.load();
  }, [achievements]);
  const [discoverEpisodes, setDiscoverEpisodes] = useState<Record<string, EpisodeRef[]>>({});
  const [followEpisodes, setFollowEpisodes] = useState<Record<number, EpisodeRef[]>>({});

  const [aboutOpen, setAboutOpen] = useState(false);
  const [backupGeneration, setBackupGeneration] = useState(0);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const followsRef = useRef(follows);
  // eslint-disable-next-line react-hooks/refs -- keeps the ref current for callbacks that need the latest value
  followsRef.current = follows;
  const checkingRef = useRef(false);
  const [checkRequest, setCheckRequest] = useState(0);

  const closeWelcome = useCallback(() => setWelcomeOpen(false), []);
  const closeDetail = useCallback(() => setSelected(null), []);

  useAutoSave(follows, (v) => saveFollows(database, v));
  useAutoSave(alerts, (v) => saveAlerts(database, v));
  useAutoSave(watched, (v) => saveWatched(database, v));
  useAutoSave(followedLeadNames, (v) => saveLeadNames(database, v));
  // Custom watchlists (#444). Saved after follows, so another tab never reads a list ahead of its titles.
  const [lists, setLists] = useState<NamedList[]>(initial.lists);
  const listsRef = useRef(lists);
  // eslint-disable-next-line react-hooks/refs -- keeps the ref current for callbacks that need the latest value
  listsRef.current = lists;
  useAutoSave(lists, (v) => saveLists(database, v));
  const [activeListId, setActiveListId] = useState<string>(ALL_LISTS);
  const [listsOpen, setListsOpen] = useState(false);
  /** The open "Add to…" / "Remove from…" picker, and the titles it acts on. */
  const [listSheet, setListSheet] = useState<{ mode: 'add' | 'remove'; keys: string[]; fromSelection: boolean; discover?: boolean; listDetail?: boolean } | null>(null);
  const select = useMultiSelect();
  const { exit: exitSelection, active: selecting } = select;
  /** Discover's own tap-and-hold selection, separate from the Watchlist's (#444). */
  const discoverSelect = useMultiSelect();
  const { exit: exitDiscoverSelection } = discoverSelect;
  /** Titles seen on Discover, by Watchlist key, so selected unsaved titles can be saved. */
  const discoverTitlesRef = useRef(new Map<string, TmdbTitle>());
  const discoverSelectProps = (t: TmdbTitle) => {
    const key = followKey(t.mediaType, t.id);
    discoverTitlesRef.current.set(key, t);
    return discoverSelect.itemProps(key);
  };
  useEffect(() => exitSelection(), [activeTab, activeListId, exitSelection]);
  useEffect(() => exitDiscoverSelection(), [activeTab, exitDiscoverSelection]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preserves existing state synchronization and its timing
    setListSheet((current) => (current?.fromSelection && !selecting ? null : current));
  }, [selecting]);
  const activeList = lists.find((list) => list.id === activeListId);

  // Another tab saved its lists: show them here, so this tab doesn't save over them with an older copy (#152).
  useEffect(
    () =>
      database.onChangedElsewhere((stores) => {
        if (!Object.values(STORES).some((store) => stores.has(store))) return;
        void loadCouchLists(database).then((lists) => {
          setFollows(lists.follows);
          setAlerts(lists.alerts);
          setWatched(lists.watched);
          setFollowedLeadNames(lists.followedLeadNames);
          setLists(lists.lists);
        });
      }),
    [database]
  );
  useEffect(() => saveHideWatched(hideWatched), [hideWatched]);
  useEffect(() => saveMyServices(myServices), [myServices]);

  const toggleService = useCallback((id: PlatformId, checked: boolean) => {
    setMyServices((prev) => sanitizeMyServices(checked ? [...prev, id] : prev.filter((x) => x !== id)));
    if (checked) earn(ACH.tunedIn);
  }, [earn]);

  // Phones: swipe sideways on the bottom tab bar to change tabs (issue #5).

  // ---- Episode checks: on open, and when the user taps "Check now" ----
  const runEpisodeCheck = useCallback(async (manual: boolean) => {
    if (checkingRef.current) return;
    const range = alertsRangeRef.current;
    // Alerts Off: skip episode checks.
    if (range === 'off') return;
    const current = followsRef.current;
    if (!current.some((f) => f.mediaType === 'tv')) {
      if (manual) showToast('Add a show to your Watchlist first to get episode alerts.');
      return;
    }
    checkingRef.current = true;
    setChecking(true);
    try {
      const result = await checkFollowedShows(current, manual, alertsWindowEdge(range, new Date(), 'backward'));
      // Merge so follows added or removed during the check aren't lost.
      setFollows((prev) => prev.map((f) => result.follows.find((u) => u.key === f.key) ?? f));
      setLastCheckedAt(new Date().toISOString());
      // Shared merge: deleted alerts stay out, listed alerts keep their read state, new ones are unread.
      const merged = mergeAlerts<NewEpisodeAlert & { read: boolean }>(
        alertsRef.current.map((a) => ({ ...a, read: a.read === true })),
        result.alerts.map((a) => ({ ...a, read: false })),
        deletedIdsRef.current,
      );
      alertsRef.current = merged.alerts;
      setAlerts(merged.alerts);
      if (merged.added.length > 0) {
        const first = merged.added[0];
        const body =
          merged.added.length === 1
            ? `${first.showTitle} S${first.season}E${first.episode} “${first.episodeTitle}” is out${first.network ? ` on ${first.network}` : ''}.`
            : `${first.showTitle} and ${merged.added.length - 1} more have new episodes.`;
        const delivery = await dispatchLocalNotification({
          title: `${SITE.name}: new episode`,
          body,
          tag: `couch-ep-${first.id}`,
          icon: assetUrl(import.meta.env.BASE_URL, 'icons/icon-192.png'),
          url: `${BASE_PATH}?tab=watchlist`,
        });
        if (delivery.deliveredVia === 'in-app-only') showToast(body);
      } else if (manual) {
        showToast(result.errors > 0 ? 'Some shows could not be checked. Try again later.' : 'No new episodes since the last check.');
      }
    } finally {
      checkingRef.current = false;
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void registerServiceWorker(BASE_PATH);
    fetch('https://relay.horsepocket.com/data/couch/upcoming-releases.json')
      .then((r) => (r.ok ? (r.json() as Promise<DailyListsOutput>) : null))
      .catch(() => null)
      .then((d) => {
        setDailyListsData(d);
        setDailyListsUnavailable(!d);
      });
    void runEpisodeCheck(false);
    void getUpcomingMovies().then(setUpcomingMovies);
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      const last = readLastCheck();
      if (!last || Date.now() - new Date(last).getTime() > 6 * 60 * 60 * 1000) void runEpisodeCheck(false);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [runEpisodeCheck]);

  useEffect(() => {
    if (checkRequest > 0) void runEpisodeCheck(false);
  }, [checkRequest, runEpisodeCheck]);

  // ---- Search only when the user presses Enter or taps Search ----
  const runSearch = useCallback(async (raw: string) => {
    const key = searchCacheKey(raw);
    if (!key) return;
    if (key === submittedQuery && (results.length > 0 || searchError)) return;

    earn(ACH.firstDiscovery);
    searchAbort.current?.abort();
    const ctrl = new AbortController();
    searchAbort.current = ctrl;
    setSearching(true);
    setSearchError(null);
    setSubmittedQuery(key);
    try {
      const found = await searchTitles(key, ctrl.signal);
      if (ctrl.signal.aborted) return;
      setResults(found);
      const cached: Record<string, WatchOptions | null> = {};
      for (const t of found) {
        const peeked = peekWatchOptions(t.mediaType, t.id);
        if (peeked) cached[followKey(t.mediaType, t.id)] = peeked;
      }
      setOptionsByKey(cached);
    } catch (err) {
      if (ctrl.signal.aborted) return;
      setResults([]);
      setSearchError(
        err instanceof RelayError && err.status === 503
          ? 'Search is not set up yet (the data relay is missing its key).'
          : 'Search is unavailable right now. Please try again shortly.'
      );
    } finally {
      if (!ctrl.signal.aborted) setSearching(false);
    }
  }, [submittedQuery, results.length, searchError, earn]);

  const clearSearch = () => {
    searchAbort.current?.abort();
    setQueryText('');
    setSubmittedQuery('');
    setResults([]);
    setSearchError(null);
    setSearching(false);
  };

  // Header search text. Not saved. HeaderSearch clears it when the tab changes.
  // Emptying it also drops the Discover results, so Discover goes back to its home rows.
  const onQueryChange = (value: string) => {
    if (value.trim()) setQueryText(value);
    else clearSearch();
  };

  useEffect(() => {
    let cancelled = false;
    const targets = results.filter((r) => {
      if (r.mediaType !== 'tv') return false;
      const entry = findWatched(watched, { key: followKey(r.mediaType, r.id), mediaType: r.mediaType, tmdbId: r.id });
      return Boolean(entry?.allAiredAt);
    });
    if (targets.length === 0) return;

    void (async () => {
      const next: Record<string, EpisodeRef[]> = {};
      for (const r of targets) {
        if (cancelled) return;
        const key = followKey(r.mediaType, r.id);
        const entry = findWatched(watched, { key, mediaType: r.mediaType, tmdbId: r.id });
        const tvmazeId = entry?.tvmazeId ?? (await resolveTvmazeId(r.id));
        if (!tvmazeId) continue;
        try {
          const ep = await getLatestAiredEpisode(tvmazeId);
          if (ep) next[key] = [ep];
        } catch {
          // Leave the card on the stored mark until the next successful check.
        }
      }
      if (!cancelled && Object.keys(next).length > 0) {
        setDiscoverEpisodes((prev) => ({ ...prev, ...next }));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [results, watched]);

  const visibleResults = useMemo(
    () =>
      results.filter(
        (r) =>
          (typeFilter === 'all' || r.mediaType === typeFilter) &&
          !(hideWatched && isTitleWatched(findWatched(watched, { key: followKey(r.mediaType, r.id), mediaType: r.mediaType, tmdbId: r.id }), discoverEpisodes[followKey(r.mediaType, r.id)]))
      ),
    [results, typeFilter, hideWatched, watched, discoverEpisodes]
  );

  // A search result that a new search or the type filter hides is no longer selected.
  const { prune: pruneDiscover } = discoverSelect;
  useEffect(() => {
    if (activeTab === 'discover' && submittedQuery && !searching) pruneDiscover(visibleResults.map((t) => followKey(t.mediaType, t.id)));
  }, [activeTab, submittedQuery, searching, visibleResults, pruneDiscover]);

  const followsByKey = useMemo(() => new Map(follows.map((f) => [f.key, f])), [follows]);

  const followedLeadNamesRef = useRef(followedLeadNames);
  // eslint-disable-next-line react-hooks/refs -- keeps the ref current for callbacks that need the latest value
  followedLeadNamesRef.current = followedLeadNames;

  /** An Undo toast that puts removed Watchlist items and list places back where they were. */
  const showRemovedToast = (message: string, removed: RemovedWatchlist, memberships: RemovedMemberships) =>
    showToast(message, {
      action: {
        label: 'Undo',
        onAction: () => {
          setFollows((prev) => restoreWatchlistFollows(prev, removed));
          setFollowedLeadNames((prev) => restoreWatchlistLeadNames(prev, removed));
          setLists((prev) => restoreMemberships(prev, memberships));
        },
      },
    });

  /** Removes Watchlist items, and takes them off every list. */
  const removeFromWatchlist = (title: string, removed: RemovedWatchlist) => {
    if (removed.follows.length === 0 && removed.leadNames.length === 0) return;
    const keys = new Set(removed.follows.map((f) => f.item.key));
    const names = new Set(removed.leadNames.map((n) => n.item));
    if (keys.size) setFollows((prev) => prev.filter((f) => !keys.has(f.key)));
    if (names.size) setFollowedLeadNames((prev) => prev.filter((x) => !names.has(x)));
    const memberships = captureMemberships(listsRef.current, [...keys]);
    if (memberships.length) setLists((prev) => removeItemsFromAllLists(prev, [...keys]));
    showRemovedToast(`Removed “${title}” from your Watchlist`, removed, memberships);
  };

  /** Takes titles off the list being shown. A title on no other list leaves the Watchlist too. */
  const removeFromList = (list: NamedList, keys: readonly string[]) => {
    const plan = planListRemoval(followsRef.current, listsRef.current, list.id, keys);
    if (plan.memberships.length === 0) return;
    const gone = new Set(plan.removed.follows.map((f) => f.item.key));
    setLists(plan.lists);
    if (gone.size) setFollows((prev) => prev.filter((f) => !gone.has(f.key)));
    const ids = plan.memberships[0].entries.map((entry) => entry.item);
    const what = ids.length === 1 ? `“${followsRef.current.find((f) => f.key === ids[0])?.title ?? ''}”` : `${ids.length} titles`;
    const from = gone.size === ids.length ? 'your Watchlist' : `“${list.name}”`;
    showRemovedToast(`Removed ${what} from ${from}`, plan.removed, plan.memberships);
  };

  /** "Remove from…": Watchlist takes the titles off the Watchlist and every list; custom lists follow the list rule. */
  const removeFromChosen = (chosen: readonly string[], keys: readonly string[]) => {
    if (chosen.length === 0 || keys.length === 0) return;
    if (chosen.includes(ALL_OPTION)) {
      const keySet = new Set(keys);
      const removed = captureRemovedFollows(followsRef.current, followedLeadNamesRef.current, (f) => keySet.has(f.key));
      if (removed.follows.length === 0) return;
      const gone = removed.follows.map((f) => f.item.key);
      setFollows((prev) => prev.filter((f) => !keySet.has(f.key)));
      const memberships = captureMemberships(listsRef.current, gone);
      if (memberships.length) setLists((prev) => removeItemsFromAllLists(prev, gone));
      const what = gone.length === 1 ? `“${removed.follows[0].item.title}”` : `${gone.length} titles`;
      showRemovedToast(`Removed ${what} from your Watchlist`, removed, memberships);
      return;
    }
    const plan = planListsRemoval(followsRef.current, listsRef.current, chosen, keys);
    if (plan.memberships.length === 0) return;
    const gone = new Set(plan.removed.follows.map((f) => f.item.key));
    setLists(plan.lists);
    if (gone.size) setFollows((prev) => prev.filter((f) => !gone.has(f.key)));
    const ids = [...new Set(plan.memberships.flatMap((m) => m.entries.map((entry) => entry.item)))];
    const what = ids.length === 1 ? `“${followsRef.current.find((f) => f.key === ids[0])?.title ?? ''}”` : `${ids.length} titles`;
    const named = listsRef.current.find((list) => list.id === chosen[0]);
    const from = gone.size === ids.length ? 'your Watchlist' : chosen.length === 1 && named ? `“${named.name}”` : `${chosen.length} lists`;
    showRemovedToast(`Removed ${what} from ${from}`, plan.removed, plan.memberships);
  };

  /** The Watchlist key of the title card's item, if it is on the Watchlist. */
  const detailKey = (item: DetailItem): string | undefined =>
    item.tmdbless ? followsRef.current.find((f) => f.tvmazeId === item.tvmazeId)?.key : followKey(item.mediaType, item.id);

  /** Adds the title card's item to the Watchlist if it isn't there, and returns its key. */
  const ensureDetailFollowed = (item: DetailItem): string | null => {
    const existing = detailKey(item);
    if (existing && followsRef.current.some((f) => f.key === existing)) return existing;
    if (item.tmdbless) {
      if (item.tvmazeId == null) return null;
      addTvmazeFollow(item.tvmazeId, item.title);
      return `tvmaze-${item.tvmazeId}`;
    }
    void toggleFollowTitle(item);
    return followKey(item.mediaType, item.id);
  };

  /** Adds a TMDB title to the Watchlist from a ⋮ menu (does nothing if it is already there). */
  const addTitleToWatchlist = (t: TmdbTitle) => {
    if (!followsByKey.has(followKey(t.mediaType, t.id))) void toggleFollowTitle(t);
  };

  /** ⋮ menu actions shared by every TMDB title on Discover, Watch Next, search results, More like this, and Platforms. */
  const titleActions: TitleListActions<TmdbTitle> = {
    onAddToWatchlist: addTitleToWatchlist,
    onAddToLists: (t) => {
      addTitleToWatchlist(t);
      setListSheet({ mode: 'add', keys: [followKey(t.mediaType, t.id)], fromSelection: false });
    },
    onRemoveFromLists: (t) => setListSheet({ mode: 'remove', keys: [followKey(t.mediaType, t.id)], fromSelection: false }),
  };

  /** Watch Next also counts a title added to the Watchlist from its suggestions toward an achievement. */
  const watchNextActions: TitleListActions<TmdbTitle> = {
    ...titleActions,
    onAddToWatchlist: (t) => {
      if (!isTmdbFollowed(t)) earn(ACH.nextUp);
      addTitleToWatchlist(t);
    },
    onAddToLists: (t) => {
      if (!isTmdbFollowed(t)) earn(ACH.nextUp);
      titleActions.onAddToLists(t);
    },
  };

  const toggleFollowTitle = async (item: TmdbTitle) => {
    const key = followKey(item.mediaType, item.id);
    if (followsByKey.has(key)) {
      removeFromWatchlist(item.title, captureRemovedFollows(followsRef.current, followedLeadNamesRef.current, (f) => f.key === key));
      return;
    }
    const entry: FollowedTitle = {
      key,
      mediaType: item.mediaType,
      tmdbId: item.id,
      tvmazeId: null,
      title: item.title,
      year: item.year,
      releaseDate: item.releaseDate ?? null,
      posterPath: item.posterPath,
      followedAt: new Date().toISOString(),
      lastNotifiedEpisodeId: null,
      lastNotifiedAirstamp: null,
    };
    setFollows((prev) => [entry, ...prev]);
    earn(ACH.watchlisted);
    if (item.mediaType === 'movie') {
      showToast(`Added “${item.title}” to your Watchlist`);
      return;
    }
    showToast(`Added “${item.title}” to your Watchlist`);
    const tvmazeId = await resolveTvmazeId(item.id);
    setFollows((prev) => prev.map((f) => (f.key === key ? { ...f, tvmazeId, untracked: tvmazeId == null } : f)));
    if (tvmazeId == null) {
      showToast(`Added “${item.title}” to your Watchlist, but episode alerts aren’t available for it.`);
    } else {
      setCheckRequest((n) => n + 1);
    }
  };


  const openFollow = (f: FollowedTitle) => {
    if (f.tmdbId != null) {
      setSelected({ id: f.tmdbId, mediaType: f.mediaType, title: f.title, year: f.year, releaseDate: f.releaseDate ?? null, overview: '', posterPath: f.posterPath, popularity: 0, tvmazeId: f.tvmazeId });
    } else if (f.tvmazeId != null) {
      setSelected({ id: 0, mediaType: 'tv', title: f.title, year: f.year, overview: '', posterPath: f.posterPath, popularity: 0, tvmazeId: f.tvmazeId, tmdbless: true });
    } else {
      const url = safeHttpUrl(f.lastStatus?.tvmazeUrl);
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  // ---- Upcoming feed follows ----
  const followedNames = useMemo(() => {
    const set = new Set<string>(followedLeadNames.map(normalizeTitle));
    for (const f of follows) set.add(normalizeTitle(f.title));
    return set;
  }, [follows, followedLeadNames]);
  const followedTvmazeIds = useMemo(() => new Set(follows.map((f) => f.tvmazeId).filter((x): x is number => x != null)), [follows]);

  /**
   * Only shows with watched marks need their episode list (to tell "caught up" from "new episode").
   * Unmarked shows are never caught up, so they're skipped. Kept as a sorted id string so the
   * effect below only re-runs when that set changes.
   */
  const markedTvmazeIdsKey = useMemo(() => {
    const ids = follows
      .filter((f) => f.tvmazeId != null && findWatched(watched, { key: f.key, mediaType: f.mediaType, tmdbId: f.tmdbId, tvmazeId: f.tvmazeId, title: f.title }))
      .map((f) => f.tvmazeId as number);
    return [...new Set(ids)].sort((a, b) => a - b).join(',');
  }, [follows, watched]);

  useEffect(() => {
    if (activeTab !== 'watchlist' || !markedTvmazeIdsKey) return;
    let cancelled = false;
    const ids = markedTvmazeIdsKey.split(',').map(Number);
    // Cached lists first, in one update.
    const ready: Record<number, EpisodeRef[]> = {};
    const missing: number[] = [];
    for (const id of ids) {
      const refs = peekShowEpisodeRefs(id);
      if (refs) ready[id] = refs;
      else missing.push(id);
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preserves existing state synchronization and its timing
    if (Object.keys(ready).length) setFollowEpisodes((prev) => ({ ...prev, ...ready }));
    // Then one TVmaze call at a time, paced like checkFollowedShows (well under 20 calls / 10 s).
    void (async () => {
      for (const id of missing) {
        if (cancelled) return;
        try {
          const episodes = await getShowEpisodeRefs(id);
          if (!cancelled) setFollowEpisodes((prev) => ({ ...prev, [id]: episodes }));
        } catch {
          // Leave the show unloaded so hide and Watch Next keep it visible.
        }
        await new Promise((r) => setTimeout(r, 150));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeTab, markedTvmazeIdsKey]);

  const isLeadFollowed = useCallback(
    (lead: UpcomingReleaseLead) =>
      (lead.tvmaze?.showId != null && followedTvmazeIds.has(lead.tvmaze.showId)) || followedNames.has(normalizeTitle(lead.showTitle)),
    [followedNames, followedTvmazeIds]
  );

  const addTvmazeFollow = (tvmazeId: number, title: string) => {
    const entry: FollowedTitle = {
      key: `tvmaze-${tvmazeId}`,
      mediaType: 'tv',
      tmdbId: null,
      tvmazeId,
      title,
      year: null,
      releaseDate: null,
      posterPath: null,
      followedAt: new Date().toISOString(),
      lastNotifiedEpisodeId: null,
      lastNotifiedAirstamp: null,
    };
    setFollows((prev) => (prev.some((f) => f.tvmazeId === tvmazeId) ? prev : [entry, ...prev]));
    earn(ACH.watchlisted);
    showToast(`Added “${title}” to your Watchlist`);
    setCheckRequest((n) => n + 1);
  };

  const toggleFollowLead = (lead: UpcomingReleaseLead) => {
    const norm = normalizeTitle(lead.showTitle);
    if (isLeadFollowed(lead)) {
      removeFromWatchlist(
        lead.showTitle,
        captureRemovedFollows(
          followsRef.current,
          followedLeadNamesRef.current,
          (f) => (lead.tvmaze?.showId != null && f.tvmazeId === lead.tvmaze.showId) || normalizeTitle(f.title) === norm,
          (x) => normalizeTitle(x) === norm
        )
      );
      return;
    }
    if (lead.tvmaze?.showId != null) {
      addTvmazeFollow(lead.tvmaze.showId, lead.showTitle);
    } else {
      setFollowedLeadNames((prev) => [...prev, lead.showTitle]);
      earn(ACH.watchlisted);
      showToast(`Added “${lead.showTitle}” to your Watchlist`);
    }
  };

  const movieRef = (movie: UpcomingMovie): WatchedRef => ({
    key: followKey('movie', movie.id),
    mediaType: 'movie',
    tmdbId: movie.id,
    tvmazeId: null,
    title: movie.title,
    year: movie.releaseDate.slice(0, 4),
    posterPath: movie.posterPath,
  });
  const movieTitle = (movie: UpcomingMovie): TmdbTitle => ({
    id: movie.id,
    mediaType: 'movie',
    title: movie.title,
    year: movie.releaseDate.slice(0, 4),
    releaseDate: movie.releaseDate,
    overview: movie.overview,
    posterPath: movie.posterPath,
    popularity: movie.popularity,
  });
  const isMovieFollowed = (movie: UpcomingMovie) => followsByKey.has(followKey('movie', movie.id));
  /**
   * The Watchlist key an Upcoming lead maps to: the followed title with its TVmaze id if there is one,
   * otherwise tvmaze-<id>. Null for a lead with no TVmaze match, and for one saved only as a name,
   * which isn't a Watchlist row and can't go on lists.
   */
  const leadListKey = (lead: UpcomingReleaseLead): string | null => {
    const showId = lead.tvmaze?.showId;
    if (showId == null) return null;
    const known = followsRef.current.find((f) => f.tvmazeId === showId);
    if (known) return known.key;
    if (followedLeadNamesRef.current.some((n) => normalizeTitle(n) === normalizeTitle(lead.showTitle))) return null;
    return `tvmaze-${showId}`;
  };

  /** Adds a matched lead's show to the Watchlist if needed and returns its key. */
  const ensureLeadFollowed = (lead: UpcomingReleaseLead): string | null => {
    const key = leadListKey(lead);
    const showId = lead.tvmaze?.showId;
    if (key && showId != null && !followsRef.current.some((f) => f.key === key)) addTvmazeFollow(showId, lead.showTitle);
    return key;
  };

  const movieActions: TitleListActions<UpcomingMovie> = {
    onAddToWatchlist: (movie) => addTitleToWatchlist(movieTitle(movie)),
    onAddToLists: (movie) => titleActions.onAddToLists(movieTitle(movie)),
    onRemoveFromLists: (movie) => titleActions.onRemoveFromLists(movieTitle(movie)),
  };

  const leadActions: TitleListActions<UpcomingReleaseLead> = {
    onAddToWatchlist: (lead) => {
      if (!isLeadFollowed(lead)) toggleFollowLead(lead);
    },
    onAddToLists: (lead) => {
      const key = ensureLeadFollowed(lead);
      if (key) setListSheet({ mode: 'add', keys: [key], fromSelection: false });
    },
    onRemoveFromLists: (lead) => {
      const key = leadListKey(lead);
      if (key) setListSheet({ mode: 'remove', keys: [key], fromSelection: false });
    },
  };

  const isMovieWatched = (movie: UpcomingMovie) => isTitleWatched(findWatched(watched, movieRef(movie)));
  const toggleMovieWatched = (movie: UpcomingMovie) =>
    toggleWatchedRef(movieRef(movie), () => undefined, undefined, []);
  const openMovie = (movie: UpcomingMovie) => setSelected(movieTitle(movie));

  const matchedUpcomingLeads = useMemo(
    () => [
      ...(dailyListsData?.leads ?? []).filter((l) => l.availabilityStatus === 'upcoming' && isLeadFollowed(l)),
      ...upcomingMovies.filter((m) => follows.some((f) => f.key === followKey('movie', m.id))),
    ],
    [dailyListsData, isLeadFollowed, upcomingMovies, follows]
  );
  // ---- Watched marks (issue #1) ----
  const refForTitle = (item: DetailItem): WatchedRef =>
    item.tmdbless
      ? { key: `tvmaze-${item.tvmazeId}`, mediaType: 'tv', tmdbId: null, tvmazeId: item.tvmazeId ?? null, title: item.title, year: item.year, posterPath: item.posterPath }
      : {
          key: followKey(item.mediaType, item.id),
          mediaType: item.mediaType,
          tmdbId: item.id,
          tvmazeId: item.tvmazeId ?? followsByKey.get(followKey(item.mediaType, item.id))?.tvmazeId ?? null,
          title: item.title,
          year: item.year,
          posterPath: item.posterPath,
        };
  const refForLead = (lead: UpcomingReleaseLead): WatchedRef => ({
    key: lead.tvmaze?.showId != null ? `tvmaze-${lead.tvmaze.showId}` : `lead-${normalizeTitle(lead.showTitle)}`,
    mediaType: 'tv',
    tmdbId: null,
    tvmazeId: lead.tvmaze?.showId ?? null,
    title: lead.showTitle,
  });
  const refForFollow = (f: FollowedTitle): WatchedRef => ({
    key: f.key,
    mediaType: f.mediaType,
    tmdbId: f.tmdbId,
    tvmazeId: f.tvmazeId,
    title: f.title,
    year: f.year,
    posterPath: f.posterPath,
  });

  /** Shows found only through TVmaze get a TMDB id in the background so Watch Next can use them. */
  const enrichTmdbId = async (ref: WatchedRef) => {
    if (ref.mediaType !== 'tv' || ref.tmdbId != null) return;
    try {
      const found = await searchTitles(ref.title);
      const match = found.find((t) => t.mediaType === 'tv' && normalizeTitle(t.title) === normalizeTitle(ref.title));
      if (!match) return;
      setWatched((prev) => {
        const entry = findWatched(prev, ref);
        if (!entry || entry.tmdbId != null) return prev;
        return { ...prev, [entry.key]: { ...entry, tmdbId: match.id, year: entry.year ?? match.year, posterPath: entry.posterPath ?? match.posterPath } };
      });
    } catch {
      // Watch Next just skips this title.
    }
  };


  const episodesFromLead = (lead: UpcomingReleaseLead): EpisodeRef[] => {
    const d = lead.tvmaze?.nextEpisodeAirDate;
    if (!d) return [];
    return [{ id: 0, airstamp: null, airdate: d }];
  };

  const followListReady = (f: FollowedTitle): boolean =>
    f.tvmazeId == null || Object.prototype.hasOwnProperty.call(followEpisodes, f.tvmazeId);

  const episodesFromFollow = (f: FollowedTitle): EpisodeRef[] => {
    if (f.tvmazeId != null && Object.prototype.hasOwnProperty.call(followEpisodes, f.tvmazeId)) {
      return followEpisodes[f.tvmazeId];
    }
    return [];
  };

  const toggleWatchedRef = (ref: WatchedRef, ensureFollowed: () => void, currentlyWatched?: boolean, knownEpisodes?: EpisodeRef[]) => {
    const wasWatched = currentlyWatched ?? isTitleWatched(findWatched(watched, ref), knownEpisodes);
    setWatched((prev) => setTitleWatched(prev, ref, !wasWatched));
    if (wasWatched) {
      showToast(`Unmarked “${ref.title}”`);
      return;
    }
    for (const id of achievementsForWatchedMark(ref.mediaType, setTitleWatched(watched, ref, true))) earn(id);
    if (ref.mediaType === 'tv') {
      ensureFollowed();
      showToast(`Marked “${ref.title}” watched (all aired episodes). It’s on your Watchlist for new episodes.`);
    } else {
      showToast(`Marked “${ref.title}” watched`);
    }
    void enrichTmdbId(ref);
  };

  const toggleTitleWatched = (item: DetailItem, currentlyWatched?: boolean, knownEpisodes?: EpisodeRef[]) =>
    toggleWatchedRef(refForTitle(item), () => {
      if (item.tmdbless) {
        if (item.tvmazeId != null && !follows.some((f) => f.tvmazeId === item.tvmazeId)) addTvmazeFollow(item.tvmazeId, item.title);
      } else if (!followsByKey.has(followKey(item.mediaType, item.id))) {
        void toggleFollowTitle(item);
      }
    }, currentlyWatched, knownEpisodes);

  const toggleLeadWatched = (lead: UpcomingReleaseLead) =>
    toggleWatchedRef(refForLead(lead), () => {
      if (!isLeadFollowed(lead)) toggleFollowLead(lead);
    }, undefined, episodesFromLead(lead));

  const toggleFollowWatched = (f: FollowedTitle) =>
    toggleWatchedRef(refForFollow(f), () => undefined, undefined, episodesFromFollow(f));

  const setDetailEpisodes = (item: DetailItem, episodes: TvmazeEpisode[], value: boolean) => {
    setWatched((prev) => setEpisodesWatched(prev, refForTitle(item), episodes, value));
  };

  const onDetailTvmazeResolved = (item: DetailItem, tvmazeId: number | null) => {
    if (tvmazeId == null) return;
    setWatched((prev) => {
      const entry = findWatched(prev, refForTitle(item));
      if (!entry || entry.tvmazeId != null) return prev;
      return { ...prev, [entry.key]: { ...entry, tvmazeId } };
    });
  };

  const isLeadWatched = useCallback(
    (lead: UpcomingReleaseLead) => isTitleWatched(findWatched(watched, refForLead(lead)), episodesFromLead(lead)),
    [watched]
  );

  const openLead = (lead: UpcomingReleaseLead) => {
    const showId = lead.tvmaze?.showId;
    if (showId == null) return;
    const known = follows.find((f) => f.tvmazeId === showId && f.tmdbId != null);
    const w = findWatched(watched, { tvmazeId: showId });
    const tmdbId = known?.tmdbId ?? w?.tmdbId ?? null;
    setSelected(
      tmdbId != null
        ? { id: tmdbId, mediaType: 'tv', title: lead.showTitle, year: known?.year ?? w?.year ?? null, overview: '', posterPath: known?.posterPath ?? w?.posterPath ?? null, popularity: 0, tvmazeId: showId }
        : { id: 0, mediaType: 'tv', title: lead.showTitle, year: null, overview: '', posterPath: null, popularity: 0, tvmazeId: showId, tmdbless: true, platformName: lead.platformName }
    );
  };

  const watchedFollowState = (f: FollowedTitle) => {
    const entry = findWatched(watched, refForFollow(f));
    const ready = followListReady(f);
    const episodes = ready ? episodesFromFollow(f) : undefined;
    const isW = isTitleWatched(entry, episodes);
    const caughtUp = isCaughtUpForHide(entry, episodes, ready);
    const n = entry ? Object.values(entry.episodes).filter(Boolean).length : 0;
    const partial = isW
      ? null
      : entry?.allAiredAt
        ? 'Partly watched'
        : n > 0
          ? `${n} episode${n === 1 ? '' : 's'} watched`
          : null;
    return { watched: isW, partial, caughtUp };
  };

  const sources = useMemo(() => watchedSources(watched), [watched]);
  const isTmdbFollowed = useCallback((t: TmdbTitle) => followsByKey.has(followKey(t.mediaType, t.id)), [followsByKey]);
  const isTmdbCaughtUp = useCallback(
    (t: TmdbTitle) => {
      const key = followKey(t.mediaType, t.id);
      const entry = findWatched(watched, { key, mediaType: t.mediaType, tmdbId: t.id, title: t.title });
      const follow = followsByKey.get(key);
      if (follow) return isCaughtUpForHide(entry, episodesFromFollow(follow), followListReady(follow));
      return isTitleWatched(entry, discoverEpisodes[key]);
    },
    [watched, followsByKey, followEpisodes, discoverEpisodes]
  );
  /** Discover rows and More like this hide titles you're caught up on when Hide watched is on. */
  /** Bulk watched toggle: marks all selected watched unless every one already is, then marks them all unwatched. */
  const selectedFollows = () => follows.filter((f) => select.selectedIds.includes(f.key));
  const allSelectedWatched = selectedFollows().length > 0 && selectedFollows().every((f) => watchedFollowState(f).watched);
  const toggleSelectedWatched = () => {
    const targets = selectedFollows();
    const markWatched = !targets.every((f) => watchedFollowState(f).watched);
    for (const f of targets) {
      if (watchedFollowState(f).watched !== markWatched) toggleFollowWatched(f);
    }
  };

  /** Saves a Discover title to the Watchlist if it isn't there yet, keeping the ref current for loops. */
  const saveDiscoverTitle = (key: string) => {
    if (followsRef.current.some((f) => f.key === key)) return;
    const t = discoverTitlesRef.current.get(key);
    if (!t) return;
    followsRef.current = [
      {
        key,
        mediaType: t.mediaType,
        tmdbId: t.id,
        tvmazeId: null,
        title: t.title,
        year: t.year,
        releaseDate: t.releaseDate ?? null,
        posterPath: t.posterPath,
        followedAt: new Date().toISOString(),
        lastNotifiedEpisodeId: null,
        lastNotifiedAirstamp: null,
      },
      ...followsRef.current,
    ];
    addTitleToWatchlist(t);
  };
  const discoverSelectedTitles = () =>
    discoverSelect.selectedIds.map((key) => discoverTitlesRef.current.get(key)).filter((t): t is TmdbTitle => !!t);
  const discoverTitleWatched = (t: TmdbTitle) => isTmdbCaughtUp(t);
  const allDiscoverSelectedWatched =
    // eslint-disable-next-line react-hooks/refs -- reads titles remembered from earlier renders for bulk selection
    discoverSelect.count > 0 && discoverSelectedTitles().length > 0 && discoverSelectedTitles().every(discoverTitleWatched);
  /** Bulk watched on Discover: unsaved titles are saved to the Watchlist first, like the ⋮ menu. */
  const toggleDiscoverSelectedWatched = () => {
    const targets = discoverSelectedTitles();
    const markWatched = !targets.every(discoverTitleWatched);
    for (const t of targets) {
      if (discoverTitleWatched(t) !== markWatched) toggleTitleWatched(t, discoverTitleWatched(t));
    }
  };
  const listDetailExitRef = useRef<(() => void) | null>(null);
  const onListDetailSelecting = useCallback((selectingNow: boolean, exit: () => void) => {
    listDetailExitRef.current = selectingNow ? exit : null;
  }, []);
  const exitListDetailSelection = () => listDetailExitRef.current?.();

  const discoverSelectedSavedKeys = () => discoverSelect.selectedIds.filter((key) => follows.some((f) => f.key === key));

  const isRowHidden = useCallback((t: TmdbTitle) => hideWatched && isTmdbCaughtUp(t), [hideWatched, isTmdbCaughtUp]);

  const detailFollow = selected
    ? selected.tmdbless
      ? follows.find((f) => f.tvmazeId === selected.tvmazeId)
      : followsByKey.get(followKey(selected.mediaType, selected.id))
    : undefined;

  const platformsById = useMemo(
    () => Object.fromEntries(platforms.map((p) => [p.id, p])) as Record<PlatformId, StreamingPlatform>,
    [platforms]
  );

  const menuProps = {
    exportData: () => ({
      version: DATA_VERSION,
      data: buildCouchData({
        follows,
        lists,
        followedLeadNames,
        lastCheckedAt,
        watched,
        welcomeDismissed: readWelcomeDismissed(),
        discoverTypeFilter: typeFilter,
        hideWatched,
        myServices,
      }),
    }),
    // Only the shared checks have run. Check the version, then rebuild from known fields.
    prepareImport: (backup: ValidBackup) => {
      if (backup.dataVersion > DATA_VERSION) {
        return { ok: false as const, error: `This backup is from a newer ${SITE.name}. Update the app and try again.` };
      }
      const parsed = readCouchData(backup.data);
      if (!parsed.ok) return parsed;
      const { data } = parsed;
      const count = data.watchlist.follows.length + data.watchlist.followedLeadNames.length;
      const titles = count === 1 ? '1 saved title' : `${count} saved titles`;
      return {
        ok: true as const,
        pending: {
          summary: `This will replace your current lists (${titles}).`,
          apply: () => {
            applyCouchSettingsToStorage(data);
            setFollows(data.watchlist.follows);
            setLists(data.watchlist.lists);
            setFollowedLeadNames(data.watchlist.followedLeadNames);
            setLastCheckedAt(data.watchlist.lastCheckedAt);
            setTypeFilter(data.settings.discoverTypeFilter);
            setWatched(sanitizeWatched(data.watched));
            setHideWatched(data.settings.hideWatched);
            setMyServices(data.settings.myServices);
            setBackupGeneration((n) => n + 1);
            showToast('Lists replaced from backup.');
          },
        },
      };
    },
  };

  const listShareItems = (list: NamedList) => visibleItemsForList(follows, lists, list.id, (f) => f.key).map(toSharedTitle);

  /** Adds one shared list. Nothing already saved is changed or removed. */
  const importList = (shared: SharedList<SharedTitle>) => {
    const merged = mergeImportedWatchlist(followsRef.current, listsRef.current, shared);
    followsRef.current = merged.follows;
    listsRef.current = merged.lists;
    setFollows(merged.follows);
    setLists(merged.lists);
    if (merged.added.length) setCheckRequest((n) => n + 1);
  };

  const handleInstallClick = async () => {
    const result = await install();
    showToast(result.outcome === 'accepted' ? `${SITE.name} installed` : result.message);
  };

  const changeAlertsRange = (range: AlertsRange) => {
    const changed = range !== alertsRangeRef.current;
    alertsRangeRef.current = range;
    setAlertsRange(range);
    writeAlertsRange(range);
    if (changed && range !== 'off') void runEpisodeCheck(false);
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

  const setAlertsRead = (id: string | null, read: boolean) =>
    setAlerts((prev) => prev.map((a) => (id === null || a.id === id ? { ...a, read } : a)));

  const openAlertItem = (id: string) => {
    setAlertsRead(id, true);
    const alert = alerts.find((a) => a.id === id);
    const follow = alert && follows.find((f) => f.key === alert.followKey);
    setAlertsOpen(false);
    if (follow) openFollow(follow);
    else setActiveTab('watchlist');
  };

  const alertSheetItems = alerts.map((a) => ({
    id: a.id,
    title: `${a.showTitle} • S${a.season}E${a.episode}${a.episodeTitle ? ` “${a.episodeTitle}”` : ''}`,
    detail: `Aired ${formatAirdate(a.airdate)}${a.network ? ` on ${a.network}` : ''}`,
    read: a.read === true,
  }));
  const unreadAlerts = alertsRange === 'off' ? 0 : alerts.filter((a) => a.read !== true).length;

  const handleRequestNotifications = async () => {
    const result = await requestNotificationPermission();
    setPermissionState(result);
    if (result === 'granted') {
      earn(ACH.neverMissIt);
    }
  };

  // Tab badges: shown by the number, "99+" above 99. Upcoming counts upcoming titles on your Watchlist.

  const tabDefs: readonly TabDef<TabId>[] = [
    { key: 'upcoming', label: 'Upcoming', icon: Rss, badge: matchedUpcomingLeads.length },
    { key: 'discover', label: 'Discover', icon: Film },
    { key: 'watchlist', label: 'Watchlist', icon: Bookmark },
    { key: 'platforms', label: 'Platforms', icon: Layers },
  ];

  return (
    <MyServicesContext.Provider value={myServicesValue}>
    <div className="app-shell">
      <AppChrome
        appName={SITE.name}
        byline={SITE.brandLine}
        brandMark={
          <span className="couch-mark">
            <CouchMarkIcon />
          </span>
        }
        onOpenMenu={() => {
          exitSelection();
          exitDiscoverSelection();
          setMenuOpen(true);
        }}
        menuButtonRef={menuButtonRef}
        menuOpen={menuOpen}
        menuId="couch-side-menu"
        actions={<HeaderAlertsButton unreadCount={unreadAlerts} alertsOff={alertsRange === 'off'} onOpen={() => setAlertsOpen(true)} />}
        headerBelow={
          <HeaderSearch
            tabKey={activeTab}
            mode={activeTab === 'discover' ? 'online' : 'local'}
            value={queryText}
            onValueChange={onQueryChange}
            onSubmit={(q) => void runSearch(q)}
            placeholder={
              activeTab === 'discover'
                ? 'Discover something new'
                : activeTab === 'upcoming'
                  ? 'Search upcoming'
                  : activeTab === 'platforms'
                    ? 'Search Platforms'
                    : undefined
            }
            busy={searching}
          />
        }
        tabs={tabDefs}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        swipe={isPhone}
      />


      <main className="app-main">
        {activeTab === 'discover' && (
          <div>
            <div className="discover-controls">
            <div className="chip-scroll" aria-label="Filter by type">
              {(
                [
                  ['all', 'All'],
                  ['tv', 'Shows'],
                  ['movie', 'Movies'],
                ] as const
              ).map(([value, label]) => (
                <button key={value} type="button" className={`filter-chip ${typeFilter === value ? 'active' : ''}`} aria-pressed={typeFilter === value} onClick={() => setTypeFilter(value)}>
                  {label}
                </button>
              ))}
            </div>
            <HideWatchedToggle hidden={hideWatched} onChange={setHideWatched} />
            </div>

            {!submittedQuery && !searching ? (
              <DiscoverHome
                type={typeFilter}
                isHidden={isRowHidden}
                isFollowed={isTmdbFollowed}
                isWatched={isTmdbCaughtUp}
                actions={titleActions}
                onToggleWatched={(t) => toggleTitleWatched(t)}
                onSelect={setSelected}
                selectProps={discoverSelectProps}
                onOpenPlatforms={() => setActiveTab('platforms')}
              />
            ) : searchError ? (
              <div className="panel empty-panel">{searchError}</div>
            ) : (
              <>
                <div className="section-heading">
                  <h2>Where to watch</h2>
                  <span className="section-meta">{searching ? 'Searching…' : `${visibleResults.length} results`}</span>
                </div>
                {!searching && visibleResults.length === 0 ? (
                  <div className="panel empty-panel">No matches. Check the spelling or try another title.</div>
                ) : (
                  <div className="card-grid">
                    {/* eslint-disable-next-line react-hooks/refs -- records displayed titles so Discover selection can save them */}
                    {visibleResults.map((item) => {
                      const key = followKey(item.mediaType, item.id);
                      return (
                        <ResultCard
                          key={key}
                          item={item}
                          options={optionsByKey[key]}
                          isFollowed={followsByKey.has(key)}
                          isWatched={isTitleWatched(findWatched(watched, { key, mediaType: item.mediaType, tmdbId: item.id }), discoverEpisodes[key])}
                          actions={titleActions}
                          onToggleWatched={(item) => toggleTitleWatched(item, isTitleWatched(findWatched(watched, { key, mediaType: item.mediaType, tmdbId: item.id }), discoverEpisodes[key]), discoverEpisodes[key])}
                          onSelect={setSelected}
                          selectProps={discoverSelectProps(item)}
                        />
                      );
                    })}
                  </div>
                )}
              </>
            )}
            <p className="fineprint center">Where-to-watch data by JustWatch, via TMDB.</p>
          </div>
        )}

        {activeTab === 'upcoming' && (
          <UpcomingView
            key={backupGeneration}
            dailyListsData={dailyListsData}
            dailyListsUnavailable={dailyListsUnavailable}
            platforms={platforms}
            platformsById={platformsById}
            isLeadFollowed={isLeadFollowed}
            onToggleFollowLead={toggleFollowLead}
            isLeadWatched={isLeadWatched}
            onToggleLeadWatched={toggleLeadWatched}
            onOpenLead={openLead}
            hideWatched={hideWatched}
            onHideWatchedChange={setHideWatched}
            query={queryText}
            movies={upcomingMovies}
            isMovieFollowed={isMovieFollowed}
            isMovieWatched={isMovieWatched}
            onToggleMovieWatched={toggleMovieWatched}
            onOpenMovie={openMovie}
            movieActions={movieActions}
            leadActions={leadActions}
            leadListKey={leadListKey}
          />
        )}

        {activeTab === 'watchlist' && (
          <WatchlistView
            key={backupGeneration}
            follows={follows}
            onAddToLists={(key) => setListSheet({ mode: 'add', keys: [key], fromSelection: false })}
            onRemoveFromLists={(key) => setListSheet({ mode: 'remove', keys: [key], fromSelection: false })}
            lists={lists}
            activeListId={activeListId}
            onListChange={setActiveListId}
            select={select}
            onOpen={openFollow}
            watchedState={watchedFollowState}
            onToggleWatched={toggleFollowWatched}
            hideWatched={hideWatched}
            onHideWatchedChange={setHideWatched}
            query={queryText}
            watchNext={
              <WatchNext
                sources={sources}
                isWatched={isTmdbCaughtUp}
                isFollowed={isTmdbFollowed}
                actions={watchNextActions}
                onToggleWatched={(t) => toggleTitleWatched(t)}
                onSelect={setSelected}
              />
            }
          />
        )}

        {activeTab === 'platforms' && (
          <PlatformPage platforms={platforms} isFollowed={isTmdbFollowed} actions={titleActions} onSelectTitle={setSelected} onToggleService={toggleService} isWatched={isTmdbCaughtUp} onToggleWatched={(t) => toggleTitleWatched(t)} query={queryText} />
        )}
      </main>

      <AlertsSheet
        open={alertsOpen}
        onClose={() => setAlertsOpen(false)}
        appName={SITE.name}
        items={alertSheetItems}
        range={alertsRange}
        direction="backward"
        onRangeChange={changeAlertsRange}
        onRefresh={() => void runEpisodeCheck(true)}
        checking={checking}
        permission={permissionState}
        onEnableNotifications={() => void handleRequestNotifications()}
        onMarkAllRead={() => setAlertsRead(null, true)}
        onMarkAllUnread={() => setAlertsRead(null, false)}
        onClearRead={() =>
          removeAlerts(new Set(alertsRef.current.filter((a) => a.read === true).map((a) => a.id)), 'Cleared read alerts.')
        }
        onOpenItem={openAlertItem}
        onToggleRead={(id) => {
          const a = alerts.find((x) => x.id === id);
          if (a) setAlertsRead(id, a.read !== true);
        }}
        onDelete={(id) => removeAlerts(new Set([id]), 'Deleted alert.')}
        restoreFocusRef={menuButtonRef}
      />

      <SaveFailureBanner appId={APP_ID} exportData={menuProps.exportData} />

      <SideMenu
        id="couch-side-menu"
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        restoreFocusRef={menuButtonRef}
        appId={APP_ID}
        appName={SITE.name}
        installName={SITE.fullName}
        brand={
          <span className="couch-mark">
            <CouchMarkIcon />
          </span>
        }
        portalName={SITE.portalName}
        portalUrl={SITE.portalUrl}
        onOpenHelp={() => setHelpOpen(true)}
        onOpenAbout={() => setAboutOpen(true)}
        onInstall={() => void handleInstallClick()}
        installed={installed}
        resetPlan={COUCH_RESET_PLAN}
        database={database}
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
        {...menuProps}
      />
      <ListManagerSheet
        open={listsOpen}
        onClose={() => setListsOpen(false)}
        lists={lists}
        onListsChange={setLists}
        appId={APP_ID}
        appName={SITE.name}
        listType={WATCHLIST_LIST_TYPE}
        getShareItems={listShareItems}
        parseItem={parseSharedTitle}
        onImport={importList}
        restoreFocusRef={menuButtonRef}
        emptyListText="No titles in this list yet."
        renderListContent={(list) => (
          <ListDetailContent
            list={list}
            follows={follows}
            lists={lists}
            onAddToLists={(key) => setListSheet({ mode: 'add', keys: [key], fromSelection: false })}
            onRemoveFromLists={(key) => setListSheet({ mode: 'remove', keys: [key], fromSelection: false })}
            onAddSelectedToLists={(keys) => setListSheet({ mode: 'add', keys, fromSelection: true, listDetail: true })}
            onRemoveSelected={(keys) => removeFromList(list, keys)}
            onSelectingChange={onListDetailSelecting}
            onOpen={openFollow}
            watchedState={watchedFollowState}
            onToggleWatched={toggleFollowWatched}
          />
        )}
      />
      <SelectionActionBar
        count={activeTab === 'watchlist' ? select.count : 0}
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
            aria-label={allSelectedWatched ? 'Mark unwatched' : 'Mark watched'}
            title={allSelectedWatched ? 'Mark unwatched' : 'Mark watched'}
            onClick={toggleSelectedWatched}
          >
            {allSelectedWatched ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </button>
        }
      />
      <SelectionActionBar
        count={activeTab === 'discover' ? discoverSelect.count : 0}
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
            aria-label={allDiscoverSelectedWatched ? 'Mark unwatched' : 'Mark watched'}
            title={allDiscoverSelectedWatched ? 'Mark unwatched' : 'Mark watched'}
            onClick={toggleDiscoverSelectedWatched}
          >
            {allDiscoverSelectedWatched ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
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
        allOptionLabel={listSheet?.discover ? 'Watchlist' : undefined}
        onDone={(listIds) => {
          if (listSheet?.discover) for (const key of listSheet.keys) saveDiscoverTitle(key);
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
        allOptionLabel="Watchlist"
        onDone={(chosen) => {
          if (listSheet) removeFromChosen(chosen, listSheet.keys);
          const fromSelection = listSheet?.fromSelection;
          const fromDiscover = listSheet?.discover;
          const fromListDetail = listSheet?.listDetail;
          setListSheet(null);
          if (fromSelection) (fromDiscover ? exitDiscoverSelection : fromListDetail ? exitListDetailSelection : exitSelection)();
        }}
      />
      <AchievementsScreen achievements={achievements} open={achievementsOpen} onClose={() => setAchievementsOpen(false)} restoreFocusRef={menuButtonRef} />
      <Toast toast={toast} onDismiss={dismissToast} />
      <AchievementToast achievements={achievements} />
      <WelcomeModal
        open={welcomeOpen && acknowledged}
        permissionState={permissionState}
        onClose={closeWelcome}
        onRequestNotifications={handleRequestNotifications}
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
        credits={[...SITE.credits]}
        creditsNote={
          <>
            TVmaze data license:{' '}
            <a href={SITE.tvmazeLicenseUrl} target="_blank" rel="noopener noreferrer">
              CC BY-SA 4.0
            </a>
            <span className="about-tmdb">
              <a href={SITE.tmdb.url} target="_blank" rel="noopener noreferrer" aria-label="TMDB">
                <img src={assetUrl(import.meta.env.BASE_URL, 'tmdb-logo.svg')} alt="TMDB" width={64} height={8} />
              </a>
              <span>{SITE.tmdb.notice}</span>
            </span>
          </>
        }
        disclaimer={SITE.disclaimer}
        restoreFocusRef={menuButtonRef}
      />
      <TitleDetailModal
        item={selected}
        follow={detailFollow}
        watchedEntry={selected ? findWatched(watched, refForTitle(selected)) : undefined}
        onAddToWatchlist={(item) => {
          ensureDetailFollowed(item);
        }}
        onAddToLists={(item) => {
          const key = ensureDetailFollowed(item);
          if (key) setListSheet({ mode: 'add', keys: [key], fromSelection: false });
        }}
        onRemoveFromLists={(item) => {
          const key = detailKey(item);
          if (key) setListSheet({ mode: 'remove', keys: [key], fromSelection: false });
        }}
        onToggleWatched={toggleTitleWatched}
        onSetEpisodes={setDetailEpisodes}
        onEpisodeChecked={() => earn(ACH.episodeOne)}
        onSimilarOpened={() => earn(ACH.similarVibes)}
        onTvmazeResolved={onDetailTvmazeResolved}
        onClose={closeDetail}
        onSelectTitle={setSelected}
        isTitleFollowed={isTmdbFollowed}
        titleActions={titleActions}
        isTitleHidden={isRowHidden}
        isTitleWatchedMark={isTmdbCaughtUp}
        onToggleWatchedTitle={(t) => toggleTitleWatched(t)}
        onOptionsLoaded={(item, options) => setOptionsByKey((prev) => ({ ...prev, [followKey(item.mediaType, item.id)]: options }))} />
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
    </MyServicesContext.Provider>
  );
};

export default App;
