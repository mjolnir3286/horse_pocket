import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Calculator, ChevronRight, FolderOpen, RotateCcw } from 'lucide-react';
import {
  ACHIEVEMENTS_STORE,
  AboutSheet,
  AchievementToast,
  AchievementsMenuEntry,
  AchievementsScreen,
  AppChrome,
  FullScreenView,
  HeaderSearch,
  HelpSheet,
  LegalNotice,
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
  useInstallPrompt,
  useMediaQuery,
  useStartupLoad,
  useToast,
  type AppDatabase,
  type TabDef,
  type ValidBackup,
} from '@hp/shared';
import { APP_ID, BASE_PATH, SITE } from './config/site';
import { weldingChartLinks } from './lib/welding';
import { HELP } from './config/help';
import { JOCKEY_ACHIEVEMENTS, type AchievementId } from './lib/achievements';
import {
  DATA_VERSION,
  DB_VERSION,
  EMPTY_DATA,
  FIELDS_STORE,
  LINKS_STORE,
  LIST_STORES,
  SATELLITES_STORE,
  SITES_STORE,
  dataFields,
  sanitizeData,
  type AppData,
} from './lib/data';
import { resetCalculator } from './lib/reset';
import { CALCULATORS, CATEGORIES, calculatorById } from './registry/calculators';
import { REFERENCES, REFERENCE_GROUPS } from './registry/references';
import type { CategoryId, ComputeResult, FieldValues, ReferenceViewId } from './registry/types';
import { SchemaCalculator } from './components/SchemaCalculator';
import { CALCULATOR_VIEWS, REFERENCE_VIEWS } from './components/views';

type TabKey = 'calculator' | 'reference';

const TABS: readonly TabDef<TabKey>[] = [
  { key: 'calculator', label: 'Calculator', icon: Calculator },
  { key: 'reference', label: 'Reference', icon: BookOpen },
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
  const [fields, sites, satellites, links] = await Promise.all([
    database.loadFields(FIELDS_STORE),
    database.loadList(SITES_STORE),
    database.loadList(SATELLITES_STORE),
    database.loadList(LINKS_STORE),
  ]);
  return sanitizeData({ ...fields, sites, satellites, links }) ?? EMPTY_DATA;
}

/** Writes only the parts that changed: the field store, then each saved list. */
function saveData(database: AppDatabase, prev: AppData, next: AppData) {
  if (prev.lastCalc !== next.lastCalc || prev.degrees !== next.degrees || prev.history !== next.history || prev.inputs !== next.inputs) {
    void database.saveFields(FIELDS_STORE, dataFields(next));
  }
  if (prev.sites !== next.sites) void database.saveList(SITES_STORE, next.sites, (s) => s.id);
  if (prev.satellites !== next.satellites) void database.saveList(SATELLITES_STORE, next.satellites, (s) => s.id);
  if (prev.links !== next.links) void database.saveList(LINKS_STORE, next.links, (l) => l.id);
}

export default function App() {
  const startup = useStartupLoad(load);
  if (startup.status === 'ready') return <MainApp database={startup.value.database} initialData={startup.value.data} />;
  return <StartupScreen appName={SITE.name} failure={startup.status === 'failed' ? { unavailable: startup.unavailable } : undefined} />;
}

