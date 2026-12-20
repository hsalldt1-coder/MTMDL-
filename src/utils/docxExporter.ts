import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  PageBreak,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  UnderlineType,
  WidthType,
  convertMillimetersToTwip,
} from "docx";
import type { GuidanceDocument, UnitProfile, WeeklyDirective } from "../types/directive";
import { formatSlashDate, formatVietnameseDateLong } from "./dateFormula";

const FONT_NAME = "Times New Roman";
const BODY_SIZE = 27; // 13.5pt in half-points
const HEADER_SIZE = 25; // 12.5pt
const TITLE_SIZE = 28; // 14pt

const NO_BORDER = {
  style: BorderStyle.NONE,
  size: 0,
  color: "FFFFFF",
};

const NO_CELL_BORDERS = {
  top: NO_BORDER,
  bottom: NO_BORDER,
  left: NO_BORDER,
  right: NO_BORDER,
};

function formatRefPrefix(prefix: string, refText: string): string {
  const trimmed = refText.trim();
  if (!trimmed) return "";
  if (/^căn\s*cứ/i.test(trimmed)) {
    return trimmed;
  }
  return `${prefix} ${trimmed}`;
}

function buildWeekChildren(
  profile: UnitProfile,
  guidance: GuidanceDocument,
  week: WeeklyDirective
): Array<Paragraph | Table> {
  const battalionUpper = (profile.battalion || "...").trim().toUpperCase();
  const companyUpper = (profile.company || "...").trim().toUpperCase();
  const companyLabel = (profile.company || "...").trim();
  const provinceLabel = (profile.province || "...").trim();

  const headerTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: NO_BORDER,
      bottom: NO_BORDER,
      left: NO_BORDER,
      right: NO_BORDER,
      insideHorizontal: NO_BORDER,
      insideVertical: NO_BORDER,
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 38, type: WidthType.PERCENTAGE },
            borders: NO_CELL_BORDERS,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 40, line: 276 },
                children: [
                  new TextRun({
                    text: `TIỂU ĐOÀN ${battalionUpper}`,
                    font: FONT_NAME,
                    size: HEADER_SIZE,
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 40, line: 276 },
                children: [
                  new TextRun({
                    text: `ĐẠI ĐỘI ${companyUpper}`,
                    font: FONT_NAME,
                    size: HEADER_SIZE,
                    bold: true,
                    underline: { type: UnderlineType.SINGLE },
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 62, type: WidthType.PERCENTAGE },
            borders: NO_CELL_BORDERS,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 40, line: 276 },
                children: [
                  new TextRun({
                    text: "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM",
                    font: FONT_NAME,
                    size: HEADER_SIZE,
                    bold: true,
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 40, line: 276 },
                children: [
                  new TextRun({
                    text: "Độc lập – Tự do – Hạnh phúc",
                    font: FONT_NAME,
                    size: BODY_SIZE,
                    bold: true,
                    underline: { type: UnderlineType.SINGLE },
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const dateParagraph = new Paragraph({
    alignment: AlignmentType.RIGHT,
    spacing: { before: 120, after: 180, line: 276 },
    children: [
      new TextRun({
        text: `${provinceLabel}, ${formatVietnameseDateLong(week.headerDateISO)}`,
        font: FONT_NAME,
        size: BODY_SIZE,
        italics: true,
      }),
    ],
  });

  const title1 = new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 60, after: 40, line: 276 },
    children: [
      new TextRun({
        text: "NỘI DUNG",
        font: FONT_NAME,
        size: TITLE_SIZE,
        bold: true,
      }),
    ],
  });

  const title2 = new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 0, after: 40, line: 276 },
    children: [
      new TextRun({
        text: "Thực hiện “Mỗi tuần một điều luật”",
        font: FONT_NAME,
        size: TITLE_SIZE,
        bold: true,
      }),
    ],
  });

  const title3 = new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 0, after: 180, line: 276 },
    children: [
      new TextRun({
        text: `(Tuần ${week.weekNumber} tháng ${guidance.month})`,
        font: FONT_NAME,
        size: BODY_SIZE,
        bold: true,
      }),
    ],
  });

  const basisLines = [
    formatRefPrefix("Căn cứ vào", guidance.congVanRef),
    formatRefPrefix("Căn cứ", guidance.keHoachSuDoanRef),
    formatRefPrefix("Căn cứ vào", guidance.huongDanTrungDoanRef),
  ].filter(Boolean);

  const basisParagraphs = basisLines.map(
    (line) =>
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        indent: { firstLine: convertMillimetersToTwip(10) },
        spacing: { before: 0, after: 60, line: 288 },
        children: [
          new TextRun({
            text: line,
            font: FONT_NAME,
            size: BODY_SIZE,
            italics: true,
          }),
        ],
      })
  );

  const introParagraph = new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    indent: { firstLine: convertMillimetersToTwip(10) },
    spacing: { before: 60, after: 80, line: 288 },
    children: [
      new TextRun({
        text: `Đại đội ${companyLabel}, tổ chức thực hiện tốt nội dung “Mỗi tuần một điều luật” tuần ${week.weekNumber} tháng ${guidance.month} năm ${guidance.year}. Tập trung phổ biến giáo dục: ${week.legalDocumentTitle}`,
        font: FONT_NAME,
        size: BODY_SIZE,
      }),
    ],
  });

  const weekTimeParagraph = new Paragraph({
    alignment: AlignmentType.LEFT,
    indent: { firstLine: convertMillimetersToTwip(10) },
    spacing: { before: 40, after: 60, line: 288 },
    children: [
      new TextRun({
        text: "* Thời gian: ",
        font: FONT_NAME,
        size: BODY_SIZE,
        bold: true,
      }),
      new TextRun({
        text: `Từ ${formatSlashDate(week.startDateISO)} - ${formatSlashDate(week.endDateISO)}.`,
        font: FONT_NAME,
        size: BODY_SIZE,
      }),
    ],
  });

  const contentLabelParagraph = new Paragraph({
    alignment: AlignmentType.LEFT,
    indent: { firstLine: convertMillimetersToTwip(10) },
    spacing: { before: 20, after: 60, line: 288 },
    children: [
      new TextRun({
        text: "* Nội dung:",
        font: FONT_NAME,
        size: BODY_SIZE,
        bold: true,
      }),
    ],
  });

  const articleHeadingParagraph = new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    indent: { firstLine: convertMillimetersToTwip(10) },
    spacing: { before: 20, after: 60, line: 288 },
    children: [
      new TextRun({
        text: week.articleTitle,
        font: FONT_NAME,
        size: BODY_SIZE,
        bold: true,
      }),
    ],
  });

  const bodyLines = week.articleBody
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const articleBodyParagraphs = bodyLines.map((line) => {
    const isSubPoint = /^[a-zđ]\)/i.test(line);
    return new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      indent: {
        firstLine: convertMillimetersToTwip(isSubPoint ? 14 : 10),
      },
      spacing: { before: 0, after: 60, line: 288 },
      children: [
        new TextRun({
          text: line,
          font: FONT_NAME,
          size: BODY_SIZE,
        }),
      ],
    });
  });

  const methodParagraph = new Paragraph({
    alignment: AlignmentType.LEFT,
    indent: { firstLine: convertMillimetersToTwip(10) },
    spacing: { before: 60, after: 40, line: 288 },
    children: [
      new TextRun({
        text: "* Hình thức: ",
        font: FONT_NAME,
        size: BODY_SIZE,
        bold: true,
      }),
      new TextRun({
        text: week.method || profile.defaultMethod,
        font: FONT_NAME,
        size: BODY_SIZE,
      }),
    ],
  });

  const executionTimeParagraph = new Paragraph({
    alignment: AlignmentType.LEFT,
    indent: { firstLine: convertMillimetersToTwip(10) },
    spacing: { before: 0, after: 40, line: 288 },
    children: [
      new TextRun({
        text: "* Thời gian: ",
        font: FONT_NAME,
        size: BODY_SIZE,
        bold: true,
      }),
      new TextRun({
        text: `${week.executionTime || profile.defaultTime} ${formatVietnameseDateLong(week.executionDateISO)}.`,
        font: FONT_NAME,
        size: BODY_SIZE,
      }),
    ],
  });

  const participantsText = week.participantCount.trim()
    ? `${week.participantCount.trim()} đ/c`
    : "      đ/c";

  const participantsParagraph = new Paragraph({
    alignment: AlignmentType.LEFT,
    indent: { firstLine: convertMillimetersToTwip(10) },
    spacing: { before: 0, after: 200, line: 288 },
    children: [
      new TextRun({
        text: "* Quân số tham gia: ",
        font: FONT_NAME,
        size: BODY_SIZE,
        bold: true,
      }),
      new TextRun({
        text: participantsText,
        font: FONT_NAME,
        size: BODY_SIZE,
      }),
    ],
  });

  const signatureTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: NO_BORDER,
      bottom: NO_BORDER,
      left: NO_BORDER,
      right: NO_BORDER,
      insideHorizontal: NO_BORDER,
      insideVertical: NO_BORDER,
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 48, type: WidthType.PERCENTAGE },
            borders: NO_CELL_BORDERS,
            children: [new Paragraph({ text: "" })],
          }),
          new TableCell({
            width: { size: 52, type: WidthType.PERCENTAGE },
            borders: NO_CELL_BORDERS,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 30, line: 276 },
                children: [
                  new TextRun({
                    text: "NGƯỜI TỔNG HỢP",
                    font: FONT_NAME,
                    size: BODY_SIZE,
                    bold: true,
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 720, line: 276 },
                children: [
                  new TextRun({
                    text: profile.compilerRole,
                    font: FONT_NAME,
                    size: BODY_SIZE,
                    bold: true,
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 240, after: 0, line: 276 },
                children: [
                  new TextRun({
                    text: profile.signerName || "...",
                    font: FONT_NAME,
                    size: BODY_SIZE,
                    bold: true,
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  return [
    headerTable,
    dateParagraph,
    title1,
    title2,
    title3,
    ...basisParagraphs,
    introParagraph,
    weekTimeParagraph,
    contentLabelParagraph,
    articleHeadingParagraph,
    ...articleBodyParagraphs,
    methodParagraph,
    executionTimeParagraph,
    participantsParagraph,
    signatureTable,
  ];
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportMergedFourWeeksDocx(
  profile: UnitProfile,
  guidance: GuidanceDocument
): Promise<string> {
  const allChildren: Array<Paragraph | Table> = [];

  guidance.weeks.forEach((week, index) => {
    if (index > 0) {
      allChildren.push(
        new Paragraph({
          children: [new PageBreak()],
        })
      );
    }
    allChildren.push(...buildWeekChildren(profile, guidance, week));
  });

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: convertMillimetersToTwip(210),
              height: convertMillimetersToTwip(297),
            },
            margin: {
              top: convertMillimetersToTwip(20),
              bottom: convertMillimetersToTwip(20),
              left: convertMillimetersToTwip(28),
              right: convertMillimetersToTwip(18),
            },
          },
        },
        children: allChildren,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const monthStr = String(guidance.month).padStart(2, "0");
  const filename = `MoiTuanMotDieuLuat_D${profile.battalion || "X"}_C${profile.company || "Y"}_T${monthStr}_${guidance.year}_4Tuan.docx`;
  triggerBlobDownload(blob, filename);
  return filename;
}

export async function exportSingleWeekDocx(
  profile: UnitProfile,
  guidance: GuidanceDocument,
  week: WeeklyDirective
): Promise<string> {
  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: convertMillimetersToTwip(210),
              height: convertMillimetersToTwip(297),
            },
            margin: {
              top: convertMillimetersToTwip(20),
              bottom: convertMillimetersToTwip(20),
              left: convertMillimetersToTwip(28),
              right: convertMillimetersToTwip(18),
            },
          },
        },
        children: buildWeekChildren(profile, guidance, week),
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const monthStr = String(guidance.month).padStart(2, "0");
  const filename = `MoiTuanMotDieuLuat_C${profile.company || "Y"}_Tuan${week.weekNumber}_T${monthStr}_${guidance.year}.docx`;
  triggerBlobDownload(blob, filename);
  return filename;
}
