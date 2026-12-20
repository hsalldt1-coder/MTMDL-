import QRCode from "qrcode";
import type { GuidanceDocument, UnitProfile, WeeklyDirective } from "../types/directive";
import { formatSlashDate, formatVietnameseDateLong } from "./dateFormula";

export type QrContentMode = "link" | "text";

export interface GeneratedQrCard {
  id: string;
  week: WeeklyDirective;
  partIndex: number;
  totalParts: number;
  label: string;
  dataUrl: string;
  payload: string;
}

interface CompactQrPayload {
  v: 1;
  b: string;
  c: string;
  p: string;
  r: "1" | "2";
  s: string;
  m: number;
  y: number;
  cv: string;
  kh: string;
  hd: string;
  w: number;
  sd: string;
  ed: string;
  hdDate: string;
  exDate: string;
  et: string;
  mt: string;
  pt: string;
  ld: string;
  at: string;
  ab: string;
}

const OFFLINE_QR_BYTE_LIMIT = 1450;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function compressUtf8(input: string): Promise<string> {
  const rawBytes = new TextEncoder().encode(input);
  if (typeof CompressionStream !== "undefined") {
    try {
      const cs = new CompressionStream("deflate-raw");
      const writer = cs.writable.getWriter();
      await writer.write(rawBytes);
      await writer.close();
      const compressedBuffer = await new Response(cs.readable).arrayBuffer();
      return `z.${bytesToBase64Url(new Uint8Array(compressedBuffer))}`;
    } catch {
      // Fallback
    }
  }
  return `r.${bytesToBase64Url(rawBytes)}`;
}

async function decompressUtf8(encoded: string): Promise<string> {
  if (encoded.startsWith("z.") && typeof DecompressionStream !== "undefined") {
    const bytes = base64UrlToBytes(encoded.slice(2));
    const ds = new DecompressionStream("deflate-raw");
    const writer = ds.writable.getWriter();
    await writer.write(new Uint8Array(bytes));
    await writer.close();
    const outBuffer = await new Response(ds.readable).arrayBuffer();
    return new TextDecoder().decode(outBuffer);
  }
  if (encoded.startsWith("r.")) {
    const bytes = base64UrlToBytes(encoded.slice(2));
    return new TextDecoder().decode(bytes);
  }
  throw new Error("Mã QR không đúng định dạng dữ liệu.");
}

function splitTextByUtf8Budget(
  lines: string[],
  headerPrefix: string,
  maxBytes: number
): string[] {
  const encoder = new TextEncoder();
  const safeBudget = Math.max(400, maxBytes - encoder.encode(headerPrefix).length - 60);

  const chunks: string[] = [];
  let currentLines: string[] = [];

  for (const line of lines) {
    const candidate = [...currentLines, line].join("\n");
    if (encoder.encode(candidate).length <= safeBudget) {
      currentLines.push(line);
      continue;
    }

    if (currentLines.length > 0) {
      chunks.push(currentLines.join("\n"));
      currentLines = [];
    }

    if (encoder.encode(line).length > safeBudget) {
      const words = line.split(/\s+/);
      let wordBuf = "";
      for (const word of words) {
        const nextWordBuf = wordBuf ? `${wordBuf} ${word}` : word;
        if (encoder.encode(nextWordBuf).length <= safeBudget) {
          wordBuf = nextWordBuf;
        } else {
          if (wordBuf) chunks.push(wordBuf);
          wordBuf = word;
        }
      }
      if (wordBuf) currentLines.push(wordBuf);
    } else {
      currentLines.push(line);
    }
  }

  if (currentLines.length > 0) {
    chunks.push(currentLines.join("\n"));
  }

  return chunks.length > 0 ? chunks : [""];
}

export async function generateQrDataUrl(content: string, width = 320): Promise<string> {
  const errorCorrectionLevel = content.length < 400 ? "M" : "L";
  return QRCode.toDataURL(content, {
    width,
    margin: 2,
    errorCorrectionLevel,
    color: {
      dark: "#111111",
      light: "#FFFFFF",
    },
  });
}

