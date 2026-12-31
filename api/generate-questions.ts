import type { IncomingMessage, ServerResponse } from 'http';
import { GoogleGenAI, Type } from '@google/genai';
import mammoth from 'mammoth';

const STEM_TEXTBOOK_GUIDELINES = `
QUY TẮC TRÌNH BÀY CÔNG THỨC & HÌNH VẼ CHUẨN SÁCH GIÁO KHOA VIỆT NAM (TOÁN, LÝ, HÓA, SINH):
1. Công thức Toán, Vật lí, Sinh học: BẮT BUỘC đặt trong cặp dấu $...$ (công thức cùng dòng) hoặc $$...$$ (công thức nổi bật). Dùng \\dfrac{a}{b} cho phân số, \\sqrt{...}, \\int_a^b, \\lim_{x \\to ...}, \\overrightarrow{AB}, \\widehat{ABC}, \\triangle ABC, \\mathbb{R}, \\infty, \\le, \\ge, \\neq.
2. Công thức Hóa học & Phương trình phản ứng: dùng $\\ce{...}$ chuẩn mhchem (ví dụ: $\\ce{H2SO4}$, $\\ce{Ca(OH)2}$, $\\ce{Fe + 2HCl -> FeCl2 + H2 ^}$).
3. Trường "visualJson" (tùy chọn — chỉ điền chuỗi JSON hợp lệ khi câu hỏi cần đồ thị, bảng xét dấu, bảng biến thiên, bảng thống kê, hình học phẳng, hình học không gian, diện tích hình phẳng, thể tích vật thể hoặc thể tích khối tròn xoay; để trống "" nếu không cần hình vẽ).
`;

function parseVisualJsonSafely(raw?: string): any | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || !trimmed.startsWith('{')) return undefined;
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === 'object' && typeof parsed.type === 'string') {
      return parsed;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function hydrateQuestionsWithVisuals(rawQuestions: any[]): any[] {
  if (!Array.isArray(rawQuestions)) return [];
  return rawQuestions
    .filter((q) => q && typeof q.question === 'string' && q.question.trim().length > 0)
    .map((q) => {
      const { visualJson, ...rest } = q || {};
      const visual = q?.visual || parseVisualJsonSafely(visualJson);
      const rawOptions = Array.isArray(rest.options)
        ? rest.options.map((o: any) => String(o ?? '').trim()).filter(Boolean)
        : [];
      while (rawOptions.length < 4) {
        rawOptions.push(`Phương án ${String.fromCharCode(65 + rawOptions.length)}`);
      }
      const options = rawOptions.slice(0, 4);
      const ans =
        typeof rest.correctAnswer === 'number' &&
        rest.correctAnswer >= 0 &&
        rest.correctAnswer < options.length
          ? rest.correctAnswer
          : 0;
      const cleaned: any = {
        question: rest.question.trim(),
        options,
        correctAnswer: ans,
      };
      if (typeof rest.explanation === 'string' && rest.explanation.trim()) {
        cleaned.explanation = rest.explanation.trim();
      }
      if (visual) cleaned.visual = visual;
      return cleaned;
    });
}

async function readBody(req: IncomingMessage & { body?: any }): Promise<any> {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf-8');
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({ prompt: raw });
      }
    });
    req.on('error', () => resolve({}));
  });
}

async function generateWithFallbackModels(ai: GoogleGenAI, parts: any[]) {
  const models = ['gemini-2.5-flash', 'gemini-3.8-flash', 'gemini-2.0-flash'];
  let lastError: unknown = null;

  for (const model of models) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: { parts },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                options: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                correctAnswer: { type: Type.INTEGER },
                explanation: { type: Type.STRING },
                visualJson: { type: Type.STRING },
              },
              required: ['question', 'options', 'correctAnswer'],
            },
          },
        },
      });
      if (response.text) {
        return response.text;
      }
    } catch (err: any) {
      lastError = err;
      const msg = String(err?.message || '');
      // Retry next model on 404/model-not-found or transient 429/503
      if (
        msg.includes('404') ||
        msg.includes('not found') ||
        msg.includes('429') ||
        msg.includes('503') ||
        msg.includes('UNAVAILABLE')
      ) {
        continue;
      }
      throw err;
    }
  }
  throw lastError || new Error('Không thể kết nối mô hình AI Gemini.');
}

