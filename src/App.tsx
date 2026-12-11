import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { api, User } from './lib/api';
import LoginPage from './pages/LoginPage';
import TeacherDashboard from './pages/TeacherDashboard';
import StudentDashboard from './pages/StudentDashboard';
import ExamRoom from './pages/ExamRoom';
import ExamReview from './pages/ExamReview';

export type ViewState =
  | { name: 'dashboard' }
  | { name: 'take'; examNo: number }
  | { name: 'review'; examNo: number };

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<ViewState>({ name: 'dashboard' });
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark');

  const printExamNo = Number(new URLSearchParams(window.location.search).get('printExam') || 0);
  const [printData, setPrintData] = useState<{
    exam: { exam_no: number; subject: string; chapter_name: string; exam_type: string; duration_mins: number };
    questions: Array<{ id: number; q_type: string; question_text: string; opt_a: string | null; opt_b: string | null; opt_c: string | null; opt_d: string | null; correct_answer: string; marks: number }>;
  } | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    api<{ user: User }>('/api/auth/me')
      .then((res) => setUser(res.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (user?.role !== 'student') return;
    const blockContext = (e: MouseEvent) => e.preventDefault();
    const blockKeys = (e: KeyboardEvent) => {
      if (e.key === 'PrintScreen') {
        navigator.clipboard?.writeText('').catch(() => {});
      }
      if ((e.ctrlKey || e.metaKey) && ['c', 'x', 'u', 's', 'p'].includes(e.key.toLowerCase())) {
        e.preventDefault();
      }
    };
    const blurOnHide = () => {
      document.body.style.filter = document.hidden ? 'blur(10px)' : 'none';
    };
    const blurOnWindow = () => { document.body.style.filter = 'blur(10px)'; };
    const clearBlur = () => { document.body.style.filter = 'none'; };

    document.addEventListener('contextmenu', blockContext);
    document.addEventListener('keydown', blockKeys);
    document.addEventListener('visibilitychange', blurOnHide);
    window.addEventListener('blur', blurOnWindow);
    window.addEventListener('focus', clearBlur);
    return () => {
      document.body.style.filter = 'none';
      document.removeEventListener('contextmenu', blockContext);
      document.removeEventListener('keydown', blockKeys);
      document.removeEventListener('visibilitychange', blurOnHide);
      window.removeEventListener('blur', blurOnWindow);
      window.removeEventListener('focus', clearBlur);
    };
  }, [user]);

  useEffect(() => {
    if (user?.role === 'teacher' && printExamNo > 0) {
      api<NonNullable<typeof printData>>(`/api/teacher/exams/${printExamNo}`)
        .then(setPrintData)
        .catch(() => {});
    }
  }, [user, printExamNo]);

  async function handleLogout() {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setUser(null);
    setView({ name: 'dashboard' });
  }

  if (loading) {
    if (user?.role === 'teacher' && printExamNo > 0) {
    if (!printData) return <div className="p-8 text-center text-sm text-slate-500">Loading exam paper...</div>;
    return (
      <div className="max-w-4xl mx-auto p-8 bg-white text-slate-900 min-h-screen">
        <div className="flex justify-end mb-4 print:hidden">
          <button onClick={() => window.print()} className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold">
            Print / Save as PDF
          </button>
        </div>
        <div className="border-b-2 border-slate-900 pb-4 mb-6 text-center">
          <h1 className="text-2xl font-bold">
            Exam {String(printData.exam.exam_no).padStart(2, '0')} &mdash; {printData.exam.subject} ({printData.exam.exam_type})
          </h1>
          <p className="text-sm text-slate-700 mt-1">{printData.exam.chapter_name}</p>
          <p className="text-xs text-slate-500 mt-1">
            Duration: {printData.exam.duration_mins} mins &middot; Total Questions: {printData.questions.length}
          </p>
        </div>
        <div className="space-y-5">
          {printData.questions.map((q, idx) => (
            <div key={q.id} className="border border-slate-200 rounded-xl p-4 break-inside-avoid">
              <div className="flex justify-between gap-4 font-semibold text-sm mb-2">
                <span className="whitespace-pre-line">Q{idx + 1} [{q.q_type}]. {q.question_text}</span>
                <span className="shrink-0 text-xs text-slate-500">{q.marks}m</span>
              </div>
              {q.q_type === 'MCQ' && (
                <div className="grid grid-cols-2 gap-1.5 text-xs text-slate-700 mt-2">
                  <div>A. {q.opt_a}</div>
                  <div>B. {q.opt_b}</div>
                  <div>C. {q.opt_c}</div>
                  <div>D. {q.opt_d}</div>
                </div>
              )}
              <div className="mt-2 text-xs font-semibold text-emerald-700">Answer: {q.correct_answer}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Loading portal...
      </div>
    );
  }

  if (!user) {
    return <LoginPage onLogin={(u) => { setUser(u); setView({ name: 'dashboard' }); }} />;
  }

  if (user?.role === 'teacher' && printExamNo > 0) {
    if (!printData) return <div className="p-8 text-center text-sm text-slate-500">Loading exam paper...</div>;
    return (
      <div className="max-w-4xl mx-auto p-8 bg-white text-slate-900 min-h-screen">
        <div className="flex justify-end mb-4 print:hidden">
          <button onClick={() => window.print()} className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold">
            Print / Save as PDF
          </button>
        </div>
        <div className="border-b-2 border-slate-900 pb-4 mb-6 text-center">
          <h1 className="text-2xl font-bold">
            Exam {String(printData.exam.exam_no).padStart(2, '0')} &mdash; {printData.exam.subject} ({printData.exam.exam_type})
          </h1>
          <p className="text-sm text-slate-700 mt-1">{printData.exam.chapter_name}</p>
          <p className="text-xs text-slate-500 mt-1">
            Duration: {printData.exam.duration_mins} mins &middot; Total Questions: {printData.questions.length}
          </p>
        </div>
        <div className="space-y-5">
          {printData.questions.map((q, idx) => (
            <div key={q.id} className="border border-slate-200 rounded-xl p-4 break-inside-avoid">
              <div className="flex justify-between gap-4 font-semibold text-sm mb-2">
                <span className="whitespace-pre-line">Q{idx + 1} [{q.q_type}]. {q.question_text}</span>
                <span className="shrink-0 text-xs text-slate-500">{q.marks}m</span>
              </div>
              {q.q_type === 'MCQ' && (
                <div className="grid grid-cols-2 gap-1.5 text-xs text-slate-700 mt-2">
                  <div>A. {q.opt_a}</div>
                  <div>B. {q.opt_b}</div>
                  <div>C. {q.opt_c}</div>
                  <div>D. {q.opt_d}</div>
                </div>
              )}
              <div className="mt-2 text-xs font-semibold text-emerald-700">Answer: {q.correct_answer}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen bg-slate-50 dark:bg-slate-950 ${user.role === 'student' ? 'select-none no-print-exam' : ''}`}>
      <nav className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <button
            onClick={() => setView({ name: 'dashboard' })}
            className="flex items-center gap-3 text-left"
          >
            <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white font-bold flex items-center justify-center">
              S
            </div>
            <div>
              <span className="font-semibold">SSC/HSC Exam Portal</span>
              {user.group_name && (
                <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  {user.group_name}
                </span>
              )}
            </div>
          </button>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setDark((d) => !d)}
              aria-label="Toggle theme"
              className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              {dark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-slate-600" />}
              <span>{dark ? 'Light' : 'Dark'}</span>
            </button>
            <span className="text-sm font-medium hidden sm:inline">{user.full_name}</span>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 capitalize">
              {user.role}
            </span>
            <button
              onClick={handleLogout}
              className="text-sm font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700"
            >
              Logout
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-4 py-8">
        {user.role === 'teacher' ? (
          <TeacherDashboard />
        ) : view.name === 'take' ? (
          <ExamRoom
            examNo={view.examNo}
            user={user}
            onDone={() => setView({ name: 'review', examNo: view.examNo })}
            onBack={() => setView({ name: 'dashboard' })}
          />
        ) : view.name === 'review' ? (
          <ExamReview
            examNo={view.examNo}
            user={user}
            onBack={() => setView({ name: 'dashboard' })}
          />
        ) : (
          <StudentDashboard
            onTake={(examNo) => setView({ name: 'take', examNo })}
            onReview={(examNo) => setView({ name: 'review', examNo })}
          />
        )}
      </main>
    </div>
  );
}
