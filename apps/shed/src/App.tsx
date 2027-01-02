import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Apple, BookOpen, History, NotebookPen, UserRound, Utensils } from 'lucide-react';
import {
  AboutSheet,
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
  Toast,
  useToast,
  AppChrome,
  ListPickerSheet,
  createList,
  type NamedList,
  type SharedList,
  StartupScreen,
  acknowledgeLegalNotice,
  createAchievements,
  hasAcknowledgedLegalNotice,
  migrateFromLocalStorage,
  openAppDatabase,
  splitDocStore,
  registerServiceWorker,
  useInstallPrompt,
  useMediaQuery,
  useStartupLoad,
  type AppDatabase,
  type FloatingPosition,
  type TabDef,
  type ValidBackup,
} from '@hp/shared';
import { APP_ID, BASE_PATH, LEGAL_DETAILS, SITE } from './config/site';
import { HELP } from './config/help';
import { forgetCachedBarcodeMiss } from './config/foodSearch';
import { computeEnergy, type Profile } from './lib/energy';
import { loadAddButton, saveAddButton } from './lib/addButton';
import { newId } from '@hp/shared/ids';
import { cleanProfile, MEALS, mealForNow, type FoodItem, type LogEntry, type Meal } from './lib/storage';
import {
  STORE_NAMES,
  DB_VERSION,
  FIELDS_SPLIT_MARK,
  LEGACY_KEY_LIST,
  STORES,
  copyLegacyData,
  journalFilterFields,
  loadShedData,
  profileFields,
  waterSettingsFields,
  saveFoods,
  saveJournal,
  saveLog,
  saveMeals,
  saveProfile,
  saveProfileHistory,
  saveWater,
} from './lib/persist';
import { journalAchievement, loggedFoodAchievements, SHED_ACHIEVEMENTS, waterAchievement } from './lib/achievements';
import { useAutoSave } from './lib/useAutoSave';
import { cleanJournal, ensureTitleColor, indexJournalByDate, lastLoggedNote, type JournalData, type JournalEntry } from './lib/journal';
import { firstMealByFood, resolveTags, type FoodTags } from './lib/tags';
import { propagateFoodEdit } from './lib/editEntry';
import { foodForEntry, journalFormAgain } from './lib/logAgain';
import { adjustWater, cleanWater, setWater, waterFor, type WaterData, type WaterSettings } from './lib/water';
import { DATA_VERSION, importSummary, readShedData, type ShedData } from './lib/backup';
import { SHED_RESET_PLAN } from './lib/reset';
import { dayKey, formatDay } from './lib/dates';
import { formatAmount, scaleNutrients } from './lib/nutrition';
import { entriesForDay, historyBounds, indexLogByDate } from './lib/history';
import { captureAt, captureWhere, restoreAt, restoreManyAt } from './lib/undo';
import { pointFromProfile, profileChanged, type ProfilePoint } from './lib/profileHistory';
import { HistoryView } from './components/HistoryView';
import { TodayView } from './components/TodayView';
import { type AddPayload } from './components/AddView';
import { AddSheet, type AddFlow } from './components/AddSheet';
import { FoodDetailsModal, type FoodEdit } from './components/FoodDetailsModal';
import { JournalView } from './components/JournalView';
import { JournalEntryModal } from './components/JournalEntryModal';
import { EditEntryModal } from './components/EditEntryModal';
import { ProfileView } from './components/ProfileView';
import { SavedFoodsView } from './components/SavedFoodsView';
import { MealsView } from './components/MealsView';
import { JournalTypesSheet } from './components/JournalTypesSheet';
import {
  addFoodsToMeals,
  logEntriesForMeal,
  mealSlotLabel,
  mergeFoods,
  mergeImportedMeal,
  removeFoodsFromMeal,
  setMealServings,
  slotOf,
  type SharedFood,
  type SharedMealFood,
} from './lib/meals';

type Tab = 'today' | 'journal' | 'history' | 'profile';

const TABS: readonly TabDef<Tab>[] = [
  { key: 'today', label: 'Today', icon: Apple },
  { key: 'journal', label: 'Journal', icon: BookOpen },
  { key: 'history', label: 'History', icon: History },
  { key: 'profile', label: 'Profile', icon: UserRound },
];

const TAB_STORAGE = 'shed_tab_v1';

