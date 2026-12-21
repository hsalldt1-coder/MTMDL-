import { Download, MonitorDown, Smartphone, X } from "lucide-react";
import { useState } from "react";
import { usePWAInstall } from "../hooks/usePWAInstall";

interface PWAInstallButtonProps {
  variant?: "toolbar" | "footer";
}

export function PWAInstallButton({ variant = "toolbar" }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isEdge, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Automatically hide once running inside an installed standalone Windows/mobile app window
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      {variant === "toolbar" ? (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="btn-glass-secondary inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
        >
          <MonitorDown className="w-3.5 h-3.5 text-[#B57F0C]" />
          <span>{isIOS ? "Cài về điện thoại" : "Cài app máy tính"}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#132E1F] hover:text-[#9A6A04] underline underline-offset-4 transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{isIOS ? "Cài ứng dụng lên màn hình chính" : "Cài đặt làm ứng dụng Windows / Desktop"}</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1E13]/60 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="military-glass-card rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-5 py-4 bg-[#102B1B]/95 text-white border-b border-[#E5B842]/45">
              <div className="flex items-center gap-2.5">
                {isIOS ? (
                  <Smartphone className="w-5 h-5 text-[#F6D776] shrink-0" />
                ) : (
                  <MonitorDown className="w-5 h-5 text-[#F6D776] shrink-0" />
                )}
                <h2 id="pwa-install-guide-title" className="text-sm sm:text-base font-bold">
                  {isIOS ? "Cài ứng dụng trên iPhone / iPad" : "Cài ứng dụng lên Windows"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Đóng hướng dẫn cài đặt"
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#D3DFD5] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-left text-xs sm:text-sm text-[#23372B] leading-relaxed">
              {isIOS ? (
                <ol className="space-y-2.5 list-decimal list-inside">
                  <li>
                    Mở ứng dụng bằng trình duyệt <strong>Safari</strong> trên iPhone/iPad.
                  </li>
                  <li>
                    Bấm biểu tượng <strong>Chia sẻ (Share)</strong> ở thanh công cụ dưới cùng.
                  </li>
                  <li>
                    Cuộn xuống và chọn <strong>Thêm vào MH chính (Add to Home Screen)</strong>.
                  </li>
                </ol>
              ) : (
                <>
                  <p className="text-xs text-[#4A5B51]">
                    Ứng dụng hoạt động như một phần mềm Windows độc lập (có cửa sổ riêng, biểu tượng trên Taskbar / Start Menu và dùng được ngoại tuyến):
                  </p>
                  <ol className="space-y-2.5 list-decimal list-inside">
                    <li>
                      Mở địa chỉ web chính thức của ứng dụng bằng <strong>Microsoft Edge</strong> hoặc <strong>Google Chrome</strong> (tránh mở trong khung xem trước nhỏ).
                    </li>
                    <li>
                      {isEdge ? (
                        <>
                          Bấm nút <strong>biểu tượng ứng dụng</strong> ở cuối thanh địa chỉ, hoặc vào menu <strong>…</strong> → <strong>Ứng dụng (Apps)</strong> → <strong>Cài đặt trang web này làm ứng dụng</strong>.
                        </>
                      ) : (
                        <>
                          Bấm biểu tượng <strong>Cài đặt (Install)</strong> ở cuối thanh địa chỉ, hoặc vào menu <strong>⋮</strong> → <strong>Lưu và chia sẻ (Save and share)</strong> → <strong>Cài đặt trang làm ứng dụng</strong>.
                        </>
                      )}
                    </li>
                    <li>
                      Sau khi cài xong, bấm <strong>Ghim vào thanh tác vụ (Pin to taskbar)</strong> hoặc <strong>Pin to Start</strong> để mở nhanh như app Windows.
                    </li>
                  </ol>
                </>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="btn-military-gradient h-9 px-5 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Đã hiểu
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
