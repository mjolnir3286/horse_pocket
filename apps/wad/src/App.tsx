import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Landmark, Receipt, TrendingUp, Wallet } from 'lucide-react';
import {
  ACHIEVEMENTS_STORE,
  AboutSheet,
  AppChrome,
  AchievementToast,
  AchievementsMenuEntry,
  AchievementsScreen,
  FloatingAddButton,
  HelpSheet,
  discussionsCategoryUrl,
  LegalNotice,
  SideMenu,
  Toast,
  acknowledgeLegalNotice,
  createAchievements,
  createResetPlan,
  hasAcknowledgedLegalNotice,
  migrateFromLocalStorage,
  openAppDatabase,
  splitDocStore,
  registerServiceWorker,
  useInstallPrompt,
  useMediaQuery,
  useStartupLoad,
  useToast,
  SaveFailureBanner,
  StartupScreen,
  type AppDatabase,
  type FloatingPosition,
  type TabDef,
  type ValidBackup,
} from '@hp/shared';
import { APP_ID, BASE_PATH, LEGAL_DETAILS, SITE } from './config/site';
import { HELP } from './config/help';
import { loadAddButton, saveAddButton } from './lib/addButton';
import {
  DATA_STORE,
  DATA_VERSION,
  LEGACY_DATA_KEY,
  PER_LABELS,
  sanitizeData,
  MAX_ROWS,
  emptyPlan,
  newId,
  newIncomeRow,
  type AppData,
  type DisplayTimeframe,
} from './lib/data';
import { DATABASE_VERSION, LIST_STORES, STORES, joinData, splitData } from './lib/stores';
import { tabBadgeCounts } from './lib/tabs';
import { WAD_ACHIEVEMENTS, achievementsForEdit, type WadEditSection } from './lib/achievements';
import { convertDisplayPeriod, formatCurrency, totalExpenses, totalIncome, totalTaxes } from './lib/money';
import IncomeView from './components/IncomeView';
import TaxesView from './components/TaxesView';
import ExpensesView from './components/ExpensesView';
import PlanView from './components/PlanView';
import ImportSheet from './components/ImportSheet';
import AddChooserSheet, { type AddTab } from './components/AddChooserSheet';
import { captureRow, restoreCalculator, restoreRowAt, type PlanCalculator } from './lib/undo';

const CHOOSER_KICKERS: Record<AddTab, string> = { income: 'Income', taxes: 'Taxes', expenses: 'Expenses' };

type TabKey = 'income' | 'taxes' | 'expenses' | 'plan';

/** Tab badges count the entries with a value entered on Income, Taxes and Expenses. Plan has none (#175 item 2, #209). */
function buildTabs(data: AppData): readonly TabDef<TabKey>[] {
  const counts = tabBadgeCounts(data);
  return [
    { key: 'income', label: 'Income', icon: Wallet, badge: counts.income },
    { key: 'taxes', label: 'Taxes', icon: Landmark, badge: counts.taxes },
    { key: 'expenses', label: 'Expenses', icon: Receipt, badge: counts.expenses },
    { key: 'plan', label: 'Plan', icon: TrendingUp },
  ];
}

const RESET_PLAN = createResetPlan({ appId: APP_ID, basePath: BASE_PATH });

interface Loaded {
  database: AppDatabase;
  data: AppData;
}

/** Every store. The old `data` store stays listed so the one-time move can read it. */
const ALL_STORES = [DATA_STORE, ...LIST_STORES, STORES.fields, ACHIEVEMENTS_STORE];

/** Reads the budget and plan from the per-record stores (#266). */
async function loadData(database: AppDatabase): Promise<AppData> {
  const [incomeRows, taxes, expenses, fields] = await Promise.all([
    database.loadList<unknown>(STORES.income),
    database.loadList<unknown>(STORES.taxes),
    database.loadList<unknown>(STORES.expenses),
    database.loadFields(STORES.fields),
  ]);
  return joinData({ incomeRows, taxes, expenses, fields });
}

/** Saves only the rows and values that changed, so two tabs editing different rows keep both edits (#152). */
function saveData(database: AppDatabase, data: AppData): void {
  const byId = (row: { id: string }) => row.id;
  void database.saveList(STORES.income, data.incomeRows, byId);
  void database.saveList(STORES.taxes, data.taxes, byId);
  void database.saveList(STORES.expenses, data.expenses, byId);
  void database.saveFields(STORES.fields, { timeframe: data.timeframe, plan: data.plan });
}

