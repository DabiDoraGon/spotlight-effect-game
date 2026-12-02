import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  CircleHelp,
  Clock3,
  Eye,
  EyeOff,
  FileText,
  Flame,
  Gamepad2,
  Gift,
  Info,
  Lightbulb,
  LockKeyhole,
  Maximize2,
  Mic2,
  Minus,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Settings2,
  ShieldAlert,
  Sparkles,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_QUESTIONS,
  MYSTERY_CARDS,
  SECRET_WORD,
  calculateCrosswordGeometry,
  normalizeAnswer,
  validateQuestions,
  type MysteryCard,
  type Question,
} from './data';

type Phase = 'intro' | 'setup' | 'board' | 'question' | 'fact' | 'mystery' | 'secret' | 'final';
type QuestionTurn = 'primary' | 'steal';
type Resolution = 'primary-correct' | 'steal-correct' | 'both-failed' | 'steal-failed';

type ScoreTransaction = {
  id: number;
  team: number;
  previous: number;
  change: number;
  next: number;
  reason: string;
  timestamp: string;
};

type Snapshot = {
  teamNames: [string, string];
  scores: [number, number];
  streaks: [number, number];
  primaryTeam: number;
  phase: Phase;
  completed: number[];
  revealed: number[];
  openedCards: number[];
  currentQuestion: number | null;
  turn: QuestionTurn;
  answeringTeam: number;
  timerSeconds: number;
  pendingMysteryTeam: number | null;
  gameCompletePending: boolean;
  lastResolution: Resolution | null;
  revealAfterFact: boolean;
  secretGuessBlockedTeam: number | null;
  cardResults: string[];
  scoreTransactions: ScoreTransaction[];
  cardDeck: MysteryCard[];
  soundOn: boolean;
};

type GameState = Snapshot & {
  paused: boolean;
  past: Snapshot[];
  future: Snapshot[];
};

const STORAGE_KEY = 'spotlight-effect-game-v1';
const DEFAULT_NAMES: [string, string] = ['TEAM 1', 'TEAM 2'];
const DEFAULT_SECONDS = 20;
const STEAL_SECONDS = 10;

type GameShellProps = { children: JSX.Element };
const GameShellRendererContext = createContext<((props: GameShellProps) => JSX.Element) | null>(null);

function GameShell({ children }: GameShellProps): JSX.Element {
  const renderGameShell = useContext(GameShellRendererContext);
  if (!renderGameShell) throw new Error('GameShell must be rendered inside App.');
  return renderGameShell({ children });
}

function makeDeck(): MysteryCard[] {
  return [...MYSTERY_CARDS]
    .map((card) => ({ card, sort: Math.random() }))
    .sort((a, b) => a.sort - b.sort)
    .map(({ card }) => card);
}

function initialSnapshot(): Snapshot {
  return {
    teamNames: DEFAULT_NAMES,
    scores: [0, 0],
    streaks: [0, 0],
    primaryTeam: 0,
    phase: 'intro',
    completed: [],
    revealed: [],
    openedCards: [],
    currentQuestion: null,
    turn: 'primary',
    answeringTeam: 0,
    timerSeconds: DEFAULT_SECONDS,
    pendingMysteryTeam: null,
    gameCompletePending: false,
    lastResolution: null,
    revealAfterFact: false,
    secretGuessBlockedTeam: null,
    cardResults: [],
    scoreTransactions: [],
    cardDeck: makeDeck(),
    soundOn: true,
  };
}

function loadState(): GameState {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as GameState;
      if (parsed && parsed.phase) return { ...parsed, past: [], future: [], paused: false };
    }
  } catch {
    localStorage.removeItem(STORAGE_KEY);
  }
  return { ...initialSnapshot(), paused: false, past: [], future: [] };
}

function snapshotOf(state: GameState): Snapshot {
  const { past, future, paused, ...snapshot } = state;
  void past;
  void future;
  void paused;
  return snapshot;
}

function formatScore(score: number): string {
  return score.toString().padStart(2, '0');
}

