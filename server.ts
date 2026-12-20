import "dotenv/config";
import express from "express";
import type { Request, Response } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "application/pdf",
  "text/plain",
]);

interface UploadedFilePayload {
  name: string;
  mimeType: string;
  dataBase64?: string;
  textContent?: string;
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("Biến môi trường GEMINI_API_KEY chưa được thiết lập trên máy chủ.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function sanitizeString(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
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

const NEWS_CACHE_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
let cachedNewsState: { digest: ServerNewsDigest; cachedAtMs: number } | null = null;
let inFlightNewsFetch: Promise<ServerNewsDigest> | null = null;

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
  const timer = setTimeout(() => controller.abort(), 7000);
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
  const timer = setTimeout(() => controller.abort(), 3500);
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
  if (!process.env.GEMINI_API_KEY || items.length === 0) {
    return items;
  }

  try {
    const ai = getAiClient();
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
      setTimeout(() => resolve(null), 7000)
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

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: "35mb" }));

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get("/api/military-news", async (req: Request, res: Response) => {
    try {
      const force = req.query.force === "true" || req.query.force === "1";
      const isCacheValid =
        !force &&
        cachedNewsState !== null &&
        Date.now() - cachedNewsState.cachedAtMs < NEWS_CACHE_TTL_MS;

      if (isCacheValid && cachedNewsState) {
        res.json({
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
      res.json(fresh);
    } catch (err) {
      console.error("Error in /api/military-news:", err);
      const rawMessage = err instanceof Error ? err.message : "";
      const friendlyMessage =
        rawMessage && !rawMessage.trim().startsWith("{")
          ? rawMessage
          : "Không thể tải bảng tin quân sự từ nguồn báo chí lúc này. Vui lòng thử lại sau.";
      res.status(503).json({ error: friendlyMessage });
    }
  });

  app.post("/api/analyze-guidance", async (req: Request, res: Response) => {
    try {
      const body = req.body as { files?: UploadedFilePayload[]; supplementaryHint?: string };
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
   - congVanRef: Nội dung căn cứ Công văn (ví dụ: Công văn số 599/HĐ-TH ngày 16 tháng 4 năm 2013 của Hội đồng phối hợp phổ biến, giáo dục pháp luật về triển khai thực hiện mô hình "Mỗi tuần một điều luật" tại đơn vị)
   - keHoachSuDoanRef: Nội dung căn cứ Kế hoạch của Sư đoàn (ví dụ: Kế hoạch số 140/KH-SĐ ngày 18/01/2026 của Sư đoàn về công tác phổ biến, giáo dục pháp luật năm 2026)
   - huongDanTrungDoanRef: Số và ngày Hướng dẫn của Trung đoàn (ví dụ: Hướng dẫn số 782/HD-TrĐ ngày 27 tháng 11 năm 2026 của Trung đoàn về thực hiện "Mỗi tuần một điều luật" tháng 12 năm 2026)
   - provinceFromDoc: Địa danh ghi trên văn bản (ví dụ: Bắc Ninh)
   - month: Tháng thực hiện (số nguyên 1-12)
   - year: Năm thực hiện (số nguyên, ví dụ 2026)
2. Bảng "II. NỘI DUNG, CHƯƠNG TRÌNH, THỜI GIAN" và nội dung chi tiết các điều luật đính kèm:
   Trả về mảng weeks gồm đủ 4 tuần (Tuần 1, 2, 3, 4):
   - weekNumber: số thứ tự tuần (1, 2, 3, 4)
   - startDateISO: ngày bắt đầu tuần định dạng YYYY-MM-DD (suy ra từ cột thời gian trong bảng và tháng/năm của văn bản; ví dụ tuần 1 từ 30/11-06/12 của tháng 12/2026 -> 2026-11-30)
   - endDateISO: ngày kết thúc tuần định dạng YYYY-MM-DD (ví dụ 2026-12-06)
   - legalDocumentTitle: Tên văn bản pháp luật đầy đủ của tuần đó (ví dụ: Thông tư số 143/TT-BQP ngày 27/12/2023 của Bộ Quốc phòng về quy định xử lý kỷ luật trong Quân đội nhân dân Việt Nam.)
   - articleTitle: Tiêu đề điều luật (ví dụ: Điều 28. Vi phạm các quy định về bảo đảm an toàn)
   - articleBody: Toàn văn nội dung các khoản (1., 2., ...) và điểm (a), b), c)...) của điều luật đó lấy từ các trang nội dung đính kèm. Giữ nguyên văn, tách dòng rõ ràng giữa các khoản và điểm. Nếu trang tài liệu bị thiếu hoặc không có nội dung chi tiết của điều này, trả về chuỗi rỗng "" hoặc phần đọc được và đặt isArticleComplete = false.
   - isArticleComplete: true nếu nội dung điều luật đã có đầy đủ trong tài liệu gửi lên, false nếu bị thiếu hoặc cắt mất đoạn cuối.
${supplementaryHint ? `\nGhi chú bổ sung từ người dùng: ${supplementaryHint}` : ""}`,
      });

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: { parts },
        config: {
          systemInstruction:
            "Bạn là trợ lý văn thư chính trị quân đội có độ chính xác cao. Luôn giữ nguyên văn câu chữ tiếng Việt hành chính quân sự, không tự ý bịa nội dung điều luật nếu không xuất hiện trong tài liệu đầu vào (đặt isArticleComplete = false khi thiếu).",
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

      const parsed = JSON.parse(rawText) as {
        provinceFromDoc?: string;
        month?: number;
        year?: number;
        congVanRef?: string;
        keHoachSuDoanRef?: string;
        huongDanTrungDoanRef?: string;
        weeks?: Array<{
          weekNumber: number;
          startDateISO: string;
          endDateISO: string;
          legalDocumentTitle: string;
          articleTitle: string;
          articleBody: string;
          isArticleComplete: boolean;
        }>;
      };

      if (Array.isArray(parsed.weeks)) {
        await Promise.all(
          parsed.weeks.map(async (week) => {
            const needsResearch =
              (!week.isArticleComplete || !week.articleBody?.trim()) &&
              week.legalDocumentTitle?.trim() &&
              week.articleTitle?.trim();

            if (!needsResearch) return;

            try {
              const researchResp = await ai.models.generateContent({
                model: "gemini-4-hydrogen",
                contents: `Hãy tra cứu chính xác nguyên văn tiếng Việt của điều luật sau trong hệ thống văn bản quy phạm pháp luật Việt Nam:
- Văn bản: ${week.legalDocumentTitle}
- Điều luật: ${week.articleTitle}
${week.articleBody ? `- Phần đã có: ${week.articleBody}` : ""}

Yêu cầu: Chỉ trả về nội dung các khoản (1., 2., 3., ...) và điểm (a), b), c)...) đúng nguyên văn chính thức của điều luật đó, không lặp lại tiêu đề điều luật ở dòng đầu, không thêm bình luận.`,
                config: {
                  tools: [{ googleSearch: {} }],
                  systemInstruction:
                    "Bạn là chuyên viên tra cứu văn bản pháp luật Việt Nam. Chỉ trả về nguyên văn các khoản, điểm của điều luật được yêu cầu.",
                },
              });

              const researchedText = (researchResp.text ?? "").trim();
              if (researchedText.length > (week.articleBody?.trim().length ?? 0)) {
                week.articleBody = researchedText;
                week.isArticleComplete = true;
              }
            } catch (researchErr) {
              console.warn("Auto research fallback skipped for", week.articleTitle, researchErr);
            }
          })
        );
      }

      res.json(parsed);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Lỗi phân tích tài liệu.";
      console.error("Error in /api/analyze-guidance:", err);
      res.status(500).json({ error: message });
    }
  });

  app.post("/api/research-article", async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        legalDocumentTitle?: string;
        articleTitle?: string;
        existingSnippet?: string;
      };

      const legalDocumentTitle = sanitizeString(body?.legalDocumentTitle, 500);
      const articleTitle = sanitizeString(body?.articleTitle, 300);
      const existingSnippet = sanitizeString(body?.existingSnippet, 4000);

      if (!legalDocumentTitle || !articleTitle) {
        res.status(400).json({
          error: "Cần cung cấp tên văn bản pháp luật và tên điều luật để tra cứu.",
        });
        return;
      }

      const ai = getAiClient();
      const prompt = `Hãy tra cứu chính xác nguyên văn tiếng Việt của điều luật sau trong hệ thống văn bản quy phạm pháp luật Việt Nam:
