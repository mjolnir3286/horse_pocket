import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpenCheck,
  ClipboardList,
  FileDown,
  FileUp,
  Flag,
  Library,
  Pencil,
  RotateCcw,
  Share2,
  Shuffle,
} from 'lucide-react';
import {
  ACHIEVEMENTS_STORE,
  AboutSheet,
  AppChrome,
  ConfirmSheet,
  AchievementToast,
  AchievementsMenuEntry,
  AchievementsScreen,
  EmptyMatches,
  FloatingAddButton,
  FullScreenView,
  HeaderSearch,
  HelpSheet,
  LegalNotice,
  ModalSheet,
  SaveFailureBanner,
  SideMenu,
  StartupScreen,
  Toast,
  useToast,
  useBackToClose,
  TrashDeleteButton,
  useSaveOrShare,
  acknowledgeLegalNotice,
  createAchievements,
  createResetPlan,
  discussionsCategoryUrl,
  downloadTextFile,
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
import { captureDeletedQuestion, captureDeletedResult, restoreDeletedQuestion, restoreDeletedResult } from './lib/undo';
import { LEAF_ACHIEVEMENTS } from './lib/achievements';
import {
  bankImportMessage,
  bankShareFilename,
  planBankImport,
  serializeBankJson,
  slugifyFilename,
  type SkippedQuestion,
} from './lib/bankJson';
import {
  DATA_STORE,
  DATA_VERSION,
  MAX_RESULTS,
  NAME_MAX,
  buildQuestionLookup,
  newId,
  questionsInBanks,
  recordSessionStats,
  resolveQuizQuestions,
  sanitizeData,
  type AppData,
  type Bank,
  type GradedMode,
  type Question,
  type Quiz,
  type QuizResult,
  type SelectManyScoring,
} from './lib/data';
import { drawMostMissedQuestionIds, drawRandomQuestionIds, scoreBand } from './lib/quizEngine';
import { createStarterData } from './lib/starter';
import AutoQuizSheet from './components/AutoQuizSheet';
import BankAddSheet from './components/BankAddSheet';
import FlashcardsView, { type AutoAdvanceSeconds } from './components/FlashcardsView';
import ImportBankSheet from './components/ImportBankSheet';
import QuestionFormSheet from './components/QuestionFormSheet';
import QuizFormSheet from './components/QuizFormSheet';
import QuizSessionView from './components/QuizSessionView';
import StartQuizSheet from './components/StartQuizSheet';

type TabKey = 'quiz' | 'banks' | 'results';

const TABS: readonly TabDef<TabKey>[] = [
  { key: 'quiz', label: 'Quiz', icon: BookOpenCheck },
  { key: 'banks', label: 'Banks', icon: Library },
  { key: 'results', label: 'Results', icon: ClipboardList },
];

const RESET_PLAN = createResetPlan({ appId: APP_ID, basePath: BASE_PATH });
const ALL_STORES = [DATA_STORE, ACHIEVEMENTS_STORE] as const;

type ActiveSession =
  | {
      kind: 'graded';
      quizId: string;
      quizName: string;
      mode: GradedMode;
      questions: Question[];
      selectManyScoring: SelectManyScoring;
    }
  | {
      kind: 'flashcards';
      quizName: string;
      questions: Question[];
      shuffle: boolean;
      autoAdvance: AutoAdvanceSeconds;
    };

interface Loaded {
  database: AppDatabase;
  data: AppData;
}

async function loadData(database: AppDatabase): Promise<AppData> {
  const raw = await database.loadFields(DATA_STORE);
  const sanitized = sanitizeData(raw);
  if (sanitized) return sanitized;
  // True first run: seed the starter bank and starter quiz once.
  const starter = createStarterData();
  await database.saveFields(DATA_STORE, { ...starter });
  return starter;
}

async function load(): Promise<Loaded> {
  const database = await openAppDatabase({ appId: APP_ID, stores: [...ALL_STORES] });
  const data = await loadData(database);
  return { database, data };
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function typeLabel(type: Question['type']): string {
  if (type === 'true-false') return 'True / False';
  if (type === 'select-many') return 'Select many';
  return 'Multiple choice';
}

export default function App() {
  const startup = useStartupLoad(load);
  if (startup.status === 'ready') {
    return <MainApp database={startup.value.database} initialData={startup.value.data} />;
  }
  return (
    <StartupScreen
      appName={SITE.name}
      failure={startup.status === 'failed' ? { unavailable: startup.unavailable } : undefined}
    />
  );
}

function MainApp({ database, initialData }: { database: AppDatabase; initialData: AppData }) {
  const [tab, setTab] = useState<TabKey>('quiz');
  const [data, setData] = useState<AppData>(initialData);
  const [selectedBankId, setSelectedBankId] = useState<string | null>(null);
  const [bankSearch, setBankSearch] = useState('');
  // Header search text for the Quiz, Banks, and Results lists. Not saved; HeaderSearch clears it when the tab changes.
  const [listSearch, setListSearch] = useState('');
  const [flaggedOnly, setFlaggedOnly] = useState(false);

  const [session, setSession] = useState<ActiveSession | null>(null);
  const [startQuizTarget, setStartQuizTarget] = useState<Quiz | null>(null);

  // Forms / modals
  const [quizFormOpen, setQuizFormOpen] = useState(false);
  const [autoQuizOpen, setAutoQuizOpen] = useState(false);
  const [editingQuiz, setEditingQuiz] = useState<Quiz | null>(null);
  const [bankFormOpen, setBankFormOpen] = useState(false);
  const [editingBank, setEditingBank] = useState<Bank | null>(null);
  const [bankNameDraft, setBankNameDraft] = useState('');
  const [questionFormOpen, setQuestionFormOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [bankAddOpen, setBankAddOpen] = useState(false);

  // Chrome & shared sheets
  const [menuOpen, setMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const [fabPosition, setFabPosition] = useState<FloatingPosition | null>(loadAddButton);
  const [acknowledged, setAcknowledged] = useState(() => hasAcknowledgedLegalNotice(APP_ID));
  const { toast, showToast, dismissToast } = useToast();
  /** A bank or quiz waiting for the delete confirm. */
  const [confirmDelete, setConfirmDelete] = useState<{ kind: 'bank' | 'quiz'; id: string; name: string } | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const isPhone = useMediaQuery('(max-width: 767px)');
  const { install, installed } = useInstallPrompt(SITE.fullName);

  const achievements = useMemo(
    () => createAchievements({ database, list: LEAF_ACHIEVEMENTS }),
    [database]
  );

  useEffect(() => {
    void registerServiceWorker(BASE_PATH, { dev: import.meta.env.DEV });
  }, []);


  const updateData = useCallback(
    (next: AppData) => {
      setData(next);
      void database.saveFields(DATA_STORE, { ...next });
    },
    [database]
  );

  /** Changes the latest data (used by Undo, so edits made while the toast showed aren't lost) and saves it. */
  const changeData = useCallback(
    (change: (current: AppData) => AppData) => {
      setData((current) => {
        const next = change(current);
        void database.saveFields(DATA_STORE, { ...next });
        return next;
      });
    },
    [database]
  );

  useEffect(
    () =>
      database.onChangedElsewhere((stores) => {
        if (stores.has(DATA_STORE)) {
          void database.loadFields(DATA_STORE).then((raw) => {
            const clean = sanitizeData(raw);
            if (clean) setData(clean);
          });
        }
      }),
    [database]
  );

  const flaggedIds = useMemo(() => {
    const set = new Set<string>();
    for (const bank of data.banks) {
      for (const q of bank.questions) {
        if (q.flagged) set.add(q.id);
      }
    }
    return set;
  }, [data.banks]);

  const selectedBank = useMemo(
    () => (selectedBankId ? data.banks.find((b) => b.id === selectedBankId) ?? null : null),
    [data.banks, selectedBankId]
  );

  const handleToggleFlag = useCallback(
    (questionId: string) => {
      const now = new Date().toISOString();
      const nextBanks = data.banks.map((bank) => {
        const idx = bank.questions.findIndex((q) => q.id === questionId);
        if (idx === -1) return bank;
        const nextQuestions = bank.questions.map((q) =>
          q.id === questionId ? { ...q, flagged: !q.flagged } : q
        );
        return { ...bank, questions: nextQuestions, updatedAt: now };
      });
      updateData({ ...data, banks: nextBanks });
    },
    [data, updateData]
  );

  // ---------- Bank CRUD ----------
  const openNewBank = () => {
    setEditingBank(null);
    setBankNameDraft('');
    setBankFormOpen(true);
  };

  const openEditBank = (bank: Bank) => {
    setEditingBank(bank);
    setBankNameDraft(bank.name);
    setBankFormOpen(true);
  };

  const saveBankName = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = bankNameDraft.trim().slice(0, NAME_MAX);
    if (!trimmed) return;
    const now = new Date().toISOString();
    if (editingBank) {
      updateData({
        ...data,
        banks: data.banks.map((b) => (b.id === editingBank.id ? { ...b, name: trimmed, updatedAt: now } : b)),
      });
    } else {
      const created: Bank = {
        id: newId('bank'),
        name: trimmed,
        questions: [],
        createdAt: now,
        updatedAt: now,
      };
      updateData({ ...data, banks: [created, ...data.banks] });
      achievements.earn('bank-builder');
      setSelectedBankId(created.id);
    }
    setBankFormOpen(false);
  };

  const deleteBank = (bankId: string) => {
    const bank = data.banks.find((b) => b.id === bankId);
    const removedQIds = new Set(bank?.questions.map((q) => q.id) ?? []);
    const nextBanks = data.banks.filter((b) => b.id !== bankId);
    const nextQuizzes = data.quizzes.map((qz) => ({
      ...qz,
      bankIds: qz.bankIds.filter((id) => id !== bankId),
      questionIds: qz.questionIds.filter((id) => !removedQIds.has(id)),
    }));
    const nextStats = Object.fromEntries(
      Object.entries(data.questionStats).filter(([id]) => !removedQIds.has(id))
    );
    updateData({ ...data, banks: nextBanks, quizzes: nextQuizzes, questionStats: nextStats });
    if (selectedBankId === bankId) setSelectedBankId(null);
    showToast('Bank deleted.');
  };

  // ---------- Question CRUD ----------
  const saveQuestion = (question: Question, addAnother: boolean) => {
    if (!selectedBank) return;
    const now = new Date().toISOString();
    const exists = selectedBank.questions.some((q) => q.id === question.id);
    const nextBanks = data.banks.map((b) => {
      if (b.id !== selectedBank.id) return b;
      const questions = exists
        ? b.questions.map((q) => (q.id === question.id ? question : q))
        : [...b.questions, question];
      return { ...b, questions, updatedAt: now };
    });
    updateData({ ...data, banks: nextBanks });
    if (addAnother) showToast('Question saved.');
  };

  const deleteQuestion = (questionId: string) => {
    if (!selectedBank) return;
    const deleted = captureDeletedQuestion(data, selectedBank.id, questionId);
    const now = new Date().toISOString();
    const nextBanks = data.banks.map((b) =>
      b.id === selectedBank.id
        ? { ...b, questions: b.questions.filter((q) => q.id !== questionId), updatedAt: now }
        : b
    );
    const nextQuizzes = data.quizzes.map((qz) => ({
      ...qz,
      questionIds: qz.questionIds.filter((id) => id !== questionId),
    }));
    const nextStats = { ...data.questionStats };
    delete nextStats[questionId];
    updateData({ ...data, banks: nextBanks, quizzes: nextQuizzes, questionStats: nextStats });
    showToast(
      'Question deleted.',
      deleted ? { action: { label: 'Undo', onAction: () => changeData((current) => restoreDeletedQuestion(current, deleted)) } } : undefined
    );
  };

  // ---------- Import / Export ----------
  const handleImportBank = (payload: {
    bankId: string | null;
    newBankName: string;
    questions: Question[];
    skipped: SkippedQuestion[];
  }) => {
    // Additive: questions go into the chosen bank, or into a bank with the same name, and questions
    // already there are skipped instead of added twice.
    const plan = planBankImport(data.banks, payload, new Date().toISOString());
    if (plan.bankId === null) {
      showToast('Bank limit reached.');
      return;
    }
    if (plan.added > 0) updateData({ ...data, banks: plan.banks });
    if (!plan.merged) achievements.earn('bank-builder');
    setSelectedBankId(plan.bankId);
    showToast(bankImportMessage(plan, payload.skipped.length));
  };

  /**
   * Share on a bank, like Share on a Couch or Loft list: the Save file / Share chooser where files can
   * be shared, otherwise a download. The file is the bank's clean Leaf JSON, without flags or stats.
   */
  const bankShare = useSaveOrShare();
  const shareBank = (bank: Bank) =>
    bankShare.start(
      () => ({
        filename: bankShareFilename(bank.name),
        text: serializeBankJson(bank.name, bank.questions),
        title: bank.name,
      }),
      bank.id
    );
  const bankShareError = bankShare.error && (
    <p className="hp-form-error" role="status">
      {bankShare.error}
    </p>
  );

  const exportQuiz = (quiz: Quiz) => {
    const qs = resolveQuizQuestions(quiz, data.banks);
    downloadTextFile(slugifyFilename(quiz.name), serializeBankJson(quiz.name, qs));
  };

  // ---------- Quiz CRUD ----------
  const saveQuiz = (quiz: Quiz) => {
    const exists = data.quizzes.some((q) => q.id === quiz.id);
    const nextQuizzes = exists
      ? data.quizzes.map((q) => (q.id === quiz.id ? quiz : q))
      : [quiz, ...data.quizzes];
    updateData({ ...data, quizzes: nextQuizzes });
  };

  const deleteQuiz = (quizId: string) => {
    updateData({ ...data, quizzes: data.quizzes.filter((q) => q.id !== quizId) });
    showToast('Quiz deleted.');
  };

  /** Latest top missed questions for a Most Missed quiz, from its current banks and stats. */
  const mostMissedIdsFor = (quiz: Quiz) => {
    const available = questionsInBanks(quiz.bankIds, data.banks);
    const count = Math.max(1, Math.min(available.length, quiz.questionCount));
    return drawMostMissedQuestionIds(
      available.map((q) => q.id),
      data.questionStats,
      count
    );
  };

  const reshuffleQuiz = (quiz: Quiz) => {
    const available = questionsInBanks(quiz.bankIds, data.banks);
    if (available.length === 0) {
      showToast('No questions in the selected banks.');
      return;
    }
    const count = Math.max(1, Math.min(available.length, quiz.questionCount));
    const nextIds =
      quiz.selectionMode === 'most-missed'
        ? mostMissedIdsFor(quiz)
        : drawRandomQuestionIds(
            available.map((q) => q.id),
            count
          );
    if (nextIds.length === 0) {
      showToast('No missed questions yet.');
      return;
    }
    const now = new Date().toISOString();
    updateData({
      ...data,
      quizzes: data.quizzes.map((q) =>
        q.id === quiz.id ? { ...q, questionIds: nextIds, updatedAt: now } : q
      ),
    });
    showToast('Quiz questions reshuffled.');
  };

  // ---------- Sessions & Results ----------
  const startQuiz = (
    quiz: Quiz,
    options: { mode: 'study' | 'exam' | 'flashcards'; flashcardTimer: AutoAdvanceSeconds; flashcardShuffle: boolean }
  ) => {
    let qs = resolveQuizQuestions(quiz, data.banks);
    if (quiz.selectionMode === 'most-missed') {
      const lookup = buildQuestionLookup(data.banks);
      const latest = mostMissedIdsFor(quiz);
      if (latest.length === 0) {
        showToast('No missed questions yet.');
        return;
      }
      qs = latest
        .map((id) => lookup.get(id)?.question)
        .filter((q): q is Question => Boolean(q));
      if (latest.join(',') !== quiz.questionIds.join(',')) {
        const now = new Date().toISOString();
        updateData({
          ...data,
          quizzes: data.quizzes.map((q) => (q.id === quiz.id ? { ...q, questionIds: latest, updatedAt: now } : q)),
        });
      }
    }
    if (qs.length === 0) {
      showToast('This quiz has no available questions.');
      return;
    }
    if (options.mode === 'flashcards') {
      setSession({
        kind: 'flashcards',
        quizName: quiz.name,
        questions: qs,
        shuffle: options.flashcardShuffle,
        autoAdvance: options.flashcardTimer,
      });
    } else {
      setSession({
        kind: 'graded',
        quizId: quiz.id,
        quizName: quiz.name,
        mode: options.mode,
        questions: qs,
        selectManyScoring: quiz.selectManyScoring,
      });
    }
  };

  const handleSessionComplete = (summary: {
    scorePercent: number;
    earnedPoints: number;
    totalQuestions: number;
    missedQuestionIds: string[];
  }) => {
    if (!session || session.kind !== 'graded') return;
    const entry: QuizResult = {
      id: newId('res'),
      quizId: session.quizId,
      quizName: session.quizName,
      mode: session.mode,
      date: new Date().toISOString(),
      scorePercent: summary.scorePercent,
      earnedPoints: summary.earnedPoints,
      totalQuestions: summary.totalQuestions,
      missedQuestionIds: summary.missedQuestionIds,
    };
    const nextResults = [entry, ...data.results].slice(0, MAX_RESULTS);
    const validIds = new Set(buildQuestionLookup(data.banks).keys());
    const questionStats = recordSessionStats(
      data.questionStats,
      session.questions.map((q) => q.id),
      summary.missedQuestionIds,
      entry.date,
      validIds
    );
    updateData({ ...data, results: nextResults, questionStats });

    if (session.mode === 'study') achievements.earn('first-study');
    if (session.mode === 'exam') achievements.earn('exam-ready');
    if (summary.scorePercent === 100) achievements.earn('ace');
  };

  const retryMissed = (
    missedIds: readonly string[],
    quizName: string,
    mode: GradedMode,
    quizId: string,
    scoring: SelectManyScoring
  ) => {
    const lookup = buildQuestionLookup(data.banks);
    const qs: Question[] = [];
    for (const id of missedIds) {
      const found = lookup.get(id);
      if (found) qs.push(found.question);
    }
    if (qs.length === 0) {
      showToast('Those missed questions are no longer in your banks.');
      return;
    }
    setSession({
      kind: 'graded',
      quizId,
      quizName: `${quizName} (Missed)`,
      mode,
      questions: qs,
      selectManyScoring: scoring,
    });
  };

  const deleteResult = (resultId: string) => {
    const deleted = captureDeletedResult(data, resultId);
    updateData({ ...data, results: data.results.filter((r) => r.id !== resultId) });
    if (deleted) {
      showToast('Result deleted.', { action: { label: 'Undo', onAction: () => changeData((current) => restoreDeletedResult(current, deleted)) } });
    }
  };

  const askDeleteBank = (bankId: string) => {
    const bank = data.banks.find((b) => b.id === bankId);
    if (bank) setConfirmDelete({ kind: 'bank', id: bank.id, name: bank.name });
  };
  const askDeleteQuiz = (quizId: string) => {
    const quiz = data.quizzes.find((q) => q.id === quizId);
    if (quiz) setConfirmDelete({ kind: 'quiz', id: quiz.id, name: quiz.name });
  };

  // ---------- Backup / Menu ----------
  const handleFabMove = (position: FloatingPosition) => {
    setFabPosition(position);
    saveAddButton(position);
  };

  const menuProps = useMemo(
    () => ({
      exportData: () => ({ version: DATA_VERSION, data }),
      prepareImport: (backup: ValidBackup) => {
        if (backup.dataVersion > DATA_VERSION) {
          return {
            ok: false as const,
            error: `This backup is from a newer ${SITE.name}. Update the app and try again.`,
          };
        }
        const next = sanitizeData(backup.data);
        if (!next) return { ok: false as const, error: `That backup has no usable ${SITE.name} data.` };
        return {
          ok: true as const,
          pending: {
            summary: `This replaces your ${SITE.name} data on this device with the backup${backup.exportedAt ? ` from ${backup.exportedAt}` : ''}.`,
            apply: () => {
              setSession(null);
              setSelectedBankId(null);
              updateData(next);
            },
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

  // Filtered questions inside selected bank
  const visibleBankQuestions = useMemo(() => {
    if (!selectedBank) return [];
    const term = bankSearch.trim().toLowerCase();
    return selectedBank.questions.filter((q) => {
      if (flaggedOnly && !q.flagged) return false;
      if (!term) return true;
      return (
        q.prompt.toLowerCase().includes(term) ||
        q.choices.some((c) => c.toLowerCase().includes(term)) ||
        q.explanation.toLowerCase().includes(term)
      );
    });
  }, [selectedBank, bankSearch, flaggedOnly]);

  // Android Back leaves an active quiz or flashcard session and returns to the list (#404).
  useBackToClose(session !== null, () => setSession(null));

  const listQuery = listSearch.trim().toLowerCase();
  const visibleQuizzes = data.quizzes.filter((quiz) => {
    if (!listQuery) return true;
    const bankNames = quiz.bankIds.map((id) => data.banks.find((b) => b.id === id)?.name ?? '');
    return [quiz.name, ...bankNames].some((text) => text.toLowerCase().includes(listQuery));
  });
  const visibleBanks = data.banks.filter(
    (bank) =>
      !listQuery ||
      bank.name.toLowerCase().includes(listQuery) ||
      bank.questions.some(
        (q) =>
          q.prompt.toLowerCase().includes(listQuery) ||
          q.choices.some((c) => c.toLowerCase().includes(listQuery)) ||
          q.explanation.toLowerCase().includes(listQuery)
      )
  );
  const visibleResults = data.results.filter((res) => !listQuery || res.quizName.toLowerCase().includes(listQuery));
  const listCount = tab === 'quiz' ? data.quizzes.length : tab === 'banks' ? data.banks.length : data.results.length;
  // The header search shows on the Quiz, Banks, and Results lists, not on empty lists, an open bank, or a session.
  const showListSearch = !session && !(tab === 'banks' && selectedBank) && listCount > 0;
  const bankDetailOpen = !session && tab === 'banks' && selectedBank !== null;

  const closeBankDetail = () => {
    setSelectedBankId(null);
    setBankSearch('');
    setFlaggedOnly(false);
  };

  // The bank detail is a full-screen view (z-index 68) over the + button (35), so the + is raised above it,
  // and hidden while a sheet or the question editor is open on top of the bank.
  const showFab =
    !session && (tab === 'quiz' || tab === 'banks') && !(bankDetailOpen && (questionFormOpen || importOpen || bankFormOpen));
  const fabLabel =
    tab === 'quiz' ? 'New quiz' : selectedBank ? 'Add question' : 'New bank';

  const handleFabPress = () => {
    if (tab === 'quiz') {
      if (data.banks.length === 0) {
        setTab('banks');
        openNewBank();
        return;
      }
      setAutoQuizOpen(true);
    } else if (tab === 'banks') {
      if (selectedBank) {
        setEditingQuestion(null);
        setQuestionFormOpen(true);
      } else {
        setBankAddOpen(true);
      }
    }
  };

  return (
    <div className={'app-shell' + (bankDetailOpen ? ' bank-detail-open' : '')}>
      <AppChrome
        appName={SITE.name}
        byline={SITE.brandLine}
        iconSrc={`${import.meta.env.BASE_URL}favicon.svg`}
        onOpenMenu={() => setMenuOpen(true)}
        menuButtonRef={menuButtonRef}
        menuOpen={menuOpen}
        headerBelow={
          showListSearch ? (
            <>
              <HeaderSearch
                tabKey={tab}
                mode="local"
                value={listSearch}
                onValueChange={setListSearch}
                placeholder={tab === 'quiz' ? 'Search quizzes' : tab === 'banks' ? 'Search banks' : 'Search results'}
              />
            </>
          ) : undefined
        }
        hideTabs={!!session}
        tabs={TABS}
        activeTab={tab}
        onTabChange={(next) => {
          setTab(next);
          if (next !== 'banks') {
            setSelectedBankId(null);
            setBankSearch('');
            setFlaggedOnly(false);
          }
        }}
        swipe={isPhone}
      />


      <main className="app-main">
        {session ? (
          session.kind === 'graded' ? (
            <QuizSessionView
              key={`${session.quizId}-${session.mode}-${session.questions.map((q) => q.id).join(',')}`}
              quizName={session.quizName}
              mode={session.mode}
              questions={session.questions}
              selectManyScoring={session.selectManyScoring}
              flaggedIds={flaggedIds}
              onToggleFlag={handleToggleFlag}
              onComplete={handleSessionComplete}
              onRetryMissed={(missedIds) =>
                retryMissed(missedIds, session.quizName, session.mode, session.quizId, session.selectManyScoring)
              }
              onExit={() => setSession(null)}
            />
          ) : (
            <FlashcardsView
              key={`fc-${session.quizName}-${session.questions.length}`}
              quizName={session.quizName}
              questions={session.questions}
              shuffle={session.shuffle}
              initialAutoAdvance={session.autoAdvance}
              flaggedIds={flaggedIds}
              onToggleFlag={handleToggleFlag}
              onFinishDeck={() => achievements.earn('card-flipper')}
              onExit={() => setSession(null)}
            />
          )
        ) : tab === 'quiz' ? (
          <section className="view" aria-labelledby="quiz-title">
            <h2 id="quiz-title" className="view-title">
              Quiz
            </h2>

            {data.banks.length === 0 ? (
              <div className="card empty-card">
                <p>No question banks yet. Create or import a bank first to build a quiz.</p>
                <div className="row-actions">
                  <button type="button" className="primary-btn" onClick={() => setTab('banks')}>
                    Go to Banks
                  </button>
                </div>
              </div>
            ) : data.quizzes.length === 0 ? (
              <div className="card empty-card">
                <p>No saved quizzes yet. Tap + to build a quiz from your banks.</p>
              </div>
            ) : (
              listQuery && visibleQuizzes.length === 0 ? (
                <EmptyMatches listName="Quiz" />
              ) : (
              <div className="item-list">
                {visibleQuizzes.map((quiz) => {
                  const qs = resolveQuizQuestions(quiz, data.banks);
                  const bankNames = quiz.bankIds
                    .map((id) => data.banks.find((b) => b.id === id)?.name)
                    .filter((n): n is string => Boolean(n));
                  return (
                    <article key={quiz.id} className="card item-card">
                      <button
                        type="button"
                        className="card-main-btn"
                        onClick={() => {
                          if (quiz.selectionMode === 'most-missed' && mostMissedIdsFor(quiz).length === 0) {
                            showToast('No missed questions yet.');
                            return;
                          }
                          setStartQuizTarget(quiz);
                        }}
                      >
                        <strong className="card-title">{quiz.name}</strong>
                        <span className="small muted">
                          {qs.length} {qs.length === 1 ? 'question' : 'questions'}
                          {bankNames.length > 0 ? ` · ${bankNames.join(', ')}` : ''}
                        </span>
                        <span className="small muted">
                          {quiz.selectManyScoring === 'partial' ? 'Partial credit' : 'All or nothing'}
                        </span>
                      </button>

                      <div className="card-actions">
                        {(quiz.selectionMode === 'random' || quiz.selectionMode === 'most-missed') && (
                          <button
                            type="button"
                            className="ghost-btn small-btn"
                            onClick={() => reshuffleQuiz(quiz)}
                          >
                            <Shuffle size={15} aria-hidden="true" /> Reshuffle
                          </button>
                        )}
                        <button
                          type="button"
                          className="ghost-btn small-btn"
                          onClick={() => exportQuiz(quiz)}
                        >
                          <FileDown size={15} aria-hidden="true" /> Export
                        </button>
                        <button
                          type="button"
                          className="ghost-btn icon-btn"
                          aria-label={`Edit ${quiz.name}`}
                          onClick={() => {
                            setEditingQuiz(quiz);
                            setQuizFormOpen(true);
                          }}
                        >
                          <Pencil size={16} aria-hidden="true" />
                        </button>
                        <TrashDeleteButton
                          className="row-delete"
                          label={`Delete ${quiz.name}`}
                          onClick={() => askDeleteQuiz(quiz.id)}
                        />
                      </div>
                    </article>
                  );
                })}
              </div>
              )
            )}
          </section>
        ) : tab === 'banks' ? (
          <section className="view" aria-labelledby="banks-title">
              <h2 id="banks-title" className="view-title">
                Banks
              </h2>

              {data.banks.length === 0 ? (
                <div className="card empty-card">
                  <p className="muted">No banks yet. Tap + to create or import a bank.</p>
                </div>
              ) : (
                listQuery && visibleBanks.length === 0 ? (
                  <EmptyMatches listName="Banks" />
                ) : (
                <div className="item-list">
                  {visibleBanks.map((bank) => {
                    const flaggedCount = bank.questions.filter((q) => q.flagged).length;
                    return (
                      <article key={bank.id} className="card item-card">
                        <button
                          type="button"
                          className="card-main-btn"
                          onClick={() => setSelectedBankId(bank.id)}
                        >
                          <strong className="card-title">{bank.name}</strong>
                          <span className="small muted">
                            {bank.questions.length}{' '}
                            {bank.questions.length === 1 ? 'question' : 'questions'}
                            {flaggedCount > 0 ? ` · ${flaggedCount} flagged` : ''}
                          </span>
                        </button>
                        <div className="card-actions">
                          <button
                            type="button"
                            className="ghost-btn small-btn"
                            aria-label={`Share ${bank.name}`}
                            onClick={() => shareBank(bank)}
                          >
                            <Share2 size={15} aria-hidden="true" /> Share
                          </button>
                          <button
                            type="button"
                            className="ghost-btn icon-btn"
                            aria-label={`Rename ${bank.name}`}
                            onClick={() => openEditBank(bank)}
                          >
                            <Pencil size={16} aria-hidden="true" />
                          </button>
                          <TrashDeleteButton
                            className="row-delete"
                            label={`Delete ${bank.name}`}
                            onClick={() => askDeleteBank(bank.id)}
                          />
                        </div>
                        {!bankDetailOpen && bankShare.chooser(bank.id)}
                        {!bankDetailOpen && bankShareError}
                      </article>
                    );
                  })}
                </div>
                )
              )}
            </section>
        ) : (
          <section className="view" aria-labelledby="results-title">
            <h2 id="results-title" className="view-title">
              Results
            </h2>
            {data.results.length === 0 ? (
              <div className="card empty-card">
                <p className="muted">
                  Past Study and Exam attempts appear here. Flashcard sessions aren’t tracked.
                </p>
              </div>
            ) : (
              listQuery && visibleResults.length === 0 ? (
                <EmptyMatches listName="Results" />
              ) : (
              <div className="item-list">
                {visibleResults.map((res) => {
                  const band = scoreBand(res.scorePercent);
                  const quiz = data.quizzes.find((q) => q.id === res.quizId);
                  return (
                    <article key={res.id} className="card result-card">
                      <div className="result-top">
                        <div className="result-info">
                          <strong className="card-title">{res.quizName}</strong>
                          <span className="small muted">
                            {formatDate(res.date)} · {res.mode === 'exam' ? 'Exam' : 'Study'} ·{' '}
                            {res.earnedPoints}/{res.totalQuestions}
                          </span>
                        </div>
                        <span className={`score-pill score-${band}`}>{res.scorePercent}%</span>
                      </div>
                      <div className="card-actions">
                        {res.missedQuestionIds.length > 0 && (
                          <button
                            type="button"
                            className="secondary-btn small-btn"
                            onClick={() =>
                              retryMissed(
                                res.missedQuestionIds,
                                res.quizName,
                                res.mode,
                                res.quizId,
                                quiz?.selectManyScoring ?? 'all-or-nothing'
                              )
                            }
                          >
                            <RotateCcw size={14} aria-hidden="true" /> Retry missed (
                            {res.missedQuestionIds.length})
                          </button>
                        )}
                        <span className="hp-form-spacer" />
                        <TrashDeleteButton
                          className="row-delete"
                          label={`Delete result for ${res.quizName}`}
                          onClick={() => deleteResult(res.id)}
                        />
                      </div>
                    </article>
                  );
                })}
              </div>
              )
            )}
          </section>
        )}
      </main>

      {showFab && (
        <FloatingAddButton
          label={fabLabel}
          position={fabPosition}
          onPositionChange={handleFabMove}
          onPress={handleFabPress}
        />
      )}

      {bankDetailOpen && selectedBank && (
        <FullScreenView
          open
          onClose={closeBankDetail}
          kicker="Question bank"
          title={selectedBank.name}
          className="bank-detail-view"
          headerActions={
            <div className="row-actions">
              <button
                type="button"
                className="secondary-btn small-btn"
                onClick={() => setImportOpen(true)}
              >
                <FileUp size={15} aria-hidden="true" /> Import
              </button>
              <button
                type="button"
                className="secondary-btn small-btn"
                aria-label={`Share ${selectedBank.name}`}
                onClick={() => shareBank(selectedBank)}
              >
                <Share2 size={15} aria-hidden="true" /> Share
              </button>
            </div>
          }
        >
          {bankShare.chooser(selectedBank.id)}
          {bankShareError}
          <div className="view bank-detail-body">
            {selectedBank.questions.length > 0 && (
              <HeaderSearch
                tabKey={`bank-${selectedBank.id}`}
                mode="local"
                value={bankSearch}
                onValueChange={setBankSearch}
                placeholder={`Search ${selectedBank.name}`}
              />
            )}
            <div className="filter-row">
              <button
                type="button"
                className={`chip-btn ${!flaggedOnly ? 'is-active' : ''}`}
                aria-pressed={!flaggedOnly}
                onClick={() => setFlaggedOnly(false)}
              >
                All ({selectedBank.questions.length})
              </button>
              <button
                type="button"
                className={`chip-btn ${flaggedOnly ? 'is-active' : ''}`}
                aria-pressed={flaggedOnly}
                onClick={() => setFlaggedOnly(true)}
              >
                <Flag size={14} aria-hidden="true" /> Flagged (
                {selectedBank.questions.filter((q) => q.flagged).length})
              </button>
            </div>

            {visibleBankQuestions.length === 0 ? (
              <div className="card empty-card">
                <p className="muted">
                  {selectedBank.questions.length === 0
                    ? 'No questions yet. Tap + to add one, or use Import.'
                    : 'No questions match that filter.'}
                </p>
              </div>
            ) : (
              <div className="item-list">
                {visibleBankQuestions.map((q) => (
                  <article key={q.id} className="card question-row-card">
                    <button
                      type="button"
                      className="card-main-btn"
                      onClick={() => {
                        setEditingQuestion(q);
                        setQuestionFormOpen(true);
                      }}
                    >
                      <span className="question-row-prompt">{q.prompt}</span>
                      <span className="small muted">
                        {typeLabel(q.type)} · {q.choices.length} choices
                      </span>
                    </button>
                    <div className="question-row-trail">
                      <button
                        type="button"
                        className={'ghost-btn icon-btn flag-btn question-flag-btn' + (q.flagged ? ' is-flagged' : '')}
                        aria-label={q.flagged ? 'Unflag question' : 'Flag question for review'}
                        aria-pressed={Boolean(q.flagged)}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleFlag(q.id);
                        }}
                      >
                        <Flag size={16} aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </FullScreenView>
      )}

      {startQuizTarget && (
        <StartQuizSheet
          open={Boolean(startQuizTarget)}
          quiz={startQuizTarget}
          questionCount={
            startQuizTarget.selectionMode === 'most-missed'
              ? mostMissedIdsFor(startQuizTarget).length
              : resolveQuizQuestions(startQuizTarget, data.banks).length
          }
          onClose={() => setStartQuizTarget(null)}
          onStart={(opts) => startQuiz(startQuizTarget, opts)}
        />
      )}

      {autoQuizOpen && (
        <AutoQuizSheet
          open={autoQuizOpen}
          banks={data.banks}
          questionStats={data.questionStats}
          onClose={() => setAutoQuizOpen(false)}
          onCustom={() => {
            setAutoQuizOpen(false);
            setEditingQuiz(null);
            setQuizFormOpen(true);
          }}
          onCreate={saveQuiz}
        />
      )}

      {quizFormOpen && (
        <QuizFormSheet
          open={quizFormOpen}
          banks={data.banks}
          initial={editingQuiz}
          questionStats={data.questionStats}
          onClose={() => setQuizFormOpen(false)}
          onSave={saveQuiz}
          onDelete={askDeleteQuiz}
        />
      )}

      <ModalSheet
        open={bankFormOpen}
        onClose={() => setBankFormOpen(false)}
        kicker="Banks"
        title={editingBank ? 'Rename bank' : 'New bank'}
        dismissStyle="x"
      >
        <form className="leaf-form" onSubmit={saveBankName}>
          <label className="field-label" htmlFor="bank-name-input">
            Bank name
          </label>
          <input
            id="bank-name-input"
            type="text"
            className="field"
            maxLength={NAME_MAX}
            placeholder="e.g. Biology Chapter 4"
            value={bankNameDraft}
            onChange={(e) => setBankNameDraft(e.target.value)}
          />
          <div className="hp-form-actions">
            {editingBank && (
              <TrashDeleteButton
                label={`Delete ${editingBank.name}`}
                onClick={() => {
                  setBankFormOpen(false);
                  askDeleteBank(editingBank.id);
                }}
              />
            )}
            <span className="hp-form-spacer" />
            <button type="button" className="secondary-btn" onClick={() => setBankFormOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="primary-btn" disabled={!bankNameDraft.trim()}>
              Save
            </button>
          </div>
        </form>
      </ModalSheet>

      {questionFormOpen && selectedBank && (
        <QuestionFormSheet
          key={editingQuestion?.id ?? 'new-q'}
          open={questionFormOpen}
          bankName={selectedBank.name}
          initial={editingQuestion}
          onClose={() => setQuestionFormOpen(false)}
          onSave={saveQuestion}
          onDelete={deleteQuestion}
        />
      )}

      {bankAddOpen && (
        <BankAddSheet
          open={bankAddOpen}
          onClose={() => setBankAddOpen(false)}
          onNewBank={() => {
            setBankAddOpen(false);
            openNewBank();
          }}
          onImport={() => {
            setBankAddOpen(false);
            setImportOpen(true);
          }}
        />
      )}

      {importOpen && (
        <ImportBankSheet
          open={importOpen}
          banks={data.banks}
          defaultBankId={selectedBankId}
          onClose={() => setImportOpen(false)}
          onImport={handleImportBank}
        />
      )}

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
        onInstall={() => void handleInstall()}
        installed={installed}
        resetPlan={RESET_PLAN}
        extraItems={
          <AchievementsMenuEntry
            achievements={achievements}
            onOpen={() => {
              setMenuOpen(false);
              setAchievementsOpen(true);
            }}
          />
        }
        {...menuProps}
      />

      <AchievementsScreen
        open={achievementsOpen}
        achievements={achievements}
        onClose={() => setAchievementsOpen(false)}
        restoreFocusRef={menuButtonRef}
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

      <AchievementToast achievements={achievements} />

      <Toast toast={toast} onDismiss={dismissToast} />

      <ConfirmSheet
        open={confirmDelete !== null}
        title={confirmDelete ? `Delete “${confirmDelete.name}”?` : ''}
        body={confirmDelete?.kind === 'bank' ? 'Deleting it also removes its questions.' : undefined}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          const target = confirmDelete;
          setConfirmDelete(null);
          if (!target) return;
          if (target.kind === 'bank') deleteBank(target.id);
          else deleteQuiz(target.id);
        }}
      />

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
