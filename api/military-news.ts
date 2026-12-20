import { GoogleGenAI } from "@google/genai";

interface ServerlessRequest {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface ServerlessResponse {
  status: (code: number) => ServerlessResponse;
  setHeader: (name: string, value: string) => void;
  json: (body: unknown) => void;
}

type ServerNewsRegion = "domestic" | "international";
type ServerNewsTopic = "quoc_phong" | "bien_dao" | "the_gioi";

interface ServerNewsItem {
  id: string;
  region: ServerNewsRegion;
  topic: ServerNewsTopic;
  isSpotlight: boolean;
  title: string;
  keyPoints: string[];
  sourceName: string;
  sourceUrl: string;
  publishedLabel: string;
}

interface ServerNewsDigest {
  fetchedAt: string;
  nextAutoUpdateAt: string;
  cachedFromServer: boolean;
  items: ServerNewsItem[];
}

interface RssFeedConfig {
  url: string;
  region: ServerNewsRegion;
  defaultTopic: ServerNewsTopic;
  sourceName: string;
  strictFilter: boolean;
  isGoogleNews?: boolean;
}

interface RawRssCandidate {
  region: ServerNewsRegion;
  topic: ServerNewsTopic;
  title: string;
  description: string;
  sourceName: string;
  sourceUrl: string;
  pubDateMs: number;
  publishedLabel: string;
  isGoogleNews: boolean;
  relevanceScore: number;
}

const NEWS_CACHE_TTL_MS = 8 * 60 * 60 * 1000;
let cachedNewsState: { digest: ServerNewsDigest; cachedAtMs: number } | null = null;
let inFlightNewsFetch: Promise<ServerNewsDigest> | null = null;

const RSS_FEED_SOURCES: RssFeedConfig[] = [
  {
    url: "https://tienphong.vn/rss/hanh-trang-nguoi-linh-182.rss",
    region: "domestic",
    defaultTopic: "quoc_phong",
    sourceName: "Báo Tiền Phong",
    strictFilter: false,
  },
  {
    url: "https://vnexpress.net/rss/thoi-su.rss",
    region: "domestic",
    defaultTopic: "quoc_phong",
    sourceName: "VnExpress",
    strictFilter: true,
  },
  {
    url: "https://tuoitre.vn/rss/thoi-su.rss",
    region: "domestic",
    defaultTopic: "quoc_phong",
    sourceName: "Báo Tuổi Trẻ",
    strictFilter: true,
  },
  {
    url: "https://www.vietnamplus.vn/rss/chinhtri-291.rss",
    region: "domestic",
    defaultTopic: "quoc_phong",
    sourceName: "VietnamPlus (TTXVN)",
    strictFilter: true,
  },
  {
    url: "https://news.google.com/rss/search?q=qu%C3%A2n+s%E1%BB%B1+qu%E1%BB%91c+ph%C3%B2ng+Vi%E1%BB%87t+Nam&hl=vi&gl=VN&ceid=VN:vi",
    region: "domestic",
    defaultTopic: "quoc_phong",
    sourceName: "Tin Quốc phòng",
    strictFilter: false,
    isGoogleNews: true,
  },
  {
    url: "https://news.google.com/rss/search?q=bi%E1%BB%83n+%C4%91%E1%BA%A3o+H%E1%BA%A3i+qu%C3%A2n+C%E1%BA%A3nh+s%C3%A1t+bi%E1%BB%83n+Vi%E1%BB%87t+Nam&hl=vi&gl=VN&ceid=VN:vi",
    region: "domestic",
    defaultTopic: "bien_dao",
    sourceName: "Tin Biển đảo",
    strictFilter: false,
    isGoogleNews: true,
  },
  {
    url: "https://vnexpress.net/rss/the-gioi.rss",
    region: "international",
    defaultTopic: "the_gioi",
    sourceName: "VnExpress",
    strictFilter: true,
  },
  {
    url: "https://tuoitre.vn/rss/the-gioi.rss",
    region: "international",
    defaultTopic: "the_gioi",
    sourceName: "Báo Tuổi Trẻ",
    strictFilter: true,
  },
  {
    url: "https://thanhnien.vn/rss/the-gioi.rss",
    region: "international",
    defaultTopic: "the_gioi",
    sourceName: "Báo Thanh Niên",
    strictFilter: true,
  },
  {
    url: "https://tienphong.vn/rss/the-gioi-5.rss",
    region: "international",
    defaultTopic: "the_gioi",
    sourceName: "Báo Tiền Phong",
    strictFilter: true,
  },
  {
    url: "https://www.vietnamplus.vn/rss/thegioi-209.rss",
    region: "international",
    defaultTopic: "the_gioi",
    sourceName: "VietnamPlus (TTXVN)",
    strictFilter: true,
  },
  {
    url: "https://news.google.com/rss/search?q=qu%C3%A2n+s%E1%BB%B1+th%E1%BA%BF+gi%E1%BB%9Bi+OR+t%E1%BA%ADp+tr%E1%BA%ADn+OR+t%C3%AAn+l%E1%BB%ADa&hl=vi&gl=VN&ceid=VN:vi",
    region: "international",
    defaultTopic: "the_gioi",
    sourceName: "Tin Quân sự Thế giới",
    strictFilter: false,
    isGoogleNews: true,
  },
];

const DOMESTIC_DEFENSE_KEYWORDS = [
  "quân đội",
  "quốc phòng",
  "bộ quốc phòng",
  "quân sự",
  "quân nhân",
  "chiến sĩ",
  "bộ đội",
  "hải quân",
  "không quân",
  "lục quân",
  "biên phòng",
  "cảnh sát biển",
  "trường sa",
  "hoàng sa",
  "biển đông",
  "biển đảo",
  "diễn tập",
  "huấn luyện",
  "sẵn sàng chiến đấu",
  "quân khu",
  "sư đoàn",
  "trung đoàn",
  "lữ đoàn",
  "tổng cục",
  "nghĩa vụ quân sự",
  "tuyển quân",
  "vũ khí",
  "khí tài",
  "tàu chiến",
  "tàu ngầm",
  "tiêm kích",
  "trực thăng",
  "cựu chiến binh",
  "chủ quyền",
  "đối ngoại quốc phòng",
];

const MARITIME_KEYWORDS = [
  "biển đông",
  "biển đảo",
  "trường sa",
  "hoàng sa",
  "hải quân",
  "cảnh sát biển",
  "nhà giàn",
  "kiểm ngư",
  "tuần tra biển",
  "hàng hải",
  "hải trình",
  "chủ quyền biển",
  "vùng biển",
  "đảo nổi",
  "đặc khu",
];

const INTERNATIONAL_MILITARY_KEYWORDS = [
  "quân sự",
  "quân đội",
  "quốc phòng",
  "tên lửa",
  "máy bay chiến đấu",
  "tiêm kích",
  "oanh tạc",
  "tàu chiến",
  "tàu sân bay",
  "tàu ngầm",
  "hải quân",
  "không quân",
  "nato",
  "lầu năm góc",
  "nga",
  "ukraine",
  "israel",
  "iran",
  "gaza",
  "liban",
  "syria",
  "trung quốc",
  "biển đông",
  "đài loan",
  "triều tiên",
  "hạt nhân",
  "tấn công",
  "xung đột",
  "tư lệnh",
  "vũ khí",
  "uav",
  "drone",
  "phòng không",
  "tập trận",
  "binh sĩ",
  "chiến dịch",
  "tiền tuyến",
  "phóng thử",
  "hạm đội",
];

const FOREIGN_FOCUS_KEYWORDS = [
  "iran",
  "ukraine",
  "nga ",
  "nga,",
  "israel",
  "gaza",
  "liban",
  "syria",
  "nato",
  "lầu năm góc",
  "hormuz",
  "bahrain",
  "đài loan",
  "triều tiên",
  "trump",
  "washington",
  "moskva",
  "kiev",
  "kyiv",
  "tehran",
];

const VIETNAM_ANCHOR_KEYWORDS = [
  "việt nam",
  "gia lâm",
  "hà nội",
  "tp.hcm",
  "tp hcm",
  "bộ quốc phòng",
  "quân đội nhân dân",
  "phan văn giang",
  "quân khu",
  "sư đoàn",
  "trung đoàn",
  "lữ đoàn",
  "trường sa",
  "hoàng sa",
  "cảnh sát biển việt nam",
  "hải quân việt nam",
  "biên phòng",
];

function sanitizeString(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}

function sanitizeHttpUrl(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return "";
  } catch {
    return "";
  }
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCodePoint(Number(dec) || 32))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCodePoint(parseInt(hex, 16) || 32))
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&ndash;/gi, "–")
    .replace(/&mdash;/gi, "—")
    .replace(/&lsquo;|&rsquo;/gi, "'")
    .replace(/&ldquo;|&rdquo;/gi, '"');
}

