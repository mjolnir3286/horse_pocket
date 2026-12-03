import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Download, History, Menu, PlusCircle, UserRound } from 'lucide-react';
import {
  AboutSheet,
  HeaderSearch,
  HelpSheet,
  LegalNotice,
  SideMenu,
  TabBar,
  acknowledgeLegalNotice,
  hasAcknowledgedLegalNotice,
  registerServiceWorker,
  useInstallPrompt,
  useMediaQuery,
  type TabDef,
  type ValidBackup,
} from '@hp/shared';
import { APP_ID, BASE_PATH, LEGAL_DETAILS, SITE } from './config/site';
import { HELP } from './config/help';
import { computeEnergy, type Profile } from './lib/energy';
import {
  loadFoods,
  loadJournal,
  loadLog,
  loadPlan,
  loadProfile,
  loadWater,
  logEntryFromPlan,
  MEALS,
  mealForNow,
  newId,
  saveFoods,
  saveJournal,
  saveLog,
  savePlan,
  saveProfile,
  saveWater,
  type FoodItem,
  type LogEntry,
  type Meal,
  type PlanEntry,
} from './lib/storage';
import { indexJournalByDate, lastTakenNote, type JournalData, type JournalEntry } from './lib/journal';
import { adjustWater, waterFor, type WaterData, type WaterSettings } from './lib/water';
import { DATA_VERSION, importSummary, readShedData } from './lib/backup';
import { SHED_RESET_PLAN } from './lib/reset';
import { dayKey, formatDay, startOfWeek } from './lib/dates';
import { dropOlderThanPending, dropPastPlans, pendingPlanDay, pendingPlanItems } from './lib/plan';
import { entriesForDay, historyBounds, indexLogByDate, stepWeek, summarizeWeek } from './lib/history';
import { ShedMark } from './components/ShedMark';
import { HistoryView } from './components/HistoryView';
import { type AddPayload } from './components/AddView';
import { AddTab } from './components/AddTab';
import { JournalEntryModal } from './components/JournalEntryModal';
import { PlanView } from './components/PlanView';
import { EditEntryModal } from './components/EditEntryModal';
import { ProfileView } from './components/ProfileView';

type Tab = 'history' | 'add' | 'plan' | 'profile';

