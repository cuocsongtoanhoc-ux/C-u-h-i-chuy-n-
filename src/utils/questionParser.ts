import { Question, QuestionMedia, QuestionVisual } from '../types';

/**
 * Ultra-forgiving parser for Vietnamese school quiz questions.
 * Supports:
 * - Multiple-choice (A-D), True/False (Đúng / Sai) and Short answer ("Trả lời ngắn: ...")
 * - Textbook STEM visuals: "[HINH_VE: {...json...}]"
 * - Media tags: "[ANH: url | caption]" and "[AM_THANH: url | caption]"
 */
function isTrueFalseOptions(options: string[]): boolean {
  if (options.length !== 2) return false;
  const a = options[0].trim().toLowerCase();
  const b = options[1].trim().toLowerCase();
  return (
    (a === 'đúng' && b === 'sai') ||
    (a === 'sai' && b === 'đúng') ||
    (a === 'true' && b === 'false') ||
    (a === 'false' && b === 'true')
  );
}

export function parseFlexibleQuestions(rawText: string): {
  questions: Question[];
  warnings: string[];
} {
  if (!rawText || !rawText.trim()) {
    return { questions: [], warnings: [] };
  }

  const lines = rawText.split(/\r?\n/);
  const questions: Question[] = [];
  const warnings: string[] = [];

  let curQuestionText = '';
  let curOptions: string[] = [];
  let curAnswerIndex = -1;
  let curExplanation = '';
  let curVisual: QuestionVisual | undefined = undefined;
  let curMedia: QuestionMedia | undefined = undefined;
  let curShort: string[] = [];

  const finalizeCurrentQuestion = () => {
    if (!curQuestionText.trim()) return;

    let cleanText = curQuestionText
      .replace(/^(?:câu\s*(?:hỏi)?\s*\d+|bài\s*\d+|\d+)[\.\:\)\-]?\s*/i, '')
      .trim();

    if (!cleanText) {
      cleanText = curQuestionText.trim();
    }

    if (curShort.length > 0 && curOptions.length === 0) {
      const built: Question = {
        question: cleanText,
        options: [],
        correctAnswer: 0,
        questionType: 'short_answer',
        answerText: curShort[0],
      };
      if (curShort.length > 1) built.acceptedAnswers = curShort.slice(1);
      if (curExplanation.trim()) built.explanation = curExplanation.trim();
      if (curVisual) built.visual = curVisual;
      if (curMedia) built.media = curMedia;
      questions.push(built);
    } else if (curOptions.length >= 2) {
      const isTF = isTrueFalseOptions(curOptions);
      let finalOptions: string[];
      if (isTF) {
        finalOptions = curOptions.slice(0, 2);
      } else {
        while (curOptions.length < 4) {
          curOptions.push(`Phương án ${String.fromCharCode(65 + curOptions.length)}`);
        }
        finalOptions = curOptions.slice(0, 4);
      }

      const finalAns =
        curAnswerIndex >= 0 && curAnswerIndex < finalOptions.length ? curAnswerIndex : 0;

      const built: Question = {
        question: cleanText,
        options: finalOptions,
        correctAnswer: finalAns,
        questionType: isTF ? 'true_false' : 'multiple_choice',
      };
      if (curExplanation.trim()) built.explanation = curExplanation.trim();
      if (curVisual) built.visual = curVisual;
      if (curMedia) built.media = curMedia;
      questions.push(built);
    } else if (cleanText.length > 5) {
      const inlineMatches = Array.from(
        curQuestionText.matchAll(/(?:^|\s+)([A-D])[.\:)\/]\s*([^\n\rA-D]*?)(?=(?:\s+[A-D][.\:)\/])|$)/gi)
      );

      if (inlineMatches.length >= 2) {
        const extractedOpts: string[] = [];
        let detectedAns = -1;

        inlineMatches.forEach((m) => {
          const letter = m[1].toUpperCase();
          let optVal = m[2].trim();
          if (optVal.includes('*') || /[([]\s*đúng\s*[)\]]/i.test(optVal)) {
            detectedAns = ['A', 'B', 'C', 'D'].indexOf(letter);
            optVal = optVal.replace(/\*|[([]\s*đúng\s*[)\]]/gi, '').trim();
          }
          extractedOpts.push(optVal);
        });

        const isTF = isTrueFalseOptions(extractedOpts);
        if (!isTF) {
          while (extractedOpts.length < 4) {
            extractedOpts.push(`Phương án ${String.fromCharCode(65 + extractedOpts.length)}`);
          }
        }

        const qBody = curQuestionText
          .split(/(?:^|\s+)[A-D][.\:)\/]/i)[0]
          .replace(/^(?:câu\s*(?:hỏi)?\s*\d+|bài\s*\d+|\d+)[\.\:\)\-]?\s*/i, '')
          .trim();

        const finalOptions = isTF ? extractedOpts.slice(0, 2) : extractedOpts.slice(0, 4);
        const built: Question = {
          question: qBody || cleanText,
          options: finalOptions,
          correctAnswer:
            detectedAns >= 0 && detectedAns < finalOptions.length
              ? detectedAns
              : curAnswerIndex >= 0 && curAnswerIndex < finalOptions.length
              ? curAnswerIndex
              : 0,
          questionType: isTF ? 'true_false' : 'multiple_choice',
        };
        if (curExplanation.trim()) built.explanation = curExplanation.trim();
        if (curVisual) built.visual = curVisual;
        if (curMedia) built.media = curMedia;
        questions.push(built);
      }
    }

    curQuestionText = '';
    curOptions = [];
    curAnswerIndex = -1;
    curExplanation = '';
    curVisual = undefined;
    curMedia = undefined;
    curShort = [];
  };

  const isQuestionStart = (line: string): boolean => {
    const trimmed = line.trim();
    if (/^(?:câu\s*(?:hỏi)?\s*\d+|bài\s*\d+)[\.\:\)\-]?\s+/i.test(trimmed)) return true;
    if (/^(?:câu\s*(?:hỏi)?\s*\d+|bài\s*\d+)[\.\:\)\-]?$/i.test(trimmed)) return true;
    if (/^\d{1,3}[\.\:\)\-]\s+/.test(trimmed)) return true;
    return false;
  };

  const isAnswerLine = (line: string): { isAns: boolean; char?: string } => {
    const trimmed = line.trim();
    const match = trimmed.match(/^(?:đáp\s*án(?:\s*đúng)?|đ\/a|đa|key|ans(?:wer)?|chọn)\s*[:\.]?\s*([A-D])/i);
    if (match) {
      return { isAns: true, char: match[1].toUpperCase() };
    }
    return { isAns: false };
  };

  const isExplanationLine = (line: string): { isExp: boolean; text?: string } => {
    const trimmed = line.trim();
    const match = trimmed.match(/^(?:giải\s*thích|hướng\s*dẫn\s*giải|ghi\s*chú)\s*[:\.]?\s*(.*)$/i);
    if (match) {
      return { isExp: true, text: match[1].trim() };
    }
    return { isExp: false };
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) continue;

    // STEM visual JSON tag
    const visualMatch = trimmed.match(/^\[HINH_VE:\s*(\{.*\})\s*\]$/i);
    if (visualMatch) {
      try {
        const parsedVisual = JSON.parse(visualMatch[1]);
        if (parsedVisual && typeof parsedVisual === 'object' && typeof parsedVisual.type === 'string') {
          curVisual = parsedVisual as QuestionVisual;
        }
      } catch {
        // Ignore malformed JSON gracefully
      }
      continue;
    }

    // Media image/audio tag: [ANH: url | caption] or [AM_THANH: url | caption]
    const mediaMatch = trimmed.match(/^\[(ANH|AM_THANH):\s*([^\]]+)\s*\]$/i);
    if (mediaMatch) {
      const tagType = mediaMatch[1].toUpperCase() === 'AM_THANH' ? 'audio' : 'image';
      const [rawUrl, ...capParts] = mediaMatch[2].split('|');
      const url = (rawUrl || '').trim();
      const caption = capParts.join('|').trim() || undefined;
      if (url) {
        curMedia = { type: tagType, url, caption };
      }
      continue;
    }

    if (isQuestionStart(trimmed)) {
      finalizeCurrentQuestion();
      curQuestionText = trimmed;
      continue;
    }

    // Short-answer line: "Trả lời ngắn: Hà Nội | Ha Noi" (extra accepted spellings split by |)
    const shortMatch = trimmed.match(/^(?:trả\s*lời\s*ngắn|đáp\s*án\s*ngắn|đáp\s*số)\s*[:\.]\s*(.+)$/i);
    if (shortMatch) {
      curShort = shortMatch[1]
        .split('|')
        .map((x) => x.trim())
        .filter(Boolean);
      continue;
    }

    const ansCheck = isAnswerLine(trimmed);
    if (ansCheck.isAns && ansCheck.char) {
      curAnswerIndex = ['A', 'B', 'C', 'D'].indexOf(ansCheck.char);
      continue;
    }

    const expCheck = isExplanationLine(trimmed);
    if (expCheck.isExp) {
      curExplanation = expCheck.text || '';
      continue;
    }

    const hasMultipleOptions = (trimmed.match(/\b[A-D][\.\:\)\/]\s+/g) || []).length >= 2;
    if (hasMultipleOptions) {
      const parts = trimmed.split(/(?=[A-D][\.\:\)\/]\s+)/);
      for (const part of parts) {
        const pTrimmed = part.trim();
        const singleMatch = pTrimmed.match(/^([A-D])[\.\:\)\/]\s*(.*)$/i);
        if (singleMatch) {
          const letter = singleMatch[1].toUpperCase();
          let optText = singleMatch[2].trim();
          if (optText.startsWith('*') || optText.endsWith('*') || /[([]\s*đúng\s*[)\]]/i.test(optText)) {
            curAnswerIndex = ['A', 'B', 'C', 'D'].indexOf(letter);
            optText = optText.replace(/^\*|\*$|[([]\s*đúng\s*[)\]]/gi, '').trim();
          }
          curOptions.push(optText);
        }
      }
      continue;
    }

    const optionMatch = trimmed.match(/^(\*?\s*[A-D]\*?|\([A-D]\)|\[[A-D]\])[\.\:\)\/]\s*(.*)$/i);
    if (optionMatch) {
      const rawLetter = optionMatch[1].replace(/[\(\)\[\]\s]/g, '');
      const letter = rawLetter.replace(/\*/g, '').toUpperCase();
      let optText = optionMatch[2].trim();

      if (rawLetter.includes('*') || optText.startsWith('*') || optText.endsWith('*') || /[([]\s*đúng\s*[)\]]/i.test(optText)) {
        curAnswerIndex = ['A', 'B', 'C', 'D'].indexOf(letter);
        optText = optText.replace(/^\*|\*$|[([]\s*đúng\s*[)\]]/gi, '').trim();
      }

      curOptions.push(optText);
      continue;
    }

    if (curOptions.length > 0) {
      curOptions[curOptions.length - 1] += ' ' + trimmed;
    } else if (curQuestionText) {
      curQuestionText += ' ' + trimmed;
    } else {
      curQuestionText = trimmed;
    }
  }

  finalizeCurrentQuestion();

  if (questions.length === 0 && rawText.trim().length > 10) {
    const fallbackBlocks = rawText.split(/\n\s*\n/).filter((b) => b.trim());
    fallbackBlocks.forEach((b) => {
      const subLines = b.split('\n').map((l) => l.trim()).filter((l) => l);
      if (subLines.length >= 3) {
        const qLine = subLines[0];
        const opts: string[] = [];
        let ansIdx = 0;

        for (let j = 1; j < subLines.length; j++) {
          const l = subLines[j];
          const m = l.match(/^([A-D])[\.\:\)\/]\s*(.*)$/i);
          if (m) {
            opts.push(m[2]);
          } else {
            const ansM = isAnswerLine(l);
            if (ansM.isAns && ansM.char) {
              ansIdx = ['A', 'B', 'C', 'D'].indexOf(ansM.char);
            }
          }
        }

        if (opts.length >= 2) {
          const isTF = isTrueFalseOptions(opts);
          if (!isTF) {
            while (opts.length < 4) opts.push(`Phương án ${String.fromCharCode(65 + opts.length)}`);
          }
          const finalOpts = isTF ? opts.slice(0, 2) : opts.slice(0, 4);
          questions.push({
            question: qLine.replace(/^(?:câu\s*(?:hỏi)?\s*\d+|bài\s*\d+|\d+)[\.\:\)\-]?\s*/i, ''),
            options: finalOpts,
            correctAnswer: ansIdx >= 0 && ansIdx < finalOpts.length ? ansIdx : 0,
            questionType: isTF ? 'true_false' : 'multiple_choice',
          });
        }
      }
    });
  }

  return { questions, warnings };
}