function stripHtmlTags(raw: string): string {
  return decodeHtmlEntities(raw)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<br\s*\/?>/gi, ". ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractXmlTag(block: string, tagName: string): string {
  const regex = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, "i");
  const match = block.match(regex);
  return match ? match[1].trim() : "";
}

function formatPublishedLabel(pubDateRaw: string): { ms: number; label: string } {
  const parsedMs = Date.parse(pubDateRaw);
  if (Number.isNaN(parsedMs)) {
    return {
      ms: Date.now() - 3_600_000,
      label: new Date().toLocaleDateString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        timeZone: "Asia/Ho_Chi_Minh",
      }),
    };
  }

  const d = new Date(parsedMs);
  const nowStr = new Date().toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
  const itemDateStr = d.toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
  const timeStr = d.toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Ho_Chi_Minh",
  });

  if (nowStr === itemDateStr) {
    return { ms: parsedMs, label: `Hôm nay · ${timeStr}` };
  }

  const formattedDate = d.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Ho_Chi_Minh",
  });
  return { ms: parsedMs, label: `${formattedDate} · ${timeStr}` };
}

function countKeywordMatches(text: string, keywords: string[]): number {
  const lower = text.toLowerCase();
  let count = 0;
  for (const kw of keywords) {
    if (lower.includes(kw)) count += 1;
  }
  return count;
}