function MainApp({ database, initialData }: { database: AppDatabase; initialData: AppData }) {
  // Local achievements. Created once; saved records load at start, and nothing is awarded on load.
  const [achievements] = useState(() => createAchievements({ database, list: JOCKEY_ACHIEVEMENTS }));
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  useEffect(() => {
    void achievements.load();
  }, [achievements]);
  const award = useCallback((id: AchievementId) => achievements.earn(id), [achievements]);

  const [tab, setTab] = useState<TabKey>('calculator');
  const [data, setData] = useState<AppData>(initialData);
  const dataRef = useRef(initialData);
  const [menuOpen, setMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [category, setCategory] = useState<CategoryId | null>(null);
  const [reference, setReference] = useState<ReferenceViewId | null>(null);
  // The Reference tab's header search. Not saved.
  const [query, setQuery] = useState('');
  const [acknowledged, setAcknowledged] = useState(() => hasAcknowledgedLegalNotice(APP_ID));
  const { toast, showToast, dismissToast } = useToast();
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const isPhone = useMediaQuery('(max-width: 767px)');
  const { install, installed } = useInstallPrompt(SITE.fullName);

  useEffect(() => {
    void registerServiceWorker(BASE_PATH, { dev: import.meta.env.DEV });
  }, []);

  // Gold foil for calculators, silver titanium for references. On the root, so menus and toasts follow.
  const metal = reference || (tab === 'reference' && !category) ? 'silver' : 'gold';
  useEffect(() => {
    document.documentElement.dataset.metal = metal;
  }, [metal]);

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

  const calc = calculatorById(data.lastCalc);
  // Bumped on Reset so the calculator redraws, clearing state it keeps outside the saved inputs (a typed code, an error).
  const [resetCount, setResetCount] = useState(0);
  const resetLabel = calc.id === 'standard' ? 'Clear' : 'Reset form';
  const resetForm = () => {
    update((d) => resetCalculator(d, calc.id));
    setResetCount((n) => n + 1);
  };

  const openCalculator = useCallback(
    (id: string) => {
      setCategory(null);
      setReference(null);
      setTab('calculator');
      update((d) => ({ ...d, lastCalc: id }));
      window.scrollTo({ top: 0 });
    },
    [update]
  );

  const onSchemaChange = (values: FieldValues, result: ComputeResult) => {
    update((d) => ({ ...d, inputs: { ...d.inputs, [calc.id]: values } }));
    if (result?.ok) award(calc.id === 'subnet' ? 'subnet' : 'first-calc');
  };

  const menuProps = useMemo(
    () => ({
      exportData: () => ({ version: DATA_VERSION, data }),
      // Only the shared checks have run. Check the version, then rebuild from known fields.
      prepareImport: (backup: ValidBackup) => {
        if (backup.dataVersion > DATA_VERSION) return { ok: false as const, error: 'That backup is from a newer Jockey.' };
        const next = sanitizeData(backup.data);
        if (!next) return { ok: false as const, error: "File couldn't be read." };
        return {
          ok: true as const,
          pending: {
            summary: `Replace your saved data with this backup? It has ${next.sites.length} sites, ${next.satellites.length} satellites, and ${next.links.length} setups.`,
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

  const calcProps = { data, update, award, showToast, openCalculator };
  const CalculatorView = calc.kind === 'custom' ? CALCULATOR_VIEWS[calc.view] : null;
  const converterCategory = data.inputs.converter?.category ?? 'length';
  const relatedRefs =
    calc.id === 'welding'
      ? weldingChartLinks(data.inputs.welding ?? {})
      : calc.id === 'converter' && converterCategory !== 'speed'
        ? []
        : calc.refs;
  const chart = REFERENCES.find((r) => r.id === reference) ?? null;
  const ReferenceView = chart ? REFERENCE_VIEWS[chart.id] : null;

  const q = query.trim().toLowerCase();
  const found = REFERENCES.filter((r) => !q || `${r.name} ${r.blurb} ${r.keywords}`.toLowerCase().includes(q));

  return (
    <div className="app-shell">
      <AppChrome
        appName={SITE.name}
        byline={SITE.brandLine}
        iconSrc={`${import.meta.env.BASE_URL}favicon.svg`}
        onOpenMenu={() => setMenuOpen(true)}
        menuButtonRef={menuButtonRef}
        menuOpen={menuOpen}
        headerBelow={<HeaderSearch tabKey={tab} mode="local" value={query} onValueChange={setQuery} placeholder="Search references" />}
        headerBelowHidden={tab !== 'reference'}
        tabs={TABS}
        activeTab={tab}
        onTabChange={setTab}
        swipe={isPhone}
      />

      <main className="app-main">
        {tab === 'calculator' ? (
          <section className="view" aria-labelledby="calc-title">
            <div className="calc-head">
              <div className="calc-head-row">
                <h2 id="calc-title" className="view-title">
                  {calc.name}
                </h2>
                <button type="button" className="ghost-btn icon-btn calc-reset" aria-label={resetLabel} title={resetLabel} onClick={resetForm}>
                  <RotateCcw size={17} aria-hidden="true" />
                </button>
              </div>
              {relatedRefs.length > 0 && (
                <div className="chip-row is-wrap" role="group" aria-label="Related references">
                  {relatedRefs.map((id) => {
                    const r = REFERENCES.find((x) => x.id === id);
                    return r ? (
                      <button key={id} type="button" className="chip ref-link" onClick={() => setReference(r.id)}>
                        <BookOpen size={13} aria-hidden="true" />
                        {r.name}
                      </button>
                    ) : null;
                  })}
                </div>
              )}
            </div>
            {calc.kind === 'schema' ? (
              <SchemaCalculator key={`${calc.id}:${resetCount}`} schema={calc.schema} values={data.inputs[calc.id] ?? {}} onChange={onSchemaChange} showToast={showToast} />
            ) : (
              CalculatorView && <CalculatorView key={`${calc.id}:${resetCount}`} {...calcProps} />
            )}
          </section>
        ) : (
          <section className="view" aria-label="Reference">
            {found.length === 0 && <p className="muted">No matches.</p>}
            {REFERENCE_GROUPS.map((group) => {
              const items = found.filter((r) => r.group === group.id);
              return items.length ? (
                <div key={group.id} className="ref-group">
                  <h2 className="ref-heading">{group.name}</h2>
                  <ul className="pick-list">
                    {items.map((r) => (
                      <li key={r.id}>
                        <button type="button" className="pick-row" onClick={() => setReference(r.id)}>
                          <span>
                            <strong>{r.name}</strong>
                            <small>{r.blurb}</small>
                          </span>
                          <ChevronRight size={18} aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null;
            })}
          </section>
        )}
      </main>

      <FullScreenView
        open={category !== null}
        onClose={() => setCategory(null)}
        title={CATEGORIES.find((c) => c.id === category)?.name ?? ''}
        restoreFocusRef={menuButtonRef}
        layout="chrome"
      >
        <ul className="pick-list">
          {CALCULATORS.filter((c) => c.category === category).map((c) => (
            <li key={c.id}>
              <button type="button" className={`pick-row${c.id === calc.id ? ' is-on' : ''}`} onClick={() => openCalculator(c.id)}>
                <span>
                  <strong>{c.name}</strong>
                  <small>{c.blurb}</small>
                </span>
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </FullScreenView>

      <FullScreenView open={chart !== null} onClose={() => setReference(null)} title={chart?.name ?? ''} className="ref-view">
        {ReferenceView && <ReferenceView key={chart!.id} award={award} />}
      </FullScreenView>

      <SaveFailureBanner appId={APP_ID} exportData={menuProps.exportData} />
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
            {/* app.css lifts these above Help and About. */}
            <div className="menu-categories" role="group" aria-label="Calculators">
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className="drawer-item"
                  onClick={() => {
                    setMenuOpen(false);
                    setCategory(c.id);
                  }}
                >
                  <FolderOpen size={17} aria-hidden="true" />
                  <span>{c.name}</span>
                </button>
              ))}
            </div>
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
