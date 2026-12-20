import { GoogleGenAI, Type } from "@google/genai";

interface ServerlessRequest {
  method?: string;
  body?: unknown;
}

interface ServerlessResponse {
  status: (code: number) => ServerlessResponse;
  setHeader: (name: string, value: string) => void;
  json: (body: unknown) => void;
}

interface UploadedFilePayload {
  name: string;
  mimeType: string;
  dataBase64?: string;
  textContent?: string;
}

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "application/pdf",
  "text/plain",
]);

function sanitizeString(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "Biến môi trường GEMINI_API_KEY chưa được thiết lập trên Vercel (Project Settings → Environment Variables)."
    );
  }
  return new GoogleGenAI({ apiKey });
}

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "POST") {
    res.status(405).json({ error: "Phương thức không được hỗ trợ." });
    return;
  }

  try {
    let rawBody = req.body;
    if (typeof rawBody === "string") {
      try {
        rawBody = JSON.parse(rawBody);
      } catch {
        res.status(400).json({ error: "Dữ liệu gửi lên không đúng định dạng JSON." });
        return;
      }
    }

    const body = (rawBody ?? {}) as { files?: UploadedFilePayload[]; supplementaryHint?: string };
    const files = Array.isArray(body?.files) ? body.files : [];

    if (files.length === 0) {
      res.status(400).json({ error: "Vui lòng tải lên ít nhất một ảnh chụp hoặc tệp hướng dẫn." });
      return;
    }
    if (files.length > 30) {
      res.status(400).json({ error: "Số lượng tệp trong một lần phân tích tối đa là 30 tệp." });
      return;
    }

    const parts: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [];

    for (const file of files) {
      const safeName = sanitizeString(file?.name, 200) || "tai-lieu";
      const mimeType = sanitizeString(file?.mimeType, 100).toLowerCase();

      if (typeof file?.textContent === "string" && file.textContent.trim().length > 0) {
        parts.push({
          text: `--- NỘI DUNG TỆP: ${safeName} ---\n${file.textContent.slice(0, 120000)}`,
        });
        continue;
      }

      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        res.status(400).json({
          error: `Định dạng tệp "${safeName}" (${mimeType || "không xác định"}) chưa được hỗ trợ.`,
        });
        return;
      }

      if (typeof file?.dataBase64 !== "string" || file.dataBase64.length === 0) {
        res.status(400).json({ error: `Dữ liệu tệp "${safeName}" bị trống.` });
        return;
      }

      parts.push({
        inlineData: {
          mimeType: mimeType === "image/jpg" ? "image/jpeg" : mimeType,
          data: file.dataBase64,
        },
      });
    }

    const supplementaryHint = sanitizeString(body?.supplementaryHint, 2000);

    parts.push({
      text: `Hãy đọc toàn bộ các trang ảnh hoặc tệp văn bản hướng dẫn "Mỗi tuần một điều luật" được cung cấp ở trên (lưu ý: ảnh chụp có thể bị xoay ngang hoặc xoay dọc, hãy đọc chính xác toàn bộ chữ Việt, số hiệu văn bản và bảng kế hoạch).

Trích xuất đầy đủ và chính xác các thông tin sau sang JSON:
1. Các căn cứ ở phần đầu văn bản Hướng dẫn:
   - congVanRef: Nội dung căn cứ Công văn
   - keHoachSuDoanRef: Nội dung căn cứ Kế hoạch của Sư đoàn
   - huongDanTrungDoanRef: Số và ngày Hướng dẫn của Trung đoàn
   - provinceFromDoc: Địa danh ghi trên văn bản
   - month: Tháng thực hiện (số nguyên 1-12)
   - year: Năm thực hiện (số nguyên)
2. Bảng "II. NỘI DUNG, CHƯƠNG TRÌNH, THỜI GIAN" và nội dung chi tiết các điều luật đính kèm:
   Trả về mảng weeks gồm đủ 4 tuần (Tuần 1, 2, 3, 4):
   - weekNumber: số thứ tự tuần (1, 2, 3, 4)
   - startDateISO: ngày bắt đầu tuần định dạng YYYY-MM-DD
   - endDateISO: ngày kết thúc tuần định dạng YYYY-MM-DD
   - legalDocumentTitle: Tên văn bản pháp luật đầy đủ của tuần đó
   - articleTitle: Tiêu đề điều luật
   - articleBody: Toàn văn nội dung các khoản (1., 2., ...) và điểm (a), b), c)...) của điều luật đó. Nếu thiếu trả về "" và đặt isArticleComplete = false.
   - isArticleComplete: true nếu đầy đủ, false nếu thiếu.
${supplementaryHint ? `\nGhi chú bổ sung từ người dùng: ${supplementaryHint}` : ""}`,
    });

    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: { parts },
      config: {
        systemInstruction:
          "Bạn là trợ lý văn thư chính trị quân đội có độ chính xác cao. Luôn giữ nguyên văn câu chữ tiếng Việt hành chính quân sự, không tự ý bịa nội dung điều luật nếu không xuất hiện trong tài liệu đầu vào.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            provinceFromDoc: { type: Type.STRING },
            month: { type: Type.INTEGER },
            year: { type: Type.INTEGER },
            congVanRef: { type: Type.STRING },
            keHoachSuDoanRef: { type: Type.STRING },
            huongDanTrungDoanRef: { type: Type.STRING },
            weeks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  weekNumber: { type: Type.INTEGER },
                  startDateISO: { type: Type.STRING },
                  endDateISO: { type: Type.STRING },
                  legalDocumentTitle: { type: Type.STRING },
                  articleTitle: { type: Type.STRING },
                  articleBody: { type: Type.STRING },
                  isArticleComplete: { type: Type.BOOLEAN },
                },
                required: [
                  "weekNumber",
                  "startDateISO",
                  "endDateISO",
                  "legalDocumentTitle",
                  "articleTitle",
                  "articleBody",
                  "isArticleComplete",
                ],
              },
            },
          },
          required: [
            "provinceFromDoc",
            "month",
            "year",
            "congVanRef",
            "keHoachSuDoanRef",
            "huongDanTrungDoanRef",
            "weeks",
          ],
        },
      },
    });

    const rawText = (response.text ?? "").trim();
    if (!rawText) {
      res.status(502).json({ error: "Không nhận được kết quả phân tích từ AI." });
      return;
    }

    const parsed = JSON.parse(rawText);
    res.status(200).json(parsed);
  } catch (err) {
    console.error("Error in Vercel /api/analyze-guidance:", err);
    const rawMessage = err instanceof Error ? err.message : "";
    const message =
      rawMessage && !rawMessage.trim().startsWith("{")
        ? rawMessage
        : "Không thể phân tích tài liệu hướng dẫn lúc này. Vui lòng thử lại sau.";
    res.status(500).json({ error: message });
  }
}
