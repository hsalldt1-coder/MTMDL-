import { ArrowLeft, FileDown, FileText, Loader2 } from "lucide-react";
import { useState } from "react";
import type { GuidanceDocument, UnitProfile, WeeklyDirective } from "../types/directive";
import { formatSlashDate, formatVietnameseDateLong } from "../utils/dateFormula";
import { UnitEmblem } from "./UnitEmblem";

interface QrReaderViewProps {
  profile: UnitProfile;
  guidance: GuidanceDocument;
  week: WeeklyDirective;
  onDownloadWeekDocx: () => Promise<void>;
  onDownloadWeekPdf: () => Promise<void>;
  onOpenFullEditor: () => void;
}

function formatBasis(prefix: string, raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^căn\s*cứ/i.test(trimmed)) return trimmed;
  return `${prefix} ${trimmed}`;
}

export function QrReaderView({
  profile,
  guidance,
  week,
  onDownloadWeekDocx,
  onDownloadWeekPdf,
  onOpenFullEditor,
}: QrReaderViewProps) {
  const [downloadingType, setDownloadingType] = useState<"docx" | "pdf" | null>(null);

  const bodyLines = week.articleBody
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const handleDownloadDocx = async () => {
    setDownloadingType("docx");
    try {
      await onDownloadWeekDocx();
    } finally {
      setDownloadingType(null);
    }
  };

  const handleDownloadPdf = async () => {
    setDownloadingType("pdf");
    try {
      await onDownloadWeekPdf();
    } finally {
      setDownloadingType(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col military-canvas-bg text-[#15241B]">
      <header className="sticky top-0 z-20 military-glass-header text-white">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-white/10 border border-[#E5B842]/45 shrink-0">
              <UnitEmblem className="w-7 h-7 shrink-0" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-white truncate">
                Mỗi Tuần Một Điều Luật · Tuần {week.weekNumber}
              </p>
              <p className="text-[11px] text-[#F2CA52] truncate tabular-nums">
                Tiểu đoàn {profile.battalion || "..."} · Đại đội {profile.company || "..."} · Tháng{" "}
                {guidance.month}/{guidance.year}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenFullEditor}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-white bg-white/12 hover:bg-white/22 border border-white/25 rounded-xl transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Mở trình soạn</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-7 space-y-6">
        <div className="military-glass-card rounded-2xl p-5 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-base sm:text-lg font-bold text-[#132E1F]">
              Nội dung học tập Tuần {week.weekNumber} tháng {guidance.month}/{guidance.year}
            </h1>
            <p className="text-xs text-[#4A5B51] mt-0.5 tabular-nums">
              Thời gian thực hiện: {formatSlashDate(week.startDateISO)} –{" "}
              {formatSlashDate(week.endDateISO)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={downloadingType !== null}
              onClick={() => void handleDownloadPdf()}
              className="btn-glass-secondary inline-flex items-center justify-center gap-1.5 h-10 px-4 text-xs font-semibold disabled:opacity-60 rounded-xl whitespace-nowrap cursor-pointer"
            >
              {downloadingType === "pdf" ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileText className="w-4 h-4 text-[#B57F0C]" />
              )}
              <span>Tải PDF tuần {week.weekNumber}</span>
            </button>

            <button
              type="button"
              disabled={downloadingType !== null}
              onClick={() => void handleDownloadDocx()}
              className="btn-gold-shimmer inline-flex items-center justify-center gap-1.5 h-10 px-4 text-xs font-bold disabled:opacity-60 rounded-xl whitespace-nowrap cursor-pointer"
            >
              {downloadingType === "docx" ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileDown className="w-4 h-4" />
              )}
              <span>Tải file Word (.docx)</span>
            </button>
          </div>
        </div>

        <article className="doc-paper military-a4-paper bg-white rounded-2xl px-6 sm:px-12 py-9 text-[15px] leading-[1.6]">
          <div className="grid grid-cols-12 gap-2 items-start text-center">
            <div className="col-span-5 space-y-0.5">
              <p className="text-[12.5px] sm:text-[13.5px] uppercase tracking-tight">
                TIỂU ĐOÀN {(profile.battalion || "...").toUpperCase()}
              </p>
              <p className="text-[12.5px] sm:text-[13.5px] font-bold uppercase underline underline-offset-4 decoration-1">
                ĐẠI ĐỘI {(profile.company || "...").toUpperCase()}
              </p>
            </div>
            <div className="col-span-7 space-y-0.5">
              <p className="text-[12px] sm:text-[13px] font-bold uppercase tracking-tight">
                CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
              </p>
              <p className="text-[13px] sm:text-[14px] font-bold underline underline-offset-4 decoration-1">
                Độc lập – Tự do – Hạnh phúc
              </p>
            </div>
          </div>

          <p className="text-right italic mt-4 mb-5">
            {profile.province || "..."}, {formatVietnameseDateLong(week.headerDateISO)}
          </p>

          <div className="text-center mb-5 space-y-0.5">
            <p className="text-[16px] font-bold uppercase">NỘI DUNG</p>
            <p className="text-[16px] font-bold">Thực hiện “Mỗi tuần một điều luật”</p>
            <p className="text-[15px] font-bold">
              (Tuần {week.weekNumber} tháng {guidance.month})
            </p>
          </div>

          <div className="space-y-1.5 italic text-justify">
            {guidance.congVanRef && (
              <p className="indent-8">{formatBasis("Căn cứ vào", guidance.congVanRef)}</p>
            )}
            {guidance.keHoachSuDoanRef && (
              <p className="indent-8">{formatBasis("Căn cứ", guidance.keHoachSuDoanRef)}</p>
            )}
            {guidance.huongDanTrungDoanRef && (
              <p className="indent-8">{formatBasis("Căn cứ vào", guidance.huongDanTrungDoanRef)}</p>
            )}
          </div>

          <p className="indent-8 text-justify mt-2">
            Đại đội {profile.company || "..."}, tổ chức thực hiện tốt nội dung “Mỗi tuần một điều luật” tuần{" "}
            {week.weekNumber} tháng {guidance.month} năm {guidance.year}. Tập trung phổ biến giáo dục:{" "}
            {week.legalDocumentTitle}
          </p>

          <p className="indent-8 mt-1.5">
            <strong className="font-bold">* Thời gian: </strong>
            Từ {formatSlashDate(week.startDateISO)} - {formatSlashDate(week.endDateISO)}.
          </p>

          <p className="indent-8 mt-1 font-bold">* Nội dung:</p>
          <p className="indent-8 mt-1 font-bold text-justify">{week.articleTitle}</p>

          <div className="mt-1 space-y-1 text-justify">
            {bodyLines.map((line, i) => {
              const isSub = /^[a-zđ]\)/i.test(line);
              return (
                <p key={i} className={isSub ? "indent-12" : "indent-8"}>
                  {line}
                </p>
              );
            })}
          </div>

          <div className="mt-2 space-y-1">
            <p className="indent-8">
              <strong className="font-bold">* Hình thức: </strong>
              {week.method || profile.defaultMethod}
            </p>
            <p className="indent-8">
              <strong className="font-bold">* Thời gian: </strong>
              {week.executionTime || profile.defaultTime} {formatVietnameseDateLong(week.executionDateISO)}.
            </p>
            <p className="indent-8">
              <strong className="font-bold">* Quân số tham gia: </strong>
              {week.participantCount.trim() ? `${week.participantCount.trim()} đ/c` : "      đ/c"}
            </p>
          </div>

          <div className="grid grid-cols-12 mt-8">
            <div className="col-span-5" />
            <div className="col-span-7 text-center">
              <p className="font-bold uppercase">NGƯỜI TỔNG HỢP</p>
              <p className="font-bold uppercase">{profile.compilerRole}</p>
              <div className="h-16" />
              <p className="font-bold">{profile.signerName || "..."}</p>
            </div>
          </div>
        </article>
      </main>

      <footer className="border-t border-[#153322]/10 bg-white/65 backdrop-blur-md py-4 px-4 text-center text-xs text-[#4A5B51]">
        <p className="font-semibold text-[#132E1F]">Design By N.V.DO</p>
        <p className="mt-0.5 tabular-nums">No Copyright 2026</p>
      </footer>
    </div>
  );
}
