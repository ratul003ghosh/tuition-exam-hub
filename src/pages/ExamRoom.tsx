import { useEffect, useRef, useState } from 'react';
import { api, User } from '../lib/api';

interface Question {
  id: number;
  q_type: 'MCQ' | 'TF' | 'SHORT' | 'FILL_BLANK' | 'REARRANGE' | 'CQ';
  question_text: string;
  opt_a: string | null;
  opt_b: string | null;
  opt_c: string | null;
  opt_d: string | null;
  marks: number;
}

interface Props {
  examNo: number;
  user: User;
  onDone: () => void;
  onBack: () => void;
}

export default function ExamRoom({ examNo, user, onDone, onBack }: Props) {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [examMode, setExamMode] = useState<'PDF' | 'FORM'>('FORM');
  const [title, setTitle] = useState('');
  const [remaining, setRemaining] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [passageIdx, setPassageIdx] = useState(0);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    api<{
      exam: { subject: string; chapter_name: string; exam_mode?: 'PDF' | 'FORM' };
      remainingSeconds: number;
      savedAnswers?: Record<string, string>;
      questions: Question[];
    }>(`/api/student/exams/${examNo}`)
      .then((res) => {
        setTitle(`${res.exam.subject} — ${res.exam.chapter_name}`);
        setExamMode(res.exam.exam_mode === 'PDF' ? 'PDF' : 'FORM');
        setRemaining(res.remainingSeconds);
        setAnswers(res.savedAnswers ?? {});
        setQuestions(res.questions);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load exam'));
  }, [examNo]);

  useEffect(() => {
    if (remaining === null) return;
    if (remaining <= 0) {
      handleSubmit(true);
      return;
    }
    const id = setTimeout(() => setRemaining((r) => (r !== null ? r - 1 : null)), 1000);
    return () => clearTimeout(id);
  }, [remaining]);

  function updateAnswer(qid: number, val: string) {
    const next = { ...answers, [String(qid)]: val };
    setAnswers(next);

    if (examMode !== 'FORM') return;
    setSaveState('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      try {
        await api(`/api/student/exams/${examNo}/save`, {
          method: 'PUT',
          body: JSON.stringify({ answers: next }),
        });
        setSaveState('saved');
      } catch {
        setSaveState('error');
      }
    }, 600);
  }

  async function handleSubmit(isAuto = false) {
    if (submitting) return;
    setSubmitting(true);
    try {
      await api(`/api/student/exams/${examNo}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers: examMode === 'PDF' ? {} : answers }),
      });
      onDone();
    } catch (err) {
      if (!isAuto) {
        setError(err instanceof Error ? err.message : 'Submission failed');
        setSubmitting(false);
      } else {
        onBack();
      }
    }
  }

  if (error) {
    return (
      <div className="max-w-lg mx-auto bg-white dark:bg-slate-900 rounded-2xl border border-rose-200 dark:border-rose-800 p-8 text-center">
        <p className="text-rose-600 font-semibold">{error}</p>
        <button onClick={onBack} className="mt-4 px-4 py-2 rounded-xl bg-slate-900 text-white text-sm">
          &larr; Back to Dashboard
        </button>
      </div>
    );
  }

  const mins = remaining !== null ? Math.floor(remaining / 60) : 0;
  const secs = remaining !== null ? remaining % 60 : 0;

  const isCqOnly = questions.length > 0 && questions.every((q) => q.q_type === 'CQ');

  const unansweredCount =
    examMode === 'FORM'
      ? questions.filter((q) => q.q_type !== 'CQ' && !(answers[String(q.id)] ?? '').trim()).length
      : 0;

  return (
    <div className="space-y-6 select-none no-print-exam relative">
      <div className="sticky top-16 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 py-3 px-4 rounded-xl flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            &larr; Back
          </button>
          <div>
            <span className="text-xs font-bold text-indigo-600">
              Exam {String(examNo).padStart(2, '0')} &middot; {examMode} Mode
            </span>
            <h1 className="font-bold text-base">{title}</h1>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {examMode === 'FORM' && saveState !== 'idle' && (
            <span className="text-xs text-slate-500">
              {saveState === 'saving' ? 'Saving...' : saveState === 'saved' ? 'Saved' : 'Save failed (retrying)'}
            </span>
          )}
          <div
            className={`px-4 py-1.5 rounded-xl font-mono font-bold text-sm ${(remaining ?? 999) <= 60
              ? 'bg-rose-100 text-rose-800'
              : (remaining ?? 999) <= 300
                ? 'bg-amber-100 text-amber-800'
                : 'bg-emerald-100 text-emerald-800'
              }`}
          >
            {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
          </div>
        </div>
      </div>

      {/* Dynamic Watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-40 flex flex-wrap items-center justify-center gap-16 opacity-[0.06] -rotate-12 overflow-hidden"
      >
        {Array.from({ length: 10 }).map((_, i) => (
          <span key={i} className="text-sm font-bold whitespace-nowrap">
            {user.full_name} (@{user.username}) | Exam {String(examNo).padStart(2, '0')}
          </span>
        ))}
      </div>

      {examMode === 'PDF' ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-4 text-sm text-amber-900 dark:text-amber-200">
            <strong>Paper-Based Examination:</strong> Write all answers on physical paper and submit your written script directly to your teacher. No digital answers or file uploads are required.
          </div>
          <iframe
            src={`/api/student/exams/${examNo}/pdf#toolbar=0`}
            title="Question Paper PDF"
            className="w-full h-[75vh] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white"
          />
          <div className="flex justify-end">
            <button
              onClick={() => {
                if (confirm('Finish this PDF examination now?')) handleSubmit(false);
              }}
              disabled={submitting}
              className="px-6 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm"
            >
              {submitting ? 'Finishing...' : 'Finish Examination'}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="space-y-5">
            {(() => {
              const items: Array<
                | { kind: 'single'; q: Question; idx: number }
                | { kind: 'passage'; title: string; blanks: Array<{ q: Question; label: string }> }
              > = [];

              questions.forEach((q, idx) => {
                const match = q.question_text.match(/^(Passage \d+ — [\s\S]+?)\n\nBlank \(([a-e])\):$/);
                if (match && q.q_type === 'SHORT') {
                  const [, passageText, label] = match;
                  const last = items[items.length - 1];
                  if (last && last.kind === 'passage' && last.title === passageText) {
                    last.blanks.push({ q, label });
                  } else {
                    items.push({ kind: 'passage', title: passageText, blanks: [{ q, label }] });
                  }
                } else {
                  items.push({ kind: 'single', q, idx });
                }
              });

              const isAllPassages = items.length > 0 && items.every((it) => it.kind === 'passage');
              const visibleItems = isAllPassages ? [items[Math.min(passageIdx, items.length - 1)]] : items;

              return (
                <>
                  {isAllPassages && (
                    <div className="flex items-center justify-between bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-2.5 text-xs font-semibold">
                      <span>Passage {passageIdx + 1} of {items.length}</span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={passageIdx === 0}
                          onClick={() => setPassageIdx((p) => Math.max(0, p - 1))}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                        >
                          &larr; Previous Passage
                        </button>
                        <button
                          type="button"
                          disabled={passageIdx >= items.length - 1}
                          onClick={() => setPassageIdx((p) => Math.min(items.length - 1, p + 1))}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white disabled:opacity-40"
                        >
                          Next Passage &rarr;
                        </button>
                      </div>
                    </div>
                  )}
                  {visibleItems.map((item, gIdx) => {
                if (item.kind === 'passage') {
                  return (
                    <div key={`p-${gIdx}`} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                      <div className="flex justify-between gap-4">
                        <div className="font-semibold whitespace-pre-line">{item.title}</div>
                        <span className="text-xs px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 shrink-0 h-fit">
                          {item.blanks.length}m
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                        {item.blanks.map(({ q, label }) => (
                          <div key={q.id}>
                            <label className="block text-xs font-bold text-indigo-600 mb-1">({label})</label>
                            <input
                              type="text"
                              value={answers[String(q.id)] ?? ''}
                              onChange={(e) => updateAnswer(q.id, e.target.value)}
                              placeholder={`(${label})`}
                              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                }

                const { q, idx } = item;
                return (
                  <div key={q.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
                    <div className="flex justify-between gap-4 mb-3">
                      <div className="font-semibold whitespace-pre-line">
                        <span className="text-indigo-600 mr-2">Q{idx + 1}.</span>
                        {q.question_text}
                      </div>
                      <span className="text-xs px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 shrink-0">{q.marks}m</span>
                    </div>

                    {q.q_type === 'MCQ' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {(['A', 'B', 'C', 'D'] as const).map((letter) => {
                          const text = q[`opt_${letter.toLowerCase()}` as keyof Question] as string | null;
                          const checked = answers[String(q.id)] === letter;
                          return (
                            <label
                              key={letter}
                              className={`cursor-pointer px-4 py-2.5 rounded-xl border text-sm transition ${checked
                                ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950 font-semibold'
                                : 'border-slate-200 dark:border-slate-800'
                                }`}
                            >
                              <input
                                type="radio"
                                name={`q-${q.id}`}
                                value={letter}
                                checked={checked}
                                onChange={() => updateAnswer(q.id, letter)}
                                className="sr-only"
                              />
                              <span className="font-bold mr-2">{letter}.</span>
                              {text}
                            </label>
                          );
                        })}
                      </div>
                    )}

                    {q.q_type === 'TF' && (
                      <div className="flex gap-3">
                        {['True', 'False'].map((val) => {
                          const checked = answers[String(q.id)] === val;
                          return (
                            <label
                              key={val}
                              className={`cursor-pointer px-5 py-2 rounded-xl border text-sm ${checked
                                ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950 font-semibold'
                                : 'border-slate-200 dark:border-slate-800'
                                }`}
                            >
                              <input
                                type="radio"
                                name={`q-${q.id}`}
                                value={val}
                                checked={checked}
                                onChange={() => updateAnswer(q.id, val)}
                                className="sr-only"
                              />
                              {val}
                            </label>
                          );
                        })}
                      </div>
                    )}

                    {(q.q_type === 'SHORT' || q.q_type === 'FILL_BLANK' || q.q_type === 'REARRANGE') && (
                      <input
                        type="text"
                        value={answers[String(q.id)] ?? ''}
                        onChange={(e) => updateAnswer(q.id, e.target.value)}
                        placeholder={
                          q.q_type === 'REARRANGE'
                            ? 'Enter the correct sequence...'
                            : q.q_type === 'FILL_BLANK'
                              ? 'Fill in the blank...'
                              : 'Type your short answer...'
                        }
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                      />
                    )}

                    {q.q_type === 'CQ' && (
                      <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/30 p-3.5 text-xs text-amber-800 dark:text-amber-300">
                        Write your answer on paper and submit it to your teacher for manual grading.
                      </div>
                    )}
                  </div>
                );
              })}
                </>
              );
            })()}
          </div>

          {!isCqOnly ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-500">
                {unansweredCount > 0
                  ? `${unansweredCount} required question(s) remaining before submission.`
                  : 'All required questions answered.'}
              </div>
              <button
                onClick={() => {
                  if (confirm('Submit your exam now? You cannot change answers afterward.')) {
                    handleSubmit(false);
                  }
                }}
                disabled={submitting || unansweredCount > 0}
                className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold text-sm"
              >
                {submitting ? 'Submitting...' : 'Submit Exam'}
              </button>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-4 text-xs text-slate-600 dark:text-slate-400 text-center">
              Write your answers on paper and submit directly to your teacher. This exam will automatically lock when the timer expires.
            </div>
          )}
        </>
      )}
    </div>
  );
}