function detectTopic(
  title: string,
  description: string,
  config: RssFeedConfig
): ServerNewsTopic {
  const combined = `${title} ${description}`.toLowerCase();
  if (countKeywordMatches(combined, MARITIME_KEYWORDS) > 0) {
    return "bien_dao";
  }
  if (config.region === "domestic") {
    return "quoc_phong";
  }
  return config.defaultTopic;
}

function inferEffectiveRegion(
  title: string,
  description: string,
  feedRegion: ServerNewsRegion
): ServerNewsRegion {
  if (feedRegion !== "domestic") return feedRegion;
  const combined = ` ${title} ${description} `.toLowerCase();
  const hasVietnam = VIETNAM_ANCHOR_KEYWORDS.some((kw) => combined.includes(kw));
  const hasForeign = FOREIGN_FOCUS_KEYWORDS.some((kw) => combined.includes(kw));
  if (!hasVietnam && hasForeign) {
    return "international";
  }
  return "domestic";
}

function cleanNewsTextPrefix(text: string): string {
  return text
    .replace(/^(TPO|TTXVN|VOV|PLO|NLĐO)\s*[-–:]\s*/i, "")
    .replace(/^(Hà Nội|TP\.?\s*HCM|Đà Nẵng|Hải Phòng)\s*[-–:]\s*/i, "")
    .replace(/\s*[-–]\s*(VnExpress|Báo Tiền Phong|Tuổi Trẻ|Thanh Niên)\s*$/i, "")
    .trim();
}

