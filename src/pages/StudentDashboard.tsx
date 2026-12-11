import { useEffect, useState, FormEvent } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  LayoutDashboard,
  Lock,
  PlayCircle,
  Search,
  Trophy,
  User as UserIcon,
} from 'lucide-react';
import { api, User } from '../lib/api';

interface StudentExam {
  exam_no: number;
  subject: 'Math' | 'English';
  chapter_name: string;
  exam_type: string;
  start_time: string;
  end_time: string;
  duration_mins: number;
  submission_id: number | null;
  score: number | null;
  total_marks: number | null;
  is_graded: number | null;
  submitted_at: string | null;
}

interface ActivityEvent {
  type: string;
  exam_no: number;
  title: string;
  timestamp: string;
  detail: string;
}

interface Props {
  onTake: (examNo: number) => void;
  onReview: (examNo: number) => void;
}

type StudentTab = 'overview' | 'exams' | 'results' | 'performance' | 'activity' | 'profile';

function getGrade(pct: number): string {
  if (pct >= 80) return 'A+';
  if (pct >= 70) return 'A';
  if (pct >= 60) return 'A-';
  if (pct >= 50) return 'B';
  if (pct >= 40) return 'C';
  if (pct >= 33) return 'D';
  return 'F';
}

export default function StudentDashboard({ onTake, onReview }: Props) {
  const [tab, setTab] = useState<StudentTab>('overview');
  const [user, setUser] = useState<User | null>(null);
  const [exams, setExams] = useState<StudentExam[]>([]);
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [examSubTab, setExamSubTab] = useState<'available' | 'upcoming' | 'completed'>('available');
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<'ALL' | 'Math' | 'English'>('ALL');

  // Profile password change
  const [curPass, setCurPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [passMsg, setPassMsg] = useState<string | null>(null);
  const [passErr, setPassErr] = useState<string | null>(null);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [dash, act] = await Promise.all([
        api<{ user: User; exams: StudentExam[] }>('/api/student/dashboard'),
        api<{ events: ActivityEvent[] }>('/api/student/activity'),
      ]);
      setUser(dash.user);
      setExams(dash.exams);
      setEvents(act.events);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setPassMsg(null);
    setPassErr(null);
    try {
      await api('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ current_password: curPass, new_password: newPass }),
      });
      setCurPass('');
      setNewPass('');
      setPassMsg('Password updated successfully.');
    } catch (err) {
      setPassErr(err instanceof Error ? err.message : 'Failed to update password');
    }
  }

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-24 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="h-24 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-24 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-24 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-rose-200 dark:border-rose-800 p-8 text-center">
        <p className="text-rose-600 font-semibold">{error}</p>
        <button onClick={loadData} className="mt-4 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">
          Retry
        </button>
      </div>
    );
  }

  const now = Date.now();
  const available = exams.filter((e) => !e.submission_id && Date.parse(e.start_time) <= now && Date.parse(e.end_time) >= now);
  const upcoming = exams.filter((e) => !e.submission_id && Date.parse(e.start_time) > now);
  const completed = exams.filter((e) => e.submission_id !== null);
  const graded = completed.filter((e) => e.is_graded === 1 && (e.total_marks ?? 0) > 0);

  const avgPct =
    graded.length > 0
      ? graded.reduce((sum, e) => sum + ((e.score ?? 0) / (e.total_marks ?? 1)) * 100, 0) / graded.length
      : null;

  const bestPct =
    graded.length > 0
      ? Math.max(...graded.map((e) => ((e.score ?? 0) / (e.total_marks ?? 1)) * 100))
      : null;

  const mathGraded = graded.filter((e) => e.subject === 'Math');
  const engGraded = graded.filter((e) => e.subject === 'English');
  const mathAvg =
    mathGraded.length > 0
      ? mathGraded.reduce((s, e) => s + ((e.score ?? 0) / (e.total_marks ?? 1)) * 100, 0) / mathGraded.length
      : null;
  const engAvg =
    engGraded.length > 0
      ? engGraded.reduce((s, e) => s + ((e.score ?? 0) / (e.total_marks ?? 1)) * 100, 0) / engGraded.length
      : null;

  const navItems: Array<{ id: StudentTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'exams', label: 'My Examinations', icon: FileText },
    { id: 'results', label: 'My Results', icon: Trophy },
    { id: 'performance', label: 'My Performance', icon: BarChart3 },
    { id: 'activity', label: 'My Activity', icon: Activity },
    { id: 'profile', label: 'My Profile', icon: UserIcon },
  ];

  const filterExam = (list: StudentExam[]) =>
    list.filter((e) => {
      if (subjectFilter !== 'ALL' && e.subject !== subjectFilter) return false;
      if (search && !`${e.chapter_name} ${e.subject} Exam ${e.exam_no}`.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });

  return (
    <div className="flex flex-col lg:flex-row gap-6">
      {/* Sidebar */}
      <aside className="lg:w-60 shrink-0">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 space-y-6">
        {tab === 'overview' && (
          <div className="space-y-6">
            {/* Welcome Banner */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                  Personal Academic Dashboard {user?.group_name ? `• ${user.group_name}` : ''}
                </div>
                <h1 className="text-2xl font-bold mt-1">Welcome back, {user?.full_name}</h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  Stay focused—your scheduled Math &amp; English exams and personal progress are right here.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-100 dark:bg-slate-800 px-3.5 py-2 rounded-xl">
                <Calendar className="w-4 h-4" />
                <span>{new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</span>
              </div>
            </div>

            {/* 6 Stats Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
                <div className="text-xs font-semibold uppercase text-emerald-600 flex items-center gap-1.5">
                  <PlayCircle className="w-3.5 h-3.5" /> Available
                </div>
                <div className="text-3xl font-bold mt-1.5">{available.length}</div>
              </div>
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
                <div className="text-xs font-semibold uppercase text-amber-600 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> Upcoming
                </div>
                <div className="text-3xl font-bold mt-1.5">{upcoming.length}</div>
              </div>
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
                <div className="text-xs font-semibold uppercase text-indigo-600 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Completed
                </div>
                <div className="text-3xl font-bold mt-1.5">{completed.length}</div>
              </div>
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
                <div className="text-xs font-semibold uppercase text-sky-600 flex items-center gap-1.5">
                  <BarChart3 className="w-3.5 h-3.5" /> Average Score
                </div>
                <div className="text-2xl font-bold mt-1.5">
                  {avgPct !== null ? `${avgPct.toFixed(1)}%` : <span className="text-sm font-medium text-slate-400">No results yet</span>}
                </div>
              </div>
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
                <div className="text-xs font-semibold uppercase text-purple-600 flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5" /> Best Result
                </div>
                <div className="text-2xl font-bold mt-1.5">
                  {bestPct !== null ? `${bestPct.toFixed(1)}%` : <span className="text-sm font-medium text-slate-400">No results yet</span>}
                </div>
              </div>
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
                <div className="text-xs font-semibold uppercase text-slate-500 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" /> Attempted
                </div>
                <div className="text-3xl font-bold mt-1.5">{completed.length}</div>
              </div>
            </div>

            {/* Available Exams Quick Start */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-base">Available Examinations</h2>
                <button onClick={() => setTab('exams')} className="text-xs font-semibold text-indigo-600 hover:underline">
                  View all &rarr;
                </button>
              </div>
              {available.length === 0 ? (
                <p className="text-sm text-slate-500">No live exams available right now.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {available.map((ex) => (
                    <div key={ex.exam_no} className="rounded-xl border border-emerald-200 dark:border-emerald-800 p-4 flex flex-col justify-between">
                      <div>
                        <div className="text-xs font-bold text-indigo-600">Exam {String(ex.exam_no).padStart(2, '0')} &middot; {ex.subject}</div>
                        <div className="font-semibold mt-1">{ex.chapter_name}</div>
                        <div className="text-xs text-slate-500 mt-1">{ex.duration_mins} mins &middot; {ex.exam_type}</div>
                      </div>
                      <button onClick={() => onTake(ex.exam_no)} className="mt-4 w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold">
                        Start Exam &rarr;
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'exams' && (
          <div className="space-y-5">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-2">
                {(['available', 'upcoming', 'completed'] as const).map((st) => (
                  <button
                    key={st}
                    onClick={() => setExamSubTab(st)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold capitalize ${
                      examSubTab === st ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    placeholder="Search exams..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                  />
                </div>
                <select
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value as 'ALL' | 'Math' | 'English')}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                >
                  <option value="ALL">All Subjects</option>
                  <option value="Math">Math</option>
                  <option value="English">English</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filterExam(examSubTab === 'available' ? available : examSubTab === 'upcoming' ? upcoming : completed).map((ex) => (
                <div key={ex.exam_no} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between text-xs font-bold text-indigo-600">
                      <span>Exam {String(ex.exam_no).padStart(2, '0')} &middot; {ex.subject}</span>
                      <span>{ex.exam_type}</span>
                    </div>
                    <h3 className="font-semibold text-base mt-1.5">{ex.chapter_name}</h3>
                    <p className="text-xs text-slate-500 mt-1">Duration: {ex.duration_mins} mins</p>
                  </div>
                  <div className="mt-4">
                    {examSubTab === 'available' && (
                      <button onClick={() => onTake(ex.exam_no)} className="w-full py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold">
                        Start Exam &rarr;
                      </button>
                    )}
                    {examSubTab === 'upcoming' && (
                      <div className="w-full py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 text-xs font-semibold text-center flex items-center justify-center gap-1.5">
                        <Lock className="w-3.5 h-3.5" /> Unlocks {new Date(ex.start_time).toLocaleString()}
                      </div>
                    )}
                    {examSubTab === 'completed' && (
                      <button onClick={() => onReview(ex.exam_no)} className="w-full py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                        Review Result &rarr;
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'results' && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
            {completed.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No completed examinations yet.</div>
            ) : (
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                    <th className="px-5 py-3.5">Exam</th>
                    <th className="px-5 py-3.5">Subject</th>
                    <th className="px-5 py-3.5">Marks</th>
                    <th className="px-5 py-3.5">Percentage</th>
                    <th className="px-5 py-3.5">Grade</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {completed.map((ex) => {
                    const pct = ex.is_graded && (ex.total_marks ?? 0) > 0 ? ((ex.score ?? 0) / (ex.total_marks ?? 1)) * 100 : null;
                    return (
                      <tr key={ex.exam_no}>
                        <td className="px-5 py-3.5 font-semibold">Exam {String(ex.exam_no).padStart(2, '0')}</td>
                        <td className="px-5 py-3.5">{ex.subject}</td>
                        <td className="px-5 py-3.5">{ex.is_graded ? `${ex.score} / ${ex.total_marks}` : 'Pending'}</td>
                        <td className="px-5 py-3.5">{pct !== null ? `${pct.toFixed(1)}%` : '—'}</td>
                        <td className="px-5 py-3.5 font-semibold">{pct !== null ? getGrade(pct) : '—'}</td>
                        <td className="px-5 py-3.5 text-right">
                          <button onClick={() => onReview(ex.exam_no)} className="px-3 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-xs font-semibold">
                            View Result
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {tab === 'performance' && (
          <div className="space-y-6">
            {graded.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
                No graded examinations yet. Your personal performance charts will appear here once your first exam is graded.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Subject-wise Bar Chart */}
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                    <h2 className="font-semibold text-base">Subject-Wise Performance</h2>
                    <div className="space-y-4">
                      <div>
                        <div className="flex justify-between text-xs font-semibold mb-1">
                          <span>Mathematics</span>
                          <span>{mathAvg !== null ? `${mathAvg.toFixed(1)}%` : 'No data'}</span>
                        </div>
                        <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${mathAvg ?? 0}%` }} />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-xs font-semibold mb-1">
                          <span>English</span>
                          <span>{engAvg !== null ? `${engAvg.toFixed(1)}%` : 'No data'}</span>
                        </div>
                        <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${engAvg ?? 0}%` }} />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Recent Exam Percentages */}
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                    <h2 className="font-semibold text-base">Recent Graded Exams</h2>
                    <div className="space-y-2.5">
                      {graded.slice(0, 5).map((ex) => {
                        const pct = ((ex.score ?? 0) / (ex.total_marks ?? 1)) * 100;
                        return (
                          <div key={ex.exam_no} className="flex items-center justify-between text-sm">
                            <span>Exam {String(ex.exam_no).padStart(2, '0')} ({ex.subject})</span>
                            <span className="font-bold text-indigo-600">{pct.toFixed(1)}%</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {tab === 'activity' && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
            <h2 className="font-semibold text-base mb-4">My Activity Timeline</h2>
            {events.length === 0 ? (
              <p className="text-sm text-slate-500">No activity recorded yet.</p>
            ) : (
              <div className="space-y-4">
                {events.map((ev, i) => (
                  <div key={i} className="flex items-start gap-3 border-l-2 border-indigo-200 dark:border-indigo-800 pl-4">
                    <div>
                      <div className="text-sm font-semibold">{ev.title}</div>
                      <div className="text-xs text-slate-500">{ev.detail} &middot; {new Date(ev.timestamp).toLocaleString()}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'profile' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-3">
              <h2 className="font-semibold text-base">Account Information</h2>
              <div className="text-sm"><strong>Full Name:</strong> {user?.full_name}</div>
              <div className="text-sm"><strong>Username:</strong> @{user?.username}</div>
              <div className="text-sm"><strong>Group:</strong> {user?.group_name ?? 'Unassigned'}</div>
              <div className="text-sm"><strong>Role:</strong> Student</div>
            </div>

            <form onSubmit={handleChangePassword} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
              <h2 className="font-semibold text-base">Change Password</h2>
              {passMsg && <div className="text-xs text-emerald-600 font-semibold">{passMsg}</div>}
              {passErr && <div className="text-xs text-rose-600 font-semibold">{passErr}</div>}
              <input type="password" required placeholder="Current Password" value={curPass} onChange={(e) => setCurPass(e.target.value)} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
              <input type="password" required minLength={6} placeholder="New Password (min 6 chars)" value={newPass} onChange={(e) => setNewPass(e.target.value)} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
              <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">Update Password</button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