export default async function handler(
  req: IncomingMessage & { body?: any },
  res: ServerResponse
) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Method not allowed. Use POST.' }));
    return;
  }

  try {
    const body = await readBody(req);
    const prompt = String(body.prompt || '').trim();
    const fileBase64 = typeof body.fileBase64 === 'string' ? body.fileBase64 : '';
    const fileMimeType = String(body.fileMimeType || 'application/octet-stream');
    const fileName = String(body.fileName || '');

    if (!prompt && !fileBase64) {
      res.statusCode = 400;
      res.end(
        JSON.stringify({
          error: 'Vui lòng nhập yêu cầu chủ đề hoặc tải lên tệp tài liệu (.docx, .pdf, ảnh).',
        })
      );
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.statusCode = 503;
      res.end(
        JSON.stringify({
          error:
            'Máy chủ chưa cấu hình biến môi trường GEMINI_API_KEY. Thầy cô hãy thêm GEMINI_API_KEY trên Vercel hoặc dùng tab "Dán & Sửa Câu Hỏi" / "Bộ Đề Mẫu".',
          code: 'MISSING_API_KEY',
        })
      );
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const parts: any[] = [];
    const instruction = `Tạo danh sách các câu hỏi trắc nghiệm chuẩn sách giáo khoa Việt Nam (mặc định 5 câu nếu người dùng không nêu số lượng) dựa trên nội dung được cung cấp.
Yêu cầu trả về mảng JSON các câu hỏi, mỗi câu có:
- 'question' (nội dung câu hỏi rõ ràng, chuẩn tiếng Việt)
- 'options' (mảng đúng 4 phương án A, B, C, D)
- 'correctAnswer' (chỉ số của đáp án đúng từ 0 đến 3)
- 'explanation' (lời giải ngắn gọn, chính xác)
- 'visualJson' (chuỗi JSON mô tả hình vẽ minh họa nếu câu hỏi cần đồ thị/bảng xét dấu/bảng biến thiên/bảng thống kê/hình học; ngược lại để chuỗi rỗng "").
${STEM_TEXTBOOK_GUIDELINES}`;

    parts.push({ text: instruction });
    if (prompt) {
      parts.push({ text: `Yêu cầu tạo đề từ giáo viên:\n${prompt}` });
    }

    if (fileBase64) {
      const buffer = Buffer.from(fileBase64, 'base64');
      const lowerName = fileName.toLowerCase();

      if (fileMimeType === 'application/pdf' || fileMimeType.startsWith('image/')) {
        parts.push({
          inlineData: {
            mimeType: fileMimeType,
            data: fileBase64,
          },
        });
      } else if (lowerName.endsWith('.docx')) {
        const result = await mammoth.extractRawText({ buffer });
        parts.push({ text: `Nội dung tài liệu Word (.docx):\n${result.value}` });
      } else {
        parts.push({ text: `Nội dung tài liệu:\n${buffer.toString('utf-8')}` });
      }
    }

    const rawJsonText = await generateWithFallbackModels(ai, parts);
    const parsed = JSON.parse(rawJsonText);
    const hydrated = hydrateQuestionsWithVisuals(parsed);

    if (hydrated.length === 0) {
      res.statusCode = 422;
      res.end(
        JSON.stringify({
          error: 'AI chưa tạo được câu hỏi hợp lệ từ yêu cầu này. Vui lòng mô tả rõ chủ đề hơn.',
        })
      );
      return;
    }

    res.statusCode = 200;
    res.end(JSON.stringify(hydrated));
  } catch (err: any) {
    console.error('[api/generate-questions] Error:', err);
    res.statusCode = 500;
    res.end(
      JSON.stringify({
        error: err?.message || 'Có lỗi khi tạo câu hỏi qua AI. Vui lòng thử lại sau.',
      })
    );
  }
}
