import { useEffect, useState, FormEvent } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  FolderKanban,
  LayoutDashboard,
  Plus,
  Search,
  Settings,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { api } from '../lib/api';

interface Group {
  id: number;
  name: string;
}

interface StudentRow {
  id: number;
  full_name: string;
  username: string;
  group_id: number | null;
  group_name: string | null;
  graded_count?: number;
  avg_pct?: number;
}

interface ExamRow {
  exam_no: number;
  subject: string;
  chapter_name: string;
  exam_type: string;
  group_name: string | null;
  start_time: string;
  end_time: string;
  duration_mins: number;
}

interface SubmissionRow {
  id: number;
  exam_no: number;
  full_name: string;
  username: string;
  subject: string;
  chapter_name: string;
  score: number;
  total_marks: number;
  is_graded: number;
}

interface BankQuestion {
  id: number;
  subject: 'Math' | 'English';
  class_level: 'SSC' | 'HSC';
  topic: string;
  q_type: 'MCQ' | 'TF' | 'SHORT' | 'CQ';
  difficulty: 'Easy' | 'Medium' | 'Hard';
  question_text: string;
  opt_a: string | null;
  opt_b: string | null;
  opt_c: string | null;
  opt_d: string | null;
  correct_answer: string;
  explanation: string | null;
  marks: number;
}

type NavTab =
  | 'dashboard'
  | 'students'
  | 'groups'
  | 'question-bank'
  | 'examinations'
  | 'submissions'
  | 'results'
  | 'settings';

