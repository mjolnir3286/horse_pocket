import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Armchair, DoorOpen, Grid2x2, House, Images, LayoutDashboard, Music, PencilRuler, Settings, Volume2 } from 'lucide-react';
import {
  ACHIEVEMENTS_STORE,
  AboutSheet,
  AchievementToast,
  AchievementsMenuEntry,
  AchievementsScreen,
  AppChrome,
  HelpSheet,
  LegalNotice,
  ModalSheet,
  SaveFailureBanner,
  SideMenu,
  StartupScreen,
  Toast,
  acknowledgeLegalNotice,
  createAchievements,
  createResetPlan,
  discussionsCategoryUrl,
  hasAcknowledgedLegalNotice,
  openAppDatabase,
  registerServiceWorker,
  useBackToClose,
  useInstallPrompt,
  useStartupLoad,
  useToast,
  type AppDatabase,
  type TabDef,
  type ValidBackup,
} from '@hp/shared';
import { APP_ID, BASE_PATH, SITE } from './config/site';
import { HELP } from './config/help';
import { HANDKERCHIEF_ACHIEVEMENTS, type AchievementId } from './lib/achievements';
import {
  CREATIONS_STORE,
  DATA_VERSION,
  DB_VERSION,
  EMPTY_DATA,
  FIELDS_STORE,
  makeId,
  ROOMS_STORE,
  sanitizeData,
  type AppData,
  type Creation,
  type Pattern,
  type Prop,
  type Room,
  type Settings as AppSettings,
} from './lib/data';
import { newRoom, freeSpot, moveOnWall, wallsFor, type PresetId } from './lib/room';
import { importCreation, importRoom, keepInRooms, saveToCreations } from './lib/share';
import { audio } from './lib/audio';
import { StartScreen } from './components/StartScreen';
import { RoomView } from './components/RoomView';
import { CreationsView, NewRoomSheet, RoomsView } from './components/Library';
import { PatternEditor } from './components/PatternEditor';
import { PropEditor } from './components/PropEditor';
import { NameSheet, type NameRequest } from './components/common';

type TabKey = 'room' | 'studio' | 'creations';
const TABS: readonly TabDef<TabKey>[] = [
  { key: 'room', label: 'Room', icon: Armchair },
  { key: 'studio', label: 'Studio', icon: PencilRuler },
  { key: 'creations', label: 'Creations', icon: Images },
];
type Editor = { kind: 'pattern'; initial: Pattern | null } | { kind: 'prop'; initial: Prop | null } | null;

const RESET_PLAN = createResetPlan({ appId: APP_ID, basePath: BASE_PATH });
const STORES = [FIELDS_STORE, ROOMS_STORE, CREATIONS_STORE];

interface Loaded {
  database: AppDatabase;
  data: AppData;
}

async function loadData(database: AppDatabase): Promise<AppData> {
  const [fields, rooms, creations] = await Promise.all([database.loadFields(FIELDS_STORE), database.loadList(ROOMS_STORE), database.loadList(CREATIONS_STORE)]);
  return sanitizeData({ settings: fields, rooms, creations }) ?? EMPTY_DATA;
}

async function load(): Promise<Loaded> {
  const database = await openAppDatabase({ appId: APP_ID, stores: [...STORES, ACHIEVEMENTS_STORE], version: DB_VERSION });
  return { database, data: await loadData(database) };
}

/** Writes only the parts that changed. */
function saveData(database: AppDatabase, prev: AppData, next: AppData) {
  if (prev.settings !== next.settings) void database.saveFields(FIELDS_STORE, { ...next.settings });
  if (prev.rooms !== next.rooms) void database.saveList(ROOMS_STORE, next.rooms, (r) => r.id);
  if (prev.creations !== next.creations) void database.saveList(CREATIONS_STORE, next.creations, (c) => c.id);
}

export default function App() {
  const startup = useStartupLoad(load);
  if (startup.status === 'ready') return <MainApp database={startup.value.database} initialData={startup.value.data} />;
  return <StartupScreen appName={SITE.name} failure={startup.status === 'failed' ? { unavailable: startup.unavailable } : undefined} />;
}

/** The list with a removed entry back in its old place. */
function insert<T>(list: readonly T[], at: number, entry: T): T[] {
  return list.includes(entry) ? [...list] : [...list.slice(0, at), entry, ...list.slice(at)];
}

