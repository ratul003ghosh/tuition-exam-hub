import { useEffect, useState } from 'react';
import { api, User } from '../lib/api';

interface Props {
  examNo: number;
  user: User;
  onBack: () => void;
}

export default function ExamReview({ examNo, user, onBack }: Props) {
  const [data, setData] = useState<{
    waiting: boolean;
    submission: { subject: string; chapter_name: string; score?: number; total_marks?: number; answers?: Record<string, string> };
    questions?: Array<{
      id: number;
      q_type?: string;
      question_text: string;
      opt_a?: string | null;
      opt_b?: string | null;
      opt_c?: string | null;
      opt_d?: string | null;
      correct_answer?: string;
      marks: number;
    }>;
  } | null>(null);

  useEffect(() => {
    api<NonNullable<typeof data>>(`/api/student/exams/${examNo}/review`)
      .then(setData)
      .catch(() => { });
  }, [examNo]);

  useEffect(() => {
    const blockContext = (e: MouseEvent) => e.preventDefault();
    const blockKeys = (e: KeyboardEvent) => {
      if (e.key === 'PrintScreen') {
        navigator.clipboard?.writeText('').catch(() => { });
      }
      if ((e.ctrlKey || e.metaKey) && ['c', 'x', 'u', 's', 'p'].includes(e.key.toLowerCase())) {
        e.preventDefault();
      }
    };
    document.addEventListener('contextmenu', blockContext);
    document.addEventListener('keydown', blockKeys);
    return () => {
      document.removeEventListener('contextmenu', blockContext);
      document.removeEventListener('keydown', blockKeys);
    };
  }, []);

  if (!data) return <div className="text-sm text-slate-500">Loading review...</div>;

  if (data.waiting) {
    return (
      <div className="max-w-lg mx-auto bg-white dark:bg-slate-900 rounded-2xl border border-amber-200 dark:border-amber-800 p-8 text-center">
        <h1 className="text-xl font-bold">Submitted &mdash; Waiting for Teacher Evaluation</h1>
        <p className="text-sm text-slate-500 mt-2">
          Your answers for {data.submission.subject} ({data.submission.chapter_name}) have been received.
        </p>
        <button onClick={onBack} className="mt-5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">
          &larr; Back to Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 select-none no-print-exam relative">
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

      <button onClick={onBack} className="text-sm font-medium text-slate-600 dark:text-slate-400">
        &larr; Back to Dashboard
      </button>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 flex items-center justify-between">
        <div>
          <div className="text-xs font-bold text-indigo-600">Exam {String(examNo).padStart(2, '0')}</div>
          <h1 className="text-2xl font-bold">{data.submission.subject} &mdash; {data.submission.chapter_name}</h1>
        </div>
        <div className="px-5 py-3 rounded-xl bg-emerald-50 dark:bg-emerald-950 border border-emerald-200 dark:border-emerald-800 text-center">
          <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">Score</div>
          <div className="text-2xl font-bold">{data.submission.score} / {data.submission.total_marks}</div>
        </div>
      </div>

      <div className="space-y-4">
        {data.questions?.map((q, idx) => (
          <div key={q.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-2">
            <div className="font-semibold whitespace-pre-line">Q{idx + 1}. {q.question_text}</div>
            {q.q_type === 'MCQ' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-600 dark:text-slate-400 pt-1">
                <div>A. {q.opt_a}</div>
                <div>B. {q.opt_b}</div>
                <div>C. {q.opt_c}</div>
                <div>D. {q.opt_d}</div>
              </div>
            )}
            {data.submission.answers && (
              <div className="text-sm text-slate-600 dark:text-slate-400">
                Your Answer: <strong>{data.submission.answers?.[String(q.id)] || 'Not Answered'}</strong>
              </div>
            )}
            {q.correct_answer && (
              <div className="text-sm text-emerald-700 dark:text-emerald-400">
                Correct / Model Answer: <strong>{q.correct_answer}</strong>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
