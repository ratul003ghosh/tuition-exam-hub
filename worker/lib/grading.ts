export function normalizeShortAnswer(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[.,;:!?'"`]+$/g, '');
}

export interface GradeResult {
  score: number;
  totalMarks: number;
  needsReview: boolean;
  isGraded: boolean;
}

export interface QuestionRow {
  id: number;
  q_type: 'MCQ' | 'TF' | 'SHORT' | 'FILL_BLANK' | 'REARRANGE' | 'CQ';
  correct_answer: string;
  acceptable_answers_json: string | null;
  marks: number;
}

export function gradeSubmission(
  questions: QuestionRow[],
  studentAnswers: Record<string, string>
): GradeResult {
  let score = 0;
  let totalMarks = 0;
  let needsReview = false;
  let hasCq = false;

  for (const q of questions) {
    totalMarks += q.marks;
    const raw = (studentAnswers[String(q.id)] ?? '').trim();

    if (q.q_type === 'CQ') {
      hasCq = true;
      needsReview = true;
      continue;
    }

    if (q.q_type === 'MCQ' || q.q_type === 'TF') {
      if (raw !== '' && raw.toLowerCase() === q.correct_answer.trim().toLowerCase()) {
        score += q.marks;
      }
      continue;
    }

    if (q.q_type === 'REARRANGE') {
      if (raw !== '' && normalizeShortAnswer(raw) === normalizeShortAnswer(q.correct_answer)) {
        score += q.marks;
      }
      continue;
    }

    if (q.q_type === 'SHORT' || q.q_type === 'FILL_BLANK') {
      if (raw === '') continue;
      const normStudent = normalizeShortAnswer(raw);
      const candidates = [q.correct_answer];
      if (q.acceptable_answers_json) {
        try {
          const parsed = JSON.parse(q.acceptable_answers_json) as string[];
          if (Array.isArray(parsed)) candidates.push(...parsed);
        } catch {
          // ignore malformed JSON
        }
      }
      const matched = candidates.some((c) => normalizeShortAnswer(c) === normStudent);
      if (matched) {
        score += q.marks;
      } else {
        needsReview = true;
      }
    }
  }

  return {
    score,
    totalMarks,
    needsReview,
    isGraded: !hasCq && !needsReview,
  };
}
