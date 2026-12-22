import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Bookmark, Milestone, NotebookPen, Sunrise } from 'lucide-react';
import {
  ACHIEVEMENTS_STORE,
  AboutSheet,
  AppChrome,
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
  Toast,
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
  useToast,
  type AppDatabase,
  type FloatingPosition,
  type TabDef,
  type ValidBackup,
} from '@hp/shared';
import { APP_ID, BASE_PATH, SITE } from './config/site';
import { HELP } from './config/help';
import { loadAddButton, saveAddButton } from './lib/addButton';
import { captureAt, restoreAt } from './lib/undo';
import { FOUNDING_ACHIEVEMENTS, achievementsFor, type FoundingAchievementEvent } from './lib/achievements';
import { sectionKey } from './lib/catalog';
import { loadLibrary, type Library, type Ref } from './lib/library';
import {
  BOOKMARKS_STORE,
  DATA_VERSION,
  DB_VERSION,
  EMPTY_DATA,
  FIELDS_STORE,
  HIGHLIGHTS_STORE,
  LIST_STORES,
  NOTES_STORE,
  dataFields,
  docProgress,
  highlightId,
  lastReadAfterMark,
  lastReadAfterOpen,
  sanitizeData,
  setDocRead,
  toggleKey,
  type AppData,
  type HighlightColor,
} from './lib/data';
import { BookmarksSheet } from './components/BookmarksSheet';
import { DailyPassage } from './components/DailyPassage';
import { NoteEditor, type NoteDraft } from './components/NoteEditor';
import { NotesTab } from './components/NotesTab';
import { ReadTab, type ReadView } from './components/ReadTab';
import { SearchSheet } from './components/SearchSheet';
import { TimelineTab } from './components/TimelineTab';

type TabKey = 'daily' | 'read' | 'timeline' | 'notes';

/** Where the reader was opened from, so its `←` arrow and Back return there, as in Sift. */
type ReaderOrigin = { kind: 'tab'; tab: TabKey } | { kind: 'bookmarks' };

