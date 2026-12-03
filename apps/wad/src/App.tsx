import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Landmark, Menu, Receipt, TrendingUp, Wallet } from 'lucide-react';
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
  registerServiceWorker,
  useInstallPrompt,
  useMediaQuery,
  saveUserData,
  SaveFailureBanner,
  type TabDef,
  type ValidBackup,
} from '@hp/shared';
import { APP_ID, BASE_PATH, LEGAL_DETAILS, SITE } from './config/site';
import { HELP } from './config/help';
import { DATA_KEY, DATA_VERSION, PER_LABELS, emptyData, sanitizeData, type AppData, type DisplayTimeframe } from './lib/data';
import { convertDisplayPeriod, formatCurrency, totalExpenses, totalIncome, totalTaxes } from './lib/money';
import IncomeView from './components/IncomeView';
import TaxesView from './components/TaxesView';
import ExpensesView from './components/ExpensesView';
import PlanView from './components/PlanView';

type TabKey = 'income' | 'taxes' | 'expenses' | 'plan';

const TABS: readonly TabDef<TabKey>[] = [
  { key: 'income', label: 'Income', icon: Wallet },
  { key: 'taxes', label: 'Taxes', icon: Landmark },
  { key: 'expenses', label: 'Expenses', icon: Receipt },
  { key: 'plan', label: 'Plan', icon: TrendingUp },
];

const RESET_PLAN = createResetPlan({ appId: APP_ID, basePath: BASE_PATH });

export default function App() {
  const [tab, setTab] = useState<TabKey>('income');
  const [data, setData] = useState<AppData>(() => readStorage(DATA_KEY, sanitizeData, emptyData()));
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

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const updateData = useCallback((changes: Partial<AppData>) => {
    setData((current) => ({ ...current, ...changes }));
  }, []);

  useEffect(() => {
    saveUserData(DATA_KEY, data);
  }, [data]);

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
                <img className="wad-mark" src={`${import.meta.env.BASE_URL}wad-icon.png`} alt="" width="28" height="28" />
                <h1 className="brand-title">{SITE.name}</h1>
              </div>
            </div>
            {!installed && (
              <div className="header-actions">
                <button type="button" className="secondary-btn pill-btn" onClick={() => void handleInstall()} title={`Install ${SITE.name}`}>
                  <Download size={13} aria-hidden="true" />
                  Install
                </button>
              </div>
            )}
          </div>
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
        </header>
        <TabBar tabs={TABS} active={tab} onChange={setTab} swipe={isPhone} />
      </div>

      <main className="app-main">
        {tab === 'income' && (
          <IncomeView
            rows={data.incomeRows}
            onChange={(incomeRows) => updateData({ incomeRows })}
            display={data.timeframe}
            onDisplayChange={changeDisplay}
            total={income}
          />
        )}
        {tab === 'taxes' && (
          <TaxesView
            taxes={data.taxes}
            onChange={(next) => updateData({ taxes: next })}
            display={data.timeframe}
            onDisplayChange={changeDisplay}
            income={income}
            total={taxes}
          />
        )}
        {tab === 'expenses' && (
          <ExpensesView
            expenses={data.expenses}
            onChange={(next) => updateData({ expenses: next })}
            display={data.timeframe}
            onDisplayChange={changeDisplay}
            total={expenses}
          />
        )}
        {tab === 'plan' && <PlanView plan={data.plan} onChange={(plan) => updateData({ plan })} />}
      </main>

      <SaveFailureBanner appId={APP_ID} exportData={menuProps.exportData} />

      <SideMenu
        id="app-menu"
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        restoreFocusRef={menuButtonRef}
        appId={APP_ID}
        appName={SITE.name}
        portalName={SITE.portalName}
        portalUrl={SITE.portalUrl}
        onOpenHelp={() => setHelpOpen(true)}
        onOpenAbout={() => setAboutOpen(true)}
        onInstall={() => void handleInstall()}
        installed={installed}
        dataNote="Your budget and plan are saved on this device only. Clearing browser data erases them, so export a backup now and then."
        resetDescription={`This erases your ${SITE.name} data on this device, then reloads.`}
        resetPlan={RESET_PLAN}
        {...menuProps}
      />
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