/** Older links used History for the food day, which is now Today. Plan is gone. */
function parseTab(raw: string | null): Tab | null {
  if (raw === 'plan') return 'today';
  return TABS.some((t) => t.key === raw) ? (raw as Tab) : null;
}

function initialTab(): Tab {
  const fromHash = parseTab(window.location.hash.replace('#', ''));
  if (fromHash) return fromHash;
  try {
    const fromStorage = parseTab(sessionStorage.getItem(TAB_STORAGE));
    if (fromStorage) return fromStorage;
  } catch {
    // ignore
  }
  return 'today';
}

/** Opens the database, moves data saved by earlier versions (localStorage) once, then reads it all. */
async function load(): Promise<{ database: AppDatabase; data: ShedData }> {
  const database = await openAppDatabase({ appId: APP_ID, stores: STORE_NAMES, version: DB_VERSION });
  const moved = await migrateFromLocalStorage({
    appId: APP_ID,
    database,
    keys: LEGACY_KEY_LIST,
    copy: (old) => copyLegacyData(database, old),
  });
  // Starting on an empty database after a failed move would let a later retry overwrite new edits.
  if (moved === 'failed') throw new Error('Could not move saved data');
  // Earlier versions saved the profile, water settings and journal filter as one document each.
  // Move each into field records, checking it loads back the same before the old document is deleted (#152).
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const splits = [
    {
      from: STORES.profile,
      fields: (old: unknown) => profileFields(cleanProfile(old)),
      loaded: async () => (await loadShedData(database)).profile,
    },
    {
      from: STORES.waterSettings,
      fields: (old: unknown) => waterSettingsFields(cleanWater({ settings: old }).settings),
      loaded: async () => (await loadShedData(database)).water.settings,
    },
    {
      from: STORES.journalFilter,
      fields: (old: unknown) => journalFilterFields(cleanJournal(old).filter),
      loaded: async () => journalFilterFields((await loadShedData(database)).journal.filter),
    },
  ];
  for (const { from, fields, loaded } of splits) {
    const split = await splitDocStore({
      appId: APP_ID,
      database,
      from,
      mark: `${FIELDS_SPLIT_MARK}_${from}`,
      split: (old) => new Map([[from, new Map(Object.entries(fields(old)))]]),
      check: async (old) => same(await loaded(), fields(old)),
    });
    if (split === 'failed') throw new Error('Could not move saved data');
  }
  return { database, data: await loadShedData(database) };
}

export default function App() {
  const startup = useStartupLoad(load);
  if (startup.status === 'ready') return <MainApp database={startup.value.database} initial={startup.value.data} />;
  return <StartupScreen appName={SITE.name} failure={startup.status === 'failed' ? { unavailable: startup.unavailable } : undefined} />;
}

