import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Apple, BookOpen, CalendarDays, History, UserRound, Utensils } from 'lucide-react';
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
import { cleanProfile, logEntryFromPlan, MEALS, mealForNow, type FoodItem, type LogEntry, type Meal, type PlanEntry } from './lib/storage';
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
  savePlan,
  saveProfile,
  saveWater,
} from './lib/persist';
import { journalAchievement, loggedFoodAchievements, SHED_ACHIEVEMENTS, waterAchievement, ACH } from './lib/achievements';
import { useAutoSave } from './lib/useAutoSave';
import { cleanJournal, indexJournalByDate, lastTakenNote, type JournalData, type JournalEntry, type JournalKind } from './lib/journal';
import { firstMealByFood, resolveTags, type FoodTags } from './lib/tags';
import { propagateFoodEdit } from './lib/editEntry';
import { foodForEntry, journalFormAgain } from './lib/logAgain';
import { adjustWater, cleanWater, waterFor, type WaterData, type WaterSettings } from './lib/water';
import { DATA_VERSION, importSummary, readShedData, type ShedData } from './lib/backup';
import { SHED_RESET_PLAN } from './lib/reset';
import { dayKey, formatDay, startOfWeek } from './lib/dates';
import { formatAmount, scaleNutrients } from './lib/nutrition';
import { dropOlderThanPending, dropPastPlans, pendingPlanDay, pendingPlanItems } from './lib/plan';
import { entriesForDay, historyBounds, indexLogByDate, stepWeek, summarizeWeek } from './lib/history';
import { captureAt, captureWhere, restoreAt, restoreManyAt } from './lib/undo';
import { HistoryView } from './components/HistoryView';
import { type AddPayload } from './components/AddView';
import { AddSheet, type AddFlow } from './components/AddSheet';
import { FoodDetailsModal, type FoodEdit } from './components/FoodDetailsModal';
import { JournalView } from './components/JournalView';
import { JournalEntryModal } from './components/JournalEntryModal';
import { PlanView } from './components/PlanView';
import { EditEntryModal } from './components/EditEntryModal';
import { ProfileView } from './components/ProfileView';
import { SavedFoodsView } from './components/SavedFoodsView';
import { MealsView } from './components/MealsView';
import {
  addFoodsToMeals,
  logEntriesForMeal,
  mealSlotLabel,
  planItemsForMeal,
  mergeFoods,
  mergeImportedMeal,
  removeFoodsFromMeal,
  setMealServings,
  slotOf,
  type SharedFood,
  type SharedMealFood,
} from './lib/meals';

type Tab = 'history' | 'plan' | 'journal' | 'profile';

const TABS: readonly TabDef<Tab>[] = [
  { key: 'history', label: 'History', icon: History },
  { key: 'plan', label: 'Plan', icon: CalendarDays },
  { key: 'journal', label: 'Journal', icon: BookOpen },
  { key: 'profile', label: 'Profile', icon: UserRound },
];

const TAB_STORAGE = 'shed_tab_v1';

