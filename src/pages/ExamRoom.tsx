import { useEffect, useState } from 'react';
import { api, User } from '../lib/api';

interface Question {
  id: number;
  q_type: 'MCQ' | 'TF' | 'SHORT' | 'CQ';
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
  const [title, setTitle] = useState('');
  const [remaining, setRemaining] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api<{ exam: { subject: string; chapter_name: string }; remainingSeconds: number; questions: Question[] }>(
      `/api/student/exams/${examNo}`
    )
      .then((res) => {
        setTitle(`${res.exam.subject} — ${res.exam.chapter_name}`);
        setRemaining(res.remainingSeconds);
        setQuestions(res.questions);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load exam'));
  }, [examNo]);

  useEffect(() => {
    if (remaining === null) return;
    if (remaining <= 0) {
      handleSubmit();
      return;
    }
    const id = setTimeout(() => setRemaining((r) => (r !== null ? r - 1 : null)), 1000);
    return () => clearTimeout(id);
  }, [remaining]);

  async function handleSubmit() {
    if (submitting) return;
    setSubmitting(true);
    try {
      await api(`/api/student/exams/${examNo}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers }),
      });
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed');
      setSubmitting(false);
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

  return (
    <div className="space-y-6 select-none no-print-exam relative">
      <div className="sticky top-16 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 py-3 px-4 rounded-xl flex items-center justify-between">
        <div>
          <span className="text-xs font-bold text-indigo-600">Exam {String(examNo).padStart(2, '0')}</span>
          <h1 className="font-bold text-base">{title}</h1>
        </div>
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

      <div className="space-y-5">
        {questions.map((q, idx) => (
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
                    <label key={letter} className={`cursor-pointer px-4 py-2.5 rounded-xl border text-sm transition ${checked ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950 font-semibold' : 'border-slate-200 dark:border-slate-800'}`}>
                      <input
                        type="radio"
                        name={`q-${q.id}`}
                        value={letter}
                        checked={checked}
                        onChange={() => setAnswers({ ...answers, [String(q.id)]: letter })}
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
                    <label key={val} className={`cursor-pointer px-5 py-2 rounded-xl border text-sm ${checked ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950 font-semibold' : 'border-slate-200 dark:border-slate-800'}`}>
                      <input
                        type="radio"
                        name={`q-${q.id}`}
                        value={val}
                        checked={checked}
                        onChange={() => setAnswers({ ...answers, [String(q.id)]: val })}
                        className="sr-only"
                      />
                      {val}
                    </label>
                  );
                })}
              </div>
            )}

            {(q.q_type === 'SHORT' || q.q_type === 'CQ') && (
              <textarea
                rows={q.q_type === 'CQ' ? 5 : 2}
                value={answers[String(q.id)] ?? ''}
                onChange={(e) => setAnswers({ ...answers, [String(q.id)]: e.target.value })}
                placeholder="Type your answer..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
              />
            )}
          </div>
        ))}
      </div>

      <div className="flex justify-end">
        <button
          onClick={() => {
            if (confirm('Submit your exam now? You cannot change answers afterward.')) {
              handleSubmit();
            }
          }}
          disabled={submitting}
          className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
        >
          {submitting ? 'Submitting...' : 'Submit Exam'}
        </button>
      </div>
    </div>
  );
}