async function fetchSingleRssFeed(config: RssFeedConfig): Promise<RawRssCandidate[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(config.url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; MilitaryBulletin/1.0)",
        Accept: "application/rss+xml, application/xml, text/xml, */*",
      },
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const itemMatches = xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? [];
    const candidates: RawRssCandidate[] = [];

    for (const itemXml of itemMatches.slice(0, 24)) {
      let title = stripHtmlTags(extractXmlTag(itemXml, "title"));
      const rawLink = decodeHtmlEntities(extractXmlTag(itemXml, "link"));
      const sourceUrl = sanitizeHttpUrl(rawLink);
      const rawDesc = extractXmlTag(itemXml, "description");
      let description = cleanNewsTextPrefix(stripHtmlTags(rawDesc));
      const pubDateRaw = stripHtmlTags(extractXmlTag(itemXml, "pubDate"));
      const sourceTag = stripHtmlTags(extractXmlTag(itemXml, "source"));

      if (!title || !sourceUrl) continue;

      let sourceName = config.sourceName;
      if (config.isGoogleNews && sourceTag) {
        sourceName = sourceTag;
        const suffix = ` - ${sourceTag}`;
        if (title.endsWith(suffix)) {
          title = title.slice(0, -suffix.length).trim();
        }
        if (description.includes(title)) {
          description = "";
        }
      }

      const effectiveRegion = inferEffectiveRegion(title, description, config.region);
      const lowerCombined = `${title} ${description}`.toLowerCase();
      const isPureWeather =
        /áp thấp nhiệt đới|thời tiết|dự báo thời tiết|mưa dông|bão số/i.test(lowerCombined) &&
        !/quân đội|bộ đội|hải quân|cảnh sát biển|biên phòng|cứu hộ quân sự|quốc phòng/i.test(
          lowerCombined
        );
      if (isPureWeather) {
        continue;
      }

      const keywords =
        effectiveRegion === "domestic"
          ? DOMESTIC_DEFENSE_KEYWORDS
          : INTERNATIONAL_MILITARY_KEYWORDS;
      const matches = countKeywordMatches(lowerCombined, keywords);

      if (config.strictFilter && matches === 0) {
        continue;
      }

      const { ms, label } = formatPublishedLabel(pubDateRaw);
      const recencyBonus = Math.max(0, 10 - (Date.now() - ms) / (24 * 3_600_000));
      const directBonus = config.isGoogleNews ? 0 : 4;
      const topic = detectTopic(title, description, {
        ...config,
        region: effectiveRegion,
      });

      candidates.push({
        region: effectiveRegion,
        topic,
        title: title.slice(0, 220),
        description: description.slice(0, 600),
        sourceName: sourceName.slice(0, 90),
        sourceUrl,
        pubDateMs: ms,
        publishedLabel: label,
        isGoogleNews: Boolean(config.isGoogleNews),
        relevanceScore: matches * 3 + directBonus + recencyBonus,
      });
    }
    return candidates;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function fetchArticleLeadParagraphs(url: string): Promise<string[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; MilitaryBulletin/1.0)",
        Accept: "text/html,application/xhtml+xml",
      },
    });
    if (!res.ok) return [];
    const html = await res.text();
    const paragraphs: string[] = [];

    const pMatches = html.match(/<p\b[^>]*>[\s\S]*?<\/p>/gi) ?? [];
    for (const pHtml of pMatches.slice(0, 24)) {
      if (/<p\b[^>]*class=["'][^"']*(relate|caption|author|credit|Image|note|title)/i.test(pHtml)) {
        continue;
      }
      const linkMatches = pHtml.match(/<a\b/gi) ?? [];
      if (linkMatches.length >= 1) {
        const innerWithoutLinks = stripHtmlTags(pHtml.replace(/<a\b[\s\S]*?<\/a>/gi, " "));
        if (innerWithoutLinks.length < 35) continue;
      }
      const rawText = cleanNewsTextPrefix(stripHtmlTags(pHtml));
      if (rawText.length < 48 || rawText.length > 520) continue;
      if (!/[.!?]["”']?$/.test(rawText)) continue;
      if (
        /^(ảnh|video|theo dõi|đọc thêm|bình luận|chia sẻ|nguồn:|xem thêm|tin liên quan)/i.test(
          rawText
        ) ||
        /\s-\s*Ảnh:\s*/i.test(rawText)
      ) {
        continue;
      }
      paragraphs.push(rawText);
      if (paragraphs.length >= 6) break;
    }

    return paragraphs;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

function splitSentencesCleanly(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+(?=[A-ZÀ-Ỹ0-9"“])/)
    .map((s) => cleanNewsTextPrefix(s.trim().replace(/\s+/g, " ")))
    .filter((s) => s.length >= 30);
}

function tokenizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

function isSentenceTooSimilar(candidate: string, existingList: string[]): boolean {
  const cWords = tokenizeWords(candidate);
  if (cWords.length === 0) return true;
  const cSet = new Set(cWords);

  for (const existing of existingList) {
    const eWords = tokenizeWords(existing);
    if (eWords.length === 0) continue;
    let overlap = 0;
    for (const w of cSet) {
      if (eWords.includes(w)) overlap += 1;
    }
    const ratio = overlap / Math.min(cSet.size, new Set(eWords).size);
    if (ratio >= 0.78) return true;
  }
  return false;
}

function trimAtWordBoundary(sentence: string, maxLen: number): string {
  if (sentence.length <= maxLen) return sentence;
  const sliced = sentence.slice(0, maxLen - 3);
  const lastSpace = sliced.lastIndexOf(" ");
  const cleanCut = lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced;
  return `${cleanCut.trimEnd()}...`;
}

function buildDeterministicKeyPoints(
  candidate: RawRssCandidate,
  leadParagraphs: string[]
): string[] {
  const rawChunks = [candidate.description, ...leadParagraphs].filter(Boolean);
  const sentences: string[] = [];

  for (const chunk of rawChunks) {
    for (const sentence of splitSentencesCleanly(chunk)) {
      if (isSentenceTooSimilar(sentence, [candidate.title, ...sentences])) {
        continue;
      }
      sentences.push(trimAtWordBoundary(sentence, 230));
      if (sentences.length >= 3) break;
    }
    if (sentences.length >= 3) break;
  }

  if (sentences.length >= 2) {
    return sentences.slice(0, 3);
  }

  const topicText =
    candidate.topic === "bien_dao"
      ? "Chủ quyền biển đảo & lực lượng trên biển"
      : candidate.region === "domestic"
      ? "Quân sự – Quốc phòng trong nước"
      : "An ninh – Quốc phòng quốc tế";

  if (sentences.length === 1) {
    return [
      sentences[0],
      `Nội dung thuộc mảng ${topicText}, đăng tải bởi ${candidate.sourceName} (${candidate.publishedLabel}).`,
    ];
  }

  return [
    `Điểm tin chính: ${candidate.title}.`,
    `Nguồn: ${candidate.sourceName} · Mảng ${topicText} (${candidate.publishedLabel}).`,
  ];
}

function extractJsonArrayFromModelText(rawText: string): Array<Record<string, unknown>> {
  const cleaned = rawText
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  try {
    const direct = JSON.parse(cleaned);
    if (Array.isArray(direct)) return direct as Array<Record<string, unknown>>;
    if (direct && typeof direct === "object" && Array.isArray((direct as { items?: unknown }).items)) {
      return (direct as { items: Array<Record<string, unknown>> }).items;
    }
  } catch {
    // Fallback to bracket slice
  }

  const firstBracket = cleaned.indexOf("[");
  const lastBracket = cleaned.lastIndexOf("]");
  if (firstBracket !== -1 && lastBracket > firstBracket) {
    try {
      const sliced = JSON.parse(cleaned.slice(firstBracket, lastBracket + 1));
      if (Array.isArray(sliced)) return sliced as Array<Record<string, unknown>>;
    } catch {
      // Ignore parse failure
    }
  }
  return [];
}

async function optionalAiRefineNewsItems(items: ServerNewsItem[]): Promise<ServerNewsItem[]> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || items.length === 0) {
    return items;
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const compactInput = items.map((item) => ({
      id: item.id,
      title: item.title,
      draftPoints: item.keyPoints,
    }));

    const aiPromise = ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `Hãy biên tập lại phần "draftPoints" của từng bản tin quân sự sau thành đúng 2 đến 3 gạch đầu dòng ngắn gọn, súc tích bằng tiếng Việt (mỗi dòng 1 câu đi thẳng vào trọng tâm sự kiện/số liệu, không lặp lại nguyên văn tiêu đề, không bịa thêm thông tin ngoài draftPoints và title).

Dữ liệu đầu vào:
${JSON.stringify(compactInput)}

Trả về DUY NHẤT mảng JSON dạng:
[{"id": "...", "keyPoints": ["...", "..."]}]`,
      config: {
        responseMimeType: "application/json",
        systemInstruction:
          "Bạn là biên tập viên bản tin quân sự. Chỉ tóm gọn chính xác từ dữ liệu được cung cấp, giữ nguyên id.",
      },
    });

    const timeoutPromise = new Promise<null>((resolve) =>
      setTimeout(() => resolve(null), 4000)
    );
    const response = await Promise.race([aiPromise, timeoutPromise]);
    if (!response) return items;

    const refinedArray = extractJsonArrayFromModelText(response.text ?? "");
    const refinedMap = new Map<string, string[]>();
    for (const row of refinedArray) {
      const id = sanitizeString(row.id, 120);
      const pts = Array.isArray(row.keyPoints)
        ? row.keyPoints
            .map((p) => sanitizeString(p, 240))
            .filter(Boolean)
            .slice(0, 3)
        : [];
      if (id && pts.length >= 2) {
        refinedMap.set(id, pts);
      }
    }

    return items.map((item) => ({
      ...item,
      keyPoints: refinedMap.get(item.id) ?? item.keyPoints,
    }));
  } catch (err) {
    console.warn(
      "Optional AI news polish skipped (using RSS extraction):",
      err instanceof Error ? err.message : err
    );
    return items;
  }
}

function selectTopRegionCandidates(
  candidates: RawRssCandidate[],
  limit: number,
  ensureMaritimeBalance: boolean
): RawRssCandidate[] {
  const seenTitles = new Set<string>();
  const unique: RawRssCandidate[] = [];

  const sorted = [...candidates].sort((a, b) => {
    if (b.relevanceScore !== a.relevanceScore) {
      return b.relevanceScore - a.relevanceScore;
    }
    return b.pubDateMs - a.pubDateMs;
  });

  for (const c of sorted) {
    const titleKey = c.title
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "")
      .slice(0, 44);
    if (!titleKey || seenTitles.has(titleKey)) continue;
    seenTitles.add(titleKey);
    unique.push(c);
  }

  if (!ensureMaritimeBalance) {
    return unique.slice(0, limit);
  }

  const maritime = unique.filter((u) => u.topic === "bien_dao").slice(0, 2);
  const maritimeSet = new Set(maritime.map((m) => m.sourceUrl));
  const others = unique.filter((u) => !maritimeSet.has(u.sourceUrl));

  const combined = [...others.slice(0, limit - maritime.length), ...maritime];
  combined.sort((a, b) => b.pubDateMs - a.pubDateMs);
  return combined.slice(0, limit);
}

