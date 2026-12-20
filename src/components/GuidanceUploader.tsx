import { AlertCircle, FileText, Loader2, Sparkles, Trash2, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import type { DragEvent } from "react";
import type { PreparedUploadFile } from "../utils/fileReader";
import { prepareUploadedFiles } from "../utils/fileReader";

interface GuidanceUploaderProps {
  files: PreparedUploadFile[];
  onFilesChange: (files: PreparedUploadFile[]) => void;
  onAnalyze: (hint: string) => Promise<void>;
  onLoadSample: () => void;
  isAnalyzing: boolean;
  errorMessage: string | null;
}

export function GuidanceUploader({
  files,
  onFilesChange,
  onAnalyze,
  onLoadSample,
  isAnalyzing,
  errorMessage,
}: GuidanceUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);
  const [hint, setHint] = useState("");

  const handleFiles = async (selected: FileList | File[]) => {
    setReadError(null);
    try {
      const prepared = await prepareUploadedFiles(selected);
      onFilesChange([...files, ...prepared]);
    } catch (err) {
      setReadError(err instanceof Error ? err.message : "Không thể đọc tệp đã chọn.");
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void handleFiles(e.dataTransfer.files);
    }
  };

  const removeFile = (id: string) => {
    onFilesChange(files.filter((f) => f.id !== id));
  };

  const activeError = readError || errorMessage;

  return (
    <section aria-labelledby="upload-guidance-heading" className="space-y-4">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#153322]/10">
        <div>
          <h2 id="upload-guidance-heading" className="text-sm sm:text-base font-bold text-[#132E1F]">
            02. Tài liệu hướng dẫn đầu vào
          </h2>
          <p className="text-xs text-[#4A5B51] mt-0.5">
            Tải nhiều ảnh chụp trang hướng dẫn hoặc tệp Word (.docx), PDF, TXT
          </p>
        </div>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        className={`cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition-all duration-200 ${
          isDragging
            ? "border-[#C89216] bg-[#FAF4E1]/75 shadow-inner"
            : "border-[#153322]/22 bg-white/60 hover:border-[#C89216]/80 hover:bg-white/88"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/*,.docx,.pdf,.txt,.md"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              void handleFiles(e.target.files);
              e.target.value = "";
            }
          }}
        />
        <span className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-[#153322]/8 text-[#132E1F] mb-2.5 border border-[#153322]/10">
          <Upload className="w-5 h-5" />
        </span>
        <p className="text-sm font-semibold text-[#132E1F]">
          Kéo thả hoặc bấm để chọn ảnh / tệp hướng dẫn
        </p>
        <p className="text-xs text-[#4A5B51] mt-1">
          Hỗ trợ chọn nhiều ảnh cùng lúc (JPG, PNG, WEBP) · Word (.docx) · PDF · TXT
        </p>
      </div>

      {files.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs text-[#4A5B51]">
            <span className="tabular-nums font-semibold text-[#132E1F]">
              Đã nạp {files.length} tệp / trang tài liệu
            </span>
            <button
              type="button"
              onClick={() => onFilesChange([])}
              className="inline-flex items-center gap-1 text-[#B91C1C] hover:underline font-medium cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Xóa tất cả</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-56 overflow-y-auto pr-1">
            {files.map((file, idx) => (
              <div
                key={file.id}
                className="relative group border border-[#153322]/12 rounded-xl bg-white/90 overflow-hidden shadow-sm transition-all duration-200 hover:shadow-md"
              >
                {file.previewUrl ? (
                  <img
                    src={file.previewUrl}
                    alt={`Trang tài liệu ${idx + 1}: ${file.name}`}
                    className="w-full h-24 object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-full h-24 flex flex-col items-center justify-center px-2 bg-[#EEF3ED] text-[#23372B]">
                    <FileText className="w-5 h-5 mb-1 text-[#132E1F]" />
                    <span className="text-[11px] font-medium truncate w-full text-center">
                      {file.name}
                    </span>
                  </div>
                )}
                <div className="px-2.5 py-1.5 border-t border-[#153322]/10 flex items-center justify-between gap-1 bg-white/95">
                  <span className="text-[11px] text-[#4A5B51] truncate tabular-nums">
                    Trang {idx + 1} · {file.name}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeFile(file.id);
                    }}
                    aria-label={`Xóa ${file.name}`}
                    className="p-0.5 text-[#4A5B51] hover:text-[#B91C1C] shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        <label htmlFor="analysis-hint" className="block text-xs font-semibold text-[#23372B] mb-1.5">
          Ghi chú hướng dẫn thêm cho AI (tùy chọn)
        </label>
        <input
          id="analysis-hint"
          type="text"
          value={hint}
          onChange={(e) => setHint(e.target.value)}
          placeholder="Ví dụ: Năm thực hiện 2026, ảnh trang 2 bị xoay ngang..."
          className="military-input w-full h-10 px-3.5 text-sm"
        />
      </div>

      {activeError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2]/90 text-xs text-[#991B1B]"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{activeError}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
        <button
          type="button"
          disabled={isAnalyzing || files.length === 0}
          onClick={() => void onAnalyze(hint)}
          className="btn-military-gradient flex-1 inline-flex items-center justify-center gap-2 h-11 px-5 text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed rounded-xl whitespace-nowrap cursor-pointer"
        >
          {isAnalyzing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-[#F6D776]" />
              <span>Đang phân tích & tạo tài liệu...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-[#F6D776]" />
              <span>Phân tích và tạo tài liệu</span>
            </>
          )}
        </button>

        <button
          type="button"
          disabled={isAnalyzing}
          onClick={onLoadSample}
          className="btn-glass-secondary inline-flex items-center justify-center h-11 px-4 text-xs font-semibold rounded-xl whitespace-nowrap cursor-pointer"
        >
          Nạp mẫu Tháng 12/2026
        </button>
      </div>
    </section>
  );
}
