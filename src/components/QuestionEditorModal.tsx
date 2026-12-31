import { useState, useEffect, useRef, type ChangeEvent, type FormEvent } from 'react';
import { Question, QuestionMedia, QuestionType } from '../types';
import { X, Save, ImagePlus, Music, Trash2, Eye, CheckCircle2 } from 'lucide-react';
import RichMathText from './RichMathText';
import MathVisualRenderer from './MathVisualRenderer';

interface QuestionEditorModalProps {
  isOpen: boolean;
  questionIndex: number | null; // null = adding new question
  initialQuestion?: Question;
  defaultQuestionType?: QuestionType;
  onClose: () => void;
  onSave: (updated: Question, index: number | null) => void;
}

export default function QuestionEditorModal({
  isOpen,
  questionIndex,
  initialQuestion,
  defaultQuestionType = 'multiple_choice',
  onClose,
  onSave,
}: QuestionEditorModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const imageUploadRef = useRef<HTMLInputElement>(null);

  const [questionType, setQuestionType] = useState<QuestionType>('multiple_choice');
  const [questionText, setQuestionText] = useState('');
  const [options, setOptions] = useState<string[]>(['', '', '', '']);
  const [correctAnswer, setCorrectAnswer] = useState<number>(0);
  const [answerText, setAnswerText] = useState('');
  const [altAnswers, setAltAnswers] = useState('');
  const [explanation, setExplanation] = useState('');
  const [mediaType, setMediaType] = useState<'none' | 'image' | 'audio'>('none');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaCaption, setMediaCaption] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;

    if (isOpen) {
      if (initialQuestion) {
        const isShort =
          initialQuestion.questionType === 'short_answer' || initialQuestion.options.length === 0;
        const isTF =
          !isShort &&
          (initialQuestion.questionType === 'true_false' || initialQuestion.options.length === 2);
        setQuestionType(isShort ? 'short_answer' : isTF ? 'true_false' : 'multiple_choice');
        setAnswerText(initialQuestion.answerText || '');
        setAltAnswers((initialQuestion.acceptedAnswers || []).join(' | '));
        setQuestionText(initialQuestion.question || '');
        if (isTF) {
          setOptions([
            initialQuestion.options[0] || 'Đúng',
            initialQuestion.options[1] || 'Sai',
          ]);
        } else {
          const padded = [...(initialQuestion.options || [])];
          while (padded.length < 4) padded.push('');
          setOptions(padded.slice(0, 4));
        }
        setCorrectAnswer(initialQuestion.correctAnswer ?? 0);
        setExplanation(initialQuestion.explanation || '');
        if (initialQuestion.media?.url) {
          setMediaType(initialQuestion.media.type);
          setMediaUrl(initialQuestion.media.url);
          setMediaCaption(initialQuestion.media.caption || '');
        } else {
          setMediaType('none');
          setMediaUrl('');
          setMediaCaption('');
        }
      } else {
        setQuestionType(defaultQuestionType);
        setQuestionText('');
        setOptions(['', '', '', '']);
        setCorrectAnswer(0);
        setAnswerText('');
        setAltAnswers('');
        setExplanation('');
        setMediaType('none');
        setMediaUrl('');
        setMediaCaption('');
      }
      setError('');
      setShowPreview(false);

      if (!dlg.open) {
        try {
          dlg.showModal();
        } catch {
          // fallback if dialog already open
        }
      }
    } else if (dlg.open) {
      dlg.close();
    }
  }, [isOpen, initialQuestion, defaultQuestionType]);

  const handleTypeChange = (nextType: QuestionType) => {
    setQuestionType(nextType);
    if (nextType === 'short_answer') {
      return;
    }
    if (nextType === 'true_false') {
      setOptions(['Đúng', 'Sai']);
      setCorrectAnswer((c) => (c > 1 ? 0 : c));
    } else {
      setOptions((prev) => {
        const next = prev.length === 2 && prev[0] === 'Đúng' && prev[1] === 'Sai'
          ? ['', '', '', '']
          : [...prev];
        while (next.length < 4) next.push('');
        return next.slice(0, 4);
      });
    }
  };

  const handleImageFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Vui lòng chọn tệp hình ảnh (PNG, JPG, WebP).');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const img = new Image();
      img.onload = () => {
        // Resize cleanly to <= 900px so Firestore & localStorage stay fast
        const maxDim = 900;
        const scale = Math.min(maxDim / img.width, maxDim / img.height, 1);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          setMediaType('image');
          setMediaUrl(canvas.toDataURL('image/jpeg', 0.85));
          setError('');
        } else {
          setMediaType('image');
          setMediaUrl(result);
        }
      };
      img.onerror = () => {
        setMediaType('image');
        setMediaUrl(result);
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanQ = questionText.trim();
    if (!cleanQ) {
      setError('Vui lòng nhập nội dung câu hỏi.');
      return;
    }

    const cleanAnswer = answerText.trim();
    const isShortType = questionType === 'short_answer';
    if (isShortType && !cleanAnswer) {
      setError('Vui lòng nhập đáp án đúng cho câu trả lời ngắn.');
      return;
    }
    const cleanAlts = altAnswers
      .split('|')
      .map((a) => a.trim())
      .filter(Boolean);

    const cleanOpts = isShortType ? [] : options.map((o) => o.trim());
    if (!isShortType && cleanOpts.some((o) => !o)) {
      setError('Vui lòng nhập đầy đủ nội dung tất cả các phương án.');
      return;
    }

    const safeAns = isShortType ? 0 : Math.min(Math.max(0, correctAnswer), cleanOpts.length - 1);
    const builtMedia: QuestionMedia | undefined =
      mediaType !== 'none' && mediaUrl.trim()
        ? {
            type: mediaType,
            url: mediaUrl.trim(),
            caption: mediaCaption.trim() || undefined,
          }
        : undefined;

    const updated: Question = {
      question: cleanQ,
      options: cleanOpts,
      correctAnswer: safeAns,
      questionType,
      ...(isShortType
        ? { answerText: cleanAnswer, acceptedAnswers: cleanAlts.length ? cleanAlts : undefined }
        : {}),
      explanation: explanation.trim() || undefined,
      visual: initialQuestion?.visual,
      media: builtMedia,
    };

    onSave(updated, questionIndex);
    onClose();
  };

  const letters = ['A', 'B', 'C', 'D'];

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      aria-labelledby="question-editor-title"
      className="m-auto p-0 rounded-3xl bg-white text-slate-900 shadow-2xl border border-slate-200 w-[min(740px,calc(100vw-1.5rem))] max-h-[90dvh] overflow-hidden backdrop:bg-slate-950/65"
    >
      {isOpen && (
        <div className="flex flex-col max-h-[90dvh]">
          {/* Header */}
          <div className="bg-gradient-to-r from-sky-600 via-indigo-600 to-blue-700 text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
            <div>
              <h1 id="question-editor-title" className="text-lg font-black">
                {questionIndex === null
                  ? 'Thêm Câu Hỏi Mới Trực Tiếp'
                  : `Chỉnh Sửa Câu Hỏi Số ${questionIndex + 1}`}
              </h1>
              <p className="text-xs text-sky-100 mt-0.5">
                Hỗ trợ công thức Toán-Lý-Hóa ($...$, \ce&#123;...&#125;), trắc nghiệm 4 đáp án, Đúng/Sai, trả lời ngắn và hình ảnh/âm thanh
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowPreview((v) => !v)}
                className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Eye size={14} />
                <span>{showPreview ? 'Quay lại sửa' : 'Xem trước'}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng trình sửa câu hỏi"
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Body */}
          {showPreview ? (
            <div className="p-5 overflow-y-auto space-y-4 custom-scrollbar flex-1 bg-slate-50">
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
                <div className="text-base sm:text-lg font-black text-slate-900">
                  <RichMathText text={questionText || '(Chưa nhập nội dung câu hỏi)'} inline />
                </div>

                {mediaType === 'image' && mediaUrl.trim() && (
                  <div className="flex flex-col items-center">
                    <img
                      src={mediaUrl.trim()}
                      alt={mediaCaption || 'Hình minh họa'}
                      className="max-h-56 rounded-xl border border-slate-200 object-contain"
                    />
                    {mediaCaption && <span className="text-xs text-slate-500 mt-1">{mediaCaption}</span>}
                  </div>
                )}

                {mediaType === 'audio' && mediaUrl.trim() && (
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <audio controls src={mediaUrl.trim()} className="w-full h-9" />
                    {mediaCaption && <div className="text-xs text-slate-500 mt-1">🎵 {mediaCaption}</div>}
                  </div>
                )}

                {initialQuestion?.visual && (
                  <MathVisualRenderer visual={initialQuestion.visual} compact />
                )}

                {questionType === 'short_answer' && (
                  <div className="flex flex-wrap gap-1.5 pt-2" aria-label="Đáp án trả lời ngắn">
                    {(answerText.trim() || '?').split('').map((ch, i) =>
                      ch === ' ' ? (
                        <span key={i} className="w-3" />
                      ) : (
                        <span
                          key={i}
                          className="w-9 h-10 rounded-lg bg-gradient-to-b from-fuchsia-500 to-indigo-600 text-white font-black flex items-center justify-center shadow"
                        >
                          {ch.toUpperCase()}
                        </span>
                      )
                    )}
                  </div>
                )}
                <div className={`grid sm:grid-cols-2 gap-2.5 pt-2 ${questionType === 'short_answer' ? 'hidden' : ''}`}>
                  {options.map((opt, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded-xl border text-sm font-bold flex items-center gap-2 ${
                        idx === correctAnswer
                          ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                          : 'bg-slate-50 border-slate-200 text-slate-800'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center font-black text-xs shrink-0 ${
                          idx === correctAnswer ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-800'
                        }`}
                      >
                        {letters[idx]}
                      </span>
                      <span className="min-w-0 break-words">
                        <RichMathText text={opt || `Phương án ${letters[idx]}`} inline />
                      </span>
                      {idx === correctAnswer && <CheckCircle2 size={16} className="ml-auto text-emerald-600 shrink-0" />}
                    </div>
                  ))}
                </div>

                {explanation.trim() && (
                  <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-sm text-sky-950">
                    <strong className="font-extrabold">Lời giải: </strong>
                    <RichMathText text={explanation} inline />
                  </div>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 custom-scrollbar flex-1">
              {/* Question Type Toggle */}
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                  Dạng câu hỏi:
                </span>
                <button
                  type="button"
                  onClick={() => handleTypeChange('multiple_choice')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    questionType === 'multiple_choice'
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Trắc nghiệm 4 đáp án (A–D)
                </button>
                <button
                  type="button"
                  onClick={() => handleTypeChange('true_false')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    questionType === 'true_false'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Đúng / Sai (2 lựa chọn)
                </button>
                <button
                  type="button"
                  onClick={() => handleTypeChange('short_answer')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    questionType === 'short_answer'
                      ? 'bg-fuchsia-600 text-white border-fuchsia-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  ✍️ Trả lời ngắn
                </button>
              </div>

              {/* Question Body */}
              <div>
                <label htmlFor="qe-question-text" className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-1.5">
                  Nội dung câu hỏi *
                </label>
                <textarea
                  id="qe-question-text"
                  rows={3}
                  autoFocus
                  value={questionText}
                  onChange={(e) => {
                    setQuestionText(e.target.value);
                    setError('');
                  }}
                  placeholder="Nhập câu hỏi... (Có thể gõ công thức LaTeX như $\\dfrac{1}{2}$ hoặc $\\ce{H2O}$)"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-2xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              {questionType === 'short_answer' && (
                <div className="space-y-2 rounded-2xl border border-fuchsia-200 bg-fuchsia-50/70 p-3.5">
                  <label htmlFor="qe-short-answer" className="block text-xs font-extrabold uppercase tracking-wider text-fuchsia-800">
                    Đáp án đúng *
                  </label>
                  <input
                    id="qe-short-answer"
                    type="text"
                    value={answerText}
                    onChange={(e) => {
                      setAnswerText(e.target.value);
                      setError('');
                    }}
                    placeholder="Ví dụ: Hà Nội"
                    className="w-full px-3 py-2 bg-white border border-fuchsia-200 rounded-xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
                  />
                  <label htmlFor="qe-alt-answers" className="block text-xs font-bold text-slate-600">
                    Các cách viết khác được chấp nhận (ngăn cách bằng dấu |)
                  </label>
                  <input
                    id="qe-alt-answers"
                    type="text"
                    value={altAnswers}
                    onChange={(e) => setAltAnswers(e.target.value)}
                    placeholder="Ví dụ: Ha Noi | Thủ đô Hà Nội"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
                  />
                  <p className="text-[11px] text-slate-500">
                    Khi chấm, hệ thống bỏ qua hoa/thường, dấu tiếng Việt và dấu câu.
                  </p>
                </div>
              )}

              {/* Options */}
              <div className={questionType === 'short_answer' ? 'hidden' : ''}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                    Các phương án &amp; Đáp án đúng *
                  </span>
                  <span className="text-[11px] text-slate-500 font-semibold">
                    Tích chọn vòng tròn bên trái để đánh dấu đáp án đúng
                  </span>
                </div>
                <div className="space-y-2">
                  {options.map((opt, idx) => (
                    <div
                      key={idx}
                      className={`flex items-center gap-2.5 p-2 rounded-2xl border transition ${
                        correctAnswer === idx
                          ? 'bg-emerald-50/80 border-emerald-400'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <input
                        type="radio"
                        name="qe-correct-answer"
                        checked={correctAnswer === idx}
                        onChange={() => setCorrectAnswer(idx)}
                        aria-label={`Chọn phương án ${letters[idx]} là đáp án đúng`}
                        className="w-4 h-4 accent-emerald-600 cursor-pointer shrink-0 ml-1"
                      />
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center font-black text-xs shrink-0 ${
                          correctAnswer === idx
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {letters[idx]}
                      </span>
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => {
                          const next = [...options];
                          next[idx] = e.target.value;
                          setOptions(next);
                          setError('');
                        }}
                        placeholder={`Nhập phương án ${letters[idx]}...`}
                        className="flex-1 px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Media Attachment (Image / Audio) */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                    Đính kèm Hình ảnh / Âm thanh (Tùy chọn)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => imageUploadRef.current?.click()}
                      className="px-2.5 py-1 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-900 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <ImagePlus size={14} /> Tải ảnh từ máy
                    </button>
                    <button
                      type="button"
                      onClick={() => setMediaType(mediaType === 'image' ? 'none' : 'image')}
                      className={`px-2.5 py-1 rounded-xl text-xs font-bold border cursor-pointer ${
                        mediaType === 'image'
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      Link Ảnh
                    </button>
                    <button
                      type="button"
                      onClick={() => setMediaType(mediaType === 'audio' ? 'none' : 'audio')}
                      className={`px-2.5 py-1 rounded-xl text-xs font-bold border flex items-center gap-1 cursor-pointer ${
                        mediaType === 'audio'
                          ? 'bg-purple-600 text-white border-purple-600'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      <Music size={13} /> Link Âm thanh
                    </button>
                    {mediaType !== 'none' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMediaType('none');
                          setMediaUrl('');
                          setMediaCaption('');
                        }}
                        className="p-1.5 rounded-xl text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Gỡ media đính kèm"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                    <input
                      ref={imageUploadRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleImageFileUpload}
                    />
                  </div>
                </div>

                {mediaType !== 'none' && (
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={mediaUrl}
                      onChange={(e) => setMediaUrl(e.target.value)}
                      placeholder={
                        mediaType === 'image'
                          ? 'Dán URL hình ảnh (https://...) hoặc tải ảnh từ máy'
                          : 'Dán URL file âm thanh (.mp3, .wav, .ogg)'
                      }
                      className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-medium"
                    />
                    <input
                      type="text"
                      value={mediaCaption}
                      onChange={(e) => setMediaCaption(e.target.value)}
                      placeholder="Chú thích hình ảnh / đoạn nhạc (tùy chọn)"
                      className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-medium"
                    />
                  </div>
                )}
              </div>

              {/* Explanation */}
              <div>
                <label htmlFor="qe-explanation" className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-1.5">
                  Lời giải / Giải thích sau khi chốt đáp án (Tùy chọn)
                </label>
                <textarea
                  id="qe-explanation"
                  rows={2}
                  value={explanation}
                  onChange={(e) => setExplanation(e.target.value)}
                  placeholder="Nhập giải thích ngắn gọn hiển thị sau khi công bố đáp án..."
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-2xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              {error && (
                <div role="alert" className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                  {error}
                </div>
              )}

              {/* Footer buttons */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs sm:text-sm cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 text-white font-black text-xs sm:text-sm flex items-center gap-1.5 shadow-md cursor-pointer"
                >
                  <Save size={15} />
                  <span>{questionIndex === null ? 'Thêm vào bộ câu hỏi' : 'Lưu thay đổi'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </dialog>
  );
}