export async function generateQrCardsForWeek(
  profile: UnitProfile,
  guidance: GuidanceDocument,
  week: WeeklyDirective,
  mode: QrContentMode
): Promise<GeneratedQrCard[]> {
  if (mode === "link") {
    const compact: CompactQrPayload = {
      v: 1,
      b: profile.battalion,
      c: profile.company,
      p: profile.province,
      r: profile.compilerRole === "CHÍNH TRỊ VIÊN PHÓ" ? "2" : "1",
      s: profile.signerName,
      m: guidance.month,
      y: guidance.year,
      cv: guidance.congVanRef,
      kh: guidance.keHoachSuDoanRef,
      hd: guidance.huongDanTrungDoanRef,
      w: week.weekNumber,
      sd: week.startDateISO,
      ed: week.endDateISO,
      hdDate: week.headerDateISO,
      exDate: week.executionDateISO,
      et: week.executionTime,
      mt: week.method,
      pt: week.participantCount,
      ld: week.legalDocumentTitle,
      at: week.articleTitle,
      ab: week.articleBody,
    };

    const encoded = await compressUtf8(JSON.stringify(compact));
    const origin =
      typeof window !== "undefined" && window.location?.origin
        ? window.location.origin
        : "";
    const payload = `${origin}/#qr=${encoded}`;
    const dataUrl = await generateQrDataUrl(payload, 340);

    return [
      {
        id: `w${week.weekNumber}-link`,
        week,
        partIndex: 1,
        totalParts: 1,
        label: `Tuần ${week.weekNumber}`,
        dataUrl,
        payload,
      },
    ];
  }

  const introBlock = [
    `TIỂU ĐOÀN ${profile.battalion || "..."} - ĐẠI ĐỘI ${profile.company || "..."}`,
    `MỖI TUẦN MỘT ĐIỀU LUẬT (Tuần ${week.weekNumber} tháng ${guidance.month}/${guidance.year})`,
    `Thời gian: ${formatSlashDate(week.startDateISO)} - ${formatSlashDate(week.endDateISO)}`,
    `Văn bản: ${week.legalDocumentTitle}`,
    week.articleTitle,
  ].filter(Boolean);

  const bodyLines = week.articleBody
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const footerLine = `Quán triệt: ${week.executionTime} ${formatVietnameseDateLong(week.executionDateISO)}`;
  const fullLines = [...introBlock, ...bodyLines, footerLine];
  const fullText = fullLines.join("\n");
  const fullBytes = new TextEncoder().encode(fullText).length;

  if (fullBytes <= OFFLINE_QR_BYTE_LIMIT) {
    const dataUrl = await generateQrDataUrl(fullText, 340);
    return [
      {
        id: `w${week.weekNumber}-text-1`,
        week,
        partIndex: 1,
        totalParts: 1,
        label: `Tuần ${week.weekNumber}`,
        dataUrl,
        payload: fullText,
      },
    ];
  }

  const headerLine = `[Tuần ${week.weekNumber} - Phần 1/2] ${week.articleTitle}`;
  const splitChunks = splitTextByUtf8Budget(
    [...bodyLines, footerLine],
    headerLine,
    OFFLINE_QR_BYTE_LIMIT
  );
  const totalParts = splitChunks.length;

  const cards: GeneratedQrCard[] = [];
  for (let i = 0; i < totalParts; i++) {
    const partHeader =
      i === 0
        ? [
            `[Tuần ${week.weekNumber} - Phần 1/${totalParts}]`,
            `ĐẠI ĐỘI ${profile.company || "..."} - Tháng ${guidance.month}/${guidance.year}`,
            week.legalDocumentTitle,
            week.articleTitle,
          ]
            .filter(Boolean)
            .join("\n")
        : `[Tuần ${week.weekNumber} - Phần ${i + 1}/${totalParts}] ${week.articleTitle} (tiếp theo)`;

    const partText = `${partHeader}\n${splitChunks[i]}`;
    const dataUrl = await generateQrDataUrl(partText, 340);
    cards.push({
      id: `w${week.weekNumber}-text-${i + 1}`,
      week,
      partIndex: i + 1,
      totalParts,
      label: `Tuần ${week.weekNumber} · Phần ${i + 1}/${totalParts}`,
      dataUrl,
      payload: partText,
    });
  }

  return cards;
}

