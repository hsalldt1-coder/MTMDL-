import { Download, FolderOpen, Trash2 } from "lucide-react";
import type { SavedHistoryEntry } from "../types/directive";

interface HistoryViewProps {
  entries: SavedHistoryEntry[];
  onLoadEntry: (entry: SavedHistoryEntry) => void;
  onExportEntry: (entry: SavedHistoryEntry) => Promise<void>;
  onDeleteEntry: (id: string) => void;
  onClearAll: () => void;
}

export function HistoryView({
  entries,
  onLoadEntry,
  onExportEntry,
  onDeleteEntry,
  onClearAll,
}: HistoryViewProps) {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#153322]/12 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-[#132E1F] tracking-tight">
            Lịch sử biên bản lưu cục bộ
          </h1>
          <p className="text-sm text-[#4A5B51] mt-1">
            Toàn bộ lịch sử và hồ sơ đơn vị được lưu trực tiếp trên trình duyệt của máy tính này, không gửi lên kho lưu trữ công cộng.
          </p>
        </div>

        {entries.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex items-center gap-1.5 h-10 px-4 text-xs font-semibold text-[#991B1B] bg-[#FEF2F2]/90 hover:bg-[#FEE2E2] border border-[#FECACA] rounded-xl transition-all duration-150 whitespace-nowrap cursor-pointer shadow-xs"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Xóa toàn bộ dữ liệu cục bộ</span>
          </button>
        )}
      </div>

      {entries.length === 0 ? (
        <div className="military-glass-card rounded-2xl p-10 text-center shadow-xl space-y-2">
          <p className="text-sm font-semibold text-[#132E1F]">
            Chưa có bộ biên bản nào được lưu trong trình duyệt
          </p>
          <p className="text-xs text-[#4A5B51]">
            Khi bạn bấm tải file Word (4 tuần), hệ thống sẽ tự động lưu lại một bản sao cục bộ tại đây để mở lại khi cần.
          </p>
        </div>
      ) : (
        <div className="military-glass-card rounded-2xl shadow-xl divide-y divide-[#153322]/10 overflow-hidden">
          {entries.map((entry) => {
            const savedDate = new Date(entry.savedAt);
            const timeLabel = Number.isNaN(savedDate.getTime())
              ? entry.savedAt
              : savedDate.toLocaleString("vi-VN");

            return (
              <div
                key={entry.id}
                className="p-5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-white/60 transition-colors"
              >
                <div className="space-y-1 min-w-0">
                  <h2 className="text-sm sm:text-base font-bold text-[#132E1F] truncate">
                    {entry.title}
                  </h2>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4A5B51]">
                    <span>{entry.unitSummary}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      Tháng {entry.month}/{entry.year}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">Lưu lúc {timeLabel}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onLoadEntry(entry)}
                    className="btn-military-gradient inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-xl whitespace-nowrap cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5 text-[#F6D776]" />
                    <span>Mở lại</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onExportEntry(entry)}
                    className="btn-glass-secondary inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-xl whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[#B57F0C]" />
                    <span>Tải Word</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteEntry(entry.id)}
                    aria-label={`Xóa bản ghi ${entry.title}`}
                    className="inline-flex items-center justify-center w-9 h-9 text-[#4A5B51] hover:text-[#991B1B] hover:bg-[#FEF2F2] rounded-xl transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
