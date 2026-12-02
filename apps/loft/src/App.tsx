import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookMarked, CalendarClock, Compass, Menu, UserRound } from 'lucide-react';
import {
  AboutSheet,
  HelpSheet,
  LegalNotice,
  SideMenu,
  TabBar,
  acknowledgeLegalNotice,
  createResetPlan,
  hasAcknowledgedLegalNotice,
  readStorage,
  assetUrl,
  registerServiceWorker,
  useInstallPrompt,
  useMediaQuery,
  type TabDef,
  type ValidBackup,
} from '@hp/shared';
import { APP_ID, BASE_PATH, LEGAL_DETAILS, SITE } from './config/site';
import { HELP } from './config/help';
import {
  CACHE_KEY,
  DATA_VERSION,
  FOLLOWS_KEY,
  LIBRARY_KEY,
  VIEW_KEY,
  cleanFollows,
  cleanLibrary,
  followAuthor,
  importSummary,
  placeOnShelf,
  readLoftData,
  updateItem,
  type Book,
  type FollowedAuthor,
  type LibraryItem,
  type Shelf,
} from './lib/books';
import { TTL, getJson } from './lib/client';
import { authorsWorksUrl, parseSearchResponse, recentBooksUrl } from './lib/openLibrary';
import { LISTS_FILE, freshBooks, parsePrebuiltFile, resolveList, upcomingFromFile, type LoftListsFile } from './lib/prebuilt';
import { saveWithRetry } from './lib/save';
import { firstSeen, latestByAuthor, sanitizeView, type LoftView } from './lib/views';
import { AuthorsView } from './components/AuthorsView';
import { BookDetail } from './components/BookDetail';
import { DiscoverView } from './components/DiscoverView';
import { ManualAdd } from './components/ManualAdd';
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
async function loadFollowedWorks(follows: readonly FollowedAuthor[]): Promise<Book[]> {
  const year = new Date().getFullYear();
  const out: Book[] = [];
  for (let i = 0; i < follows.length; i += 40) {
    const url = authorsWorksUrl(follows.slice(i, i + 40).map((f) => f.key), year);
    if (url) out.push(...(await getJson(url, TTL.upcoming, parseSearchResponse)));
  }
  return out;
}