const TABS: readonly TabDef<TabKey>[] = [
  { key: 'daily', label: 'Daily', icon: Sunrise },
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
  if (prev.read !== next.read || prev.lastRead !== next.lastRead) {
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
  const [achievements] = useState(() => createAchievements({ database, list: FOUNDING_ACHIEVEMENTS }));
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  useEffect(() => {
    void achievements.load();
  }, [achievements]);
  const award = useCallback(
    (event: FoundingAchievementEvent) => {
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
  // The Read tab's header search. Not saved.
  const [readQuery, setReadQuery] = useState('');
  // The Timeline tab's header search (Events and Founders). Not saved.
  const [timelineQuery, setTimelineQuery] = useState('');
  const [fabPosition, setFabPosition] = useState<FloatingPosition | null>(loadAddButton);
  const [acknowledged, setAcknowledged] = useState(() => hasAcknowledgedLegalNotice(APP_ID));
  const { toast, showToast, dismissToast } = useToast();
  const [day, setDay] = useState(() => localDayKey());
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const bookmarksButtonRef = useRef<HTMLSpanElement>(null);
  const isPhone = useMediaQuery('(max-width: 767px)');
  const { install, installed } = useInstallPrompt(SITE.fullName);

  useEffect(() => {
    void registerServiceWorker(BASE_PATH, { dev: import.meta.env.DEV });
  }, []);

  // The daily passage follows the local date; check again when the app comes back into view, and each minute.
  useEffect(() => {
    const check = () => setDay(localDayKey());
    document.addEventListener('visibilitychange', check);
    const timer = window.setInterval(check, 60_000);
    return () => {
      document.removeEventListener('visibilitychange', check);
      window.clearInterval(timer);
    };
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

  // ---------- The bundled text ----------
  const [library, setLibrary] = useState<Library | null>(null);
  const [failedTry, setFailedTry] = useState<number | null>(null);
  const [loadTry, setLoadTry] = useState(0);
  useEffect(() => {
    let live = true;
    loadLibrary(import.meta.env.BASE_URL)
      .then((l) => {
        if (live) setLibrary(l);
      })
      .catch(() => {
        if (live) setFailedTry(loadTry);
      });
    return () => {
      live = false;
    };
  }, [loadTry]);
  const loadFailed = failedTry === loadTry;
  const retryLoad = () => setLoadTry((n) => n + 1);

  // ---------- Read navigation ----------
  /** Opens a Read view. Sections opened directly in Read move "Continue reading"; jumps from elsewhere don't. */
  const openReadView = useCallback(
    (view: ReadView, via: 'read' | 'jump') => {
      setReadView(view);
      if (view.kind === 'section') {
        updateData((d) => {
          const lastRead = lastReadAfterOpen(d.lastRead, view, via);
          return lastRead === d.lastRead ? d : { ...d, lastRead };
        });
      }
    },
    [updateData]
  );

  const readerShowing = tab === 'read' && readView.kind === 'section';

  /** Sections opened in Read itself (contents, Continue reading, search results, previous/next) come back to the contents. */
  const showReadView = useCallback(
    (view: ReadView) => {
      if (view.kind === 'section' && readView.kind !== 'section') setReaderOrigin({ kind: 'tab', tab: 'read' });
      openReadView(view, 'read');
    },
    [openReadView, readView.kind]
  );

  /** Opens a reference in Read from another place (a jump), scrolled to its paragraph with a short pulse, remembering where from. */
  const openRefFrom = useCallback(
    (ref: Ref, from: ReaderOrigin) => {
      // A jump made while already reading keeps the reader's original starting point.
      if (!readerShowing) setReaderOrigin(from);
      setTab('read');
      openReadView({ kind: 'section', docId: ref.docId, sectionId: ref.sectionId, focus: ref.para, nonce: Date.now() }, 'jump');
    },
    [openReadView, readerShowing]
  );

  /** A jump from the current tab: Daily, Timeline (Events or Founders), or Notes. */
  const openRef = useCallback((ref: Ref) => openRefFrom(ref, { kind: 'tab', tab }), [openRefFrom, tab]);
  const openFromBookmarks = useCallback((ref: Ref) => openRefFrom(ref, { kind: 'bookmarks' }), [openRefFrom]);
  const openFromSearch = useCallback(
    (ref: Ref) => openRefFrom(ref, bookmarksOpen ? { kind: 'bookmarks' } : { kind: 'tab', tab }),
    [openRefFrom, bookmarksOpen, tab]
  );

  /** The reader's `←` arrow and Android Back: close the section and return to where it was opened from. */
  const leaveReader = useCallback(() => {
    setReadView({ kind: 'toc' });
    if (readerOrigin.kind === 'bookmarks') setBookmarksOpen(true);
    else setTab(readerOrigin.tab);
  }, [readerOrigin]);

  useBackToClose(readerShowing, leaveReader);

  const readSet = useMemo(() => new Set(data.read), [data.read]);

  const setSectionRead = (docId: string, sectionId: string, on: boolean) => {
    const next = toggleKey(dataRef.current.read, sectionKey(docId, sectionId), on);
    updateData((d) => ({ ...d, read: next, lastRead: lastReadAfterMark(d.lastRead, next, on, { docId, sectionId }) }));
    if (on) {
      const p = docProgress(new Set(next), docId);
      award({ type: 'section-read', docDone: p.done === p.total });
    }
  };

  const markDoc = (docId: string, on: boolean) => {
    updateData((d) => {
      const read = setDocRead(d.read, docId, on);
      return { ...d, read, lastRead: lastReadAfterMark(d.lastRead, read, on, { docId }) };
    });
    if (on) award({ type: 'section-read', docDone: true });
  };

  const toggleBookmark = (docId: string, sectionId: string, para: number | null) => {
    const existing = dataRef.current.bookmarks.find((b) => b.docId === docId && b.sectionId === sectionId && b.para === para);
    if (existing) {
      updateData((d) => ({ ...d, bookmarks: d.bookmarks.filter((b) => b.id !== existing.id) }));
      return;
    }
    updateData((d) => ({ ...d, bookmarks: [...d.bookmarks, { id: newId(), docId, sectionId, para, createdAt: new Date().toISOString() }] }));
    award({ type: 'bookmark' });
  };

  const setHighlight = (docId: string, sectionId: string, paras: number[], color: HighlightColor | null) => {
    const ids = new Set(paras.map((p) => highlightId(docId, sectionId, p)));
    updateData((d) => {
      const rest = d.highlights.filter((h) => !ids.has(h.id));
      return { ...d, highlights: color ? [...rest, ...paras.map((para) => ({ id: highlightId(docId, sectionId, para), docId, sectionId, para, color }))] : rest };
    });
    if (color) award({ type: 'highlight' });
  };

  /** Deletes a note, highlight, or bookmark, with an Undo toast that puts it back where it was. */
  const deleteNote = (id: string) => {
    const deleted = captureAt(dataRef.current.notes, id);
    updateData((d) => ({ ...d, notes: d.notes.filter((n) => n.id !== id) }));
    if (deleted) {
      showToast('Deleted note.', {
        action: { label: 'Undo', onAction: () => updateData((d) => ({ ...d, notes: restoreAt(d.notes, deleted.item, deleted.index) })) },
      });
    }
  };

  const deleteHighlight = (id: string) => {
    const deleted = captureAt(dataRef.current.highlights, id);
    updateData((d) => ({ ...d, highlights: d.highlights.filter((h) => h.id !== id) }));
    if (deleted) {
      showToast('Removed highlight.', {
        action: { label: 'Undo', onAction: () => updateData((d) => ({ ...d, highlights: restoreAt(d.highlights, deleted.item, deleted.index) })) },
      });
    }
  };

  const deleteBookmark = (id: string) => {
    const deleted = captureAt(dataRef.current.bookmarks, id);
    updateData((d) => ({ ...d, bookmarks: d.bookmarks.filter((b) => b.id !== id) }));
    if (deleted) {
      showToast('Removed bookmark.', {
        action: { label: 'Undo', onAction: () => updateData((d) => ({ ...d, bookmarks: restoreAt(d.bookmarks, deleted.item, deleted.index) })) },
      });
    }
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

  // Ctrl+Shift+F (Cmd+Shift+F on a Mac) opens search from anywhere.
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
        if (!next) return { ok: false as const, error: "File couldn't be read." };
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
  const currentDocId = readView.kind === 'section' ? readView.docId : null;

  return (
    <div className="app-shell">
      <AppChrome
        appName={SITE.name}
        byline={SITE.brandLine}
        iconSrc={import.meta.env.BASE_URL + 'favicon.svg'}
        onOpenMenu={() => setMenuOpen(true)}
        menuButtonRef={menuButtonRef}
        menuOpen={menuOpen}
        actions={
          <span ref={bookmarksButtonRef} className="header-action-slot">
            <HeaderIconButton
              icon={Bookmark}
              label={bookmarkCount > 0 ? 'Bookmarks, ' + bookmarkCount : 'Bookmarks'}
              badge={bookmarkCount}
              onClick={() => setBookmarksOpen(true)}
            />
          </span>
        }
        headerBelowHidden={
          !(
            (tab === 'read' && readView.kind !== 'section') ||
            tab === 'timeline' ||
            (tab === 'notes' && (data.notes.length > 0 || data.highlights.length > 0))
          )
        }
        headerBelow={
          <>
            {/* One header-below right after the header for Read, Timeline, and Notes, so the header's bottom divider is hidden whenever the search bar shows. */}
            {/* Read tab search: the shared header search bar. Hidden while a section is open. */}
            {tab === 'read' && readView.kind !== 'section' && (
              <HeaderSearch
                tabKey="read"
                mode="local"
                placeholder={'Words or Federalist 51'}
                label="Search the library"
                value={readQuery}
                onValueChange={setReadQuery}
              />
            )}
            {/* Timeline search: the shared header search bar, like Read and Notes. */}
            {tab === 'timeline' && (
              <HeaderSearch tabKey="timeline" mode="local" placeholder="Name, state, or event" label="Filter the timeline" value={timelineQuery} onValueChange={setTimelineQuery} />
            )}
            {/* Notes search sits in the header like the other apps' list tabs. Hidden while there are no notes or highlights. */}
            {tab === 'notes' && (data.notes.length > 0 || data.highlights.length > 0) && (
              <HeaderSearch tabKey="notes" mode="local" placeholder="Search notes" value={notesQuery} onValueChange={setNotesQuery} />
            )}
          </>
        }
        tabs={TABS}
        activeTab={tab}
        onTabChange={setTab}
        swipe={isPhone}
      />

      <main className="app-main">
        {tab === 'daily' && (
          <DailyPassage
            day={day}
            library={library}
            failed={loadFailed}
            onRetry={retryLoad}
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
            library={library}
            failed={loadFailed}
            read={readSet}
            lastRead={data.lastRead}
            bookmarks={data.bookmarks}
            highlights={data.highlights}
            notes={data.notes}
            setView={showReadView}
            setSectionRead={setSectionRead}
            setDocRead={markDoc}
            toggleBookmark={toggleBookmark}
            setHighlight={setHighlight}
            addNote={(ref) => setNoteDraft({ note: null, ref })}
            openSearch={() => setSearchOpen(true)}
            retry={retryLoad}
            searchQuery={readQuery}
            onSearchQueryChange={setReadQuery}
            onSearched={onSearched}
            onBack={leaveReader}
          />
        )}
        {tab === 'timeline' && (
          <TimelineTab query={timelineQuery} onOpen={openRef} onViewEvent={() => award({ type: 'timeline-event' })} onViewFounder={() => award({ type: 'founder' })} />
        )}
        {tab === 'notes' && (
          <NotesTab
            library={library}
            notes={data.notes}
            highlights={data.highlights}
            query={notesQuery}
            onOpen={openRef}
            onEdit={(note) => setNoteDraft({ note, ref: note.ref })}
            onDeleteNote={deleteNote}
            onDeleteHighlight={deleteHighlight}
          />
        )}
      </main>

      {tab === 'notes' && (
        <FloatingAddButton label="Add note" position={fabPosition} onPositionChange={handleFabMove} onPress={() => setNoteDraft({ note: null, ref: null })} />
      )}

      <SearchSheet open={searchOpen} onClose={() => setSearchOpen(false)} library={library} currentDocId={currentDocId} onOpen={openFromSearch} onSearched={onSearched} />
      <BookmarksSheet
        open={bookmarksOpen}
        onClose={() => setBookmarksOpen(false)}
        bookmarks={data.bookmarks}
        library={library}
        onOpen={openFromBookmarks}
        onDelete={deleteBookmark}
        restoreFocusRef={bookmarksButtonRef}
      />
      <NoteEditor
        draft={noteDraft}
        library={library}
        onClose={() => setNoteDraft(null)}
        onSave={saveNote}
        onDelete={deleteNote}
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
        builtWith={SITE.builtWith}
        credits={[...SITE.credits]}
        creditsNote={SITE.creditsNote}
        restoreFocusRef={menuButtonRef}
      />
      <AchievementToast achievements={achievements} />
      <AchievementsScreen achievements={achievements} open={achievementsOpen} onClose={() => setAchievementsOpen(false)} restoreFocusRef={menuButtonRef} />

      <Toast toast={toast} onDismiss={dismissToast} />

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
