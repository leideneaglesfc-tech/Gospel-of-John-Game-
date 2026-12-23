import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  RotateCcw,
  Trophy,
  XCircle,
} from 'lucide-react';
import { QUIZ_QUESTIONS, QuizCategory, QuizQuestion } from './nkjvData';
import { audioManager } from './audioManager';

const BEST_SCORE_KEY = 'gospel_john_quiz_best_v1';

interface QuizGameProps {
  onExitToMenu: () => void;
  onOpenReader?: (book: string, chapter: number) => void;
}

interface AnswerRecord {
  question: QuizQuestion;
  selectedIndex: number;
  correct: boolean;
  pointsEarned: number;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function loadBestScores(): Record<QuizCategory, number> {
  try {
    const raw = localStorage.getItem(BEST_SCORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Record<QuizCategory, number>>;
      return { john1: parsed.john1 ?? 0, john: parsed.john ?? 0, bible: parsed.bible ?? 0 };
    }
  } catch {
    // ignore
  }
  return { john1: 0, john: 0, bible: 0 };
}

export const QuizGame: React.FC<QuizGameProps> = ({ onExitToMenu, onOpenReader }) => {
  const [category, setCategory] = useState<QuizCategory | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [records, setRecords] = useState<AnswerRecord[]>([]);
  const [finished, setFinished] = useState(false);
  const [bestScores, setBestScores] = useState<Record<QuizCategory, number>>(loadBestScores);

  const multiplier = useMemo(() => Math.min(4, 1 + Math.floor(streak / 2)), [streak]);

  const startQuiz = (cat: QuizCategory) => {
    audioManager.unlock();
    audioManager.playClick();
    const pool = QUIZ_QUESTIONS.filter((q) => q.category === cat);
    setCategory(cat);
    setQuestions(shuffle(pool).slice(0, 10));
    setCurrentIdx(0);
    setSelectedOption(null);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setRecords([]);
    setFinished(false);
  };

  const currentQ = questions[currentIdx] ?? null;

  const handleSelect = (optionIdx: number) => {
    if (selectedOption !== null || !currentQ) return;
    setSelectedOption(optionIdx);
    const correct = optionIdx === currentQ.correctIndex;
    audioManager.playQuizResult(correct);

    let pts = 0;
    if (correct) {
      const nextStreak = streak + 1;
      const mult = Math.min(4, 1 + Math.floor(streak / 2));
      pts = 100 * mult;
      setScore((s) => s + pts);
      setStreak(nextStreak);
      setBestStreak((bs) => Math.max(bs, nextStreak));
    } else {
      setStreak(0);
    }

    setRecords((prev) => [
      ...prev,
      { question: currentQ, selectedIndex: optionIdx, correct, pointsEarned: pts },
    ]);
  };

  const handleNext = () => {
    audioManager.playClick();
    if (currentIdx + 1 >= questions.length) {
      setFinished(true);
      if (category) {
        const updated = {
          ...bestScores,
          [category]: Math.max(bestScores[category] || 0, score),
        };
        setBestScores(updated);
        try {
          localStorage.setItem(BEST_SCORE_KEY, JSON.stringify(updated));
        } catch {
          // ignore
        }
      }
    } else {
      setCurrentIdx((i) => i + 1);
      setSelectedOption(null);
    }
  };

  const correctCount = records.filter((r) => r.correct).length;

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#f5efe2] text-[#241b12]">
      {/* Header */}
      <header className="safe-top flex shrink-0 items-center justify-between gap-4 border-b border-[#d8c8aa] bg-[#ebe1cc] px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={() => {
            audioManager.playClick();
            onExitToMenu();
          }}
          className="flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#c9b48d] bg-[#f5efe2] px-3 text-sm font-medium text-[#241b12] transition-colors hover:bg-[#e5d6ba]"
        >
          <ArrowLeft className="h-4 w-4 text-[#6e4b12]" />
          Menu
        </button>

        <span className="font-display text-base font-semibold tracking-wide sm:text-lg">
          Bible Quiz
        </span>

        <div className="min-w-[72px] text-right text-sm font-semibold text-[#6e4b12] tabular-nums">
          {category && !finished ? `${score} pts` : ''}
        </div>
      </header>

      <main className="parchment-scroll min-h-0 flex-1 overflow-y-auto px-4 py-8 sm:px-6">
        <div className="mx-auto max-w-2xl">
          {!category ? (
            /* Category Selection */
            <div>
              <h1 className="font-display text-center text-3xl font-semibold text-[#241b12] sm:text-4xl">
                Choose a Challenge
              </h1>
              <p className="mx-auto mt-3 max-w-lg text-center text-base text-[#5d5041]">
                Ten multiple-choice questions per round with instant Scripture references and a rising streak multiplier.
              </p>

              <div className="mt-8 grid gap-5 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => startQuiz('john1')}
                  className="flex flex-col rounded-xl border border-[#b88830] bg-[#f4ead2] p-5 text-left transition-colors hover:border-[#8c6118] hover:bg-[#ecdec0]"
                >
                  <div className="text-xs font-semibold text-[#6e4b12]">
                    Chapter 1 · Best {bestScores.john1} pts
                  </div>
                  <h2 className="font-display mt-2 text-lg font-semibold text-[#241b12]">
                    John Chapter 1
                  </h2>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-[#5d5041]">
                    10 questions strictly from John 1:1–51 (NKJV): the Word, the Lamb of God, the dove, Cephas, and the fig tree.
                  </p>
                  <div className="mt-4 flex items-center gap-1.5 text-sm font-semibold text-[#6e4b12]">
                    Start Quiz <ArrowRight className="h-4 w-4" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => startQuiz('john')}
                  className="flex flex-col rounded-xl border border-[#cbb794] bg-[#f8f3e8] p-5 text-left transition-colors hover:border-[#9a6c1f] hover:bg-[#f0e6d2]"
                >
                  <div className="text-xs font-semibold text-[#6e4b12]">
                    John 1–21 · Best {bestScores.john} pts
                  </div>
                  <h2 className="font-display mt-2 text-lg font-semibold text-[#241b12]">
                    Gospel of John Challenge
                  </h2>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-[#5d5041]">
                    The seven signs, “I AM” declarations, key encounters, and resurrection events across John 1–21.
                  </p>
                  <div className="mt-4 flex items-center gap-1.5 text-sm font-semibold text-[#6e4b12]">
                    Start Challenge <ArrowRight className="h-4 w-4" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => startQuiz('bible')}
                  className="flex flex-col rounded-xl border border-[#cbb794] bg-[#f8f3e8] p-5 text-left transition-colors hover:border-[#9a6c1f] hover:bg-[#f0e6d2]"
                >
                  <div className="text-xs font-semibold text-[#6e4b12]">
                    OT & NT · Best {bestScores.bible} pts
                  </div>
                  <h2 className="font-display mt-2 text-lg font-semibold text-[#241b12]">
                    Old & New Testament Trivia
                  </h2>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-[#5d5041]">
                    From Creation and Sinai through the Psalms, Isaiah, the Sermon on the Mount, Pentecost, and Revelation.
                  </p>
                  <div className="mt-4 flex items-center gap-1.5 text-sm font-semibold text-[#6e4b12]">
                    Start Trivia <ArrowRight className="h-4 w-4" />
                  </div>
                </button>
              </div>
            </div>
          ) : finished ? (
            /* Results Summary */
            <div className="space-y-6">
              <div className="rounded-xl border border-[#cbb794] bg-[#f8f3e8] p-6 text-center sm:p-8">
                <Trophy className="mx-auto h-10 w-10 text-[#9a6c1f]" />
                <h1 className="font-display mt-3 text-3xl font-semibold text-[#241b12]">
                  Round Complete
                </h1>
                <p className="mt-1 text-sm text-[#5d5041]">
                  {category === 'john1'
                    ? 'John Chapter 1 (NKJV)'
                    : category === 'john'
                      ? 'Gospel of John Challenge'
                      : 'Old & New Testament Trivia'}
                </p>

                <div className="mt-6 grid grid-cols-3 gap-4 border-y border-[#e2d4b8] py-4">
                  <div>
                    <div className="text-xs text-[#6f604e]">Final Score</div>
                    <div className="font-display mt-1 text-2xl font-semibold text-[#6e4b12] tabular-nums">
                      {score}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#6f604e]">Accuracy</div>
                    <div className="font-display mt-1 text-2xl font-semibold text-[#241b12] tabular-nums">
                      {Math.round((correctCount / Math.max(1, questions.length)) * 100)}%
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#6f604e]">Best Streak</div>
                    <div className="font-display mt-1 text-2xl font-semibold text-[#241b12] tabular-nums">
                      {bestStreak}
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => startQuiz(category)}
                    className="flex min-h-[44px] items-center gap-2 rounded-md bg-[#9a6c1f] px-5 text-sm font-semibold text-[#f5efe2] transition-colors hover:bg-[#825918]"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Play Again
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      audioManager.playClick();
                      setCategory(null);
                    }}
                    className="min-h-[44px] rounded-md border border-[#cbb794] bg-[#efe6d4] px-5 text-sm font-semibold text-[#241b12] transition-colors hover:bg-[#e5d8be]"
                  >
                    Switch Category
                  </button>
                </div>
              </div>

              {/* Answer Review List */}
              <div className="space-y-3">
                <h2 className="font-display text-lg font-semibold text-[#241b12]">
                  Scripture Review ({correctCount}/{questions.length} Correct)
                </h2>
                {records.map((r, i) => (
                  <div
                    key={r.question.id}
                    className="rounded-lg border border-[#d8c8aa] bg-[#f8f3e8] p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="text-sm font-semibold text-[#241b12]">
                        {i + 1}. {r.question.question}
                      </div>
                      <span
                        className={`flex shrink-0 items-center gap-1 text-xs font-semibold ${
                          r.correct ? 'text-[#2e6338]' : 'text-[#8f3829]'
                        }`}
                      >
                        {r.correct ? (
                          <>
                            <CheckCircle2 className="h-4 w-4" /> Correct
                          </>
                        ) : (
                          <>
                            <XCircle className="h-4 w-4" /> Missed
                          </>
                        )}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-[#5d5041]">
                      Answer: <strong className="text-[#241b12]">{r.question.options[r.question.correctIndex]}</strong>
                    </p>
                    <p className="mt-1.5 text-xs italic text-[#6e4b12]">
                      “{r.question.scriptureQuote}” — {r.question.reference}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : currentQ ? (
            /* Active Question View */
            <div>
              {/* Status Strip */}
              <div className="flex items-center justify-between text-xs font-medium text-[#5d5041] tabular-nums">
                <span>
                  Question {currentIdx + 1} of {questions.length}
                </span>
                <span>
                  Streak: {streak} · Multiplier: {multiplier}×
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#e1d4ba]">
                <div
                  className="h-full bg-[#9a6c1f] transition-all duration-300"
                  style={{
                    width: `${((currentIdx + (selectedOption !== null ? 1 : 0)) / questions.length) * 100}%`,
                  }}
                />
              </div>

              <div className="mt-6 rounded-xl border border-[#cbb794] bg-[#f8f3e8] p-6 sm:p-8">
                <h2 className="font-display text-xl font-semibold leading-snug text-[#241b12] sm:text-2xl">
                  {currentQ.question}
                </h2>

                <div className="mt-6 space-y-2.5">
                  {currentQ.options.map((opt, idx) => {
                    const isPicked = selectedOption === idx;
                    const isRight = idx === currentQ.correctIndex;
                    let cls =
                      'border-[#cbb794] bg-[#fdfaf3] text-[#241b12] hover:border-[#9a6c1f] hover:bg-[#f2e8d4]';
                    if (selectedOption !== null) {
                      if (isRight) {
                        cls = 'border-[#2e6338] bg-[#e5f0e7] text-[#1c3d22]';
                      } else if (isPicked && !isRight) {
                        cls = 'border-[#8f3829] bg-[#f5e3df] text-[#5e2218]';
                      } else {
                        cls = 'border-[#e0d4be] bg-[#f5efe2] text-[#7c6d5a]';
                      }
                    }

                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={selectedOption !== null}
                        onClick={() => handleSelect(idx)}
                        className={`flex min-h-[52px] w-full items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left text-sm font-medium transition-colors sm:text-base ${cls}`}
                      >
                        <span>
                          <span className="mr-2 font-semibold text-[#6e4b12] tabular-nums">
                            {String.fromCharCode(65 + idx)}.
                          </span>
                          {opt}
                        </span>
                        {selectedOption !== null && isRight && (
                          <CheckCircle2 className="h-5 w-5 shrink-0 text-[#2e6338]" />
                        )}
                        {selectedOption !== null && isPicked && !isRight && (
                          <XCircle className="h-5 w-5 shrink-0 text-[#8f3829]" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Instant Scripture Reference Feedback */}
                {selectedOption !== null && (
                  <div className="mt-6 rounded-lg border border-[#d8c8aa] bg-[#efe6d4] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-sm font-semibold ${
                          selectedOption === currentQ.correctIndex
                            ? 'text-[#2e6338]'
                            : 'text-[#8f3829]'
                        }`}
                      >
                        {selectedOption === currentQ.correctIndex
                          ? `Correct · +${records[records.length - 1]?.pointsEarned ?? 0} points`
                          : 'Not quite — see Scripture reference'}
                      </span>
                      <span className="text-xs font-semibold text-[#6e4b12]">
                        {currentQ.reference}
                      </span>
                    </div>
                    <p className="mt-2 text-sm italic leading-relaxed text-[#241b12]">
                      “{currentQ.scriptureQuote}”
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#5d5041]">
                      {currentQ.explanation}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                      {onOpenReader && currentQ.reference.startsWith('John') && (
                        <button
                          type="button"
                          onClick={() => {
                            const match = currentQ.reference.match(/John\s+(\d+)/);
                            onOpenReader('John', match ? Number(match[1]) : 1);
                          }}
                          className="text-xs font-semibold text-[#6e4b12] underline underline-offset-2 hover:text-[#4e340a]"
                        >
                          Read full chapter in Bible Reader
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleNext}
                        className="ml-auto flex min-h-[44px] items-center gap-1.5 rounded-md bg-[#9a6c1f] px-5 text-sm font-semibold text-[#f5efe2] transition-colors hover:bg-[#825918]"
                      >
                        {currentIdx + 1 >= questions.length ? 'View Results' : 'Next Question'}
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
};