async function fetchFreshMilitaryNewsDigest(): Promise<ServerNewsDigest> {
  const feedResults = await Promise.all(RSS_FEED_SOURCES.map((cfg) => fetchSingleRssFeed(cfg)));
  const allCandidates = feedResults.flat();

  const domesticSelected = selectTopRegionCandidates(
    allCandidates.filter((c) => c.region === "domestic"),
    6,
    true
  );
  const internationalSelected = selectTopRegionCandidates(
    allCandidates.filter((c) => c.region === "international"),
    6,
    false
  );

  const selected = [...domesticSelected, ...internationalSelected];
  if (selected.length === 0) {
    throw new Error(
      "Hiện chưa thể kết nối các nguồn báo chí để tải tin quân sự mới. Vui lòng thử lại sau."
    );
  }

  const leadParagraphsList = await Promise.all(
    selected.map((c) =>
      c.isGoogleNews ? Promise.resolve([]) : fetchArticleLeadParagraphs(c.sourceUrl)
    )
  );

  const nowTs = Date.now();
  let domesticCount = 0;
  let internationalCount = 0;

  const baseItems: ServerNewsItem[] = selected.map((candidate, idx) => {
    const isSpotlight =
      candidate.region === "domestic"
        ? domesticCount++ === 0
        : internationalCount++ === 0;

    return {
      id: `${candidate.region}-${nowTs}-${idx}`,
      region: candidate.region,
      topic: candidate.topic,
      isSpotlight,
      title: candidate.title,
      keyPoints: buildDeterministicKeyPoints(candidate, leadParagraphsList[idx] ?? []),
      sourceName: candidate.sourceName,
      sourceUrl: candidate.sourceUrl,
      publishedLabel: candidate.publishedLabel,
    };
  });

  const finalItems = await optionalAiRefineNewsItems(baseItems);

  const fetchedAtMs = Date.now();
  const digest: ServerNewsDigest = {
    fetchedAt: new Date(fetchedAtMs).toISOString(),
    nextAutoUpdateAt: new Date(fetchedAtMs + NEWS_CACHE_TTL_MS).toISOString(),
    cachedFromServer: false,
    items: finalItems,
  };

  cachedNewsState = { digest, cachedAtMs: fetchedAtMs };
  return digest;
}

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method && req.method !== "GET") {
    res.status(405).json({ error: "Phương thức không được hỗ trợ." });
    return;
  }

  try {
    const forceParam = req.query?.force;
    const forceValue = Array.isArray(forceParam) ? forceParam[0] : forceParam;
    const force = forceValue === "true" || forceValue === "1";

    const isCacheValid =
      !force &&
      cachedNewsState !== null &&
      Date.now() - cachedNewsState.cachedAtMs < NEWS_CACHE_TTL_MS;

    if (isCacheValid && cachedNewsState) {
      res.setHeader("Cache-Control", "s-maxage=28800, stale-while-revalidate=3600");
      res.status(200).json({
        ...cachedNewsState.digest,
        cachedFromServer: true,
      });
      return;
    }

    if (!inFlightNewsFetch) {
      inFlightNewsFetch = fetchFreshMilitaryNewsDigest().finally(() => {
        inFlightNewsFetch = null;
      });
    }

    const fresh = await inFlightNewsFetch;
    res.setHeader(
      "Cache-Control",
      force ? "no-store" : "s-maxage=28800, stale-while-revalidate=3600"
    );
    res.status(200).json(fresh);
  } catch (err) {
    console.error("Error in Vercel /api/military-news:", err);
    const rawMessage = err instanceof Error ? err.message : "";
    const friendlyMessage =
      rawMessage && !rawMessage.trim().startsWith("{")
        ? rawMessage
        : "Không thể tải bảng tin quân sự từ nguồn báo chí lúc này. Vui lòng thử lại sau.";
    res.setHeader("Cache-Control", "no-store");
    res.status(503).json({ error: friendlyMessage });
  }
}