/**
 * Opens the database, moves data saved by earlier versions once (localStorage, then the one
 * `data` document into per-record stores), then reads it.
 */
async function load(): Promise<Loaded> {
  const database = await openAppDatabase({ appId: APP_ID, stores: ALL_STORES, version: DATABASE_VERSION });
  const moved = await migrateFromLocalStorage({
    appId: APP_ID,
    database,
    keys: [LEGACY_DATA_KEY],
    copy: async (old) => {
      let parsed: unknown = null;
      try {
        parsed = JSON.parse(old[LEGACY_DATA_KEY] ?? 'null');
      } catch {
        // unreadable old data was already ignored by the old version
      }
      const data = sanitizeData(parsed);
      if (!data) return { [DATA_STORE]: 0 };
      if (!(await database.saveDoc(DATA_STORE, data))) throw new Error('Could not save the moved data');
      return { [DATA_STORE]: 1 };
    },
  });
  // Starting on an empty database after a failed move would let a later retry overwrite new edits.
  if (moved === 'failed') throw new Error('Could not move saved data');
  // Wad 0.5 saved everything as one document. Move it into per-record stores, checking the result
  // loads back the same before the old document is deleted (#266).
  const split = await splitDocStore({
    appId: APP_ID,
    database,
    from: DATA_STORE,
    split: (old) => {
      const data = sanitizeData(old);
      return data ? splitData(data) : null;
    },
    check: async (old) => JSON.stringify(await loadData(database)) === JSON.stringify(sanitizeData(old)),
  });
  if (split === 'failed') throw new Error('Could not move saved data');
  return { database, data: await loadData(database) };
}

export default function App() {
  const startup = useStartupLoad(load);
  if (startup.status === 'ready') return <MainApp database={startup.value.database} initialData={startup.value.data} />;
  return <StartupScreen appName={SITE.name} failure={startup.status === 'failed' ? { unavailable: startup.unavailable } : undefined} />;
}