export async function generateAllWeeksQrCards(
  profile: UnitProfile,
  guidance: GuidanceDocument,
  mode: QrContentMode
): Promise<GeneratedQrCard[]> {
  const nested = await Promise.all(
    guidance.weeks.map((week) => generateQrCardsForWeek(profile, guidance, week, mode))
  );
  return nested.flat();
}

export async function decodeQrHashPayload(hashValue: string): Promise<{
  profile: UnitProfile;
  guidance: GuidanceDocument;
  week: WeeklyDirective;
} | null> {
  if (!hashValue.startsWith("#qr=")) return null;
  const encoded = hashValue.slice(4).trim();
  if (!encoded) return null;

  const jsonStr = await decompressUtf8(encoded);
  const data = JSON.parse(jsonStr) as CompactQrPayload;

  const compilerRole =
    data.r === "2" ? "CHÍNH TRỊ VIÊN PHÓ" : "CHÍNH TRỊ VIÊN";

  const profile: UnitProfile = {
    battalion: data.b ?? "",
    company: data.c ?? "",
    province: data.p ?? "",
    compilerRole,
    signerName: data.s ?? "",
    defaultTime: data.et ?? "20 giờ 00",
    defaultMethod: data.mt ?? "Quán triệt tập trung.",
    defaultParticipants: data.pt ?? "",
  };

  const week: WeeklyDirective = {
    weekNumber: data.w ?? 1,
    startDateISO: data.sd ?? "",
    endDateISO: data.ed ?? "",
    headerDateISO: data.hdDate ?? "",
    executionDateISO: data.exDate ?? "",
    executionTime: data.et ?? "20 giờ 00",
    method: data.mt ?? "Quán triệt tập trung.",
    participantCount: data.pt ?? "",
    legalDocumentTitle: data.ld ?? "",
    articleTitle: data.at ?? "",
    articleBody: data.ab ?? "",
    isArticleComplete: true,
  };

  const guidance: GuidanceDocument = {
    id: `qr-${Date.now()}`,
    createdAt: new Date().toISOString(),
    sourceLabel: `Mã QR Tuần ${week.weekNumber} (Tháng ${data.m}/${data.y})`,
    month: data.m ?? 12,
    year: data.y ?? 2026,
    congVanRef: data.cv ?? "",
    keHoachSuDoanRef: data.kh ?? "",
    huongDanTrungDoanRef: data.hd ?? "",
    weeks: [week],
  };

  return { profile, guidance, week };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Không thể tải ảnh mã QR."));
    img.src = src;
  });
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth) {
      current = next;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, -3)}...`;
  }
  return lines;
}

export async function generatePrintableA4QrSheet(
  profile: UnitProfile,
  guidance: GuidanceDocument,
  cards: GeneratedQrCard[],
  mode: QrContentMode
): Promise<string> {
  const width = 1654;
  const height = 2339;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Trình duyệt không hỗ trợ xuất tờ A4.");
  }

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "#153322";
  ctx.lineWidth = 4;
  ctx.strokeRect(56, 56, width - 112, height - 112);
  ctx.strokeStyle = "#B57F0C";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(68, 68, width - 136, height - 136);

  ctx.fillStyle = "#153322";
  ctx.textAlign = "center";
  ctx.font = "bold 28px 'Plus Jakarta Sans', Arial, sans-serif";
  ctx.fillText(
    `TIỂU ĐOÀN ${(profile.battalion || "...").toUpperCase()} — ĐẠI ĐỘI ${(profile.company || "...").toUpperCase()}`,
    width / 2,
    138
  );

  ctx.fillStyle = "#111111";
  ctx.font = "bold 44px 'Plus Jakarta Sans', Arial, sans-serif";
  ctx.fillText("BẢNG MÃ QR “MỖI TUẦN MỘT ĐIỀU LUẬT”", width / 2, 198);

  ctx.fillStyle = "#4D5B53";
  ctx.font = "26px 'Public Sans', Arial, sans-serif";
  const modeLabel =
    mode === "link"
      ? "Quét bằng camera điện thoại để đọc bài & tải bản Word"
      : "Quét trực tiếp văn bản thuần (hỗ trợ đọc không cần Internet)";
  ctx.fillText(
    `Tháng ${String(guidance.month).padStart(2, "0")} năm ${guidance.year}  ·  ${modeLabel}`,
    width / 2,
    244
  );

  ctx.strokeStyle = "#D3DDD4";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(110, 276);
  ctx.lineTo(width - 110, 276);
  ctx.stroke();

  const count = cards.length;
  const cols = count <= 4 ? 2 : count <= 6 ? 2 : 3;
  const rows = Math.ceil(count / cols);

  const gridTop = 310;
  const gridBottom = height - 140;
  const gridLeft = 104;
  const gridRight = width - 104;
  const gapX = 36;
  const gapY = 32;

  const cellW = (gridRight - gridLeft - gapX * (cols - 1)) / cols;
  const cellH = (gridBottom - gridTop - gapY * (rows - 1)) / rows;

  const images = await Promise.all(cards.map((c) => loadImage(c.dataUrl)));

  cards.forEach((card, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = gridLeft + col * (cellW + gapX);
    const y = gridTop + row * (cellH + gapY);

    ctx.fillStyle = "#FAFBF9";
    ctx.fillRect(x, y, cellW, cellH);
    ctx.strokeStyle = "#CDD7CE";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, cellW, cellH);

    ctx.textAlign = "center";
    ctx.fillStyle = "#153322";
    ctx.font = `bold ${rows >= 3 ? 28 : 34}px 'Plus Jakarta Sans', Arial, sans-serif`;
    ctx.fillText(card.label.toUpperCase(), x + cellW / 2, y + (rows >= 3 ? 46 : 56));

    ctx.fillStyle = "#55635B";
    ctx.font = `${rows >= 3 ? 20 : 24}px 'JetBrains Mono', monospace`;
    ctx.fillText(
      `${formatSlashDate(card.week.startDateISO)} – ${formatSlashDate(card.week.endDateISO)}`,
      x + cellW / 2,
      y + (rows >= 3 ? 78 : 94)
    );

    ctx.fillStyle = "#16201A";
    ctx.font = `bold ${rows >= 3 ? 20 : 23}px 'Public Sans', Arial, sans-serif`;
    const wrapped = wrapCanvasText(ctx, card.week.articleTitle, cellW - 48, 2);
    const titleStartY = y + (rows >= 3 ? 112 : 134);
    wrapped.forEach((line, li) => {
      ctx.fillText(line, x + cellW / 2, titleStartY + li * (rows >= 3 ? 26 : 30));
    });

    const qrTop = titleStartY + wrapped.length * (rows >= 3 ? 26 : 30) + 16;
    const maxQrSize = Math.min(cellW - 72, y + cellH - qrTop - 28);
    const qrX = x + (cellW - maxQrSize) / 2;

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(qrX - 8, qrTop - 8, maxQrSize + 16, maxQrSize + 16);
    ctx.drawImage(images[idx], qrX, qrTop, maxQrSize, maxQrSize);
  });

  ctx.textAlign = "center";
  ctx.fillStyle = "#55635B";
  ctx.font = "22px 'Public Sans', Arial, sans-serif";
  ctx.fillText("Design By N.V.DO  ·  No Copyright 2026", width / 2, height - 88);

  return canvas.toDataURL("image/png");
}