/** "today" is the History tab's old name, so older links and saved tabs still land there. */
function parseTab(raw: string | null): Tab | null {
  if (raw === 'today') return 'history';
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
  return 'history';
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
  const [plan, setPlan] = useState<PlanEntry[]>(initial.plan);
  const [water, setWater] = useState<WaterData>(initial.water);
  const [journal, setJournal] = useState<JournalData>(initial.journal);
  const [meals, setMeals] = useState<NamedList[]>(initial.meals);
  const [savedFoodsOpen, setSavedFoodsOpen] = useState(false);
  const [mealsOpen, setMealsOpen] = useState(false);
  /** Foods waiting for "Add to meal...". */
  const [mealPick, setMealPick] = useState<{ foodIds: string[] } | null>(null);
  const [today, setToday] = useState<string>(() => dayKey());
  const [date, setDate] = useState<string>(() => dayKey());
  const [addFlow, setAddFlow] = useState<AddFlow | null>(null);
  const [fabPosition, setFabPosition] = useState<FloatingPosition | null>(loadAddButton);
  /** Set when a journal entry is added, so the Journal tab shows that day. */
  const [journalJump, setJournalJump] = useState<{ day: string } | null>(null);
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
  useAutoSave(plan, (v) => savePlan(database, v));
  useAutoSave(water, (v) => saveWater(database, v));
  useAutoSave(journal, (v) => saveJournal(database, v));
  useAutoSave(meals, (v) => saveMeals(database, v));

  // Another tab saved: show its changes here, so this tab doesn't save over them with an older copy (#152).
  useEffect(
    () =>
      database.onChangedElsewhere((stores) => {
        if (!Object.values(STORES).some((store) => stores.has(store))) return;
        void loadShedData(database).then((data) => {
          setProfile(data.profile);
          setFoods(data.foods);
          setLog(data.log);
          setPlan(data.plan);
          setWater(data.water);
          setJournal(data.journal);
          setMeals(data.meals);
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
  const weekSummaries = useMemo(() => summarizeWeek(logIndex, startOfWeek(date)), [logIndex, date]);
  const dayEntries = useMemo(() => entriesForDay(logIndex, date), [logIndex, date]);
  const pendingPlan = useMemo(() => {
    const day = pendingPlanDay(plan, today);
    return day ? { day, items: pendingPlanItems(plan, day) } : null;
  }, [plan, today]);

  // Plans from before the last planned day are dropped without a prompt.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preserves existing state synchronization and its timing
    setPlan((list) => dropOlderThanPending(list, today));
  }, [plan, today]);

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
      `Deleted ${food.name} from saved foods. Your log and plans are unchanged.`,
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
        ? 'Deleted ' + removed[0].item.name + ' from saved foods. Your log and plans are unchanged.'
        : 'Deleted ' + countText(removed.length, 'saved food', 'saved foods') + '. Your log and plans are unchanged.',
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

  const handleAddPlanItem = (item: Omit<PlanEntry, 'id' | 'createdAt'>) => {
    const entry: PlanEntry = {
      ...item,
      id: newId(),
      createdAt: new Date().toISOString(),
    };
    setPlan((list) => [...list, entry]);
    earn(ACH.planner);
    const mealLabel = MEALS.find((m) => m.key === item.meal)?.label.toLowerCase() ?? item.meal;
    showToast(`Planned ${item.name} for ${formatDay(item.date, today)} · ${mealLabel}.`);
  };

  /** Plans every food in a saved meal for `date` under `slot`, in one update and one toast. */
  const handleAddPlanMeal = (meal: NamedList, date: string, slot: Meal) => {
    const items = planItemsForMeal(meal, foods, date, slot);
    if (items.length === 0) {
      showToast(meal.name + ' has no foods yet.');
      return;
    }
    const now = Date.now();
    const entries: PlanEntry[] = items.map((item, i) => ({ ...item, id: newId(), createdAt: new Date(now + i).toISOString() }));
    setPlan((list) => [...list, ...entries]);
    earn(ACH.planner);
    showToast('Planned ' + meal.name + ' for ' + formatDay(date, today) + ' · ' + mealSlotLabel(slot).toLowerCase() + '.');
  };

  const handleDeletePlanItem = (item: PlanEntry) => {
    const deleted = captureAt(plan, item.id);
    setPlan((list) => list.filter((e) => e.id !== item.id));
    showToast(
      `Removed ${item.name} from plan.`,
      deleted ? { action: { label: 'Undo', onAction: () => setPlan((list) => restoreAt(list, deleted.item, deleted.index)) } } : undefined
    );
  };

  const handleEatPlanItems = (items: PlanEntry[], targetDate: string) => {
    if (items.length === 0) return;
    const now = new Date();
    const added = items.map((item) => logEntryFromPlan(item, targetDate, now));
    setLog((l) => [...l, ...added]);
    earn(ACH.planFollowed);
    earnAll(loggedFoodAchievements(log.length, added.length));
    const dayLabel = targetDate === today ? 'today' : formatDay(targetDate, today);
    if (items.length === 1) {
      showToast(`Logged ${items[0].name} to ${dayLabel}.`);
    } else {
      const mealLabel = MEALS.find((m) => m.key === items[0].meal)?.label.toLowerCase() ?? 'meal';
      showToast(`Logged ${items.length} ${mealLabel} items to ${dayLabel}.`);
    }
  };

  const handleLogPendingPlan = (items: PlanEntry[]) => {
    if (!pendingPlan || items.length === 0) return;
    const ids = new Set(items.map((i) => i.id));
    const now = new Date();
    setLog((l) => [...l, ...items.map((item) => logEntryFromPlan(item, pendingPlan.day, now))]);
    earn(ACH.planFollowed);
    earnAll(loggedFoodAchievements(log.length, items.length));
    setPlan((list) => list.filter((e) => !ids.has(e.id)));
    const dayLabel = formatDay(pendingPlan.day, today);
    showToast(items.length === 1 ? `Logged ${items[0].name} to ${dayLabel}.` : `Logged ${items.length} items to ${dayLabel}.`);
  };

  const handleDismissPendingPlan = () => {
    const removed = captureWhere(plan, (e) => e.date < today);
    setPlan((list) => dropPastPlans(list, today));
    showToast(
      'Removed the unlogged plan.',
      removed.length ? { action: { label: 'Undo', onAction: () => setPlan((list) => restoreManyAt(list, removed)) } } : undefined
    );
  };

  const handleAddJournal = (entry: JournalEntry) => {
    setJournal((j) => ({ ...j, entries: [...j.entries, entry] }));
    earnAll([journalAchievement(entry.kind)]);
    setAddFlow(null);
    setJournalJump({ day: entry.date });
    showToast(`Saved ${entry.title || 'journal entry'} to your journal.`);
  };

  const handleJournalLogAgain = (entry: JournalEntry) => {
    setJournalEditing(null);
    setAddFlow({ step: 'journal', initial: journalFormAgain(entry) });
  };

  const handleFilterChange = (filter: JournalKind[]) => setJournal((j) => ({ ...j, filter }));

  const handleFabMove = (position: FloatingPosition) => {
    setFabPosition(position);
    saveAddButton(position);
  };

  const handleSaveJournalEdit = (updated: JournalEntry) => {
    setJournal((j) => ({ ...j, entries: j.entries.map((e) => (e.id === updated.id ? updated : e)) }));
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

  const handleWaterAdjust = (deltaFlOz: number) => {
    setWater((w) => ({ ...w, days: adjustWater(w.days, date, deltaFlOz) }));
    earnAll([waterAchievement(deltaFlOz)]);
  };

  const handleWaterSettings = (settings: WaterSettings) => setWater((w) => ({ ...w, settings }));

  const menuProps = useMemo(
    () => ({
      exportData: () => ({ version: DATA_VERSION, data: { profile, foods, log, plan, water, journal, meals } }),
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
              setPlan(next.plan);
              setWater(next.water);
              setJournal(next.journal);
              setMeals(next.meals);
              setDataVersion((v) => v + 1);
            },
          },
        };
      },
    }),
    [profile, foods, log, plan, water, journal, meals]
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
        headerBelowHidden={tab === 'profile' || tab === 'history'}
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
        {tab === 'history' && (
          <HistoryView
            today={today}
            date={date}
            onDateChange={setDate}
            onStepWeek={(delta) => setDate((d) => stepWeek(d, delta, historyRange))}
            bounds={historyRange}
            weekSummaries={weekSummaries}
            entries={dayEntries}
            energy={energy}
            water={{ settings: water.settings, flOz: waterFor(water.days, date) }}
            onWaterAdjust={handleWaterAdjust}
            onWaterToggleCollapsed={() => handleWaterSettings({ ...water.settings, collapsed: !water.settings.collapsed })}
            onAddToMeal={(m) => setAddFlow({ step: 'food', meal: m, date })}
            onEdit={(entry, trigger) => {
              editTriggerRef.current = trigger;
              setEditing(entry);
            }}
            onCopyToToday={handleCopyToToday}
            onOpenProfile={() => goTab('profile')}
            pendingPlan={pendingPlan}
            onLogPendingPlan={handleLogPendingPlan}
            onDismissPendingPlan={handleDismissPendingPlan}
          />
        )}
        {tab === 'plan' && (
          <PlanView
            today={today}
            log={log}
            plan={plan}
            foods={foods}
            meals={meals}
            energy={energy}
            onOpenDay={(d) => {
              setDate(d);
              goTab('history');
            }}
            onOpenAdd={() => setAddFlow({ step: 'food' })}
            onAddPlanItem={handleAddPlanItem}
            onAddPlanMeal={handleAddPlanMeal}
            onDeletePlanItem={handleDeletePlanItem}
            onEatPlanItems={handleEatPlanItems}
            query={query}
          />
        )}
        {tab === 'journal' && (
          <JournalView
            today={today}
            filter={journal.filter}
            onFilterChange={handleFilterChange}
            entries={journalEntries}
            index={journalIndex}
            jumpTo={journalJump}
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
            waterSettings={water.settings}
            onWaterSettingsChange={handleWaterSettings}
            addButtonMoved={fabPosition !== null}
            onResetAddButton={() => {
              setFabPosition(null);
              saveAddButton(null);
              showToast('Moved the add button back.');
            }}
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
          note={lastTakenNote(journalEditing, journalEntries)}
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
          onAddFood={handleAdd}
          onAddJournal={handleAddJournal}
          onClose={() => setAddFlow(null)}
          onEarn={earn}
        />
      )}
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