/** Puts a new prop in the middle of a room. */
function placeProp(room: Room, prop: Prop): Room {
  const item = { id: makeId('i'), ref: prop.id, x: 0, y: 0, z: 0, rot: 0, scale: 1, layer: 0 };
  if (prop.placement === 'wall') {
    const cells = wallsFor(room.tiles).left.map((c) => c.y);
    const start = { ...item, wall: 'left' as const };
    return { ...room, items: [...room.items, moveOnWall(room.tiles, start, prop.w, prop.h, 'left', cells[0] + cells.length / 2, Math.max(0, 2.6 - prop.h))] };
  }
  return { ...room, items: [...room.items, { ...item, ...freeSpot(room.tiles, prop.w, prop.w, []) }] };
}

function MainApp({ database, initialData }: { database: AppDatabase; initialData: AppData }) {
  const [data, setData] = useState<AppData>(initialData);
  const dataRef = useRef(initialData);
  const [view, setView] = useState<'start' | 'app'>('start');
  const [tab, setTab] = useState<TabKey>('room');
  const [menuOpen, setMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [roomsOpen, setRoomsOpen] = useState(false);
  const [newRoomOpen, setNewRoomOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [editor, setEditor] = useState<Editor>(null);
  const [naming, setNaming] = useState<NameRequest | null>(null);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const [achievements] = useState(() => createAchievements({ database, list: HANDKERCHIEF_ACHIEVEMENTS }));
  const [acknowledged, setAcknowledged] = useState(() => hasAcknowledgedLegalNotice(APP_ID));
  const { toast, showToast, dismissToast } = useToast();
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const { install, installed } = useInstallPrompt(SITE.fullName);
  const { rooms, creations, settings } = data;
  const room = rooms.find((r) => r.id === settings.lastRoomId) ?? rooms[0] ?? null;

  useEffect(() => {
    void registerServiceWorker(BASE_PATH, { dev: import.meta.env.DEV });
    audio.listen();
  }, []);
  useEffect(() => {
    void achievements.load();
  }, [achievements]);
  useEffect(() => audio.setEnabled(settings.music, settings.sfx), [settings.music, settings.sfx]);
  // Back from a tab returns to the start screen.
  useBackToClose(view === 'app', () => setView('start'));

  const earn = useCallback((id: AchievementId) => achievements.earn(id), [achievements]);

  const update = useCallback(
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

  // Another tab saved: show its changes here, so this tab doesn't save over them.
  useEffect(
    () =>
      database.onChangedElsewhere((stores) => {
        if (STORES.some((s) => stores.has(s))) {
          void loadData(database).then((next) => {
            dataRef.current = next;
            setData(next);
          });
        }
      }),
    [database]
  );

  const setSettings = useCallback((changes: Partial<AppSettings>) => update((d) => ({ ...d, settings: { ...d.settings, ...changes } })), [update]);
  const putRoom = useCallback(
    (next: Room) => update((d) => ({ ...d, rooms: d.rooms.map((r) => (r.id === next.id ? { ...next, updatedAt: new Date().toISOString() } : r)) })),
    [update]
  );

  const addRoom = (next: Room) => {
    update((d) => ({ ...d, rooms: [next, ...d.rooms], settings: { ...d.settings, lastRoomId: next.id } }));
    openTab('room');
  };
  const createRoom = (preset: PresetId) => {
    setNewRoomOpen(false);
    addRoom(newRoom(`Room ${dataRef.current.rooms.length + 1}`, preset));
  };
  const openTab = (next: TabKey) => {
    setRoomsOpen(false);
    setTab(next);
    setView('app');
  };
  const continueRoom = () => {
    if (!room) addRoom(newRoom('My room'));
    else openTab('room');
    audio.play('click');
  };

  const openRoom = (id: string) => {
    setSettings({ lastRoomId: id });
    openTab('room');
  };
  const renameRoom = (target: Room) => setNaming({ title: 'Rename room', value: target.name, save: (name) => putRoom({ ...target, name }) });

  /** Makes a change with an Undo toast. `restore` puts back only what was removed. */
  const undoable = (message: string, change: (d: AppData) => AppData, restore: (d: AppData) => AppData) => {
    update(change);
    showToast(message, { action: { label: 'Undo', onAction: () => update(restore) } });
  };

  const bringRoom = (text: string) => {
    const next = importRoom(text);
    if (!next) return showToast("File couldn't be read.");
    addRoom(next);
    earn('guest');
  };
  const bringCreation = (text: string) => {
    const next = importCreation(text);
    if (!next) return showToast("File couldn't be read.");
    update((d) => ({ ...d, creations: [next, ...d.creations] }));
    showToast('Added to Creations.');
  };
  const keepPiece = (id: string) => {
    if (!room) return;
    update((d) => {
      const current = d.rooms.find((r) => r.id === room.id)!;
      const kept = saveToCreations(current, d.creations, id);
      return { ...d, creations: kept.library, rooms: d.rooms.map((r) => (r.id === room.id ? kept.room : r)) };
    });
    showToast('Saved to Creations.');
  };

  const saveCreation = (creation: Creation, place = false) => {
    setEditor(null);
    update((d) => {
      const exists = d.creations.some((c) => c.id === creation.id);
      return { ...d, creations: exists ? d.creations.map((c) => (c.id === creation.id ? creation : c)) : [creation, ...d.creations] };
    });
    earn(creation.kind === 'prop' ? 'prop' : 'pattern');
    if (place && room && creation.kind === 'prop') {
      putRoom(placeProp(room, creation));
      earn('place');
      openTab('room');
    } else showToast('Saved to Creations.');
  };

  const menuProps = useMemo(
    () => ({
      exportData: () => ({ version: DATA_VERSION, data }),
      // Only the shared checks have run. Check the version, then rebuild from known fields.
      prepareImport: (backup: ValidBackup) => {
        if (backup.dataVersion > DATA_VERSION) return { ok: false as const, error: 'That backup is from a newer Handkerchief.' };
        const next = sanitizeData(backup.data);
        if (!next) return { ok: false as const, error: "File couldn't be read." };
        return {
          ok: true as const,
          pending: {
            summary: `Replace your saved data with this backup? It has ${next.rooms.length} ${next.rooms.length === 1 ? 'room' : 'rooms'} and ${next.creations.length} ${next.creations.length === 1 ? 'creation' : 'creations'}.`,
            apply: () => update(() => next),
          },
        };
      },
    }),
    [data, update]
  );

  const handleInstall = async () => {
    const result = await install();
    if (result.outcome !== 'accepted') showToast(result.message);
  };

  const menuItem = (label: string, Icon: typeof House, onClick: () => void) => (
    <button
      type="button"
      className="drawer-item"
      onClick={() => {
        setMenuOpen(false);
        onClick();
      }}
    >
      <Icon size={17} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );

  const onStart = view === 'start';
  const studio = !onStart && tab === 'studio';

  return (
    <div className={'app-shell' + (!onStart && tab === 'room' ? ' is-room' : '') + (onStart ? ' is-start' : '')} data-side={studio || editor ? 'studio' : 'room'}>
      <AppChrome
        appName={SITE.name}
        byline={SITE.brandLine}
        iconSrc={`${import.meta.env.BASE_URL}favicon.svg`}
        onOpenMenu={() => setMenuOpen(true)}
        menuButtonRef={menuButtonRef}
        menuOpen={menuOpen}
        tabs={TABS}
        activeTab={tab}
        onTabChange={openTab}
        hideTabs={onStart}
      />

      <main className="app-main hk-main">
        {onStart ? (
          <StartScreen
            hasRoom={room !== null}
            onSpin={() => {
              audio.play('spin');
              audio.play('pop');
              earn('spin');
            }}
            onContinue={continueRoom}
            onRooms={() => setRoomsOpen(true)}
            onStudio={() => openTab('studio')}
            onCreations={() => openTab('creations')}
            onOptions={() => setOptionsOpen(true)}
          />
        ) : tab === 'room' ? (
          room ? (
            <RoomView
              key={room.id}
              room={room}
              library={creations}
              addPosition={{ position: settings.fab, onPositionChange: (fab) => setSettings({ fab }) }}
              onChange={putRoom}
              onKeep={keepPiece}
              onRename={() => renameRoom(room)}
              onDeleteItem={(item) => {
                const at = room.items.findIndex((i) => i.id === item.id);
                const items = (change: (list: Room['items']) => Room['items']) => (d: AppData) => ({
                  ...d,
                  rooms: d.rooms.map((r) => (r.id === room.id ? { ...r, items: change(r.items) } : r)),
                });
                undoable('Piece removed.', items((list) => list.filter((i) => i.id !== item.id)), items((list) => insert(list, at, item)));
              }}
              onToast={showToast}
              earn={earn}
            />
          ) : (
            <section className="view hk-empty">
              <p className="muted">No rooms yet.</p>
              <button type="button" className="primary-btn hk-btn" onClick={() => setNewRoomOpen(true)}>
                New room
              </button>
            </section>
          )
        ) : tab === 'studio' ? (
          <section className="view" aria-label="Studio">
            <h2 className="view-title">Studio</h2>
            <button type="button" className="card hk-studio-card" onClick={() => setEditor({ kind: 'pattern', initial: null })}>
              <Grid2x2 size={28} aria-hidden="true" />
              <span>
                <strong>Pattern Editor</strong>
                <span className="muted small">Wallpaper, flooring, and rugs</span>
              </span>
            </button>
            <button type="button" className="card hk-studio-card" onClick={() => setEditor({ kind: 'prop', initial: null })}>
              <DoorOpen size={28} aria-hidden="true" />
              <span>
                <strong>Prop Editor</strong>
                <span className="muted small">Furniture, windows, and decor</span>
              </span>
            </button>
          </section>
        ) : (
          <CreationsView
            creations={creations}
            onImport={bringCreation}
            onEdit={(c) => setEditor(c.kind === 'pattern' ? { kind: 'pattern', initial: c } : { kind: 'prop', initial: c })}
            onDuplicate={(c) => update((d) => ({ ...d, creations: [{ ...c, id: makeId('u'), name: (c.name + ' copy').slice(0, 40) }, ...d.creations] }))}
            onDelete={(c) => {
              const at = creations.indexOf(c);
              // Rooms that use it keep their own copy.
              const holders = new Set(keepInRooms(rooms, c).flatMap((r, i) => (r === rooms[i] ? [] : [r.id])));
              undoable(
                `Deleted ${c.name}.`,
                (d) => ({ ...d, creations: d.creations.filter((x) => x.id !== c.id), rooms: keepInRooms(d.rooms, c) }),
                (d) => ({
                  ...d,
                  creations: insert(d.creations, at, c),
                  rooms: d.rooms.map((r) => (holders.has(r.id) ? { ...r, custom: r.custom.filter((x) => x.id !== c.id) } : r)),
                })
              );
            }}
          />
        )}
      </main>

      <SaveFailureBanner appId={APP_ID} exportData={menuProps.exportData} />
      <RoomsView
        open={roomsOpen}
        rooms={rooms}
        library={creations}
        onClose={() => setRoomsOpen(false)}
        onOpenRoom={openRoom}
        onNew={() => setNewRoomOpen(true)}
        onImport={bringRoom}
        onRename={renameRoom}
        onDuplicate={(r) => update((d) => ({ ...d, rooms: [{ ...r, id: makeId('r'), name: (r.name + ' copy').slice(0, 40) }, ...d.rooms] }))}
        onDelete={(r) => {
          const at = rooms.indexOf(r);
          undoable(
            `Deleted ${r.name}.`,
            (d) => ({ ...d, rooms: d.rooms.filter((x) => x.id !== r.id) }),
            (d) => ({ ...d, rooms: insert(d.rooms, at, r) })
          );
        }}
      />
      <NewRoomSheet open={newRoomOpen} onClose={() => setNewRoomOpen(false)} onPick={createRoom} />
      <NameSheet request={naming} onClose={() => setNaming(null)} />
      {editor?.kind === 'pattern' && <PatternEditor initial={editor.initial} onClose={() => setEditor(null)} onSave={saveCreation} />}
      {editor?.kind === 'prop' && <PropEditor initial={editor.initial} canPlace={room !== null} onClose={() => setEditor(null)} onSave={saveCreation} />}
      <ModalSheet open={optionsOpen} onClose={() => setOptionsOpen(false)} kicker="Handkerchief" title="Options" dismissStyle="x">
        <label className="hk-option">
          <Music size={18} aria-hidden="true" />
          <span>Music</span>
          <input type="checkbox" role="switch" checked={settings.music} onChange={(e) => setSettings({ music: e.target.checked })} />
        </label>
        <label className="hk-option">
          <Volume2 size={18} aria-hidden="true" />
          <span>SFX</span>
          <input type="checkbox" role="switch" checked={settings.sfx} onChange={(e) => setSettings({ sfx: e.target.checked })} />
        </label>
      </ModalSheet>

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
            {menuItem('Start screen', House, () => {
              setRoomsOpen(false);
              setView('start');
            })}
            {menuItem('Rooms', LayoutDashboard, () => setRoomsOpen(true))}
            {menuItem('Options', Settings, () => setOptionsOpen(true))}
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
        builtWith={SITE.builtWith}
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