function MainApp({ database, initial }: { database: AppDatabase; initial: ShedData }) {
  const [tab, setTab] = useState<Tab>(initialTab);
  /** Header search text. Not saved; HeaderSearch clears it when the tab changes. */
  const [query, setQuery] = useState('');
  const [profile, setProfile] = useState<Profile>(initial.profile);
  const [foods, setFoods] = useState<FoodItem[]>(initial.foods);
  const [log, setLog] = useState<LogEntry[]>(initial.log);
  const [water, setWaterState] = useState<WaterData>(initial.water);
  const [journal, setJournal] = useState<JournalData>(initial.journal);
  const [meals, setMeals] = useState<NamedList[]>(initial.meals);
  const [profileHistory, setProfileHistory] = useState<ProfilePoint[]>(initial.profileHistory);
  const profileSnapshot = useRef(initial.profile);
  const waterSnapshot = useRef(initial.water.settings);
  const [typesOpen, setTypesOpen] = useState(false);
  const [savedFoodsOpen, setSavedFoodsOpen] = useState(false);
  const [mealsOpen, setMealsOpen] = useState(false);
  /** Foods waiting for "Add to meal...". */
  const [mealPick, setMealPick] = useState<{ foodIds: string[] } | null>(null);
  const [today, setToday] = useState<string>(() => dayKey());
  const [date, setDate] = useState<string>(() => dayKey());
  const [addFlow, setAddFlow] = useState<AddFlow | null>(null);
  const [fabPosition, setFabPosition] = useState<FloatingPosition | null>(loadAddButton);
  const [foodDetails, setFoodDetails] = useState<FoodItem | null>(null);
  const foodTriggerRef = useRef<HTMLElement | null>(null);
  const [dataVersion, setDataVersion] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  // Achievements (#128): local, in their own store, never in a backup.
  const [achievements] = useState(() => createAchievements({ database, list: SHED_ACHIEVEMENTS }));
  const earn = useCallback((id: string) => achievements.earn(id), [achievements]);
  const earnAll = useCallback((ids: readonly (string | null)[]) => ids.forEach((id) => id && achievements.earn(id)), [achievements]);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [acknowledged, setAcknowledged] = useState(() => hasAcknowledgedLegalNotice(APP_ID));
  const { toast, showToast, dismissToast } = useToast();
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const [editing, setEditing] = useState<LogEntry | null>(null);
  const editTriggerRef = useRef<HTMLElement | null>(null);
  const [journalEditing, setJournalEditing] = useState<JournalEntry | null>(null);
  const journalTriggerRef = useRef<HTMLElement | null>(null);
  const isPhone = useMediaQuery('(max-width: 767px)');
  const { install, installed } = useInstallPrompt(SITE.fullName);

  useEffect(() => {
    void achievements.load();
  }, [achievements]);

  useEffect(() => {
    void registerServiceWorker(BASE_PATH, { dev: import.meta.env.DEV });
  }, []);

  useAutoSave(profile, (v) => saveProfile(database, v));
  useAutoSave(foods, (v) => saveFoods(database, v));
  useAutoSave(log, (v) => saveLog(database, v));
  useAutoSave(water, (v) => saveWater(database, v));
  useAutoSave(journal, (v) => saveJournal(database, v));
  useAutoSave(meals, (v) => saveMeals(database, v));
  useAutoSave(profileHistory, (v) => saveProfileHistory(database, v));

  // Another tab saved: show its changes here, so this tab doesn't save over them with an older copy (#152).
  useEffect(
    () =>
      database.onChangedElsewhere((stores) => {
        if (!Object.values(STORES).some((store) => stores.has(store))) return;
        void loadShedData(database).then((data) => {
          setProfile(data.profile);
          setFoods(data.foods);
          setLog(data.log);
          setWaterState(data.water);
          setJournal(data.journal);
          setMeals(data.meals);
          setProfileHistory(data.profileHistory);
        });
      }),
    [database]
  );
  useEffect(() => {
    try {
      sessionStorage.setItem(TAB_STORAGE, tab);
    } catch {
      // ignore
    }
  }, [tab]);

  useEffect(() => {
    const onHash = () => {
      const next = parseTab(window.location.hash.replace('#', ''));
      if (next) setTab(next);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Roll "today" forward if the app stays open past midnight.
  useEffect(() => {
    let current = dayKey();
    const id = window.setInterval(() => {
      const now = dayKey();
      if (now !== current) {
        setToday(now);
        setDate((d) => (d === current ? now : d));
        current = now;
      }
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);


  const energy = useMemo(() => computeEnergy(profile), [profile]);
  const logIndex = useMemo(() => indexLogByDate(log), [log]);
  const journalEntries = journal.entries;
  const journalIndex = useMemo(() => indexJournalByDate(journalEntries), [journalEntries]);
  const historyRange = useMemo(() => historyBounds(logIndex, today), [logIndex, today]);
  const firstMeals = useMemo(() => firstMealByFood(log), [log]);
  const tagsFor = useCallback((food: FoodItem) => resolveTags(food, firstMeals), [firstMeals]);
  const todayEntries = useMemo(() => entriesForDay(logIndex, today), [logIndex, today]);

  const goTab = (next: Tab) => {
    setTab(next);
    window.scrollTo({ top: 0 });
  };

  const handleAdd = (p: AddPayload) => {
    const now = new Date().toISOString();
    // Save or update the food (match by id, else by name) so it can be re-added.
    const existing =
      foods.find((f) => f.id === p.food.id) ?? foods.find((f) => f.name.toLowerCase() === p.food.name.toLowerCase());
    const saved: FoodItem = {
      id: existing?.id ?? newId(),
      name: p.food.name,
      servingSize: p.food.servingSize,
      servingGrams: p.food.servingGrams,
      servingsPerContainer: p.food.servingsPerContainer,
      per: p.food.per,
      createdAt: existing?.createdAt ?? now,
      lastUsedAt: now,
      tags: p.tags,
      ...(p.food.barcode ? { barcode: p.food.barcode } : {}),
    };
    setFoods(existing ? foods.map((f) => (f.id === existing.id ? saved : f)) : [saved, ...foods]);
    // A saved food wins over the cache anyway (checked first); this just drops a cached miss for its barcode.
    if (p.food.barcode) forgetCachedBarcodeMiss(p.food.barcode);
    if (!p.log) {
      setAddFlow(null);
      showToast(`Saved ${p.food.name} to Saved foods.`);
      return;
    }
    const entry: LogEntry = {
      id: newId(),
      date: p.date,
      meal: p.meal,
      foodId: saved.id,
      name: p.food.name,
      servings: p.servings,
      amountText: p.amountText,
      nutrients: p.nutrients,
      createdAt: now,
    };
    setLog((l) => [...l, entry]);
    earnAll(loggedFoodAchievements(log.length, 1));
    setAddFlow(null);
    setDate(p.date);
    showToast(`Added ${p.food.name} to ${p.meal}${p.date === today ? '' : ` on ${formatDay(p.date, today)}`}.`);
  };

  const handleDeleteEntry = (entry: LogEntry) => {
    const deleted = captureAt(log, entry.id);
    setLog((l) => l.filter((e) => e.id !== entry.id));
    setEditing(null);
    showToast(
      `Removed ${entry.name}.`,
      deleted ? { action: { label: 'Undo', onAction: () => setLog((l) => restoreAt(l, deleted.item, deleted.index)) } } : undefined
    );
  };

  const handleSaveEdit = (updated: LogEntry, tags?: FoodTags) => {
    const before = editing ?? updated;
    const result = propagateFoodEdit(before, updated, foods, log, tags);
    setFoods(result.foods);
    setLog(result.log);
    setEditing(null);
    showToast(
      editing && updated.date !== editing.date
        ? `Saved ${updated.name} and moved it to ${formatDay(updated.date, today)}.`
        : `Saved ${updated.name}.`
    );
  };

  const handleCopyToToday = (entry: LogEntry) => {
    const now = new Date();
    setLog((l) => [
      ...l,
      { ...entry, id: newId(), date: dayKey(now), meal: mealForNow(now), createdAt: now.toISOString() },
    ]);
    earnAll(loggedFoodAchievements(log.length, 1));
    showToast(`Added ${entry.name} to today.`);
  };

  /** Logs a saved food to today under a meal slot, with Undo. */
  const handleQuickLogFood = (food: FoodItem, meal: Meal, servings: number) => {
    const entry: LogEntry = {
      id: newId(),
      date: today,
      meal,
      foodId: food.id,
      name: food.name,
      servings,
      amountText: servings === 1 ? '' : formatAmount(servings, 'servings'),
      nutrients: scaleNutrients(food.per, servings),
      createdAt: new Date().toISOString(),
    };
    setLog((l) => [...l, entry]);
    earnAll(loggedFoodAchievements(log.length, 1));
    setFoodDetails(null);
    showToast('Logged ' + food.name + ' to ' + mealSlotLabel(meal).toLowerCase() + ' today.', {
      action: { label: 'Undo', onAction: () => setLog((l) => l.filter((e) => e.id !== entry.id)) },
    });
  };

  /** Edits a saved food in place. Past log entries keep the values they were logged with. */
  const handleEditFood = (food: FoodItem, edit: FoodEdit) => {
    const next: FoodItem = { ...food, ...edit, barcode: edit.barcode ?? undefined };
    if (next.barcode === undefined) delete next.barcode;
    setFoods((list) => (list.some((f) => f.id === food.id) ? list.map((f) => (f.id === food.id ? next : f)) : [next, ...list]));
    setFoodDetails(next);
    showToast('Saved ' + next.name + '.');
  };

  const handleLogAgain = (entry: LogEntry) => {
    setEditing(null);
    setAddFlow({ step: 'food', initial: { food: foodForEntry(entry, foods), servings: entry.servings, meal: entry.meal } });
  };

  const handleDeleteFood = (food: FoodItem) => {
    setFoodDetails(null);
    const deleted = captureAt(foods, food.id);
    setFoods((list) => list.filter((f) => f.id !== food.id));
    showToast(
      `Deleted ${food.name} from saved foods. Your log is unchanged.`,
      deleted ? { action: { label: 'Undo', onAction: () => setFoods((list) => restoreAt(list, deleted.item, deleted.index)) } } : undefined
    );
  };

  // ---- Saved foods and Meals (#444) ----
  const countText = (n: number, one: string, many: string) => n + ' ' + (n === 1 ? one : many);

  const handleDeleteSavedFoods = (ids: string[]) => {
    const gone = new Set(ids);
    const removed = captureWhere(foods, (f) => gone.has(f.id));
    if (removed.length === 0) return;
    setFoodDetails(null);
    setFoods((list) => list.filter((f) => !gone.has(f.id)));
    showToast(
      removed.length === 1
        ? 'Deleted ' + removed[0].item.name + ' from saved foods. Your log is unchanged.'
        : 'Deleted ' + countText(removed.length, 'saved food', 'saved foods') + '. Your log is unchanged.',
      { action: { label: 'Undo', onAction: () => setFoods((list) => restoreManyAt(list, removed)) } }
    );
  };

  const handleImportSavedFoods = (items: (SharedFood | null)[]): number => {
    const merged = mergeFoods(foods, items.filter((f): f is SharedFood => f !== null));
    if (merged.added.length) setFoods(merged.foods);
    return merged.added.length;
  };

  const handleImportMeal = (shared: SharedList<SharedMealFood>) => {
    const merged = mergeImportedMeal(foods, meals, shared, mealForNow());
    setFoods(merged.foods);
    setMeals(merged.meals);
  };

  const handleAddFoodsToMeals = (mealIds: string[]) => {
    if (!mealPick || mealIds.length === 0) {
      setMealPick(null);
      return;
    }
    const ids = mealPick.foodIds;
    setMeals((prev) => addFoodsToMeals(prev, mealIds, ids));
    const names = mealIds.map((id) => meals.find((m) => m.id === id)?.name).filter(Boolean);
    showToast(countText(ids.length, 'food', 'foods') + ' added to ' + (names.length === 1 ? names[0] : countText(names.length, 'meal', 'meals')) + '.');
    setMealPick(null);
  };

  /** Logs every food in a meal to date under the meal's slot, with Undo. */
  const handleLogMeal = (meal: NamedList, date: string = today) => {
    const entries = logEntriesForMeal(meal, foods, date);
    if (entries.length === 0) {
      showToast(meal.name + ' has no foods yet.');
      return;
    }
    const ids = new Set(entries.map((e) => e.id));
    setLog((l) => [...l, ...entries]);
    earnAll(loggedFoodAchievements(log.length, entries.length));
    const slot = mealSlotLabel(slotOf(meal)).toLowerCase();
    showToast('Logged ' + meal.name + ' to ' + slot + (date === today ? ' today' : ' on ' + formatDay(date, today)) + '.', {
      action: { label: 'Undo', onAction: () => setLog((l) => l.filter((e) => !ids.has(e.id))) },
    });
  };

  const handleMealDeleted = (meal: NamedList, before: readonly NamedList[]) => {
    showToast('Deleted ' + meal.name + '.', { action: { label: 'Undo', onAction: () => setMeals([...before]) } });
  };

  const handleRemoveFoodsFromMeal = (mealId: string, foodIds: string[]) => {
    const before = meals;
    setMeals((prev) => removeFoodsFromMeal(prev, mealId, foodIds));
    showToast('Removed ' + countText(foodIds.length, 'food', 'foods') + ' from the meal.', {
      action: { label: 'Undo', onAction: () => setMeals([...before]) },
    });
  };

  const handleAddJournal = (entry: JournalEntry) => {
    setJournal((j) => {
      const entries = [...j.entries, entry];
      return { ...j, entries, titleColors: ensureTitleColor({ ...j, entries }, entry) };
    });
    earnAll([journalAchievement(entry.typeId)]);
    setAddFlow(null);
    showToast(`Saved ${entry.title || 'journal entry'} to your journal.`);
  };

  const handleJournalLogAgain = (entry: JournalEntry) => {
    setJournalEditing(null);
    setAddFlow({ step: 'journal', initial: journalFormAgain(entry) });
  };

  const handleFilterChange = (filter: string[]) => setJournal((j) => ({ ...j, filter }));

  const handleFabMove = (position: FloatingPosition) => {
    setFabPosition(position);
    saveAddButton(position);
  };

  const handleSaveJournalEdit = (updated: JournalEntry) => {
    setJournal((j) => {
      const entries = j.entries.map((e) => (e.id === updated.id ? updated : e));
      return { ...j, entries, titleColors: ensureTitleColor({ ...j, entries }, updated) };
    });
    setJournalEditing(null);
    showToast('Saved journal entry.');
  };

  const handleDeleteJournal = (entry: JournalEntry) => {
    const deleted = captureAt(journal.entries, entry.id);
    setJournal((j) => ({ ...j, entries: j.entries.filter((e) => e.id !== entry.id) }));
    setJournalEditing(null);
    showToast(
      'Removed journal entry.',
      deleted
        ? { action: { label: 'Undo', onAction: () => setJournal((j) => ({ ...j, entries: restoreAt(j.entries, deleted.item, deleted.index) })) } }
        : undefined
    );
  };

  const handleWaterAdjust = (deltaFlOz: number, day: string = today) => {
    setWaterState((w) => ({ ...w, days: adjustWater(w.days, day, deltaFlOz) }));
    earnAll([waterAchievement(deltaFlOz)]);
  };

  const handleWaterSet = (flOz: number, day: string = today) => {
    setWaterState((w) => ({ ...w, days: setWater(w.days, day, flOz) }));
  };

  const handleWaterSettings = (settings: WaterSettings) => setWaterState((w) => ({ ...w, settings }));

  const handleProfileCommit = () => {
    const profileDirty = profileChanged(profileSnapshot.current, profile);
    const waterDirty = JSON.stringify(waterSnapshot.current) !== JSON.stringify(water.settings);
    if (!profileDirty && !waterDirty) return;
    profileSnapshot.current = profile;
    waterSnapshot.current = water.settings;
    setProfileHistory((list) => [...list, pointFromProfile(profile, newId)]);
  };

  const menuProps = useMemo(
    () => ({
      exportData: () => ({ version: DATA_VERSION, data: { profile, foods, log, water, journal, meals, profileHistory } }),
      // Only the shared checks have run. Check the version, then rebuild from known fields.
      prepareImport: (backup: ValidBackup) => {
        if (backup.dataVersion > DATA_VERSION) {
          return { ok: false as const, error: `This backup is from a newer ${SITE.name}. Update the app and try again.` };
        }
        const next = readShedData(backup.data);
        if (!next) return { ok: false as const, error: `That backup has no usable ${SITE.name} data.` };
        return {
          ok: true as const,
          pending: {
            summary: importSummary(next, backup.exportedAt),
            apply: () => {
              setProfile(next.profile);
              setFoods(next.foods);
              setLog(next.log);
              setWaterState(next.water);
              setJournal(next.journal);
              setMeals(next.meals);
              setProfileHistory(next.profileHistory);
              setDataVersion((v) => v + 1);
            },
          },
        };
      },
    }),
    [profile, foods, log, water, journal, meals, profileHistory]
  );

  const handleInstall = async () => {
    const res = await install();
    if (res.outcome !== 'accepted') showToast(res.message);
  };

  return (
    <div className="app-shell">
      <AchievementToast achievements={achievements} />
      <Toast toast={toast} onDismiss={dismissToast} />

      <AppChrome
        appName={SITE.name}
        byline={SITE.brandLine}
        brandMark={
          <span className="shed-mark">
            <img className="shed-mark-svg" src={import.meta.env.BASE_URL + 'favicon.svg'} alt="" width={32} height={32} />
          </span>
        }
        onOpenMenu={() => setMenuOpen(true)}
        menuButtonRef={menuButtonRef}
        menuOpen={menuOpen}
        menuId="shed-side-menu"
        headerBelowHidden={tab === 'profile' || tab === 'today' || tab === 'history'}
        headerBelow={
          /* Stay mounted on every tab, including Profile, so a remount cannot miss a tab change. */
          <HeaderSearch tabKey={tab} mode="local" value={query} onValueChange={setQuery} />
        }
        tabs={TABS}
        activeTab={tab}
        onTabChange={goTab}
        swipe={isPhone}
      />


      <main className="app-main">
        {tab === 'today' && (
          <TodayView
            today={today}
            entries={todayEntries}
            energy={energy}
            waterFlOz={waterFor(water.days, today)}
            waterGoal={water.settings.goalFlOz}
            onWaterAdjust={(delta) => handleWaterAdjust(delta, today)}
            onWaterSet={(n) => handleWaterSet(n, today)}
            onEdit={(entry, trigger) => {
              editTriggerRef.current = trigger;
              setEditing(entry);
            }}
            onOpenProfile={() => goTab('profile')}
            macroTargets={profile.macrosOn ? { protein: profile.macroProtein, carbs: profile.macroCarbs, fat: profile.macroFat } : null}
          />
        )}
        {tab === 'history' && (
          <HistoryView
            today={today}
            date={date}
            onDateChange={setDate}
            bounds={historyRange}
            log={log}
            energy={energy}
            waterDays={water.days}
            waterGoal={water.settings.goalFlOz}
            onWaterAdjust={(delta) => handleWaterAdjust(delta, date)}
            onWaterSet={(n) => handleWaterSet(n, date)}
            onAddToMeal={(m) => setAddFlow({ step: 'food', meal: m, date })}
            onEditFood={(entry, trigger) => {
              editTriggerRef.current = trigger;
              setEditing(entry);
            }}
            onCopyToToday={handleCopyToToday}
            journalTypes={journal.types}
            titleColors={journal.titleColors}
            journalFilter={journal.filter}
            onJournalFilter={handleFilterChange}
            journalEntries={journalEntries}
            journalIndex={journalIndex}
            onOpenJournal={(entry, trigger) => {
              journalTriggerRef.current = trigger;
              setJournalEditing(entry);
            }}
          />
        )}
        {tab === 'journal' && (
          <JournalView
            today={today}
            types={journal.types}
            titleColors={journal.titleColors}
            entries={journalEntries}
            onOpen={(entry, trigger) => {
              journalTriggerRef.current = trigger;
              setJournalEditing(entry);
            }}
            query={query}
          />
        )}
        {tab === 'profile' && (
          <ProfileView
            key={dataVersion}
            profile={profile}
            onChange={setProfile}
            onCommit={handleProfileCommit}
            waterSettings={water.settings}
            onWaterSettingsChange={handleWaterSettings}
            history={profileHistory}
            log={log}
            today={today}
          />
        )}
      </main>

      <FloatingAddButton label="Add" position={fabPosition} onPositionChange={handleFabMove} onPress={() => setAddFlow({ step: 'choose' })} />

      <SaveFailureBanner appId={APP_ID} exportData={menuProps.exportData} />

      <SideMenu
        id="shed-side-menu"
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        restoreFocusRef={menuButtonRef}
        appId={APP_ID}
        database={database}
        appName={SITE.name}
        installName={SITE.fullName}
        brand={
          <span className="shed-mark">
            <img className="shed-mark-svg" src={import.meta.env.BASE_URL + 'favicon.svg'} alt="" width={32} height={32} />
          </span>
        }
        portalName={SITE.portalName}
        portalUrl={SITE.portalUrl}
        onOpenHelp={() => setHelpOpen(true)}
        onOpenAbout={() => setAboutOpen(true)}
        onInstall={() => void handleInstall()}
        installed={installed}
        extraItems={
          <>
            <button
              type="button"
              className="drawer-item"
              onClick={() => {
                setMenuOpen(false);
                setSavedFoodsOpen(true);
              }}
            >
              <Apple size={17} aria-hidden="true" />
              <span>Saved foods</span>
            </button>
            <button
              type="button"
              className="drawer-item"
              onClick={() => {
                setMenuOpen(false);
                setMealsOpen(true);
              }}
            >
              <Utensils size={17} aria-hidden="true" />
              <span>Meals</span>
            </button>
            <button
              type="button"
              className="drawer-item"
              onClick={() => {
                setMenuOpen(false);
                setTypesOpen(true);
              }}
            >
              <NotebookPen size={17} aria-hidden="true" />
              <span>Journal types</span>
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
        resetPlan={SHED_RESET_PLAN}
        {...menuProps}
      />
      {editing && (
        <EditEntryModal
          key={editing.id}
          entry={editing}
          today={today}
          onClose={() => setEditing(null)}
          tags={(() => {
            const food = foods.find((f) => f.id === editing.foodId);
            return food ? tagsFor(food) : null;
          })()}
          onSave={handleSaveEdit}
          onLogAgain={handleLogAgain}
          onDelete={handleDeleteEntry}
          restoreFocusRef={editTriggerRef}
        />
      )}
      {journalEditing && (
        <JournalEntryModal
          key={journalEditing.id}
          entry={journalEditing}
          type={journal.types.find((t) => t.id === journalEditing.typeId)}
          types={journal.types}
          note={lastLoggedNote(journalEditing, journalEntries, journal.types.find((t) => t.id === journalEditing.typeId))}
          today={today}
          onClose={() => setJournalEditing(null)}
          onSave={handleSaveJournalEdit}
          onLogAgain={handleJournalLogAgain}
          onDelete={handleDeleteJournal}
          restoreFocusRef={journalTriggerRef}
        />
      )}
      {foodDetails && (
        <FoodDetailsModal
          key={foodDetails.id}
          food={foodDetails}
          saved={foods.some((f) => f.id === foodDetails.id)}
          tags={tagsFor(foodDetails)}
          storedMeal={foodDetails.tags?.meal ?? null}
          timeMeal={mealForNow()}
          today={today}
          meals={meals}
          onClose={() => setFoodDetails(null)}
          onQuickLog={handleQuickLogFood}
          onSaveFood={handleEditFood}
          onAddToMeal={(food) => setMealPick({ foodIds: [food.id] })}
          onDelete={handleDeleteFood}
          restoreFocusRef={foodTriggerRef}
        />
      )}
      {addFlow && (
        <AddSheet
          flow={addFlow}
          onStep={setAddFlow}
          today={today}
          defaultMeal={mealForNow()}
          foods={foods}
          log={log}
          journalEntries={journalEntries}
          journalTypes={journal.types}
          onAddFood={handleAdd}
          onAddJournal={handleAddJournal}
          onClose={() => setAddFlow(null)}
          onEarn={earn}
        />
      )}
      <JournalTypesSheet open={typesOpen} journal={journal} onChange={setJournal} onClose={() => setTypesOpen(false)} />
      <SavedFoodsView
        open={savedFoodsOpen}
        onClose={() => setSavedFoodsOpen(false)}
        appId={APP_ID}
        appName={SITE.name}
        foods={foods}
        onOpenFood={(food, trigger) => {
          foodTriggerRef.current = trigger;
          setFoodDetails(food);
        }}
        onAddToMeal={(foodIds) => setMealPick({ foodIds })}
        onDelete={handleDeleteSavedFoods}
        onImport={handleImportSavedFoods}
      />
      <MealsView
        open={mealsOpen}
        onClose={() => setMealsOpen(false)}
        appId={APP_ID}
        appName={SITE.name}
        meals={meals}
        foods={foods}
        initialSlot={mealForNow()}
        onMealsChange={setMeals}
        onDeleted={handleMealDeleted}
        onLog={(meal) => handleLogMeal(meal)}
        onImport={handleImportMeal}
        onServings={(mealId, foodId, s) => setMeals((prev) => setMealServings(prev, mealId, foodId, s))}
        onRemoveFoods={handleRemoveFoodsFromMeal}
        onAddFoodsToMeal={(mealId, foodIds) => {
          if (foodIds.length === 0) return;
          setMeals((prev) => addFoodsToMeals(prev, [mealId], foodIds));
          showToast(countText(foodIds.length, 'food', 'foods') + ' added to ' + (meals.find((m) => m.id === mealId)?.name ?? 'the meal') + '.');
        }}
        onAddFoodsToMeals={(foodIds) => setMealPick({ foodIds })}
        onOpenFood={(food, trigger) => {
          foodTriggerRef.current = trigger;
          setFoodDetails(food);
        }}
        restoreFocusRef={menuButtonRef}
      />
      <ListPickerSheet
        open={mealPick !== null}
        title="Add to meal..."
        kicker="Meals"
        listNoun="meal"
        lists={meals}
        categories={MEALS.map((m) => ({ value: m.key, label: m.label }))}
        onClose={() => setMealPick(null)}
        onCreate={(name, category) => {
          const made = createList(meals, name, { category: category ?? mealForNow() });
          if (!made) return null;
          setMeals(made.lists);
          return made.list.id;
        }}
        onDone={handleAddFoodsToMeals}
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
      <AchievementsScreen achievements={achievements} open={achievementsOpen} onClose={() => setAchievementsOpen(false)} restoreFocusRef={menuButtonRef} />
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
        creditsNote={SITE.formulaNote}
        disclaimer={SITE.disclaimer}
        restoreFocusRef={menuButtonRef}
      />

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
