import { jsPDF } from "jspdf";
import JSZip from "jszip";
import type { GuidanceDocument, UnitProfile, WeeklyDirective } from "../types/directive";
import { formatSlashDate, formatVietnameseDateLong } from "./dateFormula";

type FontStyleName = "normal" | "bold" | "italic" | "bolditalic";

interface StyledRun {
  text: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
}

interface FontAssets {
  normal: string;
  bold: string;
  italic: string;
  bolditalic: string;
}

let cachedFontsPromise: Promise<FontAssets> | null = null;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function fetchFontBase64(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Không tải được phông chữ PDF (${url}).`);
  }
  const buf = await res.arrayBuffer();
  return arrayBufferToBase64(buf);
}

async function getNotoSerifFonts(): Promise<FontAssets> {
  if (!cachedFontsPromise) {
    cachedFontsPromise = Promise.all([
      fetchFontBase64("/fonts/NotoSerif-Regular.ttf"),
      fetchFontBase64("/fonts/NotoSerif-Bold.ttf"),
      fetchFontBase64("/fonts/NotoSerif-Italic.ttf"),
      fetchFontBase64("/fonts/NotoSerif-BoldItalic.ttf"),
    ]).then(([normal, bold, italic, bolditalic]) => ({
      normal,
      bold,
      italic,
      bolditalic,
    }));
  }
  return cachedFontsPromise;
}

async function createVietnameseA4Pdf(): Promise<jsPDF> {
  const fonts = await getNotoSerifFonts();
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  doc.addFileToVFS("NotoSerif-Regular.ttf", fonts.normal);
  doc.addFont("NotoSerif-Regular.ttf", "NotoSerif", "normal");

  doc.addFileToVFS("NotoSerif-Bold.ttf", fonts.bold);
  doc.addFont("NotoSerif-Bold.ttf", "NotoSerif", "bold");

  doc.addFileToVFS("NotoSerif-Italic.ttf", fonts.italic);
  doc.addFont("NotoSerif-Italic.ttf", "NotoSerif", "italic");

  doc.addFileToVFS("NotoSerif-BoldItalic.ttf", fonts.bolditalic);
  doc.addFont("NotoSerif-BoldItalic.ttf", "NotoSerif", "bolditalic");

  doc.setFont("NotoSerif", "normal");
  doc.setTextColor(17, 17, 17);
  return doc;
}

function getFontStyle(bold: boolean, italic: boolean): FontStyleName {
  if (bold && italic) return "bolditalic";
  if (bold) return "bold";
  if (italic) return "italic";
  return "normal";
}

interface RenderParagraphOptions {
  doc: jsPDF;
  runs: StyledRun[];
  x: number;
  y: number;
  maxWidth: number;
  fontSize: number;
  lineHeightMm: number;
  firstLineIndentMm?: number;
  align?: "left" | "center" | "right" | "justify";
  pageBottomY: number;
  pageTopY: number;
}

function renderRunsParagraph(opts: RenderParagraphOptions): number {
  const {
    doc,
    runs,
    x,
    maxWidth,
    fontSize,
    lineHeightMm,
    firstLineIndentMm = 0,
    align = "left",
    pageBottomY,
    pageTopY,
  } = opts;
  let y = opts.y;

  // Tokenize runs into words/spaces while preserving styling
  interface Token {
    text: string;
    isSpace: boolean;
    bold: boolean;
    italic: boolean;
    underline: boolean;
    width: number;
  }

  const tokens: Token[] = [];
  doc.setFontSize(fontSize);

  for (const run of runs) {
    if (!run.text) continue;
    doc.setFont("NotoSerif", getFontStyle(run.bold, run.italic));
    const parts = run.text.split(/(\s+)/);
    for (const part of parts) {
      if (!part) continue;
      const isSpace = /^\s+$/.test(part);
      const normalized = isSpace ? " " : part;
      const w = doc.getTextWidth(normalized);
      tokens.push({
        text: normalized,
        isSpace,
        bold: run.bold,
        italic: run.italic,
        underline: run.underline,
        width: w,
      });
    }
  }

  if (tokens.length === 0) {
    return y + lineHeightMm;
  }

  // Group tokens into visual lines
  const lines: Array<{ tokens: Token[]; isFirstLine: boolean; width: number }> = [];
  let currentLine: Token[] = [];
  let isFirstLine = true;
  let currentWidth = 0;

  const lineBudget = (first: boolean) =>
    Math.max(20, maxWidth - (first ? firstLineIndentMm : 0));

  for (const token of tokens) {
    if (token.isSpace && currentLine.length === 0) continue;

    const budget = lineBudget(isFirstLine);
    if (currentWidth + token.width <= budget || currentLine.length === 0) {
      currentLine.push(token);
      currentWidth += token.width;
    } else {
      while (currentLine.length > 0 && currentLine[currentLine.length - 1].isSpace) {
        const popped = currentLine.pop();
        if (popped) currentWidth -= popped.width;
      }
      lines.push({ tokens: currentLine, isFirstLine, width: currentWidth });
      isFirstLine = false;
      currentLine = token.isSpace ? [] : [token];
      currentWidth = token.isSpace ? 0 : token.width;
    }
  }

  if (currentLine.length > 0) {
    while (currentLine.length > 0 && currentLine[currentLine.length - 1].isSpace) {
      const popped = currentLine.pop();
      if (popped) currentWidth -= popped.width;
    }
    if (currentLine.length > 0) {
      lines.push({ tokens: currentLine, isFirstLine, width: currentWidth });
    }
  }

  // Draw each line with proper alignment & pagination
  lines.forEach((line, lineIdx) => {
    if (y + lineHeightMm > pageBottomY) {
      doc.addPage();
      y = pageTopY;
    }

    const indent = line.isFirstLine ? firstLineIndentMm : 0;
    const availW = maxWidth - indent;
    const isLastLine = lineIdx === lines.length - 1;

    let cursorX = x + indent;
    let extraSpacePerGap = 0;

    if (align === "center") {
      cursorX = x + indent + Math.max(0, (availW - line.width) / 2);
    } else if (align === "right") {
      cursorX = x + maxWidth - line.width;
    } else if (align === "justify" && !isLastLine) {
      const spaceCount = line.tokens.filter((t) => t.isSpace).length;
      if (spaceCount > 0 && availW > line.width) {
        extraSpacePerGap = Math.min(3.5, (availW - line.width) / spaceCount);
      }
    }

    doc.setFontSize(fontSize);
    for (const tok of line.tokens) {
      doc.setFont("NotoSerif", getFontStyle(tok.bold, tok.italic));
      if (!tok.isSpace) {
        doc.text(tok.text, cursorX, y);
        if (tok.underline) {
          doc.setDrawColor(17, 17, 17);
          doc.setLineWidth(0.25);
          doc.line(cursorX, y + 0.8, cursorX + tok.width, y + 0.8);
        }
      }
      cursorX += tok.width + (tok.isSpace ? extraSpacePerGap : 0);
    }

    y += lineHeightMm;
  });

  return y;
}

function formatBasis(prefix: string, raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^căn\s*cứ/i.test(trimmed)) return trimmed;
  return `${prefix} ${trimmed}`;
}

function drawWeekPageOnPdf(
  doc: jsPDF,
  profile: UnitProfile,
  guidance: GuidanceDocument,
  week: WeeklyDirective
): void {
  const leftMargin = 26;
  const rightMargin = 18;
  const topY = 20;
  const bottomY = 277;
  const contentWidth = 210 - leftMargin - rightMargin; // 166mm

  const battalionUpper = (profile.battalion || "...").trim().toUpperCase();
  const companyUpper = (profile.company || "...").trim().toUpperCase();
  const companyLabel = (profile.company || "...").trim();
  const provinceLabel = (profile.province || "...").trim();

  // 1. Two-column administrative header
  const leftColW = contentWidth * 0.38;
  const rightColX = leftMargin + leftColW;
  const rightColW = contentWidth * 0.62;

  let leftY = renderRunsParagraph({
    doc,
    runs: [{ text: `TIỂU ĐOÀN ${battalionUpper}`, bold: false, italic: false, underline: false }],
    x: leftMargin,
    y: topY,
    maxWidth: leftColW,
    fontSize: 12,
    lineHeightMm: 5.5,
    align: "center",
    pageBottomY: bottomY,
    pageTopY: topY,
  });
  leftY = renderRunsParagraph({
    doc,
    runs: [{ text: `ĐẠI ĐỘI ${companyUpper}`, bold: true, italic: false, underline: true }],
    x: leftMargin,
    y: leftY,
    maxWidth: leftColW,
    fontSize: 12,
    lineHeightMm: 5.5,
    align: "center",
    pageBottomY: bottomY,
    pageTopY: topY,
  });

  let rightY = renderRunsParagraph({
    doc,
    runs: [
      {
        text: "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM",
        bold: true,
        italic: false,
        underline: false,
      },
    ],
    x: rightColX,
    y: topY,
    maxWidth: rightColW,
    fontSize: 12,
    lineHeightMm: 5.5,
    align: "center",
    pageBottomY: bottomY,
    pageTopY: topY,
  });
  rightY = renderRunsParagraph({
    doc,
    runs: [{ text: "Độc lập – Tự do – Hạnh phúc", bold: true, italic: false, underline: true }],
    x: rightColX,
    y: rightY,
    maxWidth: rightColW,
    fontSize: 13,
    lineHeightMm: 5.5,
    align: "center",
    pageBottomY: bottomY,
    pageTopY: topY,
  });

  let y = Math.max(leftY, rightY) + 4;

  // 2. Right-aligned italic date
  y = renderRunsParagraph({
    doc,
    runs: [
      {
        text: `${provinceLabel}, ${formatVietnameseDateLong(week.headerDateISO)}`,
        bold: false,
        italic: true,
        underline: false,
      },
    ],
    x: leftMargin,
    y,
    maxWidth: contentWidth,
    fontSize: 13,
    lineHeightMm: 6,
    align: "right",
    pageBottomY: bottomY,
    pageTopY: topY,
  });

  y += 3;

  // 3. Title block
  y = renderRunsParagraph({
    doc,
    runs: [{ text: "NỘI DUNG", bold: true, italic: false, underline: false }],
    x: leftMargin,
    y,
    maxWidth: contentWidth,
    fontSize: 14,
    lineHeightMm: 6,
    align: "center",
    pageBottomY: bottomY,
    pageTopY: topY,
  });
  y = renderRunsParagraph({
    doc,
    runs: [
      {
        text: "Thực hiện “Mỗi tuần một điều luật”",
        bold: true,
        italic: false,
        underline: false,
      },
    ],
    x: leftMargin,
    y,
    maxWidth: contentWidth,
    fontSize: 14,
    lineHeightMm: 6,
    align: "center",
    pageBottomY: bottomY,
    pageTopY: topY,
  });
  y = renderRunsParagraph({
    doc,
    runs: [
      {
        text: `(Tuần ${week.weekNumber} tháng ${guidance.month})`,
        bold: true,
        italic: false,
        underline: false,
      },
    ],
    x: leftMargin,
    y,
    maxWidth: contentWidth,
    fontSize: 13.5,
    lineHeightMm: 6,
    align: "center",
    pageBottomY: bottomY,
    pageTopY: topY,
  });

  y += 3;

  // 4. Legal bases
  const bases = [
    formatBasis("Căn cứ vào", guidance.congVanRef),
    formatBasis("Căn cứ", guidance.keHoachSuDoanRef),
    formatBasis("Căn cứ vào", guidance.huongDanTrungDoanRef),
  ].filter(Boolean);

  for (const basis of bases) {
    y = renderRunsParagraph({
      doc,
      runs: [{ text: basis, bold: false, italic: true, underline: false }],
      x: leftMargin,
      y,
      maxWidth: contentWidth,
      fontSize: 13,
      lineHeightMm: 5.8,
      firstLineIndentMm: 10,
      align: "justify",
      pageBottomY: bottomY,
      pageTopY: topY,
    });
    y += 1;
  }

  // 5. Opening line
  y = renderRunsParagraph({
    doc,
    runs: [
      {
        text: `Đại đội ${companyLabel}, tổ chức thực hiện tốt nội dung “Mỗi tuần một điều luật” tuần ${week.weekNumber} tháng ${guidance.month} năm ${guidance.year}. Tập trung phổ biến giáo dục: ${week.legalDocumentTitle}`,
        bold: false,
        italic: false,
        underline: false,
      },
    ],
    x: leftMargin,
    y: y + 1,
    maxWidth: contentWidth,
    fontSize: 13,
    lineHeightMm: 5.8,
    firstLineIndentMm: 10,
    align: "justify",
    pageBottomY: bottomY,
    pageTopY: topY,
  });

  // 6. Week time range
  y = renderRunsParagraph({
    doc,
    runs: [
      { text: "* Thời gian: ", bold: true, italic: false, underline: false },
      {
        text: `Từ ${formatSlashDate(week.startDateISO)} - ${formatSlashDate(week.endDateISO)}.`,
        bold: false,
        italic: false,
        underline: false,
      },
    ],
    x: leftMargin,
    y: y + 1,
    maxWidth: contentWidth,
    fontSize: 13,
    lineHeightMm: 5.8,
    firstLineIndentMm: 10,
    align: "left",
    pageBottomY: bottomY,
    pageTopY: topY,
  });

  // 7. Content heading + article title
  y = renderRunsParagraph({
    doc,
    runs: [{ text: "* Nội dung:", bold: true, italic: false, underline: false }],
    x: leftMargin,
    y: y + 0.5,
    maxWidth: contentWidth,
    fontSize: 13,
    lineHeightMm: 5.8,
    firstLineIndentMm: 10,
    align: "left",
    pageBottomY: bottomY,
    pageTopY: topY,
  });

  y = renderRunsParagraph({
    doc,
    runs: [{ text: week.articleTitle, bold: true, italic: false, underline: false }],
    x: leftMargin,
    y: y + 0.5,
    maxWidth: contentWidth,
    fontSize: 13,
    lineHeightMm: 5.8,
    firstLineIndentMm: 10,
    align: "justify",
    pageBottomY: bottomY,
    pageTopY: topY,
  });

  // 8. Article clauses
  const bodyLines = week.articleBody
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  for (const line of bodyLines) {
    const isSub = /^[a-zđ]\)/i.test(line);
    y = renderRunsParagraph({
      doc,
      runs: [{ text: line, bold: false, italic: false, underline: false }],
      x: leftMargin,
      y,
      maxWidth: contentWidth,
      fontSize: 13,
      lineHeightMm: 5.8,
      firstLineIndentMm: isSub ? 14 : 10,
      align: "justify",
      pageBottomY: bottomY,
      pageTopY: topY,
    });
    y += 0.5;
  }

  // 9. Method, execution time, participants
  y = renderRunsParagraph({
    doc,
    runs: [
      { text: "* Hình thức: ", bold: true, italic: false, underline: false },
      { text: week.method || profile.defaultMethod, bold: false, italic: false, underline: false },
    ],
    x: leftMargin,
    y: y + 1.5,
    maxWidth: contentWidth,
    fontSize: 13,
    lineHeightMm: 5.8,
    firstLineIndentMm: 10,
    align: "left",
    pageBottomY: bottomY,
    pageTopY: topY,
  });

  y = renderRunsParagraph({
    doc,
    runs: [
      { text: "* Thời gian: ", bold: true, italic: false, underline: false },
      {
        text: `${week.executionTime || profile.defaultTime} ${formatVietnameseDateLong(week.executionDateISO)}.`,
        bold: false,
        italic: false,
        underline: false,
      },
    ],
    x: leftMargin,
    y,
    maxWidth: contentWidth,
    fontSize: 13,
    lineHeightMm: 5.8,
    firstLineIndentMm: 10,
    align: "left",
    pageBottomY: bottomY,
    pageTopY: topY,
  });

  const participantsText = week.participantCount.trim()
    ? `${week.participantCount.trim()} đ/c`
    : "      đ/c";

  y = renderRunsParagraph({
    doc,
    runs: [
      { text: "* Quân số tham gia: ", bold: true, italic: false, underline: false },
      { text: participantsText, bold: false, italic: false, underline: false },
    ],
    x: leftMargin,
    y,
    maxWidth: contentWidth,
    fontSize: 13,
    lineHeightMm: 5.8,
    firstLineIndentMm: 10,
    align: "left",
    pageBottomY: bottomY,
    pageTopY: topY,
  });

  // 10. Signature block (keep together on page)
  if (y + 34 > bottomY) {
    doc.addPage();
    y = topY;
  } else {
    y += 5;
  }

  const sigX = leftMargin + contentWidth * 0.48;
  const sigW = contentWidth * 0.52;

  y = renderRunsParagraph({
    doc,
    runs: [{ text: "NGƯỜI TỔNG HỢP", bold: true, italic: false, underline: false }],
    x: sigX,
    y,
    maxWidth: sigW,
    fontSize: 13,
    lineHeightMm: 5.5,
    align: "center",
    pageBottomY: bottomY,
    pageTopY: topY,
  });
  y = renderRunsParagraph({
    doc,
    runs: [{ text: profile.compilerRole, bold: true, italic: false, underline: false }],
    x: sigX,
    y,
    maxWidth: sigW,
    fontSize: 13,
    lineHeightMm: 5.5,
    align: "center",
    pageBottomY: bottomY,
    pageTopY: topY,
  });

  y += 18;

  renderRunsParagraph({
    doc,
    runs: [{ text: profile.signerName || "...", bold: true, italic: false, underline: false }],
    x: sigX,
    y,
    maxWidth: sigW,
    fontSize: 13,
    lineHeightMm: 5.5,
    align: "center",
    pageBottomY: bottomY,
    pageTopY: topY,
  });
}

export async function exportMergedFourWeeksPdf(
  profile: UnitProfile,
  guidance: GuidanceDocument
): Promise<string> {
  const doc = await createVietnameseA4Pdf();
  guidance.weeks.forEach((week, idx) => {
    if (idx > 0) doc.addPage();
    drawWeekPageOnPdf(doc, profile, guidance, week);
  });

  const monthStr = String(guidance.month).padStart(2, "0");
  const filename = `MoiTuanMotDieuLuat_D${profile.battalion || "X"}_C${profile.company || "Y"}_T${monthStr}_${guidance.year}_4Tuan.pdf`;
  doc.save(filename);
  return filename;
}

export async function exportSingleWeekPdf(
  profile: UnitProfile,
  guidance: GuidanceDocument,
  week: WeeklyDirective
): Promise<string> {
  const doc = await createVietnameseA4Pdf();
  drawWeekPageOnPdf(doc, profile, guidance, week);

  const monthStr = String(guidance.month).padStart(2, "0");
  const filename = `MoiTuanMotDieuLuat_C${profile.company || "Y"}_Tuan${week.weekNumber}_T${monthStr}_${guidance.year}.pdf`;
  doc.save(filename);
  return filename;
}

function getDirectChildrenByTag(parent: Element, localName: string): Element[] {
  const result: Element[] = [];
  for (let i = 0; i < parent.children.length; i++) {
    const child = parent.children[i];
    if (child.localName === localName || child.nodeName.endsWith(`:${localName}`)) {
      result.push(child);
    }
  }
  return result;
}

function findFirstDescendantByTag(parent: Element, localName: string): Element | null {
  for (let i = 0; i < parent.children.length; i++) {
    const child = parent.children[i];
    if (child.localName === localName || child.nodeName.endsWith(`:${localName}`)) {
      return child;
    }
    const found = findFirstDescendantByTag(child, localName);
    if (found) return found;
  }
  return null;
}

interface ParsedParagraph {
  runs: StyledRun[];
  align: "left" | "center" | "right" | "justify";
  firstLineIndentMm: number;
  hasPageBreakBefore: boolean;
  hasPageBreakAfter: boolean;
}

function parseDocxParagraphElement(pEl: Element): ParsedParagraph {
  const pPr = getDirectChildrenByTag(pEl, "pPr")[0];
  let align: "left" | "center" | "right" | "justify" = "left";
  let firstLineIndentMm = 0;
  let hasPageBreakBefore = false;
  let hasPageBreakAfter = false;

  if (pPr) {
    const jc = getDirectChildrenByTag(pPr, "jc")[0];
    const jcVal = jc?.getAttribute("w:val") || jc?.getAttribute("val") || "";
    if (jcVal === "center") align = "center";
    else if (jcVal === "right" || jcVal === "end") align = "right";
    else if (jcVal === "both" || jcVal === "distribute") align = "justify";

    const ind = getDirectChildrenByTag(pPr, "ind")[0];
    const firstLineTwips = Number(
      ind?.getAttribute("w:firstLine") || ind?.getAttribute("firstLine") || "0"
    );
    if (firstLineTwips > 0) {
      firstLineIndentMm = Math.min(24, firstLineTwips / 56.7);
    }

    if (getDirectChildrenByTag(pPr, "pageBreakBefore").length > 0) {
      hasPageBreakBefore = true;
    }
  }

  const runs: StyledRun[] = [];
  const rEls = getDirectChildrenByTag(pEl, "r");

  for (const rEl of rEls) {
    const rPr = getDirectChildrenByTag(rEl, "rPr")[0];
    let bold = false;
    let italic = false;
    let underline = false;

    if (rPr) {
      const bEl = getDirectChildrenByTag(rPr, "b")[0];
      if (bEl && bEl.getAttribute("w:val") !== "0" && bEl.getAttribute("val") !== "false") {
        bold = true;
      }
      const iEl = getDirectChildrenByTag(rPr, "i")[0];
      if (iEl && iEl.getAttribute("w:val") !== "0" && iEl.getAttribute("val") !== "false") {
        italic = true;
      }
      const uEl = getDirectChildrenByTag(rPr, "u")[0];
      if (uEl && uEl.getAttribute("w:val") !== "none") {
        underline = true;
      }
    }

    for (let i = 0; i < rEl.children.length; i++) {
      const child = rEl.children[i];
      const tag = child.localName || child.nodeName.split(":").pop() || "";
      if (tag === "t") {
        runs.push({ text: child.textContent ?? "", bold, italic, underline });
      } else if (tag === "tab") {
        runs.push({ text: "    ", bold, italic, underline });
      } else if (tag === "br") {
        const brType = child.getAttribute("w:type") || child.getAttribute("type");
        if (brType === "page") {
          hasPageBreakAfter = true;
        } else {
          runs.push({ text: "\n", bold, italic, underline });
        }
      }
    }
  }

  return {
    runs,
    align,
    firstLineIndentMm,
    hasPageBreakBefore,
    hasPageBreakAfter,
  };
}

function tableHasVisibleBorders(tblEl: Element): boolean {
  const tblPr = getDirectChildrenByTag(tblEl, "tblPr")[0];
  if (!tblPr) return false;
  const borders = getDirectChildrenByTag(tblPr, "tblBorders")[0];
  if (!borders) return false;
  const sides = ["top", "bottom", "left", "right", "insideH", "insideV"];
  for (const side of sides) {
    const el = getDirectChildrenByTag(borders, side)[0];
    if (el) {
      const val = el.getAttribute("w:val") || el.getAttribute("val") || "";
      if (val && val !== "none" && val !== "nil") {
        return true;
      }
    }
  }
  return false;
}

export async function convertUploadedDocxToPdf(file: File): Promise<{
  filename: string;
  pageCount: number;
  sizeKb: number;
}> {
  const arrayBuffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(arrayBuffer);
  const docXmlFile = zip.file("word/document.xml");

  if (!docXmlFile) {
    throw new Error("Tệp Word (.docx) không hợp lệ hoặc thiếu nội dung văn bản.");
  }

  const xmlString = await docXmlFile.async("string");
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlString, "application/xml");
  const bodyEl = findFirstDescendantByTag(xmlDoc.documentElement, "body");

  if (!bodyEl) {
    throw new Error("Không đọc được nội dung bên trong tệp Word.");
  }

  const pdf = await createVietnameseA4Pdf();
  const leftMargin = 26;
  const rightMargin = 18;
  const topY = 20;
  const bottomY = 277;
  const contentWidth = 210 - leftMargin - rightMargin;
  let y = topY;

  for (let i = 0; i < bodyEl.children.length; i++) {
    const node = bodyEl.children[i];
    const tag = node.localName || node.nodeName.split(":").pop() || "";

    if (tag === "p") {
      const parsed = parseDocxParagraphElement(node);
      if (parsed.hasPageBreakBefore) {
        pdf.addPage();
        y = topY;
      }

      const fullText = parsed.runs.map((r) => r.text).join("");
      if (parsed.hasPageBreakAfter && !fullText.trim()) {
        pdf.addPage();
        y = topY;
        continue;
      }

      if (!fullText.trim()) {
        y += 4;
      } else {
        const subLines = fullText.split("\n");
        if (subLines.length > 1) {
          for (const line of subLines) {
            y = renderRunsParagraph({
              doc: pdf,
              runs: [
                {
                  text: line,
                  bold: parsed.runs[0]?.bold ?? false,
                  italic: parsed.runs[0]?.italic ?? false,
                  underline: parsed.runs[0]?.underline ?? false,
                },
              ],
              x: leftMargin,
              y,
              maxWidth: contentWidth,
              fontSize: 13,
              lineHeightMm: 5.8,
              firstLineIndentMm: parsed.firstLineIndentMm,
              align: parsed.align,
              pageBottomY: bottomY,
              pageTopY: topY,
            });
          }
        } else {
          y = renderRunsParagraph({
            doc: pdf,
            runs: parsed.runs,
            x: leftMargin,
            y,
            maxWidth: contentWidth,
            fontSize: 13,
            lineHeightMm: 5.8,
            firstLineIndentMm: parsed.firstLineIndentMm,
            align: parsed.align,
            pageBottomY: bottomY,
            pageTopY: topY,
          });
        }
        y += 0.8;
      }

      if (parsed.hasPageBreakAfter) {
        pdf.addPage();
        y = topY;
      }
    } else if (tag === "tbl") {
      const drawBorders = tableHasVisibleBorders(node);
      const gridEl = getDirectChildrenByTag(node, "tblGrid")[0];
      const gridCols = gridEl ? getDirectChildrenByTag(gridEl, "gridCol") : [];
      const colWidthsRaw = gridCols.map((c) =>
        Number(c.getAttribute("w:w") || c.getAttribute("w") || "1")
      );
      const trEls = getDirectChildrenByTag(node, "tr");

      for (const trEl of trEls) {
        const tcEls = getDirectChildrenByTag(trEl, "tc");
        if (tcEls.length === 0) continue;

        let colWidthsMm: number[] = [];
        if (colWidthsRaw.length === tcEls.length) {
          const sum = colWidthsRaw.reduce((a, b) => a + b, 0) || 1;
          colWidthsMm = colWidthsRaw.map((w) => (w / sum) * contentWidth);
        } else {
          const cellWidthsTwips = tcEls.map((tc) => {
            const tcPr = getDirectChildrenByTag(tc, "tcPr")[0];
            const tcW = tcPr ? getDirectChildrenByTag(tcPr, "tcW")[0] : null;
            return Number(tcW?.getAttribute("w:w") || tcW?.getAttribute("w") || "1");
          });
          const sum = cellWidthsTwips.reduce((a, b) => a + b, 0) || tcEls.length;
          colWidthsMm = cellWidthsTwips.map((w) => (w / sum) * contentWidth);
        }

        // Measure max height across cells by dry-running or rendering after page check
        if (y + 18 > bottomY) {
          pdf.addPage();
          y = topY;
        }

        const rowStartY = y;
        let maxCellEndY = rowStartY;
        let curX = leftMargin;

        tcEls.forEach((tcEl, cIdx) => {
          const cellW = colWidthsMm[cIdx] ?? contentWidth / tcEls.length;
          const pad = drawBorders ? 2 : 0.5;
          let cellY = rowStartY + (drawBorders ? 4 : 0);
          const pEls = getDirectChildrenByTag(tcEl, "p");

          for (const pEl of pEls) {
            const parsed = parseDocxParagraphElement(pEl);
            const txt = parsed.runs.map((r) => r.text).join("");
            if (!txt.trim()) {
              cellY += 5.5;
            } else {
              cellY = renderRunsParagraph({
                doc: pdf,
                runs: parsed.runs,
                x: curX + pad,
                y: cellY,
                maxWidth: Math.max(10, cellW - pad * 2),
                fontSize: 12.5,
                lineHeightMm: 5.5,
                firstLineIndentMm: parsed.firstLineIndentMm,
                align: parsed.align,
                pageBottomY: bottomY,
                pageTopY: topY,
              });
            }
          }

          if (cellY > maxCellEndY) maxCellEndY = cellY;
          curX += cellW;
        });

        if (drawBorders) {
          const rowH = Math.max(8, maxCellEndY - rowStartY + 1);
          let bx = leftMargin;
          pdf.setDrawColor(160, 165, 160);
          pdf.setLineWidth(0.25);
          for (const cw of colWidthsMm) {
            pdf.rect(bx, rowStartY - 1, cw, rowH);
            bx += cw;
          }
          y = rowStartY + rowH;
        } else {
          y = maxCellEndY + 2;
        }
      }
    }
  }

  const baseName = file.name.replace(/\.docx$/i, "");
  const outFilename = `${baseName}.pdf`;
  const pdfArrayBuf = pdf.output("arraybuffer");
  const sizeKb = Math.max(1, Math.round(pdfArrayBuf.byteLength / 1024));
  pdf.save(outFilename);

  return {
    filename: outFilename,
    pageCount: pdf.getNumberOfPages(),
    sizeKb,
  };
}
