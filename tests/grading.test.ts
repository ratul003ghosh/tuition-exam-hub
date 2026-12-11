import { describe, it, expect } from 'vitest';
import { gradeSubmission, normalizeShortAnswer } from '../worker/lib/grading';

describe('Short-answer normalization & grading', () => {
  it('normalizes whitespace, case, and trailing punctuation', () => {
    expect(normalizeShortAnswer('  Pythagoras   Theorem. ')).toBe('pythagoras theorem');
  });

  it('auto-grades MCQ, TF, and exact/alternative SHORT answers', () => {
    const result = gradeSubmission(
      [
        { id: 1, q_type: 'MCQ', correct_answer: 'B', acceptable_answers_json: null, marks: 1 },
        { id: 2, q_type: 'TF', correct_answer: 'True', acceptable_answers_json: null, marks: 1 },
        { id: 3, q_type: 'SHORT', correct_answer: '42', acceptable_answers_json: '["forty-two"]', marks: 2 },
      ],
      { '1': 'B', '2': 'true', '3': 'Forty-Two' }
    );
    expect(result).toEqual({ score: 4, totalMarks: 4, needsReview: false, isGraded: true });
  });

  it('flags non-matching short answers and CQ for teacher review', () => {
    const result = gradeSubmission(
      [
        { id: 1, q_type: 'SHORT', correct_answer: '42', acceptable_answers_json: null, marks: 2 },
        { id: 2, q_type: 'CQ', correct_answer: 'Model', acceptable_answers_json: null, marks: 10 },
      ],
      { '1': '43', '2': 'My essay' }
    );
    expect(result.needsReview).toBe(true);
    expect(result.isGraded).toBe(false);
  });

  it('auto-grades FILL_BLANK with alternatives and REARRANGE sequences', () => {
    const result = gradeSubmission(
      [
        { id: 1, q_type: 'FILL_BLANK', correct_answer: 'for', acceptable_answers_json: '["towards"]', marks: 1 },
        { id: 2, q_type: 'REARRANGE', correct_answer: 'c -> a -> b', acceptable_answers_json: null, marks: 2 },
      ],
      { '1': 'Towards', '2': 'c -> a -> b' }
    );
    expect(result).toEqual({ score: 3, totalMarks: 3, needsReview: false, isGraded: true });
  });
});
