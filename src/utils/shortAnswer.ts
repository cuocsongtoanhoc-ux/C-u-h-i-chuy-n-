import { Question } from '../types';

/** Chuẩn hóa chuỗi để so khớp đáp án ngắn: bỏ dấu, hoa/thường, dấu câu, khoảng trắng thừa. */
export function normalizeShortAnswer(raw: string): string {
  return (raw || '')
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isShortAnswerQuestion(q?: Question | null): boolean {
  return Boolean(q && q.questionType === 'short_answer');
}

/** Danh sách mọi cách viết được chấp nhận của câu trả lời ngắn. */
export function getAcceptedAnswers(q: Question): string[] {
  return [q.answerText || '', ...(q.acceptedAnswers || [])].map((x) => x.trim()).filter(Boolean);
}

export function checkShortAnswer(q: Question, typed: string): boolean {
  const t = normalizeShortAnswer(typed);
  if (!t) return false;
  return getAcceptedAnswers(q).some((a) => normalizeShortAnswer(a) === t);
}

/** Tách đáp án thành các ô chữ (khoảng trắng tách từ). */
export function splitAnswerToWords(answer: string): string[][] {
  return (answer || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => Array.from(w));
}
