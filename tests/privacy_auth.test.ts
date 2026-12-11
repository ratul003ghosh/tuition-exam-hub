import { describe, it, expect } from 'vitest';
import app from '../worker/index';

function createMockDb(options: {
  sessionUser?: { id: number; full_name: string; username: string; role: 'teacher' | 'student'; group_id: number | null; group_name: string | null };
  existingSubmission?: boolean;
}) {
  return {
    prepare(sql: string) {
      return {
        bind(...args: unknown[]) {
          return {
            async first<T>() {
              if (sql.includes('FROM sessions s')) {
                return (options.sessionUser ? { ...options.sessionUser, expires_at: '2099-01-01T00:00:00Z' } : null) as T;
              }
              if (sql.includes('SELECT id FROM submissions')) {
                return (options.existingSubmission ? { id: 1 } : null) as T;
              }
              if (sql.includes('FROM submissions s')) {
                // Only return submission if student_id matches Student B (id: 3), never Student A (id: 2)
                if (args[1] === 3) {
                  return {
                    answers_json: '{"1":"B"}',
                    score: 10,
                    total_marks: 10,
                    is_graded: 1,
                    submitted_at: '2026-12-10T10:00:00Z',
                    subject: 'Math',
                    chapter_name: 'Algebra',
                    exam_type: 'MCQ',
                  } as T;
                }
                return null as T;
              }
              if (sql.includes('FROM exams WHERE exam_no = ?')) {
                return {
                  exam_no: 1,
                  subject: 'Math',
                  chapter_name: 'Algebra',
                  exam_type: 'MCQ',
                  start_time: '2020-01-01T00:00:00Z',
                  end_time: '2099-01-01T00:00:00Z',
                  duration_mins: 40,
                } as T;
              }
              if (sql.includes('FROM exam_timers')) {
                return { started_at: new Date().toISOString() } as T;
              }
              return null as T;
            },
            async all() {
              if (sql.includes('FROM questions WHERE exam_no = ?')) {
                // Simulate DB returning only columns requested in SELECT
                expect(sql).not.toContain('correct_answer');
                return {
                  results: [
                    { id: 1, exam_no: 1, q_type: 'MCQ', question_text: '2+2=?', opt_a: '3', opt_b: '4', opt_c: '5', opt_d: '6', marks: 1 },
                  ],
                };
              }
              return { results: [] };
            },
            async run() {
              return { meta: { last_row_id: 1 } };
            },
          };
        },
      };
    },
  } as unknown as D1Database;
}

describe('Security, CSRF & Student Privacy', () => {
  it('blocks unauthenticated access to protected endpoints (401)', async () => {
    const db = createMockDb({});
    const teacherRes = await app.request('/api/teacher/dashboard', {}, { DB: db, ASSETS: {} as Fetcher });
    expect(teacherRes.status).toBe(401);

    const studentRes = await app.request('/api/student/dashboard', {}, { DB: db, ASSETS: {} as Fetcher });
    expect(studentRes.status).toBe(401);
  });

  it('rejects missing Origin on state-changing POST requests (403)', async () => {
    const db = createMockDb({});
    const res = await app.request(
      'http://localhost/api/auth/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'teacher', password: 'x' }),
      },
      { DB: db, ASSETS: {} as Fetcher }
    );
    expect(res.status).toBe(403);
  });

  it('rejects mismatched Origin on state-changing POST requests (403)', async () => {
    const db = createMockDb({});
    const res = await app.request(
      'http://localhost/api/auth/login',
      {
        method: 'POST',
        headers: { Origin: 'https://evil.example.com', 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'teacher', password: 'x' }),
      },
      { DB: db, ASSETS: {} as Fetcher }
    );
    expect(res.status).toBe(403);
  });

  it('allows matching Origin on state-changing POST requests', async () => {
    const db = createMockDb({});
    const res = await app.request(
      'http://localhost/api/auth/login',
      {
        method: 'POST',
        headers: { Origin: 'http://localhost', 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'unknown', password: 'wrong' }),
      },
      { DB: db, ASSETS: {} as Fetcher }
    );
    expect(res.status).toBe(401); // Passed CSRF, reached auth check
  });

  it('blocks students from accessing teacher-only endpoints (403)', async () => {
    const db = createMockDb({
      sessionUser: { id: 2, full_name: 'Student A', username: 'studenta', role: 'student', group_id: 1, group_name: 'SSC' },
    });
    const res = await app.request(
      '/api/teacher/students',
      { headers: { Cookie: 'exam_session=valid-token' } },
      { DB: db, ASSETS: {} as Fetcher }
    );
    expect(res.status).toBe(403);
  });

  it('prevents Student A from viewing Student B review or marks (404)', async () => {
    const db = createMockDb({
      sessionUser: { id: 2, full_name: 'Student A', username: 'studenta', role: 'student', group_id: 1, group_name: 'SSC' },
    });
    const res = await app.request(
      '/api/student/exams/1/review',
      { headers: { Cookie: 'exam_session=valid-token' } },
      { DB: db, ASSETS: {} as Fetcher }
    );
    expect(res.status).toBe(404);
  });

  it('strips correct_answer when student fetches live exam questions', async () => {
    const db = createMockDb({
      sessionUser: { id: 2, full_name: 'Student A', username: 'studenta', role: 'student', group_id: 1, group_name: 'SSC' },
    });
    const res = await app.request(
      '/api/student/exams/1',
      { headers: { Cookie: 'exam_session=valid-token' } },
      { DB: db, ASSETS: {} as Fetcher }
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { questions: Array<Record<string, unknown>> };
    expect(body.questions[0].correct_answer).toBeUndefined();
  });

  it('rejects duplicate exam submissions (409)', async () => {
    const db = createMockDb({
      sessionUser: { id: 2, full_name: 'Student A', username: 'studenta', role: 'student', group_id: 1, group_name: 'SSC' },
      existingSubmission: true,
    });
    const res = await app.request(
      'http://localhost/api/student/exams/1/submit',
      {
        method: 'POST',
        headers: { Origin: 'http://localhost', Cookie: 'exam_session=valid-token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: {} }),
      },
      { DB: db, ASSETS: {} as Fetcher }
    );
    expect(res.status).toBe(409);
  });

  it('sets Cache-Control: private, no-store on student endpoints and blocks unauthenticated /activity', async () => {
    const unauthDb = createMockDb({});
    const unauthAct = await app.request('/api/student/activity', {}, { DB: unauthDb, ASSETS: {} as Fetcher });
    expect(unauthAct.status).toBe(401);

    const studentDb = createMockDb({
      sessionUser: { id: 2, full_name: 'Student A', username: 'studenta', role: 'student', group_id: 1, group_name: 'SSC' },
    });
    const dashRes = await app.request(
      '/api/student/dashboard',
      { headers: { Cookie: 'exam_session=valid-token' } },
      { DB: studentDb, ASSETS: {} as Fetcher }
    );
    expect(dashRes.status).toBe(200);
    expect(dashRes.headers.get('Cache-Control')).toBe('private, no-store');
  });
});