export default function TeacherDashboard() {
  const [tab, setTab] = useState<NavTab>('dashboard');
  const [stats, setStats] = useState({ totalExams: 0, activeExams: 0, pendingReviews: 0 });
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [exams, setExams] = useState<ExamRow[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionRow[]>([]);
  const [bank, setBank] = useState<BankQuestion[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Student & Group forms
  const [newName, setNewName] = useState('');
  const [newUser, setNewUser] = useState('');
  const [newPass, setNewPass] = useState('');
  const [newGroup, setNewGroup] = useState('');
  const [groupNameInput, setGroupNameInput] = useState('');

  // Question Bank filters & form
  const [qbSearch, setQbSearch] = useState('');
  const [qbSubject, setQbSubject] = useState('');
  const [qbClass, setQbClass] = useState('');
  const [qbType, setQbType] = useState('');
  const [qbForm, setQbForm] = useState({
    subject: 'Math' as 'Math' | 'English',
    class_level: 'SSC' as 'SSC' | 'HSC',
    topic: '',
    q_type: 'MCQ' as 'MCQ' | 'TF' | 'SHORT' | 'CQ',
    difficulty: 'Medium' as 'Easy' | 'Medium' | 'Hard',
    question_text: '',
    opt_a: '',
    opt_b: '',
    opt_c: '',
    opt_d: '',
    correct_answer: 'A',
    explanation: '',
    marks: 1,
  });

  // Multi-step Exam Creator
  const [examStep, setExamStep] = useState<1 | 2 | 3>(1);
  const [subject, setSubject] = useState<'Math' | 'English'>('Math');
  const [chapter, setChapter] = useState('');
  const [examType, setExamType] = useState<'MCQ' | 'CQ' | 'MIXED'>('MCQ');
  const [examGroup, setExamGroup] = useState('');
  const [startTime, setStartTime] = useState(new Date().toISOString().slice(0, 16));
  const [endTime, setEndTime] = useState(new Date(Date.now() + 3600_000).toISOString().slice(0, 16));
  const [duration, setDuration] = useState(40);
  const [selectedBankIds, setSelectedBankIds] = useState<number[]>([]);

  // Settings password change
  const [curPass, setCurPass] = useState('');
  const [updPass, setUpdPass] = useState('');

  // View Exam modal/panel
  const [viewingExam, setViewingExam] = useState<{
    exam: ExamRow;
    questions: Array<{
      id: number;
      q_type: string;
      question_text: string;
      opt_a: string | null;
      opt_b: string | null;
      opt_c: string | null;
      opt_d: string | null;
      correct_answer: string;
      marks: number;
    }>;
  } | null>(null);

  async function loadAll() {
    const [dashRes, exRes, subsRes, qbRes] = await Promise.allSettled([
      api<{ stats: typeof stats; students: StudentRow[]; groups: Group[] }>('/api/teacher/dashboard'),
      api<{ exams: ExamRow[] }>('/api/teacher/exams'),
      api<{ submissions: SubmissionRow[] }>('/api/teacher/submissions'),
      api<{ questions: BankQuestion[] }>('/api/teacher/question-bank'),
    ]);
    if (dashRes.status === 'fulfilled') {
      setStats(dashRes.value.stats);
      setStudents(dashRes.value.students);
      setGroups(dashRes.value.groups);
    }
    if (exRes.status === 'fulfilled') setExams(exRes.value.exams);
    if (subsRes.status === 'fulfilled') setSubmissions(subsRes.value.submissions);
    if (qbRes.status === 'fulfilled') setBank(qbRes.value.questions);
  }

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  function notify(text: string, isError = false) {
    if (isError) {
      setErr(text);
      setMsg(null);
    } else {
      setMsg(text);
      setErr(null);
    }
  }

  async function handleAddStudent(e: FormEvent) {
    e.preventDefault();
    try {
      await api('/api/teacher/students', {
        method: 'POST',
        body: JSON.stringify({
          full_name: newName,
          username: newUser,
          password: newPass,
          group_id: newGroup ? Number(newGroup) : null,
        }),
      });
      setNewName('');
      setNewUser('');
      setNewPass('');
      notify('Student added successfully.');
      await loadAll();
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Failed to add student', true);
    }
  }

  async function handleDeleteStudent(id: number, name: string) {
    if (!confirm(`Delete student "${name}" and all their submissions? This cannot be undone.`)) return;
    try {
      await api(`/api/teacher/students/${id}`, { method: 'DELETE' });
      notify(`Student "${name}" deleted.`);
      await loadAll();
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Failed to delete student', true);
    }
  }

  async function handleViewExam(examNo: number) {
    try {
      const res = await api<NonNullable<typeof viewingExam>>(`/api/teacher/exams/${examNo}`);
      setViewingExam(res);
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Failed to load exam questions', true);
    }
  }

  async function handleAddGroup(e: FormEvent) {
    e.preventDefault();
    try {
      await api('/api/teacher/groups', {
        method: 'POST',
        body: JSON.stringify({ name: groupNameInput }),
      });
      setGroupNameInput('');
      notify('Group created.');
      await loadAll();
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Failed to create group', true);
    }
  }

  async function handleAddBankQuestion(e: FormEvent) {
    e.preventDefault();
    try {
      await api('/api/teacher/question-bank', {
        method: 'POST',
        body: JSON.stringify(qbForm),
      });
      setQbForm({ ...qbForm, topic: '', question_text: '', opt_a: '', opt_b: '', opt_c: '', opt_d: '', explanation: '' });
      notify('Question saved to Question Bank.');
      await loadAll();
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Failed to save question', true);
    }
  }

  async function handleDeleteBankQuestion(id: number) {
    if (!confirm('Delete this question from the Question Bank? Historical exams will not be affected.')) return;
    await api(`/api/teacher/question-bank/${id}`, { method: 'DELETE' });
    notify('Question deleted from Question Bank.');
    await loadAll();
  }

  async function handlePublishExam() {
    const chosen = bank.filter((q) => selectedBankIds.includes(q.id));
    if (chosen.length === 0) {
      notify('Select at least one question from the Question Bank.', true);
      return;
    }
    try {
      await api('/api/teacher/exams', {
        method: 'POST',
        body: JSON.stringify({
          subject,
          chapter_name: chapter,
          exam_type: examType,
          group_id: examGroup ? Number(examGroup) : null,
          start_time: new Date(startTime).toISOString(),
          end_time: new Date(endTime).toISOString(),
          duration_mins: duration,
          questions: chosen.map((q) => ({
            q_type: q.q_type,
            question_text: q.question_text,
            opt_a: q.opt_a,
            opt_b: q.opt_b,
            opt_c: q.opt_c,
            opt_d: q.opt_d,
            correct_answer: q.correct_answer,
            marks: q.marks,
          })),
        }),
      });
      setChapter('');
      setSelectedBankIds([]);
      setExamStep(1);
      notify('Examination published successfully.');
      setTab('examinations');
      await loadAll();
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Failed to publish exam', true);
    }
  }

  async function handleGrade(subId: number, scoreStr: string) {
    const score = parseFloat(scoreStr);
    if (!Number.isFinite(score) || score < 0) return;
    await api(`/api/teacher/submissions/${subId}/grade`, {
      method: 'POST',
      body: JSON.stringify({ score }),
    });
    notify('Marks published.');
    await loadAll();
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    try {
      await api('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ current_password: curPass, new_password: updPass }),
      });
      setCurPass('');
      setUpdPass('');
      notify('Password updated successfully.');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Failed to update password', true);
    }
  }

  const filteredBank = bank.filter((q) => {
    if (qbSubject && q.subject !== qbSubject) return false;
    if (qbClass && q.class_level !== qbClass) return false;
    if (qbType && q.q_type !== qbType) return false;
    if (qbSearch && !`${q.question_text} ${q.topic}`.toLowerCase().includes(qbSearch.toLowerCase())) return false;
    return true;
  });

  const navItems: Array<{ id: NavTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'students', label: 'Students', icon: Users },
    { id: 'groups', label: 'Student Groups', icon: FolderKanban },
    { id: 'question-bank', label: 'Question Bank', icon: BookOpen },
    { id: 'examinations', label: 'Examinations', icon: FileText },
    { id: 'submissions', label: 'Submissions', icon: ClipboardCheck },
    { id: 'results', label: 'Results', icon: Trophy },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="flex flex-col lg:flex-row gap-6">
      {/* Sidebar Navigation */}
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
        {msg && (
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
            {msg}
          </div>
        )}
        {err && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
            {err}
          </div>
        )}

        {tab === 'dashboard' && (
          <div className="space-y-6">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-xl font-bold">Welcome back, Teacher</h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  Manage SSC/HSC students, your reusable Question Bank, and examinations.
                </p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => setTab('question-bank')} className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800">
                  + Add Question
                </button>
                <button onClick={() => setTab('examinations')} className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700">
                  + Create Exam
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
                <div className="text-xs font-semibold uppercase text-indigo-600">Total Students</div>
                <div className="text-3xl font-bold mt-1">{students.length}</div>
              </div>
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
                <div className="text-xs font-semibold uppercase text-sky-600">Question Bank</div>
                <div className="text-3xl font-bold mt-1">{bank.length}</div>
              </div>
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
                <div className="text-xs font-semibold uppercase text-emerald-600">Total Exams</div>
                <div className="text-3xl font-bold mt-1">{stats.totalExams}</div>
              </div>
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
                <div className="text-xs font-semibold uppercase text-amber-600">Pending Reviews</div>
                <div className="text-3xl font-bold mt-1">{stats.pendingReviews}</div>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
              <h2 className="font-semibold mb-4">Recent Submissions</h2>
              {submissions.length === 0 ? (
                <p className="text-sm text-slate-500">No submissions yet.</p>
              ) : (
                <div className="space-y-3">
                  {submissions.slice(0, 5).map((s) => (
                    <div key={s.id} className="flex items-center justify-between text-sm border-b border-slate-100 dark:border-slate-800 pb-2 last:border-0">
                      <div>
                        <span className="font-semibold">{s.full_name}</span> &mdash; Exam {String(s.exam_no).padStart(2, '0')} ({s.subject})
                      </div>
                      <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${s.is_graded ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                        {s.is_graded ? `${s.score}/${s.total_marks}` : 'Pending'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'students' && (
          <div className="space-y-6">
            <form onSubmit={handleAddStudent} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
              <input required placeholder="Full Name" value={newName} onChange={(e) => setNewName(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
              <input required placeholder="Username" value={newUser} onChange={(e) => setNewUser(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
              <input required type="password" minLength={6} placeholder="Password" value={newPass} onChange={(e) => setNewPass(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
              <select value={newGroup} onChange={(e) => setNewGroup(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                <option value="">No Group</option>
                {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
              <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">+ Add Student</button>
            </form>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                    <th className="py-2 pr-4">Name</th>
                    <th className="py-2 pr-4">Username</th>
                    <th className="py-2 pr-4">Group</th>
                    <th className="py-2 pr-4">Avg %</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {students.map((s) => (
                    <tr key={s.id}>
                      <td className="py-3 pr-4 font-medium">{s.full_name}</td>
                      <td className="py-3 pr-4">@{s.username}</td>
                      <td className="py-3 pr-4">{s.group_name ?? '—'}</td>
                      <td className="py-3 pr-4">{Number(s.avg_pct ?? 0).toFixed(1)}%</td>
                      <td className="py-3 text-right">
                        <button
                          onClick={() => handleDeleteStudent(s.id, s.full_name)}
                          className="text-xs px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 font-semibold hover:bg-rose-100 transition"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'groups' && (
          <div className="space-y-6">
            <form onSubmit={handleAddGroup} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 flex gap-3">
              <input required placeholder="New Group Name (e.g. SSC Batch 2027)" value={groupNameInput} onChange={(e) => setGroupNameInput(e.target.value)} className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
              <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">+ Create Group</button>
            </form>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {groups.map((g) => (
                <div key={g.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
                  <div className="font-bold text-base">{g.name}</div>
                  <div className="text-xs text-slate-500 mt-1">
                    {students.filter((s) => s.group_id === g.id).length} students enrolled
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'question-bank' && (
          <div className="space-y-6">
            <form onSubmit={handleAddBankQuestion} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
              <h2 className="font-semibold text-base flex items-center gap-2"><Plus className="w-4 h-4" /> Add Question to Bank</h2>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <select value={qbForm.subject} onChange={(e) => setQbForm({ ...qbForm, subject: e.target.value as 'Math' | 'English' })} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                  <option value="Math">Math</option>
                  <option value="English">English</option>
                </select>
                <select value={qbForm.class_level} onChange={(e) => setQbForm({ ...qbForm, class_level: e.target.value as 'SSC' | 'HSC' })} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                  <option value="SSC">SSC</option>
                  <option value="HSC">HSC</option>
                </select>
                <select value={qbForm.q_type} onChange={(e) => setQbForm({ ...qbForm, q_type: e.target.value as typeof qbForm.q_type })} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                  <option value="MCQ">MCQ</option>
                  <option value="TF">True/False</option>
                  <option value="SHORT">Short Answer</option>
                  <option value="CQ">CQ (Paper)</option>
                </select>
                <select value={qbForm.difficulty} onChange={(e) => setQbForm({ ...qbForm, difficulty: e.target.value as typeof qbForm.difficulty })} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
                <input required placeholder="Topic / Chapter" value={qbForm.topic} onChange={(e) => setQbForm({ ...qbForm, topic: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
              </div>

              <textarea required rows={2} placeholder="Question text..." value={qbForm.question_text} onChange={(e) => setQbForm({ ...qbForm, question_text: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />

              {qbForm.q_type === 'MCQ' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(['opt_a', 'opt_b', 'opt_c', 'opt_d'] as const).map((k) => (
                    <input key={k} placeholder={k.toUpperCase()} value={qbForm[k]} onChange={(e) => setQbForm({ ...qbForm, [k]: e.target.value })} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input required placeholder="Correct / Model Answer" value={qbForm.correct_answer} onChange={(e) => setQbForm({ ...qbForm, correct_answer: e.target.value })} className="px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-transparent text-sm" />
                <input placeholder="Optional explanation" value={qbForm.explanation} onChange={(e) => setQbForm({ ...qbForm, explanation: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
                <div className="flex gap-2">
                  <input type="number" min={0.5} step={0.5} value={qbForm.marks} onChange={(e) => setQbForm({ ...qbForm, marks: Number(e.target.value) })} className="w-24 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
                  <button type="submit" className="flex-1 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">Save Question</button>
                </div>
              </div>
            </form>

            {/* Filter & List */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
              <div className="flex flex-wrap gap-3">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input placeholder="Search topic or text..." value={qbSearch} onChange={(e) => setQbSearch(e.target.value)} className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
                </div>
                <select value={qbSubject} onChange={(e) => setQbSubject(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                  <option value="">All Subjects</option>
                  <option value="Math">Math</option>
                  <option value="English">English</option>
                </select>
                <select value={qbClass} onChange={(e) => setQbClass(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                  <option value="">All Classes</option>
                  <option value="SSC">SSC</option>
                  <option value="HSC">HSC</option>
                </select>
                <select value={qbType} onChange={(e) => setQbType(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                  <option value="">All Types</option>
                  <option value="MCQ">MCQ</option>
                  <option value="TF">TF</option>
                  <option value="SHORT">SHORT</option>
                  <option value="CQ">CQ</option>
                </select>
              </div>

              <div className="space-y-3">
                {filteredBank.map((q) => (
                  <div key={q.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
                    <div>
                      <div className="text-xs font-semibold text-indigo-600">{q.subject} &middot; {q.class_level} &middot; {q.topic} &middot; {q.q_type} ({q.difficulty})</div>
                      <div className="font-medium text-sm mt-1">{q.question_text}</div>
                      <div className="text-xs text-emerald-600 mt-1">Answer: {q.correct_answer} ({q.marks}m)</div>
                    </div>
                    <button onClick={() => handleDeleteBankQuestion(q.id)} className="text-rose-600 hover:bg-rose-50 p-1.5 rounded-lg">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'examinations' && (
          <div className="space-y-6">
            {/* Multi-Step Exam Creator */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <h2 className="font-semibold text-base">Create Examination (Step {examStep} of 3)</h2>
                <div className="flex gap-2 text-xs font-semibold">
                  {[1, 2, 3].map((s) => (
                    <button key={s} onClick={() => setExamStep(s as 1 | 2 | 3)} className={`px-3 py-1 rounded-lg ${examStep === s ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>
                      Step {s}
                    </button>
                  ))}
                </div>
              </div>

              {examStep === 1 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <select value={subject} onChange={(e) => setSubject(e.target.value as 'Math' | 'English')} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                    <option value="Math">Math</option>
                    <option value="English">English</option>
                  </select>
                  <input required placeholder="Chapter / Title" value={chapter} onChange={(e) => setChapter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
                  <select value={examType} onChange={(e) => setExamType(e.target.value as typeof examType)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                    <option value="MCQ">MCQ</option>
                    <option value="CQ">CQ</option>
                    <option value="MIXED">MIXED</option>
                  </select>
                  <input type="datetime-local" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
                  <input type="datetime-local" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
                  <div className="flex gap-2">
                    <input type="number" min={1} value={duration} onChange={(e) => setDuration(Number(e.target.value))} className="w-24 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
                    <select value={examGroup} onChange={(e) => setExamGroup(e.target.value)} className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                      <option value="">All Groups</option>
                      {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                    </select>
                  </div>
                  <div className="sm:col-span-3 flex justify-end">
                    <button onClick={() => setExamStep(2)} className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">Next: Select Questions &rarr;</button>
                  </div>
                </div>
              )}

              {examStep === 2 && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-500">Select questions from your Question Bank ({selectedBankIds.length} selected):</p>
                  <div className="max-h-64 overflow-y-auto space-y-2">
                    {bank.map((q) => {
                      const checked = selectedBankIds.includes(q.id);
                      return (
                        <label key={q.id} className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer ${checked ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/30' : 'border-slate-200 dark:border-slate-800'}`}>
                          <input type="checkbox" checked={checked} onChange={() => setSelectedBankIds((prev) => checked ? prev.filter((x) => x !== q.id) : [...prev, q.id])} className="mt-1" />
                          <div className="text-sm">
                            <span className="font-semibold text-indigo-600">[{q.q_type}]</span> {q.question_text} <span className="text-xs text-slate-400">({q.marks}m)</span>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                  <div className="flex justify-between pt-2">
                    <button onClick={() => setExamStep(1)} className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm">&larr; Back</button>
                    <button onClick={() => setExamStep(3)} className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">Next: Preview &rarr;</button>
                  </div>
                </div>
              )}

              {examStep === 3 && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-sm space-y-1">
                    <div><strong>Subject:</strong> {subject} &middot; <strong>Chapter:</strong> {chapter || 'Untitled'}</div>
                    <div><strong>Type:</strong> {examType} &middot; <strong>Duration:</strong> {duration} mins &middot; <strong>Questions:</strong> {selectedBankIds.length}</div>
                  </div>
                  <div className="flex justify-between">
                    <button onClick={() => setExamStep(2)} className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm">&larr; Back</button>
                    <button onClick={handlePublishExam} className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4" /> Publish Examination
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Existing Exams Table */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                    <th className="py-2 pr-4">Exam</th>
                    <th className="py-2 pr-4">Subject</th>
                    <th className="py-2 pr-4">Chapter</th>
                    <th className="py-2 pr-4">Type</th>
                    <th className="py-2 pr-4">Group</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {exams.map((ex) => (
                    <tr key={ex.exam_no}>
                      <td className="py-3 pr-4 font-semibold">Exam {String(ex.exam_no).padStart(2, '0')}</td>
                      <td className="py-3 pr-4">{ex.subject}</td>
                      <td className="py-3 pr-4">{ex.chapter_name}</td>
                      <td className="py-3 pr-4">{ex.exam_type}</td>
                      <td className="py-3 pr-4">{ex.group_name ?? 'All'}</td>
                      <td className="py-3 text-right">
                        <button
                          onClick={() => handleViewExam(ex.exam_no)}
                          className="text-xs px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-semibold hover:bg-indigo-100 transition"
                        >
                          View Questions
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {viewingExam && (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-indigo-200 dark:border-indigo-800 p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                  <div>
                    <h3 className="font-bold text-lg">
                      Exam {String(viewingExam.exam.exam_no).padStart(2, '0')} &mdash; {viewingExam.exam.subject}
                    </h3>
                    <p className="text-xs text-slate-500">{viewingExam.exam.chapter_name} ({viewingExam.questions.length} questions)</p>
                  </div>
                  <button
                    onClick={() => setViewingExam(null)}
                    className="text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold"
                  >
                    Close
                  </button>
                </div>
                <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                  {viewingExam.questions.map((q, idx) => (
                    <div key={q.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 text-sm">
                      <div className="flex justify-between gap-3 font-semibold">
                        <span>Q{idx + 1} [{q.q_type}]. {q.question_text}</span>
                        <span className="text-xs text-slate-500 shrink-0">{q.marks}m</span>
                      </div>
                      {q.q_type === 'MCQ' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                          <div>A. {q.opt_a}</div>
                          <div>B. {q.opt_b}</div>
                          <div>C. {q.opt_c}</div>
                          <div>D. {q.opt_d}</div>
                        </div>
                      )}
                      <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        Answer: {q.correct_answer}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {(tab === 'submissions' || tab === 'results') && (
          <div className="space-y-4">
            {submissions.map((sub) => (
              <div key={sub.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="font-semibold">{sub.full_name} (@{sub.username})</div>
                  <div className="text-xs text-slate-500">Exam {String(sub.exam_no).padStart(2, '0')} &middot; {sub.subject} &middot; {sub.chapter_name}</div>
                  <div className="text-xs mt-1">Score: {sub.score} / {sub.total_marks} ({sub.is_graded ? 'Published' : 'Pending Review'})</div>
                </div>
                <form onSubmit={(e) => {
                  e.preventDefault();
                  const input = e.currentTarget.elements.namedItem('score') as HTMLInputElement;
                  handleGrade(sub.id, input.value);
                }} className="flex items-center gap-2">
                  <input name="score" type="number" step="0.5" min="0" max={sub.total_marks} defaultValue={sub.score} className="w-24 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm" />
                  <button type="submit" className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold">Publish Marks</button>
                </form>
              </div>
            ))}
          </div>
        )}

        {tab === 'settings' && (
          <form onSubmit={handleChangePassword} className="max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <h2 className="font-semibold text-base">Change Password</h2>
            <input type="password" required placeholder="Current Password" value={curPass} onChange={(e) => setCurPass(e.target.value)} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
            <input type="password" required minLength={6} placeholder="New Password (min 6 chars)" value={updPass} onChange={(e) => setUpdPass(e.target.value)} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
            <button type="submit" className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">Update Password</button>
          </form>
        )}
      </div>
    </div>
  );
}