export default function App() {
  const [tab, setTab] = useState<TabKey>(initialTab);
  const [library, setLibrary] = useState<LibraryItem[]>(() => readStorage(LIBRARY_KEY, cleanLibrary, []));
  const [follows, setFollows] = useState<FollowedAuthor[]>(() => readStorage(FOLLOWS_KEY, cleanFollows, []));
  const [view, setViewState] = useState<LoftView>(() => readStorage(VIEW_KEY, sanitizeView, sanitizeView(null)));
  const [detailKey, setDetailKey] = useState<string | null>(null);
  const [detailBook, setDetailBook] = useState<Book | null>(null);
  const [manual, setManual] = useState<{ title: string } | null>(null);
  const [recent, setRecent] = useState<Load>(IDLE);
  const [followedWorks, setFollowedWorks] = useState<Load>(IDLE);
  /** Undefined until the daily file has been fetched. Null means missing, unreadable, or failed. */
  const [listsFile, setListsFile] = useState<LoftListsFile | null | undefined>(undefined);
  const [menuOpen, setMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [acknowledged, setAcknowledged] = useState(() => hasAcknowledgedLegalNotice(APP_ID));
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const isPhone = useMediaQuery('(max-width: 767px)');
  const { install, installed } = useInstallPrompt(SITE.name);

  useEffect(() => {
    void registerServiceWorker(BASE_PATH, { dev: import.meta.env.DEV });
  }, []);

  // Shared Upcoming and Popular lists. One same-origin file; Open Library is the fallback.
  useEffect(() => {
    let cancelled = false;
    fetch(assetUrl(BASE_PATH, LISTS_FILE))
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((json: unknown) => {
        if (!cancelled) setListsFile(parsePrebuiltFile(json));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  /**
   * Saves to localStorage. If that fails, the Open Library cache (which shares the quota) is cleared and
   * the save is tried once more. On a final failure a toast says so.
   */
  const persist = useCallback(
    (key: string, value: unknown) => {
      let storage: Storage | undefined;
      try {
        storage = window.localStorage;
      } catch {
        storage = undefined;
      }
      const ok = saveWithRetry(storage, key, value, CACHE_KEY);
      if (!ok) showToast('Couldn’t save on this device. Storage may be full or blocked.');
      return ok;
    },
    [showToast]
  );
  const saveLibrary = useCallback(
    (next: LibraryItem[]) => {
      setLibrary(next);
      persist(LIBRARY_KEY, next);
    },
    [persist]
  );
  const saveFollows = useCallback(
    (next: FollowedAuthor[]) => {
      setFollows(next);
      persist(FOLLOWS_KEY, next);
    },
    [persist]
  );
  const viewRef = useRef(view);
  const saveView = useCallback(
    (next: LoftView) => {
      viewRef.current = next;
      setViewState(next);
      persist(VIEW_KEY, next);
    },
    [persist]
  );
  const setView = useCallback(
    <K extends keyof LoftView>(key: K, value: LoftView[K]) => saveView(sanitizeView({ ...viewRef.current, [key]: value })),
    [saveView]
  );

  const byKey = useMemo(() => new Map(library.map((b) => [b.key, b])), [library]);

  // Followed authors' newest works feed the Authors tab and the Followed authors only filter.
  const followKeys = follows.map((f) => f.key).join(',');
  useEffect(() => setFollowedWorks(IDLE), [followKeys]);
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
    if (next) saveFollows(next);
  }, [followedWorks.status, latest, follows, saveFollows]);

  const openBook = useCallback((b: Book) => {
    setDetailKey(b.key);
    setDetailBook(b);
  }, []);
  const toShelf = useCallback(
    (book: Book, shelf: Shelf) => {
      const had = byKey.get(book.key);
      saveLibrary(placeOnShelf(library, book, shelf));
      if (!had || had.shelf !== shelf) showToast(`${had ? 'Moved' : 'Added'} to ${shelf === 'read' ? 'Read' : 'To Read'}.`);
    },
    [byKey, library, saveLibrary, showToast]
  );
  const toggleFollow = useCallback(
    (a: { key: string; name: string }) => {
      if (follows.some((f) => f.key === a.key)) {
        saveFollows(follows.filter((f) => f.key !== a.key));
        showToast(`Unfollowed ${a.name}.`);
      } else {
        saveFollows(followAuthor(follows, a));
        showToast(`Following ${a.name}.`);
      }
    },
    [follows, saveFollows, showToast]
  );

  const menuProps = useMemo(
    () => ({
      exportData: () => ({ version: DATA_VERSION, data: { library, follows, view } }),
      // Only the shared checks (size, JSON, unsafe keys, right app) have run. Check the version, then rebuild from known fields.
      prepareImport: (backup: ValidBackup) => {
        if (backup.dataVersion > DATA_VERSION) {
          return { ok: false as const, error: `This backup is from a newer ${SITE.name}. Update the app and try again.` };
        }
        const next = readLoftData(backup.data);
        if (!next) return { ok: false as const, error: `That backup has no usable ${SITE.name} data.` };
        return {
          ok: true as const,
          pending: {
            summary: importSummary(next, backup.exportedAt),
            apply: () => {
              saveLibrary(next.library);
              saveFollows(next.follows);
              saveView(sanitizeView(next.view));
            },
          },
        };
      },
    }),
    [library, follows, view, saveLibrary, saveFollows, saveView]
  );

  const detailSaved = detailKey ? byKey.get(detailKey) : undefined;
  const shownBook = detailSaved ?? detailBook;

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
                <BrandMark />
                <h1 className="brand-title">{SITE.name}</h1>
              </div>
            </div>
          </div>
        </header>
        <TabBar tabs={TABS} active={tab} onChange={setTab} swipe={isPhone} />
      </div>

      <main className="app-main">
        {tab === 'upcoming' && (
          <UpcomingView
            view={view.upcoming}
            setView={(v) => setView('upcoming', v)}
            library={library}
            follows={follows}
            recent={recent}
            followedWorks={followedWorks}
            listsReady={listsFile !== undefined}
            onLoadRecent={loadRecent}
            onLoadFollowed={loadFollowed}
            onOpen={openBook}
            onQuickAdd={(b) => toShelf(b, 'toRead')}
          />
        )}
        {tab === 'discover' && (
          <DiscoverView
            view={view.discover}
            setView={(v) => setView('discover', v)}
            listsFile={listsFile}
            library={library}
            follows={follows}
            onOpen={openBook}
            onQuickAdd={(b) => toShelf(b, 'toRead')}
            onToggleFollow={toggleFollow}
            onManualAdd={(title) => setManual({ title })}
          />
        )}
        {tab === 'readlist' && (
          <ReadlistView
            view={view.readlist}
            setView={(v) => setView('readlist', v)}
            library={library}
            onOpen={openBook}
            onQuickAdd={(b) => toShelf(b, 'toRead')}
            onManualAdd={() => setManual({ title: '' })}
          />
        )}
        {tab === 'authors' && (
          <AuthorsView
            view={view.authors}
            setView={(v) => setView('authors', v)}
            follows={follows}
            library={library}
            latest={{ status: followedWorks.status, map: latest, error: followedWorks.error }}
            onLoad={loadFollowed}
            onOpen={openBook}
            onMarkSeen={(authorKey, workKey) => saveFollows(follows.map((f) => (f.key === authorKey ? { ...f, seenLatestKey: workKey } : f)))}
            onUnfollow={(key) => saveFollows(follows.filter((f) => f.key !== key))}
          />
        )}
      </main>

      {shownBook && (
        <BookDetail
          book={shownBook}
          saved={detailSaved}
          follows={follows}
          onClose={() => {
            setDetailKey(null);
            setDetailBook(null);
          }}
          onShelf={toShelf}
          onRemove={(key) => {
            saveLibrary(library.filter((b) => b.key !== key));
            showToast('Removed from your Readlist.');
          }}
          onUpdate={(key, patch) => saveLibrary(updateItem(library, key, patch))}
          onToggleFollow={toggleFollow}
          onToast={showToast}
        />
      )}
      {manual && (
        <ManualAdd
          open
          initialTitle={manual.title}
          onClose={() => setManual(null)}
          onAdd={(book, shelf) => {
            saveLibrary(placeOnShelf(library, book, shelf));
            showToast(`Added to ${shelf === 'read' ? 'Read' : 'To Read'}.`);
          }}
        />
      )}

      <SideMenu
        id="app-menu"
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        restoreFocusRef={menuButtonRef}
        appId={APP_ID}
        appName={SITE.name}
        brand={<BrandMark />}
        portalName={SITE.portalName}
        portalUrl={SITE.portalUrl}
        onOpenHelp={() => setHelpOpen(true)}
        onOpenAbout={() => setAboutOpen(true)}
        onInstall={() => void install().then((result) => showToast(result.message))}
        installed={installed}
        dataNote="Your Readlist, ratings, notes, and followed authors are saved on this device only. Clearing browser data erases them, so export a backup now and then."
        resetDescription={`This erases your ${SITE.name} Readlist, followed authors, sort choices, and saved Open Library results on this device, then reloads.`}
        resetPlan={RESET_PLAN}
        {...menuProps}
      />
      <HelpSheet open={helpOpen} onClose={() => setHelpOpen(false)} appName={SITE.name} intro={HELP.intro} sections={HELP.sections} restoreFocusRef={menuButtonRef} />
      <AboutSheet
        open={aboutOpen}
        onClose={() => setAboutOpen(false)}
        appName={SITE.name}
        description={SITE.description}
        portalName={SITE.portalName}
        portalUrl={SITE.portalUrl}
        makerName={SITE.makerName}
        makerUrl={SITE.makerUrl}
        builtWith={SITE.builtWith}
        devNotice={SITE.devNotice}
        credits={[...SITE.credits]}
        creditsNote={SITE.creditsNote}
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
