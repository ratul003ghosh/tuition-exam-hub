import { useEffect, useState, FormEvent } from 'react';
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
  answers_json: string;
}

export default function TeacherDashboard() {
  const [tab, setTab] = useState<'overview' | 'students' | 'create' | 'grade'>('overview');
  const [stats, setStats] = useState({ totalExams: 0, activeExams: 0, pendingReviews: 0 });
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [exams, setExams] = useState<ExamRow[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionRow[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  // Add student state
  const [newName, setNewName] = useState('');
  const [newUser, setNewUser] = useState('');
  const [newPass, setNewPass] = useState('');
  const [newGroup, setNewGroup] = useState<string>('');

  // Create exam state
  const [subject, setSubject] = useState<'Math' | 'English'>('Math');
  const [chapter, setChapter] = useState('');
  const [examType, setExamType] = useState<'MCQ' | 'CQ' | 'MIXED'>('MCQ');
  const [examGroup, setExamGroup] = useState<string>('');
  const [startTime, setStartTime] = useState(new Date().toISOString().slice(0, 16));
  const [endTime, setEndTime] = useState(new Date(Date.now() + 3600_000).toISOString().slice(0, 16));
  const [duration, setDuration] = useState(40);
  const [qList, setQList] = useState([
    { q_type: 'MCQ' as 'MCQ' | 'TF' | 'SHORT' | 'CQ', question_text: '', opt_a: '', opt_b: '', opt_c: '', opt_d: '', correct_answer: 'A', marks: 1 },
  ]);

  async function loadAll() {
    const [dash, ex, subs] = await Promise.all([
      api<{ stats: typeof stats; students: StudentRow[]; groups: Group[] }>('/api/teacher/dashboard'),
      api<{ exams: ExamRow[] }>('/api/teacher/exams'),
      api<{ submissions: SubmissionRow[] }>('/api/teacher/submissions'),
    ]);
    setStats(dash.stats);
    setStudents(dash.students);
    setGroups(dash.groups);
    setExams(ex.exams);
    setSubmissions(subs.submissions);
  }

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  async function handleAddStudent(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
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
    setMsg('Student added.');
    await loadAll();
  }

  async function handleResetPass(id: number) {
    const pwd = prompt('Enter new password (min 6 chars):');
    if (!pwd || pwd.length < 6) return;
    await api(`/api/teacher/students/${id}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ new_password: pwd }),
    });
    setMsg('Password reset.');
  }

  async function handleCreateExam(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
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
        questions: qList,
      }),
    });
    setChapter('');
    setMsg('Exam created.');
    setTab('overview');
    await loadAll();
  }

  async function handleGrade(subId: number, scoreStr: string) {
    const score = parseFloat(scoreStr);
    if (!Number.isFinite(score) || score < 0) return;
    await api(`/api/teacher/submissions/${subId}/grade`, {
      method: 'POST',
      body: JSON.stringify({ score }),
    });
    setMsg('Marks published.');
    await loadAll();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Teacher Dashboard</h1>
        <div className="flex flex-wrap gap-2">
          {(['overview', 'students', 'create', 'grade'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3.5 py-2 rounded-xl text-sm font-semibold capitalize transition ${
                tab === t
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'
              }`}
            >
              {t === 'create' ? '+ Create Exam' : t === 'grade' ? 'Grade Submissions' : t}
            </button>
          ))}
        </div>
      </div>

      {msg && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
          {msg}
        </div>
      )}

      {tab === 'overview' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
              <div className="text-xs font-semibold uppercase text-indigo-600">Total Exams</div>
              <div className="text-3xl font-bold mt-1">{stats.totalExams}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
              <div className="text-xs font-semibold uppercase text-emerald-600">Active Exams</div>
              <div className="text-3xl font-bold mt-1">{stats.activeExams}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
              <div className="text-xs font-semibold uppercase text-amber-600">Pending Reviews</div>
              <div className="text-3xl font-bold mt-1">{stats.pendingReviews}</div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
            <h2 className="font-semibold mb-4">Exams</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                    <th className="py-2 pr-4">Exam</th>
                    <th className="py-2 pr-4">Subject</th>
                    <th className="py-2 pr-4">Chapter</th>
                    <th className="py-2 pr-4">Type</th>
                    <th className="py-2">Group</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {exams.map((ex) => (
                    <tr key={ex.exam_no}>
                      <td className="py-3 pr-4 font-semibold">Exam {String(ex.exam_no).padStart(2, '0')}</td>
                      <td className="py-3 pr-4">{ex.subject}</td>
                      <td className="py-3 pr-4">{ex.chapter_name}</td>
                      <td className="py-3 pr-4">{ex.exam_type}</td>
                      <td className="py-3">{ex.group_name ?? 'All'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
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
                      <button onClick={() => handleResetPass(s.id)} className="text-xs px-3 py-1 rounded-lg bg-amber-100 text-amber-800 font-semibold">Reset Password</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'create' && (
        <form onSubmit={handleCreateExam} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <select value={subject} onChange={(e) => setSubject(e.target.value as 'Math' | 'English')} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
              <option value="Math">Math</option>
              <option value="English">English</option>
            </select>
            <input required placeholder="Chapter Name" value={chapter} onChange={(e) => setChapter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
            <select value={examType} onChange={(e) => setExamType(e.target.value as 'MCQ' | 'CQ' | 'MIXED')} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
              <option value="MCQ">MCQ</option>
              <option value="CQ">CQ</option>
              <option value="MIXED">MIXED (MCQ/TF/SHORT/CQ)</option>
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
          </div>

          <div className="space-y-4">
            {qList.map((q, idx) => (
              <div key={idx} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm">Question #{idx + 1}</span>
                  <div className="flex gap-2">
                    <select value={q.q_type} onChange={(e) => {
                      const copy = [...qList];
                      copy[idx].q_type = e.target.value as typeof q.q_type;
                      setQList(copy);
                    }} className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs">
                      <option value="MCQ">MCQ</option>
                      <option value="TF">True/False</option>
                      <option value="SHORT">Short Answer</option>
                      <option value="CQ">CQ</option>
                    </select>
                    <input type="number" min={0.5} step={0.5} value={q.marks} onChange={(e) => {
                      const copy = [...qList];
                      copy[idx].marks = Number(e.target.value);
                      setQList(copy);
                    }} className="w-16 px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs" />
                  </div>
                </div>
                <textarea required placeholder="Question text..." value={q.question_text} onChange={(e) => {
                  const copy = [...qList];
                  copy[idx].question_text = e.target.value;
                  setQList(copy);
                }} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
                {q.q_type === 'MCQ' && (
                  <div className="grid grid-cols-2 gap-2">
                    {(['opt_a', 'opt_b', 'opt_c', 'opt_d'] as const).map((k) => (
                      <input key={k} placeholder={k.toUpperCase()} value={q[k]} onChange={(e) => {
                        const copy = [...qList];
                        copy[idx][k] = e.target.value;
                        setQList(copy);
                      }} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
                    ))}
                  </div>
                )}
                <input required placeholder="Correct / Model Answer" value={q.correct_answer} onChange={(e) => {
                  const copy = [...qList];
                  copy[idx].correct_answer = e.target.value;
                  setQList(copy);
                }} className="w-full px-3 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-transparent text-sm" />
              </div>
            ))}
          </div>

          <div className="flex justify-between">
            <button type="button" onClick={() => setQList([...qList, { q_type: 'MCQ', question_text: '', opt_a: '', opt_b: '', opt_c: '', opt_d: '', correct_answer: 'A', marks: 1 }])} className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-semibold">
              + Add Question
            </button>
            <button type="submit" className="px-6 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">
              Save Exam
            </button>
          </div>
        </form>
      )}

      {tab === 'grade' && (
        <div className="space-y-4">
          {submissions.map((sub) => (
            <div key={sub.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="font-semibold">{sub.full_name} (@{sub.username})</div>
                <div className="text-xs text-slate-500">Exam {String(sub.exam_no).padStart(2, '0')} &middot; {sub.subject} &middot; {sub.chapter_name}</div>
                <div className="text-xs mt-1">Current: {sub.score} / {sub.total_marks} ({sub.is_graded ? 'Graded' : 'Pending'})</div>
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
    </div>
  );
}