- Văn bản: ${legalDocumentTitle}
- Điều luật cần tra cứu: ${articleTitle}
${existingSnippet ? `- Nội dung hiện có (cần đối chiếu và bổ sung phần còn thiếu): ${existingSnippet}` : ""}

Yêu cầu trình bày kết quả:
Dòng đầu tiên ghi đúng tiêu đề điều luật (ví dụ: ${articleTitle}).
Các dòng tiếp theo ghi đầy đủ từng khoản (1., 2., 3., ...) và điểm (a), b), c)...) đúng nguyên văn chính thức, không thêm lời bình luận ở giữa các khoản.`;

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
          systemInstruction:
            "Bạn là chuyên viên tra cứu văn bản pháp luật quân sự và Nhà nước Việt Nam. Chỉ cung cấp nguyên văn chính xác điều luật được hỏi theo nguồn tra cứu, trình bày sạch theo từng khoản và điểm.",
        },
      });

      const fullText = (response.text ?? "").trim();
      const lines = fullText.split(/\r?\n/).map((l) => l.trimEnd());
      let extractedHeading = articleTitle;
      let extractedBody = fullText;

      if (lines.length > 1 && /^Điều\s+\d+/i.test(lines[0].trim())) {
        extractedHeading = lines[0].trim();
        extractedBody = lines.slice(1).join("\n").trim();
      }

      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources: Array<{ title: string; uri: string }> = [];
      const seenUris = new Set<string>();

      for (const chunk of chunks) {
        const uri = chunk?.web?.uri;
        const title = chunk?.web?.title;
        if (typeof uri === "string" && uri.startsWith("http") && !seenUris.has(uri)) {
          seenUris.add(uri);
          sources.push({
            title: typeof title === "string" && title.trim() ? title.trim() : uri,
            uri,
          });
        }
      }

      res.json({
        articleTitle: extractedHeading,
        articleBody: extractedBody,
        sources,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Lỗi tra cứu điều luật.";
      console.error("Error in /api/research-article:", err);
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(port, "0.0.0.0", () => {
    console.log(`Server running at http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