const TABS: readonly TabDef<Tab>[] = [
  { key: 'history', label: 'History', icon: History },
  { key: 'add', label: 'Add', icon: PlusCircle },
  { key: 'plan', label: 'Plan', icon: CalendarDays },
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

export default function App() {
  const [tab, setTab] = useState<Tab>(initialTab);
  /** Header search text. Not saved; HeaderSearch clears it when the tab changes. */
  const [query, setQuery] = useState('');
  const [profile, setProfile] = useState<Profile>(loadProfile);
  const [foods, setFoods] = useState<FoodItem[]>(loadFoods);
  const [log, setLog] = useState<LogEntry[]>(loadLog);
  const [plan, setPlan] = useState<PlanEntry[]>(loadPlan);
  const [water, setWater] = useState<WaterData>(loadWater);
  const [journal, setJournal] = useState<JournalData>(loadJournal);
  const [today, setToday] = useState<string>(() => dayKey());
  const [date, setDate] = useState<string>(() => dayKey());
  const [meal, setMeal] = useState<Meal>(mealForNow());
  const [dataVersion, setDataVersion] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [acknowledged, setAcknowledged] = useState(() => hasAcknowledgedLegalNotice(APP_ID));
  const [toast, setToast] = useState<string | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const [editing, setEditing] = useState<LogEntry | null>(null);
  const editTriggerRef = useRef<HTMLElement | null>(null);
  const [journalEditing, setJournalEditing] = useState<JournalEntry | null>(null);
  const journalTriggerRef = useRef<HTMLElement | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const isPhone = useMediaQuery('(max-width: 767px)');
  const { install, installed } = useInstallPrompt(SITE.name);

  useEffect(() => {
    void registerServiceWorker(BASE_PATH, { dev: import.meta.env.DEV });
  }, []);

  useEffect(() => saveProfile(profile), [profile]);
  useEffect(() => saveFoods(foods), [foods]);
  useEffect(() => saveLog(log), [log]);
  useEffect(() => savePlan(plan), [plan]);
  useEffect(() => saveWater(water), [water]);
  useEffect(() => saveJournal(journal), [journal]);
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

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const energy = useMemo(() => computeEnergy(profile), [profile]);
  const logIndex = useMemo(() => indexLogByDate(log), [log]);
  // Journal entries only show while the Journal is on. Turning it off hides them but keeps them.
  const journalEntries = useMemo(() => (journal.enabled ? journal.entries : []), [journal]);
  const journalIndex = useMemo(() => indexJournalByDate(journalEntries), [journalEntries]);
  const historyRange = useMemo(() => historyBounds(logIndex, today, journalIndex.keys()), [logIndex, today, journalIndex]);
  const weekSummaries = useMemo(() => summarizeWeek(logIndex, startOfWeek(date)), [logIndex, date]);
  const dayEntries = useMemo(() => entriesForDay(logIndex, date), [logIndex, date]);
  const pendingPlan = useMemo(() => {
    const day = pendingPlanDay(plan, today);
    return day ? { day, items: pendingPlanItems(plan, day) } : null;
  }, [plan, today]);

  // Plans from before the last planned day are dropped without a prompt.
  useEffect(() => {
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
    };
    setFoods(existing ? foods.map((f) => (f.id === existing.id ? saved : f)) : [saved, ...foods]);
    const entry: LogEntry = {
      id: newId(),
      date,
      meal: p.meal,
      foodId: saved.id,
      name: p.food.name,
      servings: p.servings,
      amountText: p.amountText,
      nutrients: p.nutrients,
      createdAt: now,
    };
    setLog((l) => [...l, entry]);
    showToast(`Added ${p.food.name} to ${p.meal}.`);
    goTab('history');
  };

  const handleDeleteEntry = (entry: LogEntry) => {
    setLog((l) => l.filter((e) => e.id !== entry.id));
    setEditing(null);
    showToast(`Removed ${entry.name}.`);
  };

  const handleSaveEdit = (updated: LogEntry) => {
    setLog((l) => l.map((e) => (e.id === updated.id ? updated : e)));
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
    showToast(`Added ${entry.name} to today.`);
  };

  const handleDeleteFood = (food: FoodItem) => {
    setFoods((list) => list.filter((f) => f.id !== food.id));
    showToast(`Deleted ${food.name} from saved foods. Your log and plans are unchanged.`);
  };

  const handleAddPlanItem = (item: Omit<PlanEntry, 'id' | 'createdAt'>) => {
    const entry: PlanEntry = {
      ...item,
      id: newId(),
      createdAt: new Date().toISOString(),
    };
    setPlan((list) => [...list, entry]);
    const mealLabel = MEALS.find((m) => m.key === item.meal)?.label.toLowerCase() ?? item.meal;
    showToast(`Planned ${item.name} for ${formatDay(item.date, today)} · ${mealLabel}.`);
  };

  const handleDeletePlanItem = (item: PlanEntry) => {
    setPlan((list) => list.filter((e) => e.id !== item.id));
    showToast(`Removed ${item.name} from plan.`);
  };

  const handleEatPlanItems = (items: PlanEntry[], targetDate: string) => {
    if (items.length === 0) return;
    const now = new Date();
    const added = items.map((item) => logEntryFromPlan(item, targetDate, now));
    setLog((l) => [...l, ...added]);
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
    setPlan((list) => list.filter((e) => !ids.has(e.id)));
    const dayLabel = formatDay(pendingPlan.day, today);
    showToast(items.length === 1 ? `Logged ${items[0].name} to ${dayLabel}.` : `Logged ${items.length} items to ${dayLabel}.`);
  };

  const handleDismissPendingPlan = () => {
    setPlan((list) => dropPastPlans(list, today));
    showToast('Removed the unlogged plan.');
  };

  const handleAddJournal = (entry: JournalEntry) => {
    setJournal((j) => ({ ...j, entries: [...j.entries, entry] }));
    if (entry.date <= today) setDate(entry.date);
    showToast(`Saved ${entry.title || 'journal entry'} to your journal.`);
    goTab('history');
  };

  const handleSaveJournalEdit = (updated: JournalEntry) => {
    setJournal((j) => ({ ...j, entries: j.entries.map((e) => (e.id === updated.id ? updated : e)) }));
    setJournalEditing(null);
    showToast('Saved journal entry.');
  };

  const handleDeleteJournal = (entry: JournalEntry) => {
    setJournal((j) => ({ ...j, entries: j.entries.filter((e) => e.id !== entry.id) }));
    setJournalEditing(null);
    showToast('Removed journal entry.');
  };

  const handleWaterAdjust = (deltaFlOz: number) => {
    setWater((w) => ({ ...w, days: adjustWater(w.days, date, deltaFlOz) }));
  };

  const handleWaterSettings = (settings: WaterSettings) => setWater((w) => ({ ...w, settings }));

  const menuProps = useMemo(
    () => ({
      exportData: () => ({ version: DATA_VERSION, data: { profile, foods, log, plan, water, journal } }),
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
              setDataVersion((v) => v + 1);
            },
          },
        };
      },
    }),
    [profile, foods, log, plan, water, journal]
  );

  const handleInstall = async () => {
    const res = await install();
    if (res.outcome !== 'accepted') showToast(res.message);
  };

  return (
    <div className="app-shell">
      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      <div className="top-chrome">
        <header className="app-header">
          <div className="header-row">
            <div className="header-left">
              <button
                ref={menuButtonRef}
                type="button"
                className="menu-btn"
                aria-label="Open menu"
                aria-expanded={menuOpen}
                aria-controls="shed-side-menu"
                onClick={() => setMenuOpen(true)}
              >
                <Menu size={20} aria-hidden="true" />
              </button>
              <div className="brand-identity">
                <span className="shed-mark">
                  <ShedMark />
                </span>
                <h1 className="brand-title">{SITE.name}</h1>
              </div>
            </div>
            {!installed && (
              <div className="header-actions">
                <button type="button" className="secondary-btn pill-btn" onClick={handleInstall} title={`Install ${SITE.name}`}>
                  <Download size={13} aria-hidden="true" />
                  Install
                </button>
              </div>
            )}
          </div>
          {/* Stay mounted on every tab, including Profile, so a remount cannot miss a tab change. */}
          <div hidden={tab === 'profile'}>
            <HeaderSearch tabKey={tab} mode="local" value={query} onValueChange={setQuery} />
          </div>
        </header>

        <TabBar tabs={TABS} active={tab} onChange={goTab} swipe={isPhone} />
      </div>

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
            journal={{ enabled: journal.enabled, entries: journalEntries, dayEntries: journalIndex.get(date) ?? [] }}
            onOpenJournal={(entry, trigger) => {
              journalTriggerRef.current = trigger;
              setJournalEditing(entry);
            }}
            onAddToMeal={(m) => {
              setMeal(m);
              goTab('add');
            }}
            onEdit={(entry, trigger) => {
              editTriggerRef.current = trigger;
              setEditing(entry);
            }}
            onCopyToToday={handleCopyToToday}
            onOpenProfile={() => goTab('profile')}
            pendingPlan={pendingPlan}
            onLogPendingPlan={handleLogPendingPlan}
            onDismissPendingPlan={handleDismissPendingPlan}
            query={query}
          />
        )}
        {tab === 'add' && (
          <AddTab
            food={{
              date,
              meal,
              onMealChange: setMeal,
              foods,
              onAdd: handleAdd,
              onDeleteFood: handleDeleteFood,
              query,
              onQueryChange: setQuery,
            }}
            journalEnabled={journal.enabled}
            onAddJournal={handleAddJournal}
          />
        )}
        {tab === 'plan' && (
          <PlanView
            today={today}
            log={log}
            plan={plan}
            foods={foods}
            energy={energy}
            onOpenDay={(d) => {
              setDate(d);
              goTab('history');
            }}
            onOpenAdd={() => goTab('add')}
            onAddPlanItem={handleAddPlanItem}
            onDeletePlanItem={handleDeletePlanItem}
            onEatPlanItems={handleEatPlanItems}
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
            journalEnabled={journal.enabled}
            onJournalEnabledChange={(enabled) => setJournal((j) => ({ ...j, enabled }))}
          />
        )}
      </main>

      <SideMenu
        id="shed-side-menu"
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        restoreFocusRef={menuButtonRef}
        appId={APP_ID}
        appName={SITE.name}
        brand={
          <span className="shed-mark">
            <ShedMark />
          </span>
        }
        portalName={SITE.portalName}
        portalUrl={SITE.portalUrl}
        onOpenHelp={() => setHelpOpen(true)}
        onOpenAbout={() => setAboutOpen(true)}
        onInstall={() => void handleInstall()}
        installed={installed}
        dataNote="Your profile, saved foods, meal plans, log, water, and journal are saved on this device only. Clearing browser data erases them, so export a backup now and then."
        resetDescription={`This erases your profile, saved foods, meal plans, log, water, and journal in ${SITE.name} on this device, then reloads.`}
        resetPlan={SHED_RESET_PLAN}
        {...menuProps}
      />
      {editing && (
        <EditEntryModal
          key={editing.id}
          entry={editing}
          today={today}
          onClose={() => setEditing(null)}
          onSave={handleSaveEdit}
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
          onDelete={handleDeleteJournal}
          restoreFocusRef={journalTriggerRef}
        />
      )}
      <HelpSheet
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        appName={SITE.name}
        intro={HELP.intro}
        sections={HELP.sections}
        restoreFocusRef={menuButtonRef}
      />
      <AboutSheet
        open={aboutOpen}
        onClose={() => setAboutOpen(false)}
        appName={SITE.name}
        description={SITE.description}
        portalName={SITE.portalName}
        portalUrl={SITE.portalUrl}
        makerName={SITE.makerName}
        makerUrl={SITE.makerUrl}
        devNotice={SITE.devNotice}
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
