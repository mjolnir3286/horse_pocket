import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Menu, Mic, NotebookPen } from 'lucide-react';
import {
  ACHIEVEMENTS_STORE,
  AboutSheet,
  AchievementToast,
  AchievementsMenuEntry,
  AchievementsScreen,
  FloatingAddButton,
  HeaderSearch,
  HelpSheet,
  discussionsCategoryUrl,
  LegalNotice,
  ModalSheet,
  SaveFailureBanner,
  SideMenu,
  StartupScreen,
  TabBar,
  acknowledgeLegalNotice,
  createAchievements,
  createResetPlan,
  newId,
  hasAcknowledgedLegalNotice,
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
import {
  DATA_VERSION,
  DB_VERSION,
  NOTES_STORE,
  TAGS_STORE,
  deleteTag,
  noteTitle,
  sanitizeData,
  type AppData,
  type Note,
  type Tag,
} from './lib/data';
import { appendText } from './lib/transcript';
import { deleteModelStore } from './lib/modelPack';
import { checkVoiceSupport, type VoiceSupport } from './speech/engine';
import { NotesView } from './components/NotesView';
import { DEFAULT_QUERY, type NotesQuery } from './lib/notesQuery';
import { NoteForm, type NoteDraft } from './components/NoteForm';
import { NoteView } from './components/NoteView';
import { toggleChecklistLine } from './lib/markdown';
import { TagsSheet } from './components/TagsSheet';
import { VoiceView, type VoiceControl } from './components/VoiceView';
import { BLEAT_ACHIEVEMENTS, achievementsFor, addedTagCount, type BleatAchievementEvent, type VoiceSource } from './lib/achievements';

type TabKey = 'notes' | 'voice';

const TABS: readonly TabDef<TabKey>[] = [
  { key: 'notes', label: 'Notes', icon: NotebookPen },
  { key: 'voice', label: 'Voice', icon: Mic },
];

// Reset also deletes the downloaded speech model (bleat_model).
const RESET_PLAN = createResetPlan({ appId: APP_ID, basePath: BASE_PATH, extra: deleteModelStore });

interface Loaded {
  database: AppDatabase;
  data: AppData;
}

async function load(): Promise<Loaded> {
  // Version 2 adds the shared achievements store (#327), so existing databases get it created.
  const database = await openAppDatabase({ appId: APP_ID, stores: [NOTES_STORE, TAGS_STORE, ACHIEVEMENTS_STORE], version: DB_VERSION });
  return { database, data: await loadData(database) };
}

async function loadData(database: AppDatabase): Promise<AppData> {
  const [notes, tags] = await Promise.all([database.loadCollection<Note>(NOTES_STORE), database.loadCollection<Tag>(TAGS_STORE)]);
  return sanitizeData({ notes, tags }) ?? { notes: [], tags: [] };
}

export default function App() {
  const startup = useStartupLoad(load);
  if (startup.status === 'ready') return <MainApp database={startup.value.database} initialData={startup.value.data} />;
  return <StartupScreen appName={SITE.name} failure={startup.status === 'failed' ? { unavailable: startup.unavailable } : undefined} />;
}

interface FormState {
  note: Note | null;
  initial?: NoteDraft;
}

/** The note that voice fills: an existing note, or a new one made when the first text comes through. */
interface VoiceTarget {
  id: string;
  /** Title and tags for a new note, from the note form. */
  draft: NoteDraft | null;
  gotText: boolean;
  /** Where the text comes from, for achievements (#327). Set when the work begins. */
  source?: VoiceSource;
  /** The note was already saved before this dictation started (Keep Talking, #327). */
  existed?: boolean;
}

const isEmpty = (d: NoteDraft) => !d.title.trim() && !d.text.trim() && d.tags.length === 0;

function MainApp({ database, initialData }: { database: AppDatabase; initialData: AppData }) {
  // Local achievements (#327). Created once; saved records load at start, and nothing is awarded on load.
  const [achievements] = useState(() => createAchievements({ database, list: BLEAT_ACHIEVEMENTS }));
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  useEffect(() => {
    void achievements.load();
  }, [achievements]);
  const award = useCallback(
    (event: BleatAchievementEvent) => {
      for (const id of achievementsFor(event)) achievements.earn(id);
    },
    [achievements]
  );
  const [tab, setTab] = useState<TabKey>('notes');
  const [data, setData] = useState<AppData>(initialData);
  const dataRef = useRef(data);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState<NotesQuery>(DEFAULT_QUERY);
  const [form, setForm] = useState<FormState | null>(null);
  /** The note open for reading (#336). Tapping a note reads it; Edit opens the form. */
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [tagsOpen, setTagsOpen] = useState(false);
  const [support, setSupport] = useState<VoiceSupport>('checking');
  const [voiceTarget, setVoiceTarget] = useState<VoiceTarget | null>(null);
  const voiceRef = useRef<VoiceTarget | null>(null);
  const voiceControl = useRef<VoiceControl>(null);
  const voiceShown = useRef(tab === 'voice');
  useEffect(() => {
    voiceShown.current = tab === 'voice';
  }, [tab]);
  const [discardAsk, setDiscardAsk] = useState<VoiceTarget | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [fabPosition, setFabPosition] = useState<FloatingPosition | null>(loadAddButton);
  const [helpOpen, setHelpOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [acknowledged, setAcknowledged] = useState(() => hasAcknowledgedLegalNotice(APP_ID));
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const formTriggerRef = useRef<HTMLElement | null>(null);
  const editTagsRef = useRef<HTMLButtonElement>(null);
  const isPhone = useMediaQuery('(max-width: 767px)');
  const { install, installed } = useInstallPrompt(SITE.fullName);

  useEffect(() => {
    void registerServiceWorker(BASE_PATH, { dev: import.meta.env.DEV });
    void checkVoiceSupport().then(setSupport);
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  /** Shows and saves new data. Each note and tag is its own record, so only what changed is written. */
  const updateData = useCallback(
    (update: (d: AppData) => AppData) => {
      const next = update(dataRef.current);
      dataRef.current = next;
      setData(next);
      void database.saveCollection(NOTES_STORE, next.notes, (n) => n.id);
      void database.saveCollection(TAGS_STORE, next.tags, (t) => t.id);
    },
    [database]
  );

  // Another tab saved: show its changes here, so this tab doesn't save over them (#152).
  useEffect(
    () =>
      database.onChangedElsewhere(() => {
        void loadData(database).then((d) => {
          dataRef.current = d;
          setData(d);
        });
      }),
    [database]
  );

  const addTags = (d: AppData, newTags: Tag[]): Tag[] => [...d.tags, ...newTags.filter((t) => !d.tags.some((x) => x.id === t.id))];

  /** Saves the form into a note (new or existing). Returns the note's id. */
  const saveDraft = (note: Note | null, draft: NoteDraft, newTags: Tag[], id = newId()): string => {
    const now = new Date().toISOString();
    const noteId = note?.id ?? id;
    award({ type: 'note-tags', added: addedTagCount(dataRef.current.notes.find((n) => n.id === noteId)?.tags ?? [], draft.tags) });
    updateData((d) => {
      const tags = addTags(d, newTags);
      const existing = d.notes.find((n) => n.id === noteId);
      const notes = existing
        ? d.notes.map((n) => (n.id === noteId ? { ...n, title: draft.title.trim(), text: draft.text, tags: draft.tags, updatedAt: now } : n))
        : [...d.notes, { id: noteId, title: draft.title.trim(), text: draft.text, tags: draft.tags, createdAt: now, updatedAt: now }];
      return { tags, notes };
    });
    return noteId;
  };

  const handleSave = (draft: NoteDraft, newTags: Tag[], dictated: boolean) => {
    if (!form) return;
    // Dictation in the form (#329) counts like dictation on the Voice tab, once the note is saved.
    if (dictated && draft.text.trim() !== '') {
      award({ type: 'voice-text', source: 'mic', intoExisting: form.note !== null });
    }
    if (form.note || !isEmpty(draft)) {
      saveDraft(form.note, draft, newTags);
      if (!form.note) award({ type: 'note-saved' });
    }
    setForm(null);
    // The note keeps its text; only the Voice tab's copy on screen is cleared.
    setVoiceTarget(null);
  };

  const closeForm = () => {
    setForm(null);
    setVoiceTarget(null);
  };

  const viewing = viewingId ? (data.notes.find((n) => n.id === viewingId) ?? null) : null;

  /** A saved note is open for reading or editing, or the note form is open. */
  const noteScreenOpen = viewingId !== null || form !== null;
  /** Set when Back closed the note, so its history entry isn't removed a second time. */
  const closedByBack = useRef(false);
  /** False until the history check has run once, to spot a reload while a note was open. */
  const historyChecked = useRef(false);

  // Lock the Notes tab behind an open note screen, keeping its scroll position for when the note closes.
  useEffect(() => {
    if (!noteScreenOpen) return;
    const y = window.scrollY;
    const { style } = document.body;
    const prev = { position: style.position, top: style.top, left: style.left, right: style.right, width: style.width };
    style.position = 'fixed';
    style.top = `${-y}px`;
    style.left = '0';
    style.right = '0';
    style.width = '100%';
    return () => {
      Object.assign(style, prev);
      window.scrollTo(0, y);
    };
  }, [noteScreenOpen]);

  // Android Back (and browser Back) closes an open note screen instead of leaving Bleat.
  // One history entry covers the note view and the edit form together.
  useEffect(() => {
    const onPop = (event: PopStateEvent) => {
      if ((event.state as { bleatNote?: boolean } | null)?.bleatNote) return;
      closedByBack.current = true;
      setForm(null);
      setViewingId(null);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    const onEntry = (window.history.state as { bleatNote?: boolean } | null)?.bleatNote === true;
    const firstCheck = !historyChecked.current;
    historyChecked.current = true;
    if (noteScreenOpen) {
      closedByBack.current = false;
      if (!onEntry) window.history.pushState({ bleatNote: true }, '');
    } else if (onEntry) {
      if (closedByBack.current) {
        closedByBack.current = false;
      } else if (firstCheck) {
        // Reloaded while a note was open: keep this entry, but clear its marker.
        window.history.replaceState(null, '');
      } else {
        // Closed with Close, Cancel, Save, or Delete: drop the entry Back would otherwise use.
        window.history.back();
      }
    }
  }, [noteScreenOpen]);

  /** A checklist box tapped while reading a note (#336): flips that line and saves the note. */
  const handleToggleCheck = (note: Note, line: number) => {
    const text = toggleChecklistLine(note.text, line);
    if (text === note.text) return;
    const now = new Date().toISOString();
    updateData((d) => ({ ...d, notes: d.notes.map((n) => (n.id === note.id ? { ...n, text, updatedAt: now } : n)) }));
  };

  const handleDelete = (note: Note) => {
    setViewingId(null);
    updateData((d) => ({ ...d, notes: d.notes.filter((n) => n.id !== note.id) }));
    closeForm();
    showToast(`Deleted “${noteTitle(note).slice(0, 40)}”.`);
  };

  // ---- Voice ----

  const handleVoiceBegin = (source: VoiceSource) => {
    if (!voiceRef.current) {
      const target: VoiceTarget = { id: newId(), draft: null, gotText: false };
      voiceRef.current = target;
      setVoiceTarget(target);
    }
    voiceRef.current.source = source;
  };

  /** Each chunk is saved as soon as it's transcribed, so a closed tab keeps what's done. */
  const handleVoiceText = (text: string) => {
    const target = voiceRef.current;
    if (!target) return;
    target.gotText = true;
    if (text.trim() !== '' && target.source) {
      award({ type: 'voice-text', source: target.source, intoExisting: target.existed === true });
    }
    const draftTags = target.draft?.tags.length ?? 0;
    if (draftTags > 0 && !dataRef.current.notes.some((n) => n.id === target.id)) award({ type: 'note-tags', added: draftTags });
    const now = new Date().toISOString();
    updateData((d) => {
      const existing = d.notes.find((n) => n.id === target.id);
      if (existing) return { ...d, notes: d.notes.map((n) => (n.id === target.id ? { ...n, text: appendText(n.text, text), updatedAt: now } : n)) };
      const draft = target.draft;
      return {
        ...d,
        notes: [...d.notes, { id: target.id, title: draft?.title.trim() ?? '', text: appendText(draft?.text ?? '', text), tags: draft?.tags ?? [], createdAt: now, updatedAt: now }],
      };
    });
  };

  const handleVoiceFinished = () => {
    const target = voiceRef.current;
    voiceRef.current = null;
    if (!target) return;
    const note = dataRef.current.notes.find((n) => n.id === target.id);
    if (note) {
      if (!target.gotText) showToast('No text was transcribed.');
      setForm({ note });
    } else setDiscardAsk(target);
  };

  const voiceText = useMemo(() => {
    if (!voiceTarget) return '';
    return data.notes.find((n) => n.id === voiceTarget.id)?.text ?? voiceTarget.draft?.text ?? '';
  }, [data.notes, voiceTarget]);


  // Leaving the Voice tab ends any listening first, then clears the transcript shown there.
  const changeTab = (next: TabKey) => {
    if (tab === 'voice' && next !== 'voice') {
      void (voiceControl.current?.stop() ?? Promise.resolve()).then(() => {
        // Clear only what's on screen. The text is already saved in its note.
        if (!voiceShown.current) setVoiceTarget(null);
      });
    }
    setTab(next);
  };

  // ---- Tags ----

  const tagCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const n of data.notes) for (const t of n.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
    return counts;
  }, [data.notes]);

  const handleFabMove = (position: FloatingPosition) => {
    setFabPosition(position);
    saveAddButton(position);
  };

  const menuProps = useMemo(
    () => ({
      exportData: () => ({ version: DATA_VERSION, data: { notes: data.notes, tags: data.tags } }),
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
            summary: `This replaces your ${SITE.name} notes and tags on this device with the backup${backup.exportedAt ? ` from ${backup.exportedAt}` : ''}.`,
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
                <img className="app-mark" src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="28" height="28" />
                <div className="brand-text">
                  <h1 className="brand-title">{SITE.name}</h1>
                  <span className="brand-byline">{SITE.brandLine}</span>
                </div>
              </div>
            </div>
          </div>
        </header>
        {tab === 'notes' && (
          <div className="header-below">
            <HeaderSearch
              tabKey={tab}
              mode="local"
              value={search}
              onValueChange={(value) => {
                setSearch(value);
                award({ type: 'search', query: value });
              }}
              placeholder="Search notes"
            />
          </div>
        )}
        <TabBar tabs={TABS} active={tab} onChange={changeTab} swipe={isPhone} />
      </div>

      <main className="app-main">
        <div hidden={tab !== 'notes'}>
          <NotesView
            notes={data.notes}
            tags={data.tags}
            search={search}
            query={query}
            onQuery={(next) => {
              setQuery(next);
              award({ type: 'filter', tag: next.tag, date: next.date });
            }}
            onOpen={(note, trigger) => {
              formTriggerRef.current = trigger;
              setViewingId(note.id);
            }}
            onDelete={handleDelete}
            onEditTags={() => setTagsOpen(true)}
            editTagsRef={editTagsRef}
          />
        </div>
        {/* Stays mounted on the Notes tab, so listening or an import keeps going. */}
        <div hidden={tab !== 'voice'}>
          <VoiceView
            support={support}
            noteText={voiceText}
            controlRef={voiceControl}
            onBegin={handleVoiceBegin}
            onText={handleVoiceText}
            onFinished={handleVoiceFinished}
            onError={(message) => {
              voiceRef.current = null;
              showToast(message);
            }}
          />
        </div>
      </main>

      {tab === 'notes' && (
        <FloatingAddButton
          label="Add note"
          position={fabPosition}
          onPositionChange={handleFabMove}
          onPress={() => {
            formTriggerRef.current = null;
            setForm({ note: null });
          }}
        />
      )}

      {viewing && !form && (
        <NoteView
          note={viewing}
          tags={data.tags}
          onToggleCheck={handleToggleCheck}
          onEdit={(note) => setForm({ note })}
          onDelete={handleDelete}
          onClose={() => setViewingId(null)}
          restoreFocusRef={formTriggerRef}
        />
      )}

      {form && (
        <NoteForm
          key={form.note?.id ?? 'new'}
          note={form.note}
          initial={form.initial}
          tags={data.tags}
          micAvailable={support === 'ok'}
          onSave={handleSave}
          onDelete={handleDelete}
          onCancel={closeForm}
          restoreFocusRef={formTriggerRef}
        />
      )}

      <TagsSheet
        open={tagsOpen}
        tags={data.tags}
        counts={tagCounts}
        onAdd={(tag) => {
          updateData((d) => ({ ...d, tags: [...d.tags, tag] }));
          award({ type: 'tag-managed' });
        }}
        onChange={(tag) => {
          updateData((d) => ({ ...d, tags: d.tags.map((t) => (t.id === tag.id ? tag : t)) }));
          award({ type: 'tag-managed' });
        }}
        onDelete={(tag) => {
          updateData((d) => deleteTag(d, tag.id));
          showToast(`Deleted tag “${tag.name}”.`);
        }}
        onClose={() => setTagsOpen(false)}
        restoreFocusRef={editTagsRef}
      />

      <ModalSheet
        open={discardAsk !== null}
        onClose={() => setDiscardAsk(null)}
        kicker="Voice"
        title="No text was transcribed"
        intro="Discard this note?"
        showDismissButton={false}
      >
        <div className="hp-form-actions">
          <span className="hp-form-spacer" />
          <button
            type="button"
            className="secondary-btn"
            onClick={() => {
              const target = discardAsk;
              setDiscardAsk(null);
              if (target) setForm({ note: null, initial: target.draft ?? undefined });
            }}
          >
            Keep
          </button>
          <button
            type="button"
            className="danger-btn"
            onClick={() => {
              setDiscardAsk(null);
              setVoiceTarget(null);
            }}
          >
            Discard
          </button>
        </div>
      </ModalSheet>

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
        resetDescription={`This erases your ${SITE.name} notes, tags and the downloaded speech model on this device, then reloads.`}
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
        disclaimer={SITE.disclaimer}
        restoreFocusRef={menuButtonRef}
      />

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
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
