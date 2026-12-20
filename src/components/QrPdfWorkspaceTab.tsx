import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileDown,
  FileText,
  FileUp,
  Link2,
  Loader2,
  Printer,
  QrCode,
  WifiOff,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { DragEvent } from "react";
import type { GuidanceDocument, UnitProfile, WeeklyDirective } from "../types/directive";
import { formatSlashDate } from "../utils/dateFormula";
import {
  convertUploadedDocxToPdf,
  exportMergedFourWeeksPdf,
  exportSingleWeekPdf,
} from "../utils/pdfExporter";
import {
  type GeneratedQrCard,
  type QrContentMode,
  generateAllWeeksQrCards,
  generatePrintableA4QrSheet,
} from "../utils/qrHelper";

interface QrPdfWorkspaceTabProps {
  profile: UnitProfile;
  guidance: GuidanceDocument;
  qrMode: QrContentMode;
  onQrModeChange: (mode: QrContentMode) => void;
  onPreviewQrReader: (week: WeeklyDirective) => void;
  onNotify: (msg: string) => void;
}

interface ConvertedPdfResult {
  sourceName: string;
  outputFilename: string;
  pageCount: number;
  sizeKb: number;
}

function triggerDownload(dataUrl: string, filename: string) {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function QrPdfWorkspaceTab({
  profile,
  guidance,
  qrMode,
  onQrModeChange,
  onPreviewQrReader,
  onNotify,
}: QrPdfWorkspaceTabProps) {
  const docxInputRef = useRef<HTMLInputElement | null>(null);
  const [isDraggingDocx, setIsDraggingDocx] = useState(false);
  const [isConvertingDocx, setIsConvertingDocx] = useState(false);
  const [docxConvertError, setDocxConvertError] = useState<string | null>(null);
  const [convertedResult, setConvertedResult] = useState<ConvertedPdfResult | null>(null);

  const [exportingPdfTarget, setExportingPdfTarget] = useState<string | null>(null);

  const [cards, setCards] = useState<GeneratedQrCard[]>([]);
  const [isGeneratingQr, setIsGeneratingQr] = useState(false);
  const [isGeneratingSheet, setIsGeneratingSheet] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setIsGeneratingQr(true);

    generateAllWeeksQrCards(profile, guidance, qrMode)
      .then((nextCards) => {
        if (!cancelled) setCards(nextCards);
      })
      .finally(() => {
        if (!cancelled) setIsGeneratingQr(false);
      });

    return () => {
      cancelled = true;
    };
  }, [profile, guidance, qrMode]);

  const handleExportMergedPdf = async () => {
    setExportingPdfTarget("merged");
    try {
      const filename = await exportMergedFourWeeksPdf(profile, guidance);
      onNotify(`Đã xuất PDF gộp 4 tuần: ${filename}`);
    } finally {
      setExportingPdfTarget(null);
    }
  };

  const handleExportSinglePdf = async (week: WeeklyDirective) => {
    const key = `week-${week.weekNumber}`;
    setExportingPdfTarget(key);
    try {
      const filename = await exportSingleWeekPdf(profile, guidance, week);
      onNotify(`Đã xuất PDF Tuần ${week.weekNumber}: ${filename}`);
    } finally {
      setExportingPdfTarget(null);
    }
  };

  const handleDocxFile = async (file: File) => {
    if (!/\.docx$/i.test(file.name)) {
      setDocxConvertError("Vui lòng chọn đúng tệp định dạng Word (.docx).");
      return;
    }

    setDocxConvertError(null);
    setIsConvertingDocx(true);
    try {
      const result = await convertUploadedDocxToPdf(file);
      setConvertedResult({
        sourceName: file.name,
        outputFilename: result.filename,
        pageCount: result.pageCount,
        sizeKb: result.sizeKb,
      });
      onNotify(`Đã chuyển đổi xong sang PDF: ${result.filename}`);
    } catch (err) {
      setDocxConvertError(
        err instanceof Error ? err.message : "Không thể chuyển đổi tệp Word sang PDF."
      );
    } finally {
      setIsConvertingDocx(false);
    }
  };

  const handleDropDocx = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingDocx(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleDocxFile(file);
    }
  };

  const handleDownloadCard = (card: GeneratedQrCard) => {
    const partSuffix = card.totalParts > 1 ? `_Phan${card.partIndex}` : "";
    const monthStr = String(guidance.month).padStart(2, "0");
    const filename = `QR_C${profile.company || "Y"}_Tuan${card.week.weekNumber}${partSuffix}_T${monthStr}_${guidance.year}.png`;
    triggerDownload(card.dataUrl, filename);
  };

  const handleDownloadA4Sheet = async () => {
    if (cards.length === 0) return;
    setIsGeneratingSheet(true);
    try {
      const sheetDataUrl = await generatePrintableA4QrSheet(profile, guidance, cards, qrMode);
      const monthStr = String(guidance.month).padStart(2, "0");
      triggerDownload(
        sheetDataUrl,
        `BangQR_A4_C${profile.company || "Y"}_T${monthStr}_${guidance.year}.png`
      );
      onNotify("Đã tải xuống tờ A4 tổng hợp mã QR.");
    } finally {
      setIsGeneratingSheet(false);
    }
  };

  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-7">
      {/* Context Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#153322]/12">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-bold text-[#132E1F] tracking-tight text-balance">
            Chuyển đổi Word → PDF &amp; Tạo mã QR (ME-QR.com)
          </h1>
          <p className="text-xs sm:text-sm text-[#4A5B51]">
            Xuất file PDF biên bản thuần để tải lên ME-QR.com tạo mã QR văn bản, hoặc tải bộ mã QR có sẵn cho 4 tuần. File Word (.docx) giữ nguyên bản chuẩn, không nhúng QR.
          </p>
        </div>
        <div className="text-xs text-[#4A5B51] tabular-nums whitespace-nowrap">
          <span>Tháng {guidance.month}/{guidance.year}</span>
          <span aria-hidden="true"> · </span>
          <strong className="text-[#132E1F]">
            Tiểu đoàn {profile.battalion || "..."} · Đại đội {profile.company || "..."}
          </strong>
        </div>
      </div>

      {/* Main 2-column 45% / 55% grid */}
      <div className="grid grid-cols-1 lg:grid-cols-[45fr_55fr] gap-6 xl:gap-8 items-start">
        {/* Left Column (45%): PDF Exports & Word->PDF Converter */}
        <div className="space-y-6">
          {/* Card 1: Direct PDF export from current 4-week guidance */}
          <section
            aria-labelledby="export-pdf-heading"
            className="military-glass-card rounded-2xl p-6 shadow-xl space-y-5"
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#153322]/10">
              <div>
                <h2 id="export-pdf-heading" className="text-sm sm:text-base font-bold text-[#132E1F]">
                  01. Xuất PDF từ biên bản đang soạn
                </h2>
                <p className="text-xs text-[#4A5B51] mt-0.5">
                  Xuất trực tiếp file PDF phông chữ chuẩn tiếng Việt để tải lên ME-QR.com hoặc in ấn
                </p>
              </div>
              <FileText className="w-5 h-5 text-[#C89216] shrink-0" />
            </div>

            <button
              type="button"
              disabled={exportingPdfTarget !== null}
              onClick={() => void handleExportMergedPdf()}
              className="btn-military-gradient w-full inline-flex items-center justify-center gap-2 h-11 px-5 text-sm font-semibold disabled:opacity-60 rounded-xl cursor-pointer"
            >
              {exportingPdfTarget === "merged" ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#F6D776]" />
              ) : (
                <FileDown className="w-4 h-4 text-[#F6D776]" />
              )}
              <span>Tải PDF gộp cả 4 tuần (.pdf)</span>
            </button>

            <div className="pt-4 border-t border-[#153322]/10">
              <p className="text-xs font-semibold text-[#23372B] mb-2.5">
                Hoặc xuất PDF riêng từng tuần (nếu tạo 4 mã QR tách rời trên ME-QR):
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {guidance.weeks.map((week) => {
                  const key = `week-${week.weekNumber}`;
                  const busy = exportingPdfTarget === key;
                  return (
                    <button
                      key={week.weekNumber}
                      type="button"
                      disabled={exportingPdfTarget !== null}
                      onClick={() => void handleExportSinglePdf(week)}
                      className="btn-glass-secondary flex items-center justify-between gap-2 px-3.5 py-2.5 text-left rounded-xl disabled:opacity-60 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#132E1F] tabular-nums">
                          PDF Tuần {week.weekNumber}
                        </p>
                        <p className="text-[11px] text-[#4A5B51] truncate tabular-nums">
                          {formatSlashDate(week.startDateISO)} – {formatSlashDate(week.endDateISO)}
                        </p>
                      </div>
                      {busy ? (
                        <Loader2 className="w-4 h-4 animate-spin text-[#132E1F] shrink-0" />
                      ) : (
                        <Download className="w-4 h-4 text-[#B57F0C] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Card 2: Arbitrary .docx -> .pdf converter */}
          <section
            aria-labelledby="docx-to-pdf-heading"
            className="military-glass-card rounded-2xl p-6 shadow-xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#153322]/10">
              <div>
                <h2 id="docx-to-pdf-heading" className="text-sm sm:text-base font-bold text-[#132E1F]">
                  02. Chuyển đổi file Word (.docx) sang PDF
                </h2>
                <p className="text-xs text-[#4A5B51] mt-0.5">
                  Chọn file Word đã chỉnh sửa từ máy tính để đổi nhanh sang PDF trước khi đưa lên ME-QR.com
                </p>
              </div>
              <FileUp className="w-5 h-5 text-[#132E1F] shrink-0" />
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingDocx(true);
              }}
              onDragLeave={() => setIsDraggingDocx(false)}
              onDrop={handleDropDocx}
              onClick={() => docxInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  docxInputRef.current?.click();
                }
              }}
              className={`cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition-all duration-200 ${
                isDraggingDocx
                  ? "border-[#C89216] bg-[#FAF4E1]/75 shadow-inner"
                  : "border-[#153322]/22 bg-white/60 hover:border-[#C89216]/80 hover:bg-white/90"
              }`}
            >
              <input
                ref={docxInputRef}
                type="file"
                accept=".docx"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    void handleDocxFile(file);
                    e.target.value = "";
                  }
                }}
              />
              {isConvertingDocx ? (
                <div className="py-2 space-y-2">
                  <Loader2 className="w-6 h-6 mx-auto animate-spin text-[#132E1F]" />
                  <p className="text-xs font-semibold text-[#132E1F]">
                    Đang chuyển đổi tệp Word sang PDF...
                  </p>
                </div>
              ) : (
                <>
                  <span className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-[#153322]/8 text-[#132E1F] mb-2.5 border border-[#153322]/10">
                    <FileUp className="w-5 h-5" />
                  </span>
                  <p className="text-sm font-semibold text-[#132E1F]">
                    Bấm để chọn hoặc kéo thả file Word (.docx)
                  </p>
                  <p className="text-xs text-[#4A5B51] mt-1">
                    Xử lý trực tiếp trên trình duyệt · Tự động tải file PDF về máy
                  </p>
                </>
              )}
            </div>

            {docxConvertError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2]/90 text-xs text-[#991B1B]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{docxConvertError}</span>
              </div>
            )}

            {convertedResult && (
              <div className="p-3.5 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4]/90 flex items-start gap-2.5 text-xs text-[#14532D]">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#15803D]" />
                <div className="min-w-0">
                  <p className="font-semibold truncate">
                    Đã tải xong: {convertedResult.outputFilename}
                  </p>
                  <p className="text-[11px] text-[#166534] mt-0.5 tabular-nums">
                    Nguồn: {convertedResult.sourceName} · {convertedResult.pageCount} trang A4 ·{" "}
                    {convertedResult.sizeKb} KB
                  </p>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right Column (55%): ME-QR Portal & Instant Built-in QR Generator */}
        <div className="space-y-6">
          {/* ME-QR.com Launch Card with Gold Spotlight Glass */}
          <section
            aria-labelledby="meqr-portal-heading"
            className="military-spotlight-card rounded-2xl p-6 shadow-xl space-y-5"
          >
            <div className="space-y-1.5 pb-4 border-b border-[#153322]/10">
              <p className="text-xs font-semibold text-[#9A6A04]">
                Cổng tạo mã QR trực tuyến
              </p>
              <h2 id="meqr-portal-heading" className="text-base sm:text-lg font-bold text-[#132E1F]">
                Tạo và tải ảnh mã QR từ file PDF trên ME-QR.com
              </h2>
              <p className="text-xs sm:text-sm text-[#4A5B51] leading-relaxed">
                Trang me-qr.com áp dụng chính sách bảo mật chặn nhúng khung (iframe), vì vậy hệ thống mở trang chính thức của ME-QR trong tab trình duyệt mới để thao tác tải PDF và nhận ảnh QR đầy đủ tính năng.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5 sm:divide-x sm:divide-[#153322]/10 text-xs">
              <div className="sm:pr-4">
                <p className="font-bold text-[#132E1F] tabular-nums">Bước 1 · Chuẩn bị PDF</p>
                <p className="text-[#4A5B51] mt-1 leading-relaxed">
                  Xuất PDF biên bản hoặc chuyển file Word sang PDF ở cột bên trái.
                </p>
              </div>
              <div className="sm:px-4">
                <p className="font-bold text-[#132E1F] tabular-nums">Bước 2 · Tải lên ME-QR</p>
                <p className="text-[#4A5B51] mt-1 leading-relaxed">
                  Bấm nút bên dưới để mở trang tạo QR cho file PDF trên ME-QR.com.
                </p>
              </div>
              <div className="sm:pl-4">
                <p className="font-bold text-[#132E1F] tabular-nums">Bước 3 · Tải ảnh QR</p>
                <p className="text-[#4A5B51] mt-1 leading-relaxed">
                  Đặt tên tuần, tạo mã và tải ảnh PNG/SVG về in bảng tin đơn vị.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="https://me-qr.com/qr-code-generator/pdf"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-gold-shimmer inline-flex items-center justify-center gap-2 h-11 px-5 text-sm font-bold rounded-xl whitespace-nowrap"
              >
                <QrCode className="w-4 h-4" />
                <span>Mở ME-QR.com (Tạo QR từ PDF)</span>
                <ExternalLink className="w-4 h-4" />
              </a>

              <a
                href="https://me-qr.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-glass-secondary inline-flex items-center justify-center gap-1.5 h-11 px-4 text-xs font-semibold rounded-xl whitespace-nowrap"
              >
                <span>Mở trang chủ me-qr.com</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </section>

          {/* Instant Built-in QR Generator (4 Weeks Ready) */}
          <section
            aria-labelledby="instant-qr-heading"
            className="military-glass-card rounded-2xl p-6 shadow-xl space-y-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#153322]/10">
              <div>
                <h2 id="instant-qr-heading" className="text-sm sm:text-base font-bold text-[#132E1F]">
                  03. Bộ mã QR tạo sẵn tức thì cho 4 tuần
                </h2>
                <p className="text-xs text-[#4A5B51] mt-0.5">
                  Tạo ngay mã QR tách rời không cần upload, tải từng ảnh PNG hoặc tờ A4 tổng hợp để in
                </p>
              </div>

              <button
                type="button"
                disabled={isGeneratingSheet || cards.length === 0}
                onClick={() => void handleDownloadA4Sheet()}
                className="btn-military-gradient inline-flex items-center gap-2 h-10 px-4 text-xs font-semibold disabled:opacity-60 rounded-xl whitespace-nowrap cursor-pointer"
              >
                {isGeneratingSheet ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F6D776]" />
                ) : (
                  <Printer className="w-3.5 h-3.5 text-[#F6D776]" />
                )}
                <span>Tải tờ A4 tổng hợp mã QR</span>
              </button>
            </div>

            {/* Mode Switch */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onQrModeChange("link")}
                className={`p-3.5 rounded-xl border text-left transition-all duration-150 cursor-pointer ${
                  qrMode === "link"
                    ? "bg-[#153322]/8 border-[#153322] text-[#132E1F] shadow-sm"
                    : "bg-white/65 border-[#153322]/12 text-[#4A5B51] hover:bg-white"
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold">
                  <Link2 className="w-4 h-4 shrink-0 text-[#B57F0C]" />
                  <span>Liên kết mở đọc &amp; tải Word (4 mã QR)</span>
                </div>
                <p className="text-[11px] mt-1 opacity-85">
                  Quét để mở trang đọc đầy đủ trên điện thoại và tải file Word / PDF của tuần đó.
                </p>
              </button>

              <button
                type="button"
                onClick={() => onQrModeChange("text")}
                className={`p-3.5 rounded-xl border text-left transition-all duration-150 cursor-pointer ${
                  qrMode === "text"
                    ? "bg-[#153322]/8 border-[#153322] text-[#132E1F] shadow-sm"
                    : "bg-white/65 border-[#153322]/12 text-[#4A5B51] hover:bg-white"
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold">
                  <WifiOff className="w-4 h-4 shrink-0 text-[#B57F0C]" />
                  <span>Văn bản thuần Offline (tự tách phần)</span>
                </div>
                <p className="text-[11px] mt-1 opacity-85">
                  Đọc trực tiếp nội dung điều luật không cần Internet; bài dài tự tách Phần 1/2, 2/2.
                </p>
              </button>
            </div>

            {isGeneratingQr ? (
              <div className="py-10 flex items-center justify-center gap-2 text-xs text-[#4A5B51]">
                <Loader2 className="w-4 h-4 animate-spin text-[#132E1F]" />
                <span>Đang dựng mã QR cho 4 tuần...</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {cards.map((card) => (
                  <div
                    key={card.id}
                    className="p-4 bg-white/75 border border-[#153322]/12 rounded-2xl shadow-sm flex flex-col justify-between gap-3 transition-all duration-200 hover:shadow-md hover:bg-white/95"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#132E1F] uppercase">
                          {card.label}
                        </p>
                        <p className="text-[11px] text-[#4A5B51] tabular-nums">
                          {formatSlashDate(card.week.startDateISO)} –{" "}
                          {formatSlashDate(card.week.endDateISO)}
                        </p>
                      </div>
                      {qrMode === "link" && (
                        <button
                          type="button"
                          onClick={() => onPreviewQrReader(card.week)}
                          className="btn-glass-secondary inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg whitespace-nowrap cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Xem trang đọc</span>
                        </button>
                      )}
                    </div>

                    <p className="text-xs font-medium text-[#15241B] line-clamp-2">
                      {card.week.articleTitle}
                    </p>

                    <div className="flex justify-center p-3 bg-white border border-[#153322]/10 rounded-xl shadow-xs">
                      <img
                        src={card.dataUrl}
                        alt={`Mã QR ${card.label}`}
                        className="w-40 h-40 object-contain"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDownloadCard(card)}
                      className="btn-glass-secondary w-full inline-flex items-center justify-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-xl cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#B57F0C]" />
                      <span>Tải ảnh QR (.png)</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
