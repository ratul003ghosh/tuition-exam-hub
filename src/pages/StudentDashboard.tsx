import { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, Clock, Lock, PlayCircle, Trophy } from 'lucide-react';
import { api } from '../lib/api';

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
}

interface Props {
  onTake: (examNo: number) => void;
  onReview: (examNo: number) => void;
}

export default function StudentDashboard({ onTake, onReview }: Props) {
  const [exams, setExams] = useState<StudentExam[]>([]);
  const [subjectFilter, setSubjectFilter] = useState<'ALL' | 'Math' | 'English'>('ALL');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<{ exams: StudentExam[] }>('/api/student/dashboard')
      .then((res) => setExams(res.exams))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const now = Date.now();
  const filtered = exams.filter((e) => subjectFilter === 'ALL' || e.subject === subjectFilter);
  const live = filtered.filter((e) => !e.submission_id && Date.parse(e.start_time) <= now && Date.parse(e.end_time) >= now);
  const upcoming = filtered.filter((e) => !e.submission_id && Date.parse(e.start_time) > now);
  const completed = filtered.filter((e) => e.submission_id !== null);

  const graded = completed.filter((e) => e.is_graded === 1 && (e.total_marks ?? 0) > 0);
  const avgPct =
    graded.length > 0
      ? graded.reduce((sum, e) => sum + ((e.score ?? 0) / (e.total_marks ?? 1)) * 100, 0) / graded.length
      : 0;

  if (loading) {
    return <div className="text-sm text-slate-500 py-10 text-center">Loading your dashboard...</div>;
  }

  return (
    <div className="space-y-8">
      {/* Header & Subject Filter */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Student Dashboard</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            View your scheduled Math &amp; English exams and personal results.
          </p>
        </div>
        <div className="flex gap-2">
          {(['ALL', 'Math', 'English'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setSubjectFilter(s)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                subjectFilter === s
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {s === 'ALL' ? 'All Subjects' : s}
            </button>
          ))}
        </div>
      </div>

      {/* Personal Performance Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
          <div className="text-xs font-semibold uppercase text-emerald-600 flex items-center gap-1.5">
            <PlayCircle className="w-3.5 h-3.5" /> Live Now
          </div>
          <div className="text-3xl font-bold mt-1.5">{live.length}</div>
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
            <Trophy className="w-3.5 h-3.5" /> My Average
          </div>
          <div className="text-3xl font-bold mt-1.5">{avgPct.toFixed(1)}%</div>
        </div>
      </div>

      {/* Live / Available Exams */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
          Live / Available Exams
        </h2>
        {live.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 text-sm text-slate-500">
            No live exams available right now.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {live.map((ex) => (
              <div key={ex.exam_no} className="bg-white dark:bg-slate-900 rounded-2xl border border-emerald-300 dark:border-emerald-800 p-6 flex flex-col justify-between shadow-sm">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase text-indigo-600">
                      Exam {String(ex.exam_no).padStart(2, '0')}
                    </span>
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                      {ex.subject} &middot; {ex.exam_type}
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold mt-2">{ex.chapter_name}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Duration: {ex.duration_mins} mins &middot; Closes: {new Date(ex.end_time).toLocaleString()}
                  </p>
                </div>
                <button
                  onClick={() => onTake(ex.exam_no)}
                  className="mt-5 w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition"
                >
                  Start Exam Now &rarr;
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Upcoming Scheduled Exams */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-slate-400" />
          Upcoming Scheduled Exams
        </h2>
        {upcoming.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 text-sm text-slate-500">
            No upcoming exams scheduled.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {upcoming.map((ex) => (
              <div key={ex.exam_no} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 opacity-90">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500">Exam {String(ex.exam_no).padStart(2, '0')} &middot; {ex.subject}</span>
                  <Lock className="w-4 h-4 text-slate-400" />
                </div>
                <div className="text-base font-semibold mt-1.5">{ex.chapter_name}</div>
                <div className="text-xs text-slate-500 mt-1">
                  Releases: {new Date(ex.start_time).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Completed Exams & Results */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Completed Exams &amp; Results</h2>
        {completed.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 text-sm text-slate-500">
            You have not completed any exams yet.
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                  <th className="px-5 py-3.5">Exam</th>
                  <th className="px-5 py-3.5">Subject</th>
                  <th className="px-5 py-3.5">Chapter</th>
                  <th className="px-5 py-3.5">Score</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {completed.map((ex) => (
                  <tr key={ex.exam_no} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3.5 font-semibold">Exam {String(ex.exam_no).padStart(2, '0')}</td>
                    <td className="px-5 py-3.5">{ex.subject}</td>
                    <td className="px-5 py-3.5">{ex.chapter_name}</td>
                    <td className="px-5 py-3.5 font-semibold">
                      {ex.is_graded ? (
                        <span className="text-emerald-600 dark:text-emerald-400">{ex.score} / {ex.total_marks}</span>
                      ) : (
                        <span className="text-amber-600 dark:text-amber-400">Pending Review</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        onClick={() => onReview(ex.exam_no)}
                        className="px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-xs font-semibold hover:bg-indigo-100 dark:hover:bg-indigo-900 transition"
                      >
                        Review Answers
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
