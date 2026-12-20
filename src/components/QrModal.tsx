import { Download, ExternalLink, FileImage, Loader2, QrCode, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { GuidanceDocument, UnitProfile, WeeklyDirective } from "../types/directive";
import { formatSlashDate } from "../utils/dateFormula";
import {
  type GeneratedQrCard,
  type QrContentMode,
  generateAllWeeksQrCards,
  generatePrintableA4QrSheet,
} from "../utils/qrHelper";

interface QrModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UnitProfile;
  guidance: GuidanceDocument;
  qrMode: QrContentMode;
  onQrModeChange: (mode: QrContentMode) => void;
  onPreviewQrReader: (week: WeeklyDirective) => void;
}

export function QrModal({
  isOpen,
  onClose,
  profile,
  guidance,
  qrMode,
  onQrModeChange,
  onPreviewQrReader,
}: QrModalProps) {
  const [cards, setCards] = useState<GeneratedQrCard[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isExportingSheet, setIsExportingSheet] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setIsGenerating(true);

    generateAllWeeksQrCards(profile, guidance, qrMode)
      .then((res) => {
        if (!cancelled) setCards(res);
      })
      .finally(() => {
        if (!cancelled) setIsGenerating(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, profile, guidance, qrMode]);

  if (!isOpen) return null;

  const downloadQrPng = (card: GeneratedQrCard) => {
    const link = document.createElement("a");
    link.href = card.dataUrl;
    const monthStr = String(guidance.month).padStart(2, "0");
    const partSuffix = card.totalParts > 1 ? `_Phan${card.partIndex}-${card.totalParts}` : "";
    const modeSuffix = qrMode === "link" ? "Link" : "Offline";
    link.download = `QR_${modeSuffix}_C${profile.company || "X"}_Tuan${card.week.weekNumber}${partSuffix}_T${monthStr}_${guidance.year}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadA4Sheet = async () => {
    if (cards.length === 0) return;
    setIsExportingSheet(true);
    try {
      const sheetDataUrl = await generatePrintableA4QrSheet(profile, guidance, cards, qrMode);
      const link = document.createElement("a");
      link.href = sheetDataUrl;
      const monthStr = String(guidance.month).padStart(2, "0");
      const modeSuffix = qrMode === "link" ? "Link" : "Offline";
      link.download = `BangMaQR_A4_${modeSuffix}_C${profile.company || "X"}_T${monthStr}_${guidance.year}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setIsExportingSheet(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1E13]/60 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
    >
      <div className="military-glass-card rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 bg-[#102B1B]/95 text-white border-b border-[#E5B842]/45">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-white/10 border border-[#E5B842]/40 shrink-0">
              <QrCode className="w-5 h-5 text-[#F6D776]" />
            </span>
            <div>
              <h2 id="qr-modal-title" className="text-base font-bold text-white">
                Xuất mã QR tách rời cho 4 tuần — Tháng {guidance.month}/{guidance.year}
              </h2>
              <p className="text-xs text-[#D3DFD5]">
                File Word (.docx) giữ nguyên hoàn toàn không nhúng QR · Tải ảnh QR từng tuần hoặc tờ A4 tổng hợp để in bảng tin
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isGenerating || isExportingSheet || cards.length === 0}
              onClick={() => void handleDownloadA4Sheet()}
              className="btn-gold-shimmer inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-bold disabled:opacity-50 rounded-xl whitespace-nowrap cursor-pointer"
            >
              {isExportingSheet ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileImage className="w-3.5 h-3.5" />
              )}
              <span>Tải tờ A4 tổng hợp mã QR</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng cửa sổ xuất mã QR"
              className="w-9 h-9 inline-flex items-center justify-center rounded-xl text-[#D3DFD5] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Mode Selector Bar */}
        <div className="px-6 py-3.5 bg-white/65 border-b border-[#153322]/10 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[#23372B]">
            <span className="font-bold">Chế độ mã hóa QR:</span>{" "}
            <span className="text-[#4A5B51]">
              {qrMode === "link"
                ? "Phương án 1 — Tạo 4 mã QR chứa liên kết đọc di động & tải Word tuần"
                : "Phương án 2 — Mã hóa văn bản thuần quét trực tiếp không cần Internet (tự tách Phần 1/2 nếu dài)"}
            </span>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#153322]/8 border border-[#153322]/10 rounded-xl shrink-0">
            <button
              type="button"
              onClick={() => onQrModeChange("link")}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all duration-150 whitespace-nowrap cursor-pointer ${
                qrMode === "link"
                  ? "bg-white text-[#132E1F] font-bold shadow-xs"
                  : "text-[#4A5B51] hover:text-[#132E1F]"
              }`}
            >
              Liên kết đọc & tải Word
            </button>
            <button
              type="button"
              onClick={() => onQrModeChange("text")}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all duration-150 whitespace-nowrap cursor-pointer ${
                qrMode === "text"
                  ? "bg-white text-[#132E1F] font-bold shadow-xs"
                  : "text-[#4A5B51] hover:text-[#132E1F]"
              }`}
            >
              Văn bản thuần Offline
            </button>
          </div>
        </div>

        {/* QR Cards Grid */}
        <div className="flex-1 overflow-y-auto p-6">
          {isGenerating ? (
            <div className="py-16 text-center text-sm text-[#4A5B51]">
              Đang tạo mã QR cho các tuần...
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {cards.map((card) => (
                <div
                  key={card.id}
                  className="border border-[#153322]/12 rounded-2xl bg-white/80 p-4 flex flex-col justify-between gap-3 shadow-sm hover:shadow-md transition-all duration-200"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#132E1F] tabular-nums">
                        {card.label}
                      </span>
                      <span className="text-[11px] text-[#4A5B51] tabular-nums whitespace-nowrap">
                        {formatSlashDate(card.week.startDateISO).slice(0, 5)} –{" "}
                        {formatSlashDate(card.week.endDateISO).slice(0, 5)}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-[#15241B] line-clamp-2 min-h-[32px]">
                      {card.week.articleTitle}
                    </p>
                  </div>

                  <div className="p-2.5 bg-white border border-[#153322]/10 rounded-xl flex items-center justify-center shadow-xs">
                    <img
                      src={card.dataUrl}
                      alt={`Mã QR ${card.label}`}
                      className="w-40 h-40 object-contain"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => downloadQrPng(card)}
                      className="btn-military-gradient w-full inline-flex items-center justify-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-xl whitespace-nowrap cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#F6D776]" />
                      <span>Tải ảnh QR (.png)</span>
                    </button>

                    {qrMode === "link" && (
                      <button
                        type="button"
                        onClick={() => {
                          onPreviewQrReader(card.week);
                          onClose();
                        }}
                        className="btn-glass-secondary w-full inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs font-medium rounded-xl whitespace-nowrap cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Xem giao diện khi quét</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