function MainApp({ database, initialData }: { database: AppDatabase; initialData: AppData }) {
  const [tab, setTab] = useState<TabKey>('income');
  const [data, setData] = useState<AppData>(initialData);
  const [menuOpen, setMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [chooserOpen, setChooserOpen] = useState(false);
  const [fabPosition, setFabPosition] = useState<FloatingPosition | null>(loadAddButton);
  const [focusRow, setFocusRow] = useState<{ tab: AddTab; id: string } | null>(null);
  const [acknowledged, setAcknowledged] = useState(() => hasAcknowledgedLegalNotice(APP_ID));
  const { toast, showToast, dismissToast } = useToast();
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const isPhone = useMediaQuery('(max-width: 767px)');
  const { install, installed } = useInstallPrompt(SITE.fullName);

  useEffect(() => {
    void registerServiceWorker(BASE_PATH, { dev: import.meta.env.DEV });
  }, []);

  const updateData = useCallback((changes: Partial<AppData>) => {
    setData((current) => ({ ...current, ...changes }));
  }, []);

  // Local achievements (#125). Saved in their own store, never in backups; Reset deletes the database.
  // Only edits the person makes on a tab are checked; startup and backup imports earn nothing.
  const achievements = useMemo(() => createAchievements({ database, list: WAD_ACHIEVEMENTS }), [database]);
  useEffect(() => {
    void achievements.load();
  }, [achievements]);
  const editSection = useCallback(
    (section: WadEditSection, changes: Partial<AppData>) => {
      const next = { ...data, ...changes };
      updateData(changes);
      for (const id of achievementsForEdit(section, next)) achievements.earn(id);
    },
    [data, updateData, achievements]
  );

  const firstSave = useRef(true);
  useEffect(() => {
    // The loaded data is already stored. Saving it again would only be a no-op diff.
    if (firstSave.current) {
      firstSave.current = false;
      return;
    }
    saveData(database, data);
  }, [data, database]);

  // Another tab saved: show its changes here, so this tab doesn't save over them (#152).
  useEffect(
    () =>
      database.onChangedElsewhere((stores) => {
        if (![...LIST_STORES, STORES.fields].some((store) => stores.has(store))) return;
        void loadData(database).then(setData);
      }),
    [database]
  );

  const changeDisplay = useCallback(
    (to: DisplayTimeframe) => {
      if (to === data.timeframe) return;
      const converted = convertDisplayPeriod(data.taxes, data.expenses, data.timeframe, to);
      updateData({ timeframe: to, ...converted });
    },
    [data.taxes, data.expenses, data.timeframe, updateData]
  );

  const income = totalIncome(data.incomeRows, data.timeframe);
  const taxes = totalTaxes(data.taxes, income);
  const expenses = totalExpenses(data.expenses);
  const net = income - taxes - expenses;
  const tabs = useMemo(() => buildTabs(data), [data]);

  const menuProps = useMemo(
    () => ({
      exportData: () => ({ version: DATA_VERSION, data }),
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
            summary: `This replaces your ${SITE.name} data on this device with the backup${backup.exportedAt ? ` from ${backup.exportedAt}` : ''}.`,
            apply: () => updateData(next),
          },
        };
      },
    }),
    [data, updateData]
  );

  const addTab: AddTab | null = tab === 'plan' ? null : tab;
  const canAdd =
    addTab === 'income'
      ? data.incomeRows.length < MAX_ROWS
      : addTab === 'taxes'
        ? data.taxes.length < MAX_ROWS
        : data.expenses.length < MAX_ROWS;

  const handleFabMove = (position: FloatingPosition) => {
    setFabPosition(position);
    saveAddButton(position);
  };

  // Adds a blank row to the active tab and focuses its name field.
  const addEntry = () => {
    if (!addTab || !canAdd) return;
    setChooserOpen(false);
    if (addTab === 'income') {
      const row = newIncomeRow();
      editSection('income', { incomeRows: [...data.incomeRows, row] });
      setFocusRow({ tab: addTab, id: row.id });
    } else if (addTab === 'taxes') {
      const row = { id: newId(), name: 'New tax', mode: 'dollar' as const, value: 0 };
      editSection('taxes', { taxes: [...data.taxes, row] });
      setFocusRow({ tab: addTab, id: row.id });
    } else {
      const row = { id: newId(), name: '', type: 'Bill', amount: 0 };
      editSection('expenses', { expenses: [...data.expenses, row] });
      setFocusRow({ tab: addTab, id: row.id });
    }
  };

  const focusIdFor = (t: AddTab) => (focusRow?.tab === t ? focusRow.id : null);

  // Deleting a row shows an Undo toast that puts it back where it was, with Undo working on the latest data.
  const undoAction = (onAction: () => void) => ({ action: { label: 'Undo', onAction } });

  const deleteIncome = (id: string) => {
    const deleted = captureRow(data.incomeRows, id);
    if (!deleted) return;
    showToast(
      'Deleted income.',
      undoAction(() => setData((current) => ({ ...current, incomeRows: restoreRowAt(current.incomeRows, deleted.item, deleted.index) })))
    );
  };
  const deleteTax = (id: string) => {
    const deleted = captureRow(data.taxes, id);
    if (!deleted) return;
    showToast(
      'Deleted tax.',
      undoAction(() => setData((current) => ({ ...current, taxes: restoreRowAt(current.taxes, deleted.item, deleted.index) })))
    );
  };
  const deleteExpense = (id: string) => {
    const deleted = captureRow(data.expenses, id);
    if (!deleted) return;
    showToast(
      'Deleted expense.',
      undoAction(() => setData((current) => ({ ...current, expenses: restoreRowAt(current.expenses, deleted.item, deleted.index) })))
    );
  };

  const PLAN_NAMES: Record<PlanCalculator, string> = {
    savingsGoal: 'Savings goal',
    compoundInterest: 'Compound interest',
    investmentReturn: 'Investment return',
  };

  // Clearing a Plan calculator shows an Undo toast that puts its values back.
  const clearCalculator = (key: PlanCalculator) => {
    const before = data.plan[key];
    // Nothing entered: clearing changes nothing, so no toast.
    if (JSON.stringify(before) === JSON.stringify(emptyPlan()[key])) return;
    showToast('Cleared ' + PLAN_NAMES[key] + '.', {
      action: {
        label: 'Undo',
        onAction: () => setData((current) => ({ ...current, plan: restoreCalculator(current.plan, key, before) })),
      },
    });
  };

  const handleInstall = async () => {
    const result = await install();
    if (result.outcome !== 'accepted') showToast(result.message);
  };

  return (
    <div className="app-shell">
      <AppChrome
        appName={SITE.name}
        byline={SITE.brandLine}
        iconSrc={import.meta.env.BASE_URL + 'wad-icon.png'}
        iconClassName="wad-mark"
        onOpenMenu={() => setMenuOpen(true)}
        menuButtonRef={menuButtonRef}
        menuOpen={menuOpen}
        headerBelow={
          <dl className="summary" aria-label="Budget summary">
            <div className="summary-net">
              <dt className="muted small">Net income / {PER_LABELS[data.timeframe]}</dt>
              <dd className={net >= 0 ? 'amount-positive' : 'amount-negative'}>{formatCurrency(net)}</dd>
            </div>
            <div>
              <dt className="muted small">Income</dt>
              <dd className="amount-positive">{formatCurrency(income)}</dd>
            </div>
            <div>
              <dt className="muted small">Taxes</dt>
              <dd className="amount-negative">{formatCurrency(taxes)}</dd>
            </div>
            <div>
              <dt className="muted small">Expenses</dt>
              <dd className="amount-negative">{formatCurrency(expenses)}</dd>
            </div>
          </dl>
        }
        tabs={tabs}
        activeTab={tab}
        onTabChange={setTab}
        swipe={isPhone}
      />

      <main className="app-main">
        {tab === 'income' && (
          <IncomeView
            rows={data.incomeRows}
            onChange={(incomeRows) => editSection('income', { incomeRows })}
            display={data.timeframe}
            onDisplayChange={changeDisplay}
            total={income}
            focusId={focusIdFor('income')}
            onDelete={deleteIncome}
          />
        )}
        {tab === 'taxes' && (
          <TaxesView
            taxes={data.taxes}
            onChange={(next) => editSection('taxes', { taxes: next })}
            display={data.timeframe}
            onDisplayChange={changeDisplay}
            income={income}
            total={taxes}
            focusId={focusIdFor('taxes')}
            onDelete={deleteTax}
          />
        )}
        {tab === 'expenses' && (
          <ExpensesView
            expenses={data.expenses}
            onChange={(next) => editSection('expenses', { expenses: next })}
            display={data.timeframe}
            onDisplayChange={changeDisplay}
            total={expenses}
            focusId={focusIdFor('expenses')}
            onDelete={deleteExpense}
          />
        )}
        {tab === 'plan' && <PlanView plan={data.plan} onChange={(plan) => editSection('plan', { plan })} onClear={clearCalculator} />}
      </main>

      {addTab && (
        <FloatingAddButton label="Add" position={fabPosition} onPositionChange={handleFabMove} onPress={() => setChooserOpen(true)} />
      )}

      {chooserOpen && addTab && (
        <AddChooserSheet
          tab={addTab}
          canAdd={canAdd}
          onClose={() => setChooserOpen(false)}
          onAdd={addEntry}
          onImport={() => {
            setChooserOpen(false);
            setImportOpen(true);
          }}
        />
      )}

      <SaveFailureBanner appId={APP_ID} exportData={menuProps.exportData} />

      <SideMenu
        id="app-menu"
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        restoreFocusRef={menuButtonRef}
        appId={APP_ID}
        database={database}
        appName={SITE.name}
        installName={SITE.fullName}
        portalName={SITE.portalName}
        portalUrl={SITE.portalUrl}
        extraItems={
          <>
            <AchievementsMenuEntry
              achievements={achievements}
              onOpen={() => {
                setMenuOpen(false);
                setAchievementsOpen(true);
              }}
            />
          </>
        }
        onOpenHelp={() => setHelpOpen(true)}
        onOpenAbout={() => setAboutOpen(true)}
        onInstall={() => void handleInstall()}
        installed={installed}
        resetDescription={`This erases your ${SITE.name} data on this device, then reloads.`}
        resetPlan={RESET_PLAN}
        {...menuProps}
      />
      {importOpen && (
        <ImportSheet
          data={data}
          kicker={addTab ? CHOOSER_KICKERS[addTab] : 'Wad'}
          onClose={() => setImportOpen(false)}
          onImport={(changes, message) => {
            if (Object.keys(changes).length) updateData(changes);
            setImportOpen(false);
            showToast(message);
          }}
        />
      )}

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

      <AchievementsScreen
        achievements={achievements}
        open={achievementsOpen}
        onClose={() => setAchievementsOpen(false)}
        restoreFocusRef={menuButtonRef}
      />
      <AchievementToast achievements={achievements} />

      <Toast toast={toast} onDismiss={dismissToast} />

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
