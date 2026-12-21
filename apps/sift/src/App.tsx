import { useCallback, useEffect, useMemo, useRef, useState, useId } from 'react';
import { BookOpen, Bookmark, Languages, Menu, Milestone, NotebookPen, Wheat } from 'lucide-react';
import {
  ACHIEVEMENTS_STORE,
  AboutSheet,
  AchievementToast,
  AchievementsMenuEntry,
  AchievementsScreen,
  FloatingAddButton,
  HeaderIconButton,
  HeaderSearch,
  HelpSheet,
  LegalNotice,
  SaveFailureBanner,
  SideMenu,
  StartupScreen,
  TabBar,
  useBackToClose,
  acknowledgeLegalNotice,
  createAchievements,
  createResetPlan,
  discussionsCategoryUrl,
  hasAcknowledgedLegalNotice,
  localDayKey,
  newId,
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
import { SIFT_ACHIEVEMENTS, achievementsFor, type SiftAchievementEvent } from './lib/achievements';
import { TRANSLATIONS, loadBible, type BibleText, type Ref } from './lib/bible';
import { chapterKey } from './lib/books';
import {
  BOOKMARKS_STORE,
  DATA_VERSION,
  DB_VERSION,
  EMPTY_DATA,
  FIELDS_STORE,
  HIGHLIGHTS_STORE,
  LIST_STORES,
  NOTES_STORE,
  bookProgress,
  dataFields,
  highlightId,
  lastReadAfterMark,
  lastReadAfterOpen,
  sanitizeData,
  setBookRead,
  toggleKey,
  type AppData,
  type HighlightColor,
} from './lib/data';
import { BookmarksSheet } from './components/BookmarksSheet';
import { DailyBread } from './components/DailyBread';
import { NoteEditor, type NoteDraft } from './components/NoteEditor';
import { NotesTab } from './components/NotesTab';
import { ReadTab, type ReadView } from './components/ReadTab';
import { SearchSheet } from './components/SearchSheet';
import { TimelineTab } from './components/TimelineTab';

type TabKey = 'daily' | 'read' | 'timeline' | 'notes';

/** Where the reader was opened from, so its `←` arrow and Back return there (#404). */
type ReaderOrigin = { kind: 'tab'; tab: TabKey } | { kind: 'bookmarks' };

const TABS: readonly TabDef<TabKey>[] = [
  { key: 'daily', label: 'Daily Bread', icon: Wheat },
  { key: 'read', label: 'Read', icon: BookOpen },
  { key: 'timeline', label: 'Timeline', icon: Milestone },
  { key: 'notes', label: 'Notes', icon: NotebookPen },
];

const RESET_PLAN = createResetPlan({ appId: APP_ID, basePath: BASE_PATH });

interface Loaded {
  database: AppDatabase;
  data: AppData;
}

async function load(): Promise<Loaded> {
  const database = await openAppDatabase({ appId: APP_ID, stores: [FIELDS_STORE, ...LIST_STORES, ACHIEVEMENTS_STORE], version: DB_VERSION });
  return { database, data: await loadData(database) };
}

async function loadData(database: AppDatabase): Promise<AppData> {
  const [fields, bookmarks, highlights, notes] = await Promise.all([
    database.loadFields(FIELDS_STORE),
    database.loadList(BOOKMARKS_STORE),
    database.loadList(HIGHLIGHTS_STORE),
    database.loadList(NOTES_STORE),
  ]);
  return sanitizeData({ ...fields, bookmarks, highlights, notes }) ?? EMPTY_DATA;
}

/** Writes only the parts that changed: the field store, then each list store. */
function saveData(database: AppDatabase, prev: AppData, next: AppData) {
  if (prev.translation !== next.translation || prev.read !== next.read || prev.lastRead !== next.lastRead) {
    void database.saveFields(FIELDS_STORE, dataFields(next));
  }
  if (prev.bookmarks !== next.bookmarks) void database.saveList(BOOKMARKS_STORE, next.bookmarks, (b) => b.id);
  if (prev.highlights !== next.highlights) void database.saveList(HIGHLIGHTS_STORE, next.highlights, (h) => h.id);
  if (prev.notes !== next.notes) void database.saveList(NOTES_STORE, next.notes, (n) => n.id);
}

export default function App() {
  const startup = useStartupLoad(load);
  if (startup.status === 'ready') return <MainApp database={startup.value.database} initialData={startup.value.data} />;
  return <StartupScreen appName={SITE.name} failure={startup.status === 'failed' ? { unavailable: startup.unavailable } : undefined} />;
}

function MainApp({ database, initialData }: { database: AppDatabase; initialData: AppData }) {
  // Local achievements. Created once; saved records load at start, and nothing is awarded on load.
  const [achievements] = useState(() => createAchievements({ database, list: SIFT_ACHIEVEMENTS }));
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  useEffect(() => {
    void achievements.load();
  }, [achievements]);
  const award = useCallback(
    (event: SiftAchievementEvent) => {
      for (const id of achievementsFor(event)) achievements.earn(id);
    },
    [achievements]
  );

  const [tab, setTab] = useState<TabKey>('daily');
  const [data, setData] = useState<AppData>(initialData);
  const dataRef = useRef(initialData);
  const [menuOpen, setMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [bookmarksOpen, setBookmarksOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState<NoteDraft | null>(null);
  const [notesQuery, setNotesQuery] = useState('');
  const [readView, setReadView] = useState<ReadView>({ kind: 'toc' });
  const [readerOrigin, setReaderOrigin] = useState<ReaderOrigin>({ kind: 'tab', tab: 'read' });
  // The Read tab's header search (#404). Not saved.
  const [readQuery, setReadQuery] = useState('');
  // The Timeline tab's header search (Events and Lineage). Not saved.
  const [timelineQuery, setTimelineQuery] = useState('');
  const [fabPosition, setFabPosition] = useState<FloatingPosition | null>(loadAddButton);
  const [acknowledged, setAcknowledged] = useState(() => hasAcknowledgedLegalNotice(APP_ID));
  const [toast, setToast] = useState<string | null>(null);
  const [day, setDay] = useState(() => localDayKey());
  const toastTimer = useRef<number | undefined>(undefined);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const bookmarksButtonRef = useRef<HTMLSpanElement>(null);
  const translationLabelId = useId();
  const isPhone = useMediaQuery('(max-width: 767px)');
  const { install, installed } = useInstallPrompt(SITE.fullName);

  useEffect(() => {
    void registerServiceWorker(BASE_PATH, { dev: import.meta.env.DEV });
  }, []);

  // Daily Bread follows the local date; check again when the app comes back into view, and each minute.
  useEffect(() => {
    const check = () => setDay(localDayKey());
    document.addEventListener('visibilitychange', check);
    const timer = window.setInterval(check, 60_000);
    return () => {
      document.removeEventListener('visibilitychange', check);
      window.clearInterval(timer);
    };
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const updateData = useCallback(
    (change: (current: AppData) => AppData) => {
      const prev = dataRef.current;
      const next = change(prev);
      if (next === prev) return;
      dataRef.current = next;
      setData(next);
      saveData(database, prev, next);
    },
    [database]
  );

  // Another tab saved: show its changes here, so this tab doesn't save over them (#152).
  useEffect(
    () =>
      database.onChangedElsewhere((stores) => {
        if ([FIELDS_STORE, ...LIST_STORES].some((s) => stores.has(s))) {
          void loadData(database).then((next) => {
            dataRef.current = next;
            setData(next);
          });
        }
      }),
    [database]
  );

  // ---------- Bible text: only the chosen translation is loaded ----------
  // The previous translation stays on screen until the new one has loaded.
  const [bible, setBible] = useState<BibleText | null>(null);
  const [failedLoad, setFailedLoad] = useState<string | null>(null);
  const [loadTry, setLoadTry] = useState(0);
  useEffect(() => {
    let live = true;
    const attempt = data.translation + ':' + loadTry;
    loadBible(data.translation, import.meta.env.BASE_URL)
      .then((b) => {
        if (live) setBible(b);
      })
      .catch(() => {
        if (live) setFailedLoad(attempt);
      });
    return () => {
      live = false;
    };
  }, [data.translation, loadTry]);
  const bibleFailed = failedLoad === data.translation + ':' + loadTry;
  const retryBible = () => setLoadTry((n) => n + 1);
  const translationLabel = TRANSLATIONS.find((t) => t.id === (bible?.id ?? data.translation))?.label ?? '';

  // ---------- Read navigation ----------
  /** Opens a Read view. Chapters opened directly in Read move "Continue reading"; jumps from elsewhere don't. */
  const openReadView = useCallback(
    (view: ReadView, via: 'read' | 'jump') => {
      setReadView(view);
      if (view.kind === 'chapter') {
        updateData((d) => {
          const lastRead = lastReadAfterOpen(d.lastRead, view, via);
          return lastRead === d.lastRead ? d : { ...d, lastRead };
        });
      }
    },
    [updateData]
  );

  const readerShowing = tab === 'read' && readView.kind === 'chapter';

  /** Chapters opened in Read itself (contents, Continue reading, its search results, previous/next) come back to the Read contents. */
  const showReadView = useCallback(
    (view: ReadView) => {
      if (view.kind === 'chapter' && readView.kind !== 'chapter') setReaderOrigin({ kind: 'tab', tab: 'read' });
      openReadView(view, 'read');
    },
    [openReadView, readView.kind]
  );

  /** Opens a reference in Read from another place (a jump), scrolled to its verse with a short pulse, remembering where from. */
  const openRefFrom = useCallback(
    (ref: Ref, from: ReaderOrigin) => {
      // A jump made while already reading keeps the reader's original starting point.
      if (!readerShowing) setReaderOrigin(from);
      setTab('read');
      openReadView({ kind: 'chapter', bookId: ref.bookId, chapter: ref.chapter, focus: ref.verse, nonce: Date.now() }, 'jump');
    },
    [openReadView, readerShowing]
  );

  /** A jump from the current tab: Daily Bread, Timeline (Events or People), or Notes. */
  const openRef = useCallback((ref: Ref) => openRefFrom(ref, { kind: 'tab', tab }), [openRefFrom, tab]);
  const openFromBookmarks = useCallback((ref: Ref) => openRefFrom(ref, { kind: 'bookmarks' }), [openRefFrom]);
  const openFromSearch = useCallback(
    (ref: Ref) => openRefFrom(ref, bookmarksOpen ? { kind: 'bookmarks' } : { kind: 'tab', tab }),
    [openRefFrom, bookmarksOpen, tab]
  );

  /** The reader's `←` arrow and Android Back: close the chapter and return to where it was opened from (#404). */
  const leaveReader = useCallback(() => {
    setReadView({ kind: 'toc' });
    if (readerOrigin.kind === 'bookmarks') setBookmarksOpen(true);
    else setTab(readerOrigin.tab);
  }, [readerOrigin]);

  useBackToClose(readerShowing, leaveReader);

  const readSet = useMemo(() => new Set(data.read), [data.read]);

  const setChapterRead = (bookId: string, chapter: number, on: boolean) => {
    const next = toggleKey(dataRef.current.read, chapterKey(bookId, chapter), on);
    updateData((d) => ({ ...d, read: next, lastRead: lastReadAfterMark(d.lastRead, next, on, { bookId, chapter }) }));
    if (on) {
      const p = bookProgress(new Set(next), bookId);
      award({ type: 'chapter-read', bookDone: p.done === p.total });
    }
  };

  const markBook = (bookId: string, on: boolean) => {
    updateData((d) => {
      const read = setBookRead(d.read, bookId, on);
      return { ...d, read, lastRead: lastReadAfterMark(d.lastRead, read, on, { bookId }) };
    });
    if (on) award({ type: 'chapter-read', bookDone: true });
  };

  const toggleBookmark = (bookId: string, chapter: number, verse: number | null) => {
    const existing = dataRef.current.bookmarks.find((b) => b.bookId === bookId && b.chapter === chapter && b.verse === verse);
    if (existing) {
      updateData((d) => ({ ...d, bookmarks: d.bookmarks.filter((b) => b.id !== existing.id) }));
      return;
    }
    updateData((d) => ({ ...d, bookmarks: [...d.bookmarks, { id: newId(), bookId, chapter, verse, createdAt: new Date().toISOString() }] }));
    award({ type: 'bookmark' });
  };

  const setHighlight = (bookId: string, chapter: number, verses: number[], color: HighlightColor | null) => {
    const ids = new Set(verses.map((v) => highlightId(bookId, chapter, v)));
    updateData((d) => {
      const rest = d.highlights.filter((h) => !ids.has(h.id));
      return { ...d, highlights: color ? [...rest, ...verses.map((verse) => ({ id: highlightId(bookId, chapter, verse), bookId, chapter, verse, color }))] : rest };
    });
    if (color) award({ type: 'highlight' });
  };

  const saveNote = (draft: NoteDraft, text: string, ref: Ref | null) => {
    const now = new Date().toISOString();
    if (draft.note) {
      const id = draft.note.id;
      updateData((d) => ({ ...d, notes: d.notes.map((n) => (n.id === id ? { ...n, text, ref, updatedAt: now } : n)) }));
    } else {
      updateData((d) => ({ ...d, notes: [...d.notes, { id: newId(), ref, text, createdAt: now, updatedAt: now }] }));
      award({ type: 'note' });
    }
    setNoteDraft(null);
  };

  const onSearched = useCallback((query: string) => award({ type: 'search', query }), [award]);

  // Ctrl+Shift+F (Cmd+Shift+F on a Mac) opens Bible search from anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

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
          return { ok: false as const, error: 'This backup is from a newer ' + SITE.name + '. Update the app and try again.' };
        }
        const next = sanitizeData(backup.data);
        if (!next) return { ok: false as const, error: 'That backup has no usable ' + SITE.name + ' data.' };
        return {
          ok: true as const,
          pending: {
            summary: 'This replaces your ' + SITE.name + ' data on this device with the backup' + (backup.exportedAt ? ' from ' + backup.exportedAt : '') + '.',
            apply: () => updateData(() => next),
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

  const bookmarkCount = data.bookmarks.length;
  const currentBookId = readView.kind === 'chapter' ? readView.bookId : null;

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
                <img className="app-mark" src={import.meta.env.BASE_URL + 'favicon.svg'} alt="" width="28" height="28" />
                <div className="brand-text">
                  <h1 className="brand-title">{SITE.name}</h1>
                  <span className="brand-byline">{SITE.brandLine}</span>
                </div>
              </div>
            </div>
            <div className="header-actions">
              <span ref={bookmarksButtonRef} className="header-action-slot">
                <HeaderIconButton
                  icon={Bookmark}
                  label={bookmarkCount > 0 ? 'Bookmarks, ' + bookmarkCount : 'Bookmarks'}
                  badge={bookmarkCount}
                  onClick={() => setBookmarksOpen(true)}
                />
              </span>
            </div>
          </div>
        </header>
        {/* One header-below right after the header for Read, Timeline, and Notes, so the header's bottom divider is hidden whenever the search bar shows. */}
        <div
          className="header-below"
          hidden={
            !(
              (tab === 'read' && readView.kind !== 'chapter') ||
              tab === 'timeline' ||
              (tab === 'notes' && (data.notes.length > 0 || data.highlights.length > 0))
            )
          }
        >
          {/* Read tab search: the shared header search bar (#404). Hidden while a chapter is open. */}
          {tab === 'read' && readView.kind !== 'chapter' && (
            <HeaderSearch
              tabKey="read"
              mode="local"
              placeholder={'Words, "a phrase", or John 3:16'}
              label="Search the Bible"
              value={readQuery}
              onValueChange={setReadQuery}
            />
          )}
          {/* Timeline search: the shared header search bar, like Read and Notes. */}
          {tab === 'timeline' && (
            <HeaderSearch tabKey="timeline" mode="local" placeholder="Person or book" label="Filter by person or book" value={timelineQuery} onValueChange={setTimelineQuery} />
          )}
          {/* Notes search sits in the header like the other apps' list tabs. Hidden while there are no notes or highlights. */}
          {tab === 'notes' && (data.notes.length > 0 || data.highlights.length > 0) && (
            <HeaderSearch tabKey="notes" mode="local" placeholder="Search notes" value={notesQuery} onValueChange={setNotesQuery} />
          )}
        </div>
        <TabBar tabs={TABS} active={tab} onChange={setTab} swipe={isPhone} />
      </div>

      <main className="app-main">
        {tab === 'daily' && (
          <DailyBread
            day={day}
            bible={bible}
            failed={bibleFailed}
            onRetry={retryBible}
            translationLabel={translationLabel}
            onOpen={openRef}
            onOpenDaily={(ref) => {
              award({ type: 'daily-open' });
              openRef(ref);
            }}
          />
        )}
        {tab === 'read' && (
          <ReadTab
            view={readView}
            bible={bible}
            failed={bibleFailed}
            read={readSet}
            lastRead={data.lastRead}
            bookmarks={data.bookmarks}
            highlights={data.highlights}
            notes={data.notes}
            setView={showReadView}
            setChapterRead={setChapterRead}
            setBookRead={markBook}
            toggleBookmark={toggleBookmark}
            setHighlight={setHighlight}
            addNote={(ref) => setNoteDraft({ note: null, ref })}
            openSearch={() => setSearchOpen(true)}
            retry={retryBible}
            searchQuery={readQuery}
            onSearchQueryChange={setReadQuery}
            onSearched={onSearched}
            onBack={leaveReader}
          />
        )}
        {tab === 'timeline' && (
          <TimelineTab query={timelineQuery} onOpen={openRef} onViewEvent={() => award({ type: 'timeline-event' })} onViewFigure={() => award({ type: 'lineage-figure' })} />
        )}
        {tab === 'notes' && (
          <NotesTab
            bible={bible}
            notes={data.notes}
            highlights={data.highlights}
            query={notesQuery}
            onOpen={openRef}
            onEdit={(note) => setNoteDraft({ note, ref: note.ref })}
            onDeleteNote={(id) => updateData((d) => ({ ...d, notes: d.notes.filter((n) => n.id !== id) }))}
            onDeleteHighlight={(id) => updateData((d) => ({ ...d, highlights: d.highlights.filter((h) => h.id !== id) }))}
          />
        )}
      </main>

      {tab === 'notes' && (
        <FloatingAddButton label="Add note" position={fabPosition} onPositionChange={handleFabMove} onPress={() => setNoteDraft({ note: null, ref: null })} />
      )}

      <SearchSheet open={searchOpen} onClose={() => setSearchOpen(false)} bible={bible} currentBookId={currentBookId} onOpen={openFromSearch} onSearched={onSearched} />
      <BookmarksSheet
        open={bookmarksOpen}
        onClose={() => setBookmarksOpen(false)}
        bookmarks={data.bookmarks}
        bible={bible}
        onOpen={openFromBookmarks}
        onDelete={(id) => updateData((d) => ({ ...d, bookmarks: d.bookmarks.filter((b) => b.id !== id) }))}
        restoreFocusRef={bookmarksButtonRef}
      />
      <NoteEditor
        draft={noteDraft}
        bible={bible}
        onClose={() => setNoteDraft(null)}
        onSave={saveNote}
        onDelete={(id) => updateData((d) => ({ ...d, notes: d.notes.filter((n) => n.id !== id) }))}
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
            <AchievementsMenuEntry
              achievements={achievements}
              onOpen={() => {
                setMenuOpen(false);
                setAchievementsOpen(true);
              }}
            />
            <div className="drawer-item menu-setting translation-setting">
              <Languages size={17} aria-hidden="true" />
              <span id={translationLabelId} className="menu-setting-label">
                Translation
              </span>
              <span className="segmented segmented-small" role="group" aria-labelledby={translationLabelId}>
                {TRANSLATIONS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={'segmented-btn' + (data.translation === t.id ? ' active' : '')}
                    aria-pressed={data.translation === t.id}
                    aria-label={t.name}
                    title={t.name}
                    onClick={() => updateData((d) => (d.translation === t.id ? d : { ...d, translation: t.id }))}
                  >
                    {t.label}
                  </button>
                ))}
              </span>
            </div>
          </>
        }
        onInstall={() => void handleInstall()}
        installed={installed}
        resetDescription={'This erases your ' + SITE.name + ' data on this device, then reloads.'}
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
        builtWith={SITE.builtWith}
        credits={[...SITE.credits]}
        creditsNote={SITE.creditsNote}
        restoreFocusRef={menuButtonRef}
      />
      <AchievementToast achievements={achievements} />
      <AchievementsScreen achievements={achievements} open={achievementsOpen} onClose={() => setAchievementsOpen(false)} restoreFocusRef={menuButtonRef} />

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
