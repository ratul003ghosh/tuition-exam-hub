import { describe, it, expect } from 'vitest';
import app from '../worker/index';

function createQbMockDb(role: 'teacher' | 'student') {
  return {
    prepare(sql: string) {
      return {
        bind(..._args: unknown[]) {
          return {
            async first<T>() {
              if (sql.includes('FROM sessions s')) {
                return { id: 1, full_name: 'User', username: 'u', role, group_id: 1, group_name: 'SSC', expires_at: '2099-01-01T00:00:00Z' } as T;
              }
              return null as T;
            },
            async all() {
              return { results: [{ id: 10, subject: 'Math', class_level: 'SSC', topic: 'Algebra', q_type: 'MCQ', difficulty: 'Easy', question_text: '2+2=?', correct_answer: 'B', marks: 1 }] };
            },
            async run() {
              return { meta: { last_row_id: 10 } };
            },
          };
        },
        async all() {
          return { results: [{ id: 10, subject: 'Math', class_level: 'SSC', topic: 'Algebra', q_type: 'MCQ', difficulty: 'Easy', question_text: '2+2=?', correct_answer: 'B', marks: 1 }] };
        },
      };
    },
  } as unknown as D1Database;
}

describe('Question Bank Authorization & CRUD', () => {
  it('blocks students from accessing Question Bank (403)', async () => {
    const db = createQbMockDb('student');
    const res = await app.request(
      '/api/teacher/question-bank',
      { headers: { Cookie: 'exam_session=valid' } },
      { DB: db, ASSETS: {} as Fetcher }
    );
    expect(res.status).toBe(403);
  });

  it('allows teacher to list and create Question Bank items', async () => {
    const db = createQbMockDb('teacher');
    const listRes = await app.request(
      '/api/teacher/question-bank',
      { headers: { Cookie: 'exam_session=valid' } },
      { DB: db, ASSETS: {} as Fetcher }
    );
    expect(listRes.status).toBe(200);

    const createRes = await app.request(
      'http://localhost/api/teacher/question-bank',
      {
        method: 'POST',
        headers: { Origin: 'http://localhost', Cookie: 'exam_session=valid', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: 'Math',
          class_level: 'SSC',
          topic: 'Algebra',
          q_type: 'MCQ',
          difficulty: 'Easy',
          question_text: '2+2=?',
          correct_answer: 'B',
          marks: 1,
        }),
      },
      { DB: db, ASSETS: {} as Fetcher }
    );
    expect(createRes.status).toBe(201);
  });
});
