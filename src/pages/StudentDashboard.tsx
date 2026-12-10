import { useEffect, useState } from 'react';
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

  useEffect(() => {
    api<{ exams: StudentExam[] }>('/api/student/dashboard')
      .then((res) => setExams(res.exams))
      .catch(() => {});
  }, []);

  const now = Date.now();
  const filtered = exams.filter((e) => subjectFilter === 'ALL' || e.subject === subjectFilter);
  const live = filtered.filter((e) => !e.submission_id && Date.parse(e.start_time) <= now && Date.parse(e.end_time) >= now);
  const upcoming = filtered.filter((e) => !e.submission_id && Date.parse(e.start_time) > now);
  const completed = filtered.filter((e) => e.submission_id !== null);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Student Dashboard</h1>
        <div className="flex gap-2">
          {(['ALL', 'Math', 'English'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setSubjectFilter(s)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                subjectFilter === s
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <section>
        <h2 className="text-lg font-semibold mb-3">Live / Available Exams</h2>
        {live.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 text-sm text-slate-500">
            No live exams right now.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {live.map((ex) => (
              <div key={ex.exam_no} className="bg-white dark:bg-slate-900 rounded-2xl border border-emerald-300 dark:border-emerald-800 p-5 flex flex-col justify-between">
                <div>
                  <div className="text-xs font-bold text-indigo-600">Exam {String(ex.exam_no).padStart(2, '0')} &middot; {ex.subject}</div>
                  <div className="text-lg font-semibold mt-1">{ex.chapter_name}</div>
                  <div className="text-xs text-slate-500 mt-1">{ex.exam_type} &middot; {ex.duration_mins} mins</div>
                </div>
                <button
                  onClick={() => onTake(ex.exam_no)}
                  className="mt-4 w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
                >
                  Start Exam &rarr;
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="text-lg font-semibold mb-3">Upcoming Scheduled Exams</h2>
        {upcoming.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 text-sm text-slate-500">
            No upcoming exams.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {upcoming.map((ex) => (
              <div key={ex.exam_no} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 opacity-85">
                <div className="text-xs font-bold text-slate-500">Exam {String(ex.exam_no).padStart(2, '0')} &middot; {ex.subject}</div>
                <div className="text-base font-semibold mt-1">{ex.chapter_name}</div>
                <div className="text-xs text-slate-500 mt-1">Releases: {new Date(ex.start_time).toLocaleString()}</div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="text-lg font-semibold mb-3">Completed Exams &amp; Results</h2>
        {completed.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 text-sm text-slate-500">
            No completed exams yet.
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                  <th className="px-5 py-3">Exam</th>
                  <th className="px-5 py-3">Chapter</th>
                  <th className="px-5 py-3">Score</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {completed.map((ex) => (
                  <tr key={ex.exam_no}>
                    <td className="px-5 py-3 font-semibold">Exam {String(ex.exam_no).padStart(2, '0')}</td>
                    <td className="px-5 py-3">{ex.chapter_name}</td>
                    <td className="px-5 py-3">
                      {ex.is_graded ? `${ex.score} / ${ex.total_marks}` : 'Pending Review'}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        onClick={() => onReview(ex.exam_no)}
                        className="px-3 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-xs font-semibold"
                      >
                        Review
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
