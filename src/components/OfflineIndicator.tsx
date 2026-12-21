import { WifiOff } from "lucide-react";
import { useOnlineStatus } from "../hooks/useOnlineStatus";

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 left-5 z-50 flex items-center gap-2 px-3.5 py-2.5 bg-[#92400E]/95 backdrop-blur-md text-white text-xs font-medium rounded-xl border border-[#F59E0B]/60 shadow-xl"
    >
      <WifiOff className="w-4 h-4 shrink-0 text-[#FDE68A]" />
      <span>Ngoại tuyến — đang dùng dữ liệu đã lưu cục bộ</span>
    </div>
  );
}