/**
 * Format questions list to standard text format for the textarea (preserving media, true/false & STEM visuals).
 */
export function formatQuestionsToManualText(questions: Question[]): string {
  if (!questions || questions.length === 0) return '';

  return questions
    .map((q, idx) => {
      if (q.questionType === 'short_answer') {
        const answers = [q.answerText || '', ...(q.acceptedAnswers || [])].filter(Boolean).join(' | ');
        const expShort = q.explanation ? `\nGiải thích: ${q.explanation}` : '';
        const mediaShort = q.media?.url
          ? `\n[${q.media.type === 'audio' ? 'AM_THANH' : 'ANH'}: ${q.media.url}${q.media.caption ? ` | ${q.media.caption}` : ''}]`
          : '';
        const visualShort = q.visual ? `\n[HINH_VE: ${JSON.stringify(q.visual)}]` : '';
        return `Câu ${idx + 1}: ${q.question}\nTrả lời ngắn: ${answers}${expShort}${mediaShort}${visualShort}`;
      }
      const letters = ['A', 'B', 'C', 'D'];
      const opts = q.options
        .map((opt, oIdx) => `${letters[oIdx]}. ${opt}`)
        .join('\n');
      const ansChar = letters[q.correctAnswer] || 'A';
      const expLine = q.explanation ? `\nGiải thích: ${q.explanation}` : '';
      const mediaLine = q.media?.url
        ? `\n[${q.media.type === 'audio' ? 'AM_THANH' : 'ANH'}: ${q.media.url}${q.media.caption ? ` | ${q.media.caption}` : ''}]`
        : '';
      const visualLine = q.visual ? `\n[HINH_VE: ${JSON.stringify(q.visual)}]` : '';
      return `Câu ${idx + 1}: ${q.question}\n${opts}\nĐáp án: ${ansChar}${expLine}${mediaLine}${visualLine}`;
    })
    .join('\n\n');
}
