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

  async function handleLogout() {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setUser(null);
    setView({ name: 'dashboard' });
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Loading portal...
      </div>
    );
  }

  if (!user) {
    return <LoginPage onLogin={(u) => { setUser(u); setView({ name: 'dashboard' }); }} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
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