function App() {
  const [state, setState] = useState<GameState>(loadState);
  const [questions, setQuestions] = useState<Question[]>(() => {
    try {
      const saved = localStorage.getItem('spotlight-effect-questions-v1');
      return saved ? (JSON.parse(saved) as Question[]) : DEFAULT_QUESTIONS;
    } catch {
      return DEFAULT_QUESTIONS;
    }
  });
  const [setupRow, setSetupRow] = useState(0);
  const [showControl, setShowControl] = useState(false);
  const [showDiscuss, setShowDiscuss] = useState(false);
  const [answerNote, setAnswerNote] = useState('');
  const [secretGuess, setSecretGuess] = useState('');
  const [adjustTeam, setAdjustTeam] = useState(0);
  const [adjustMode, setAdjustMode] = useState<'add' | 'subtract' | 'replace'>('replace');
  const [adjustAmount, setAdjustAmount] = useState('');
  const [adjustReason, setAdjustReason] = useState('Teacher adjustment');
  const [singingStep, setSingingStep] = useState<0 | 1 | 2 | 3>(0);
  const [singingOpening, setSingingOpening] = useState<boolean | null>(null);
  const [singingOpponent, setSingingOpponent] = useState<boolean | null>(null);
  const [cardConfirmation, setCardConfirmation] = useState(false);
  const [pendingCard, setPendingCard] = useState<MysteryCard | null>(null);
  const [finalWinnerOverride, setFinalWinnerOverride] = useState<number | 'tie' | null>(null);

  const questionErrors = useMemo(() => validateQuestions(questions), [questions]);
  const crosswordGeometry = useMemo(() => calculateCrosswordGeometry(questions), [questions]);
  const currentQuestion = state.currentQuestion === null ? null : questions[state.currentQuestion];
  const revealedCount = state.revealed.length;
  const canGuessSecret = revealedCount >= 7 && state.secretGuessBlockedTeam !== state.primaryTeam;

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  useEffect(() => {
    localStorage.setItem('spotlight-effect-questions-v1', JSON.stringify(questions));
  }, [questions]);

  useEffect(() => {
    if (state.phase !== 'question' || state.paused) return undefined;
    const timer = window.setInterval(() => {
      setState((previous) => {
        if (previous.phase !== 'question' || previous.paused) return previous;
        if (previous.timerSeconds > 1) return { ...previous, timerSeconds: previous.timerSeconds - 1 };
        if (previous.turn === 'primary') {
          return {
            ...previous,
            turn: 'steal',
            answeringTeam: previous.primaryTeam === 0 ? 1 : 0,
            timerSeconds: STEAL_SECONDS,
          };
        }
        return resolveState(previous, 'steal-failed');
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [state.phase, state.paused]);

  function commitSnapshot(next: Snapshot): void {
    setState((previous) => ({
      ...next,
      paused: false,
      past: [...previous.past, snapshotOf(previous)],
      future: [],
    }));
  }

  function startGame(): void {
    if (questionErrors.length > 0) return;
    const next = initialSnapshot();
    next.phase = 'board';
    next.teamNames = [state.teamNames[0].trim() || 'TEAM 1', state.teamNames[1].trim() || 'TEAM 2'];
    next.soundOn = state.soundOn;
    setState({ ...next, paused: false, past: [], future: [] });
    setShowControl(false);
    setFinalWinnerOverride(null);
  }

  function restartGame(): void {
    if (!window.confirm('Restart the game and clear the current round?')) return;
    const next = initialSnapshot();
    next.teamNames = state.teamNames;
    next.soundOn = state.soundOn;
    setState({ ...next, paused: false, past: [], future: [] });
    setFinalWinnerOverride(null);
    setShowDiscuss(false);
    setPendingCard(null);
    setCardConfirmation(false);
    setSingingStep(0);
  }

  function toggleFullscreen(): void {
    if (!document.fullscreenElement) void document.documentElement.requestFullscreen();
    else void document.exitFullscreen();
  }

  function updateQuestion(index: number, field: keyof Question, value: string): void {
    setQuestions((previous) => previous.map((question, questionIndex) => {
      if (questionIndex !== index) return question;
      if (field === 'number' || field === 'intersectionPosition') return { ...question, [field]: Number(value) };
      return { ...question, [field]: value };
    }));
  }

  function selectQuestion(index: number): void {
    if (state.phase !== 'board' || state.completed.includes(index) || state.paused) return;
    setState((previous) => ({
      ...previous,
      phase: 'question',
      currentQuestion: index,
      turn: 'primary',
      answeringTeam: previous.primaryTeam,
      timerSeconds: DEFAULT_SECONDS,
      lastResolution: null,
      revealAfterFact: false,
    }));
    setAnswerNote('');
  }

  function resolveState(previous: GameState, result: Resolution): GameState {
    if (previous.currentQuestion === null) return previous;
    const questionIndex = previous.currentQuestion;
    const answeringTeam = previous.answeringTeam;
    const isCorrect = result === 'primary-correct' || result === 'steal-correct';
    const isBothFailed = result === 'both-failed';
    const completed = previous.completed.includes(questionIndex) ? previous.completed : [...previous.completed, questionIndex];
    let scores: [number, number] = previous.scores;
    let streaks: [number, number] = previous.streaks;
    if (result === 'primary-correct') {
      scores = [scores[0], scores[1]];
      scores[answeringTeam] += 3;
      streaks = [streaks[0], streaks[1]];
      streaks[answeringTeam] += 1;
    } else if (result === 'steal-correct') {
      scores = [scores[0], scores[1]];
      scores[answeringTeam] += 1;
      streaks = [streaks[0], streaks[1]];
      streaks[answeringTeam] += 1;
    } else if (isBothFailed) {
      streaks = [0, 0];
    } else {
      streaks = [streaks[0], streaks[1]];
      streaks[answeringTeam] = 0;
    }
    const revealed = isCorrect && !previous.revealed.includes(questionIndex)
      ? [...previous.revealed, questionIndex]
      : previous.revealed;
    const nextPrimary = previous.primaryTeam === 0 ? 1 : 0;
    const triggerTeam = isCorrect && streaks[answeringTeam] >= 2 ? answeringTeam : null;
    const completeAfterFact = completed.length === 15;
    return {
      ...previous,
      scores,
      streaks,
      completed,
      revealed,
      phase: 'fact',
      answeringTeam,
      primaryTeam: nextPrimary,
      timerSeconds: 0,
      pendingMysteryTeam: triggerTeam,
      gameCompletePending: completeAfterFact,
      lastResolution: result,
      revealAfterFact: isBothFailed,
    };
  }

  function answer(correct: boolean): void {
    setState((previous) => {
      if (previous.phase !== 'question') return previous;
      if (correct) return resolveState(previous, previous.turn === 'primary' ? 'primary-correct' : 'steal-correct');
      if (previous.turn === 'primary') {
        return {
          ...previous,
          turn: 'steal',
          answeringTeam: previous.primaryTeam === 0 ? 1 : 0,
          timerSeconds: STEAL_SECONDS,
        };
      }
      return resolveState(previous, 'steal-failed');
    });
    setAnswerNote('');
  }

  function continueFact(): void {
    setShowDiscuss(false);
    if (state.pendingMysteryTeam !== null) {
      setState((previous) => ({ ...previous, phase: 'mystery' }));
    } else if (state.gameCompletePending) {
      setState((previous) => ({ ...previous, phase: 'final' }));
    } else {
      setState((previous) => ({ ...previous, phase: 'board', currentQuestion: null }));
    }
  }

  function revealAnswerAfterFact(): void {
    setState((previous) => {
      if (previous.currentQuestion === null) return previous;
      return {
        ...previous,
        revealAfterFact: true,
        revealed: previous.revealed.includes(previous.currentQuestion) ? previous.revealed : [...previous.revealed, previous.currentQuestion],
      };
    });
  }

  function chooseCard(card: MysteryCard): void {
    if (state.openedCards.includes(card.id) || state.pendingMysteryTeam === null) return;
    setPendingCard(card);
    setCardConfirmation(false);
    setSingingStep(0);
    setSingingOpening(null);
    setSingingOpponent(null);
  }

  function applyCard(card: MysteryCard, singingOutcome?: { opening: boolean; opponent: boolean }): void {
    if (state.pendingMysteryTeam === null) return;
    const openingTeam = state.pendingMysteryTeam;
    const opponent = openingTeam === 0 ? 1 : 0;
    let scores: [number, number] = [...state.scores] as [number, number];
    let summary = card.detail;
    const add = (team: number, amount: number): void => { scores[team] = Math.max(0, scores[team] + amount); };
    if (card.effect === 'opening-plus-3') add(openingTeam, 3);
    if (card.effect === 'transfer-2') { const transfer = Math.min(2, scores[opponent]); add(opponent, -transfer); add(openingTeam, transfer); }
    if (card.effect === 'opening-plus-5-opponent-plus-3') { add(openingTeam, 5); add(opponent, 3); }
    if (card.effect === 'opponent-minus-3') add(opponent, -3);
    if (card.effect === 'opening-minus-3') add(openingTeam, -3);
    if (card.effect === 'opening-transfer-2') { const transfer = Math.min(2, scores[openingTeam]); add(openingTeam, -transfer); add(opponent, transfer); }
    if (card.effect === 'swap') [scores[0], scores[1]] = [scores[1], scores[0]];
    if (card.effect === 'average') { const average = Math.round((scores[0] + scores[1]) / 2); scores = [average, average]; }
    if (card.effect === 'singing' && singingOutcome) {
      if (singingOutcome.opening) add(openingTeam, 5); else add(openingTeam, -1);
      if (singingOutcome.opponent) add(opponent, 3);
      summary = `Singing challenge: ${singingOutcome.opening ? 'opening team +5' : 'opening team −1'}; ${singingOutcome.opponent ? 'opponent +3' : 'opponent +0'}.`;
    }
    const transactions = [...state.scoreTransactions];
    scores.forEach((score, team) => {
      const change = score - state.scores[team];
      if (change !== 0) transactions.push({ id: Date.now() + team, team, previous: state.scores[team], change, next: score, reason: `Mystery Card: ${card.title}`, timestamp: new Date().toISOString() });
    });
    const next: Snapshot = {
      ...snapshotOf(state),
      scores,
      streaks: [state.streaks[0], state.streaks[1]],
      openedCards: [...state.openedCards, card.id],
      pendingMysteryTeam: null,
      cardResults: [...state.cardResults, summary],
      scoreTransactions: transactions,
      phase: state.gameCompletePending ? 'final' : 'board',
      currentQuestion: state.gameCompletePending ? state.currentQuestion : null,
    };
    next.streaks[openingTeam] = 0;
    commitSnapshot(next);
    setPendingCard(null);
    setCardConfirmation(false);
    setSingingStep(0);
    setSingingOpening(null);
    setSingingOpponent(null);
  }

  function adjustScore(): void {
    const amount = Number(adjustAmount);
    if (!Number.isFinite(amount) || !adjustReason.trim()) return;
    const previous = state.scores[adjustTeam];
    const nextScore = adjustMode === 'add' ? previous + amount : adjustMode === 'subtract' ? Math.max(0, previous - amount) : Math.max(0, amount);
    const change = nextScore - previous;
    const transaction: ScoreTransaction = { id: Date.now(), team: adjustTeam, previous, change, next: nextScore, reason: adjustReason.trim(), timestamp: new Date().toISOString() };
    const next = snapshotOf(state);
    next.scores = [...state.scores] as [number, number];
    next.scores[adjustTeam] = nextScore;
    next.scoreTransactions = [...state.scoreTransactions, transaction];
    commitSnapshot(next);
    setAdjustAmount('');
  }

  function undo(): void {
    if (state.past.length === 0) return;
    const previous = state.past[state.past.length - 1];
    setState((current) => ({ ...previous, paused: false, past: current.past.slice(0, -1), future: [snapshotOf(current), ...current.future] }));
  }

  function redo(): void {
    if (state.future.length === 0) return;
    const next = state.future[0];
    setState((current) => ({ ...next, paused: false, past: [...current.past, snapshotOf(current)], future: current.future.slice(1) }));
  }

  function submitSecretGuess(): void {
    const normalized = normalizeAnswer(secretGuess);
    if (normalized === SECRET_WORD) {
      const previous = state.scores[state.primaryTeam];
      const next = snapshotOf(state);
      next.scores = [...state.scores] as [number, number];
      next.scores[state.primaryTeam] += 7;
      next.scoreTransactions = [...state.scoreTransactions, { id: Date.now(), team: state.primaryTeam, previous, change: 7, next: previous + 7, reason: 'Correct secret word', timestamp: new Date().toISOString() }];
      next.phase = 'final';
      commitSnapshot(next);
    } else {
      setState((previous) => ({ ...previous, phase: 'board', secretGuessBlockedTeam: previous.primaryTeam }));
    }
    setSecretGuess('');
  }

  function changeTeamName(team: number, value: string): void {
    setState((previous) => {
      const names: [string, string] = [...previous.teamNames] as [string, string];
      names[team] = value;
      return { ...previous, teamNames: names };
    });
  }

  function renderPhase(): JSX.Element {
    if (state.phase === 'intro') return IntroScreen({ onStart: () => setState((previous) => ({ ...previous, phase: 'setup' })) });
    if (state.phase === 'setup') return SetupScreen();
    if (state.phase === 'question') return QuestionScreen();
    if (state.phase === 'fact') return FactScreen();
    if (state.phase === 'mystery') return MysteryScreen();
    if (state.phase === 'secret') return SecretScreen();
    if (state.phase === 'final') return FinalScreen();
    return BoardScreen();
  }

  function IntroScreen({ onStart }: { onStart: () => void }): JSX.Element {
    return (
      <main className="intro-screen">
        <div className="intro-orbit orbit-one" />
        <div className="intro-orbit orbit-two" />
        <div className="intro-grid" />
        <div className="intro-content">
          <div className="eyebrow"><span className="eyebrow-line" /> CLASSROOM GAME SHOW <span className="eyebrow-line" /></div>
          <div className="spotlight-mark"><Sparkles size={18} /><span>SEASON 01</span><Sparkles size={18} /></div>
          <h1>MYSTERY<span>GRID</span></h1>
          <p className="intro-subtitle">THE CLASSROOM CHALLENGE</p>
          <p className="intro-copy">15 questions. 2 teams. 1 secret word.</p>
          <button className="primary-button intro-button" onClick={onStart}><Play size={18} fill="currentColor" /> ENTER THE STAGE <ArrowRight size={18} /></button>
          <div className="intro-footer"><span>VIETNAMESE HIGH SCHOOL EDITION</span><span>•</span><span>TEACHER CONTROLLED</span></div>
        </div>
      </main>
    );
  }

  function SetupScreen(): JSX.Element {
    const setupQuestion = questions[setupRow];
    return (
      <main className="setup-screen">
        <header className="setup-header">
          <div><div className="mini-brand">MYSTERY<span>GRID</span></div><p>TEACHER CONTROL ROOM <span>/</span> GAME SETUP</p></div>
          <div className="setup-actions"><button className="ghost-button" onClick={() => setState((previous) => ({ ...previous, phase: 'intro' }))}><ArrowLeft size={16} /> BACK</button><button className="icon-button" onClick={() => setState((previous) => ({ ...previous, soundOn: !previous.soundOn }))}>{state.soundOn ? <Volume2 size={18} /> : <VolumeX size={18} />}</button></div>
        </header>
        <div className="setup-layout">
          <section className="setup-main">
            <div className="section-heading"><div><span className="section-kicker">01 / CONFIGURE THE STAGE</span><h2>Set your teams</h2></div><div className="validation-pill"><Check size={14} /> {questionErrors.length === 0 ? 'CROSSWORD VALID' : `${questionErrors.length} ISSUE${questionErrors.length === 1 ? '' : 'S'}`}</div></div>
            <div className="team-name-grid">
              {[0, 1].map((team) => <label className={`team-name-card team-${team + 1}`} key={team}><span className="team-number">0{team + 1}</span><span className="field-label">TEAM NAME</span><input value={state.teamNames[team]} onChange={(event) => changeTeamName(team, event.target.value)} maxLength={22} /></label>)}
            </div>
            <div className="section-heading questions-heading"><div><span className="section-kicker">02 / EDIT QUESTION DATABASE</span><h2>Crossword setup</h2></div><span className="muted-label">SECRET WORD <strong>{SECRET_WORD}</strong></span></div>
            <div className="setup-question-list">{questions.map((question, index) => <button className={`setup-question-tab ${setupRow === index ? 'selected' : ''} ${questionErrors.some((error) => error.startsWith(`Row ${index + 1}:`)) ? 'invalid' : ''}`} onClick={() => setSetupRow(index)} key={question.number}><span>{String(index + 1).padStart(2, '0')}</span><span>{question.category}</span><ChevronRight size={15} /></button>)}</div>
            <div className="setup-preview-card"><div className="setup-preview-header"><span>COMPLETE CROSSWORD PREVIEW</span><span>SECRET COLUMN</span></div><div className="setup-preview-board">{questions.map((question, index) => { const answer = normalizeAnswer(question.answer); const rowGeometry = crosswordGeometry.rows[index]; return <div className="setup-preview-row" style={{ gridTemplateColumns: `25px repeat(${crosswordGeometry.columnCount}, 18px)` }} key={question.number}><b>{String(index + 1).padStart(2, '0')}</b>{answer.split('').map((letter, letterIndex) => <i className={letterIndex === rowGeometry.intersectionIndex ? 'setup-intersection' : ''} style={{ gridColumn: rowGeometry.rowStartColumn + letterIndex + 2 }} key={`${letter}-${letterIndex}`}>{letter}</i>)}</div>; })}</div></div>
          </section>
          <aside className="setup-editor">
            <div className="editor-header"><div><span className="section-kicker">QUESTION {String(setupRow + 1).padStart(2, '0')}</span><h3>{setupQuestion.category}</h3></div><Pencil size={18} /></div>
            <div className="editor-scroll">
              <label className="editor-field"><span>QUESTION TEXT</span><textarea value={setupQuestion.question} onChange={(event) => updateQuestion(setupRow, 'question', event.target.value)} /></label>
              <div className="editor-two-col"><label className="editor-field"><span>ANSWER</span><input value={setupQuestion.answer} onChange={(event) => updateQuestion(setupRow, 'answer', event.target.value)} /></label><label className="editor-field"><span>INTERSECTION POSITION</span><input type="number" min={1} value={setupQuestion.intersectionPosition} onChange={(event) => updateQuestion(setupRow, 'intersectionPosition', event.target.value)} /></label></div>
              <label className="editor-field"><span>CATEGORY</span><input value={setupQuestion.category} onChange={(event) => updateQuestion(setupRow, 'category', event.target.value)} /></label>
              <label className="editor-field"><span>FUN FACT</span><textarea value={setupQuestion.funFact} onChange={(event) => updateQuestion(setupRow, 'funFact', event.target.value)} /></label>
              <label className="editor-field"><span>REFERENCE / SOURCE</span><input value={setupQuestion.source} onChange={(event) => updateQuestion(setupRow, 'source', event.target.value)} /></label>
              {setupQuestion.verification && <div className="warning-box"><ShieldAlert size={16} /><span>{setupQuestion.verification}</span></div>}
              <div className="answer-preview"><span className="field-label">NORMALIZED PREVIEW</span><div className="preview-letters">{normalizeAnswer(setupQuestion.answer).split('').map((letter, index) => <span className={index === setupQuestion.intersectionPosition - 1 ? 'intersection-preview' : ''} key={`${letter}-${index}`}>{letter}</span>)}</div><p>Intersection letter: <strong>{normalizeAnswer(setupQuestion.answer)[setupQuestion.intersectionPosition - 1] || '—'}</strong> <span>• starts at column {crosswordGeometry.rows[setupRow].rowStartColumn + 1}</span></p></div>
            </div>
            {questionErrors.length > 0 && <div className="validation-errors"><ShieldAlert size={16} /><div>{questionErrors.slice(0, 3).map((error) => <p key={error}>{error}</p>)}</div></div>}
          </aside>
        </div>
        <footer className="setup-footer"><div className="setup-foot-note"><Info size={16} /><span>All changes are saved automatically on this device.</span></div><button className="primary-button" disabled={questionErrors.length > 0} onClick={startGame}>PREVIEW CROSSWORD <ArrowRight size={18} /></button></footer>
      </main>
    );
  }

  function Header(): JSX.Element {
    return (
      <header className="game-header">
        <div className="brand-lockup"><div className="mini-brand">MYSTERY<span>GRID</span></div><div className="live-pill"><span className="live-dot" /> LIVE CLASSROOM</div></div>
        <div className="header-center"><span className="header-kicker">THE CLASSROOM CHALLENGE</span><strong>{state.phase === 'board' ? 'CROSSWORD BOARD' : state.phase.toUpperCase()}</strong></div>
        <div className="header-actions"><button className="header-tool" onClick={() => setState((previous) => ({ ...previous, soundOn: !previous.soundOn }))}>{state.soundOn ? <Volume2 size={17} /> : <VolumeX size={17} />}<span>SOUND</span></button><button className="header-tool" onClick={toggleFullscreen}><Maximize2 size={17} /><span>FULLSCREEN</span></button><button className="header-tool" onClick={() => setShowControl((visible) => !visible)}><Settings2 size={17} /><span>CONTROL</span></button></div>
      </header>
    );
  }

  function Scoreboard(): JSX.Element {
    return <div className="scoreboard">{TeamScore({ team: 0, active: state.primaryTeam === 0 })}<div className="score-divider"><span>VS</span><i /></div>{TeamScore({ team: 1, active: state.primaryTeam === 1 })}</div>;
  }

  function TeamScore({ team, active }: { team: number; active: boolean }): JSX.Element {
    return <div className={`team-score team-score-${team + 1} ${active ? 'active' : ''}`}><div className="score-team-meta"><span className="score-team-label">TEAM {team + 1}</span>{active && <span className="primary-badge"><Zap size={11} fill="currentColor" /> PRIMARY</span>}</div><div className="score-team-name">{state.teamNames[team]}</div><div className="score-value">{formatScore(state.scores[team])}</div><div className="streak-row"><Flame size={14} /> {state.streaks[team]} CORRECT STREAK</div></div>;
  }

  function renderGameShell({ children }: { children: JSX.Element }): JSX.Element {
    return <main className="game-shell">{Header()}{Scoreboard()}{children}<div className="game-footer"><span>QUESTIONS COMPLETED <strong>{state.completed.length}/15</strong></span><span className="footer-center"><span className="footer-dot" /> SECRET LETTERS <strong>{revealedCount}/15</strong></span><span>PRIMARY TURN <strong>{state.teamNames[state.primaryTeam]}</strong></span></div>{showControl && ControlCenter()}{state.paused && <div className="pause-overlay"><div className="pause-card"><Pause size={28} /><span className="section-kicker">EMERGENCY PAUSE</span><h2>Stage is paused</h2><p>All timers are frozen. Resume when the room is ready.</p><button className="primary-button" onClick={() => setState((previous) => ({ ...previous, paused: false }))}><Play size={17} fill="currentColor" /> RESUME GAME</button></div></div>}</main>;
  }

  function BoardScreen(): JSX.Element {
    return <GameShell><div className="board-view"><div className="board-toolbar"><div><span className="section-kicker">ROUND IN PROGRESS</span><h1>Choose a question</h1><p>Click any unused row to put it in the spotlight.</p></div><div className="board-tools"><button className="ghost-button" onClick={() => setState((previous) => ({ ...previous, phase: 'setup' }))}><Pencil size={16} /> EDIT SETUP</button><button className="pause-button" onClick={() => setState((previous) => ({ ...previous, paused: !previous.paused }))}>{state.paused ? <Play size={16} /> : <Pause size={16} />} {state.paused ? 'RESUME' : 'PAUSE'}</button></div></div><div className="board-layout"><section className="crossword-panel"><div className="crossword-title"><span>THE CROSSWORD</span><span className="vertical-key"><i /> SECRET COLUMN</span></div><CrosswordBoard /></section><aside className="board-side"><div className="turn-card"><div className="turn-icon"><Zap size={20} fill="currentColor" /></div><div><span className="section-kicker">ON THE SPOTLIGHT</span><h3>{state.teamNames[state.primaryTeam]}</h3><p>Choose any open question.</p></div></div><div className="secret-card"><div className="secret-card-top"><span className="section-kicker">SECRET WORD</span><LockKeyhole size={17} /></div><div className="secret-blanks">{SECRET_WORD.split('').map((letter, index) => <span className={state.revealed.includes(index) ? 'revealed' : ''} key={`${letter}-${index}`}>{state.revealed.includes(index) ? letter : '?'}</span>)}</div><p>{revealedCount >= 7 ? 'The secret word challenge is unlocked.' : `${7 - revealedCount} more letters to unlock the guess.`}</p>{canGuessSecret && <button className="gold-button" onClick={() => setState((previous) => ({ ...previous, phase: 'secret' }))}><Eye size={16} /> GUESS SECRET WORD <ChevronRight size={16} /></button>}</div><div className="board-note"><Lightbulb size={17} /><div><strong>Teacher tip</strong><p>A correct answer reveals the full row and its secret letter. Wrong answers pass the spotlight to the other team.</p></div></div></aside></div></div></GameShell>;
  }

  function CrosswordBoard(): JSX.Element {
    return (
      <div className="crossword-board">
        {questions.map((question, index) => {
          const answer = normalizeAnswer(question.answer);
          const rowGeometry = crosswordGeometry.rows[index];
          const solved = state.revealed.includes(index);
          const failed = state.completed.includes(index) && !solved;
          const isActive = state.currentQuestion === index;
          return (
            <button
              className={`crossword-row ${solved ? 'solved' : ''} ${failed ? 'failed' : ''} ${isActive ? 'active' : ''}`}
              style={{ gridTemplateColumns: `repeat(${crosswordGeometry.columnCount}, 40px)` }}
              onClick={() => selectQuestion(index)}
              disabled={state.completed.includes(index) || state.phase !== 'board' || state.paused}
              key={question.number}
            >
              <span className="row-number">{String(index + 1).padStart(2, '0')}</span>
              {answer.split('').map((letter, letterIndex) => (
                <span
                  className={`letter-cell ${letterIndex === rowGeometry.intersectionIndex ? 'intersection-cell' : ''} ${letterIndex === rowGeometry.intersectionIndex && solved ? 'intersection-revealed' : ''}`}
                  style={{ gridColumn: rowGeometry.rowStartColumn + letterIndex + 1 }}
                  key={`${letter}-${letterIndex}`}
                >
                  {solved ? letter : letterIndex === rowGeometry.intersectionIndex && state.revealed.includes(index) ? letter : ''}
                </span>
              ))}
              {failed && <span className="failed-mark"><X size={13} /></span>}
            </button>
          );
        })}
        <div
          className="column-letter-stack"
          style={{
            left: `calc(var(--crossword-row-number-offset) + ${crosswordGeometry.secretColumnIndex * 43}px)`,
            gridTemplateRows: `repeat(${questions.length}, 40px)`,
          }}
        >
          {SECRET_WORD.split('').map((letter, index) => (
            <span className={state.revealed.includes(index) ? 'shown' : ''} key={letter + index}>
              {state.revealed.includes(index) ? letter : '·'}
            </span>
          ))}
        </div>
      </div>
    );
  }

  function QuestionScreen(): JSX.Element {
    if (!currentQuestion) return <GameShell><div /></GameShell>;
    const primary = state.turn === 'primary';
    return <GameShell><div className="question-view"><div className="question-topline"><button className="ghost-button" onClick={() => setState((previous) => ({ ...previous, phase: 'board', currentQuestion: null }))}><ArrowLeft size={16} /> BACK TO BOARD</button><span className="question-progress">QUESTION {String(currentQuestion.number).padStart(2, '0')} / 15</span></div><div className="question-stage"><div className={`turn-ribbon ${primary ? 'primary-ribbon' : 'steal-ribbon'}`}><span>{primary ? 'PRIMARY TURN' : 'STEAL OPPORTUNITY'}</span><strong>{state.teamNames[state.answeringTeam]}</strong><small>{primary ? '+3 POINTS' : '+1 POINT'}</small></div><div className="question-card"><div className="question-card-meta"><span className="category-tag"><Gamepad2 size={14} /> {currentQuestion.category}</span><span className={`timer ${state.timerSeconds <= 5 ? 'urgent' : ''}`}><Clock3 size={18} /> 00:{String(state.timerSeconds).padStart(2, '0')}</span></div><div className="question-number">{String(currentQuestion.number).padStart(2, '0')}</div><h1>{currentQuestion.question}</h1><div className="answer-note"><FileText size={16} /><input value={answerNote} onChange={(event) => setAnswerNote(event.target.value)} placeholder="Optional teacher note or pronunciation..." /></div><div className="answer-actions"><button className="wrong-button" onClick={() => answer(false)}><X size={19} /> {primary ? 'INCORRECT / TIME' : 'STEAL INCORRECT'}</button><button className="correct-button" onClick={() => answer(true)}><Check size={19} /> CORRECT ANSWER</button></div><p className="manual-note"><ShieldAlert size={14} /> Teacher confirms answers manually. No automatic grading.</p></div></div></div></GameShell>;
  }

  function FactScreen(): JSX.Element {
    if (!currentQuestion) return <GameShell><div /></GameShell>;
    const successful = state.lastResolution === 'primary-correct' || state.lastResolution === 'steal-correct';
    const resultLabel = successful ? 'ANSWER RESOLVED' : 'ROUND CLOSED';
    return <GameShell><div className="fact-view"><div className="fact-burst"><span className="burst-ring" /><Lightbulb size={30} /></div><span className="section-kicker">QUESTION {String(currentQuestion.number).padStart(2, '0')} <span className="kicker-divider">/</span> {resultLabel}</span><h1>DID YOU <span>KNOW?</span></h1><div className="fact-layout"><div className="fact-copy"><span className="category-tag">{currentQuestion.category}</span><p>{currentQuestion.funFact}</p><div className="source-line"><Info size={14} /><span>{currentQuestion.source}</span></div>{currentQuestion.verification && <div className="warning-box"><ShieldAlert size={16} />{currentQuestion.verification}</div>}</div><div className="fact-visual"><div className="visual-number">{String(currentQuestion.number).padStart(2, '0')}</div><div className="visual-word">{normalizeAnswer(currentQuestion.answer)}</div><span>{successful ? `+${state.lastResolution === 'primary-correct' ? '3' : '1'} POINTS • ${state.teamNames[state.answeringTeam]}` : 'NO POINTS THIS ROUND'}</span></div></div>{state.revealAfterFact && <button className="reveal-fact-button" onClick={revealAnswerAfterFact}>{state.revealed.includes(currentQuestion.number - 1) ? <Eye size={16} /> : <EyeOff size={16} />} {state.revealed.includes(currentQuestion.number - 1) ? 'ANSWER REVEALED ON BOARD' : 'REVEAL ANSWER TO CLASS'}</button>}<div className="fact-actions"><button className="ghost-button" onClick={() => setShowDiscuss((visible) => !visible)}><CircleHelp size={16} /> {showDiscuss ? 'HIDE DISCUSSION' : "LET'S DISCUSS"}</button><button className="ghost-button" onClick={continueFact}>SKIP <ChevronRight size={16} /></button><button className="primary-button" onClick={continueFact}>CONTINUE <ArrowRight size={17} /></button></div>{showDiscuss && <div className="discussion-strip"><Mic2 size={17} /><span>Invite a quick classroom exchange, then press Continue when ready.</span></div>}</div></GameShell>;
  }

  function MysteryScreen(): JSX.Element {
    const opening = state.pendingMysteryTeam === null ? 0 : state.pendingMysteryTeam;
    return <GameShell><div className="mystery-view"><div className="mystery-heading"><div><span className="section-kicker"><Gift size={14} /> BONUS PHASE</span><h1>MYSTERY <span>CARDS</span></h1><p>{state.teamNames[opening]} reached a 2-answer streak. Pick exactly one card.</p></div><div className="card-count"><strong>{state.openedCards.length}</strong><span>/ 10 OPENED</span></div></div><div className="mystery-grid">{state.cardDeck.map((card) => { const opened = state.openedCards.includes(card.id); return <button className={`mystery-card ${opened ? 'opened' : ''} ${card.kind.toLowerCase()}`} onClick={() => chooseCard(card)} disabled={opened || pendingCard !== null} key={card.id}><div className="card-back-pattern"><span className="card-id">{opened ? <Check size={22} /> : '?'}</span><span className="card-kind">{opened ? card.kind : 'MYSTERY'}</span></div></button>; })}</div><div className="mystery-legend"><span><i className="legend-dot lucky" /> LUCKY</span><span><i className="legend-dot unlucky" /> UNLUCKY</span><span><i className="legend-dot neutral" /> NEUTRAL</span><span className="trigger-note"><Flame size={14} /> STREAK RESET AFTER CARD RESOLUTION</span></div>{pendingCard && <CardReveal card={pendingCard} opening={opening} />}</div></GameShell>;
  }

  function CardReveal({ card, opening }: { card: MysteryCard; opening: number }): JSX.Element {
    const opponent = opening === 0 ? 1 : 0;
    const confirmEffect = (): void => {
      applyCard(card, card.effect === 'singing' ? { opening: singingOpening === true, opponent: singingOpponent === true } : undefined);
    };
    return <div className="card-reveal-overlay"><div className={`card-reveal ${card.kind.toLowerCase()}`}><button className="close-reveal" onClick={() => setPendingCard(null)}><X size={18} /></button><span className="reveal-spark"><Sparkles size={19} /></span><span className="section-kicker">{card.kind.toUpperCase()} CARD</span><h2>{card.title}</h2><p>{card.detail}</p>{cardConfirmation ? <div className="card-confirmation"><ShieldAlert size={23} /><strong>Confirm this effect?</strong><span>The scores will change once, and this card will be marked as opened.</span><div className="binary-actions"><button className="ghost-button" onClick={() => setCardConfirmation(false)}>GO BACK</button><button className="primary-button" onClick={confirmEffect}><Check size={16} /> APPLY CARD</button></div></div> : card.effect === 'singing' ? <div className="singing-panel">{singingStep === 0 && <><Mic2 size={23} /><strong>Two brave voices, one spotlight.</strong><span>Each nominated student sings for at least 15 seconds.</span><button className="primary-button" onClick={() => setSingingStep(1)}>START CHALLENGE <ArrowRight size={16} /></button></>}{singingStep === 1 && <><span className="section-kicker">OPENING TEAM</span><h3>{state.teamNames[opening]} — DID THEY SING SUCCESSFULLY?</h3><div className="binary-actions"><button className="correct-button" onClick={() => { setSingingOpening(true); setSingingStep(2); }}>SUCCESS <Plus size={16} /></button><button className="wrong-button" onClick={() => { setSingingOpening(false); setSingingStep(2); }}>REFUSED / FAILED <Minus size={16} /></button></div></>}{singingStep === 2 && <><span className="section-kicker">OPPOSING TEAM</span><h3>{state.teamNames[opponent]} — DID THEY SING SUCCESSFULLY?</h3><div className="binary-actions"><button className="correct-button" onClick={() => { setSingingOpponent(true); setSingingStep(3); }}>SUCCESS <Plus size={16} /></button><button className="wrong-button" onClick={() => { setSingingOpponent(false); setSingingStep(3); }}>REFUSED / FAILED <Minus size={16} /></button></div></>}{singingStep === 3 && <><Check size={23} /><strong>Performance results recorded.</strong><button className="primary-button" onClick={() => setCardConfirmation(true)}>REVIEW RESULT <ChevronRight size={16} /></button></>}</div> : <><div className="card-effect-preview"><Zap size={18} /> {card.detail}</div><button className="primary-button" onClick={() => setCardConfirmation(true)}>CONFIRM EFFECT <Check size={17} /></button></>}</div></div>;
  }

  function SecretScreen(): JSX.Element {
    return <GameShell><div className="secret-view"><div className="secret-lock"><LockKeyhole size={32} /></div><span className="section-kicker">THE FINAL CLUE IS READY</span><h1>GUESS THE <span>SECRET WORD</span></h1><p>{state.teamNames[state.primaryTeam]}, you have the spotlight. Enter or confirm the answer with your teacher.</p><div className="secret-input-wrap"><input autoFocus value={secretGuess} onChange={(event) => setSecretGuess(event.target.value)} placeholder="TYPE THE SECRET WORD" onKeyDown={(event) => { if (event.key === 'Enter') submitSecretGuess(); }} /><button className="gold-button" onClick={submitSecretGuess}><Check size={17} /> SUBMIT GUESS</button></div><div className="revealed-hint">{SECRET_WORD.split('').map((letter, index) => <span className={state.revealed.includes(index) ? 'revealed' : ''} key={letter + index}>{state.revealed.includes(index) ? letter : '·'}</span>)}</div><button className="ghost-button" onClick={() => setState((previous) => ({ ...previous, phase: 'board', secretGuessBlockedTeam: previous.primaryTeam }))}><ArrowLeft size={16} /> RETURN TO BOARD</button></div></GameShell>;
  }

  function FinalScreen(): JSX.Element {
    const naturalWinner: number | 'tie' = state.scores[0] === state.scores[1] ? 'tie' : state.scores[0] > state.scores[1] ? 0 : 1;
    const winner = finalWinnerOverride ?? naturalWinner;
    return <main className="final-screen"><div className="confetti confetti-one" /><div className="confetti confetti-two" /><div className="final-top"><div className="mini-brand">MYSTERY<span>GRID</span></div><span>FINAL SCOREBOARD</span><button className="icon-button" onClick={() => setState((previous) => ({ ...previous, soundOn: !previous.soundOn }))}>{state.soundOn ? <Volume2 size={18} /> : <VolumeX size={18} />}</button></div><div className="final-content"><div className="trophy-orbit"><div><Trophy size={44} /></div></div><span className="section-kicker">THE GRID IS COMPLETE</span><h1>{winner === 'tie' ? 'TIE GAME' : <><span>{state.teamNames[winner]}</span><br />TAKES THE STAGE</>}</h1><p className="final-subtitle">A brilliant classroom round. Well played, everyone.</p><div className="final-scores"><TeamScore team={0} active={winner === 0} /><div className="final-vs">VS</div><TeamScore team={1} active={winner === 1} /></div><div className="final-stats"><span><strong>{state.completed.length}</strong> QUESTIONS COMPLETED</span><span><strong>{state.openedCards.length}</strong> MYSTERY CARDS OPENED</span><span><strong>{state.revealed.length}</strong> SECRET LETTERS REVEALED</span></div>{winner === 'tie' && <div className="final-tiebreak"><span>TEACHER TIEBREAKER</span><button onClick={() => setFinalWinnerOverride(0)}>{state.teamNames[0]} WINS</button><button onClick={() => setFinalWinnerOverride(1)}>{state.teamNames[1]} WINS</button></div>}<button className="primary-button" onClick={restartGame}><RotateCcw size={17} /> RESTART GAME</button></div></main>;
  }

  function ControlCenter(): JSX.Element {
    return <div className="control-drawer"><div className="drawer-header"><div><span className="section-kicker">TEACHER ONLY</span><h2>SCORE CONTROL CENTER</h2></div><button className="icon-button" onClick={() => setShowControl(false)}><X size={18} /></button></div><div className="drawer-scroll"><div className="drawer-score-grid">{[0, 1].map((team) => <button className={adjustTeam === team ? 'selected' : ''} onClick={() => setAdjustTeam(team)} key={team}><span>TEAM {team + 1}</span><strong>{formatScore(state.scores[team])}</strong></button>)}</div><div className="adjust-mode-tabs"><button className={adjustMode === 'add' ? 'selected' : ''} onClick={() => setAdjustMode('add')}><Plus size={14} /> ADD</button><button className={adjustMode === 'subtract' ? 'selected' : ''} onClick={() => setAdjustMode('subtract')}><Minus size={14} /> SUBTRACT</button><button className={adjustMode === 'replace' ? 'selected' : ''} onClick={() => setAdjustMode('replace')}><Pencil size={14} /> REPLACE</button></div><label className="editor-field"><span>{adjustMode === 'replace' ? 'EXACT REPLACEMENT SCORE' : 'POINTS TO CHANGE'}</span><input type="number" min={0} value={adjustAmount} onChange={(event) => setAdjustAmount(event.target.value)} placeholder="0" /></label><label className="editor-field"><span>ADJUSTMENT REASON</span><input value={adjustReason} onChange={(event) => setAdjustReason(event.target.value)} /></label><button className="primary-button full-button" onClick={adjustScore}><Check size={16} /> APPLY TO {state.teamNames[adjustTeam]}</button><div className="drawer-actions"><button className="ghost-button" disabled={state.past.length === 0} onClick={undo}><Undo2 size={15} /> UNDO</button><button className="ghost-button" disabled={state.future.length === 0} onClick={redo}><RotateCw size={15} /> REDO</button><button className="ghost-button danger" onClick={() => setState((previous) => ({ ...previous, paused: !previous.paused }))}>{state.paused ? <Play size={15} /> : <Pause size={15} />} {state.paused ? 'RESUME' : 'EMERGENCY PAUSE'}</button></div><div className="transaction-list"><div className="transaction-heading"><span>TRANSACTION HISTORY</span><span>{state.scoreTransactions.length}</span></div>{state.scoreTransactions.length === 0 ? <p className="empty-history">No score adjustments yet.</p> : state.scoreTransactions.slice().reverse().map((transaction) => <div className="transaction" key={transaction.id}><div><strong>{state.teamNames[transaction.team]}</strong><span>{transaction.reason}</span></div><b className={transaction.change >= 0 ? 'positive' : 'negative'}>{transaction.change >= 0 ? '+' : ''}{transaction.change}</b></div>)}</div></div></div>;
  }

  return <GameShellRendererContext.Provider value={renderGameShell}>{renderPhase()}</GameShellRendererContext.Provider>;
}

export default App;
