import { Check, RotateCcw, Save } from "lucide-react";
import { useState } from "react";
import type { CompilerRole, UnitProfile } from "../types/directive";
import {
  DEFAULT_UNIT_PROFILE,
  METHOD_PRESETS,
  PROVINCE_PRESETS,
  TIME_PRESETS,
} from "../data/sampleGuidance";

interface UnitConfigPanelProps {
  profile: UnitProfile;
  onChange: (next: UnitProfile) => void;
  onSaveProfile: (profile: UnitProfile) => void;
}

const BATTALION_OPTIONS = ["1", "2", "3", "4", "5", "6"];
const COMPANY_OPTIONS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"];

export function UnitConfigPanel({
  profile,
  onChange,
  onSaveProfile,
}: UnitConfigPanelProps) {
  const [savedNotice, setSavedNotice] = useState(false);

  const updateField = <K extends keyof UnitProfile>(key: K, value: UnitProfile[K]) => {
    onChange({ ...profile, [key]: value });
  };

  const handleSave = () => {
    onSaveProfile(profile);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <section aria-labelledby="unit-config-heading" className="space-y-4">
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#153322]/10">
        <div>
          <h2 id="unit-config-heading" className="text-sm sm:text-base font-bold text-[#132E1F]">
            01. Thông tin đơn vị & Người ký
          </h2>
          <p className="text-xs text-[#4A5B51] mt-0.5">
            Nhập trực tiếp hoặc chọn nhanh từ danh sách có sẵn
          </p>
        </div>
        <button
          type="button"
          onClick={() => onChange(DEFAULT_UNIT_PROFILE)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4A5B51] hover:text-[#132E1F] py-1.5 px-2.5 rounded-xl hover:bg-[#153322]/6 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title="Khôi phục thông số mẫu ban đầu"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Mặc định</span>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3.5">
        <div>
          <label htmlFor="battalion-input" className="block text-xs font-semibold text-[#23372B] mb-1.5">
            Tiểu đoàn (số)
          </label>
          <div className="flex gap-1.5">
            <input
              id="battalion-input"
              type="text"
              inputMode="numeric"
              value={profile.battalion}
              onChange={(e) => updateField("battalion", e.target.value)}
              placeholder="2"
              className="military-input w-full min-w-0 h-10 px-3 text-sm tabular-nums"
            />
            <select
              aria-label="Chọn nhanh Tiểu đoàn"
              value={BATTALION_OPTIONS.includes(profile.battalion) ? profile.battalion : ""}
              onChange={(e) => {
                if (e.target.value) updateField("battalion", e.target.value);
              }}
              className="military-select-chip w-20 h-10 px-1.5 text-xs font-medium cursor-pointer"
            >
              <option value="">Chọn</option>
              {BATTALION_OPTIONS.map((num) => (
                <option key={num} value={num}>
                  d{num}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="company-input" className="block text-xs font-semibold text-[#23372B] mb-1.5">
            Đại đội (số)
          </label>
          <div className="flex gap-1.5">
            <input
              id="company-input"
              type="text"
              inputMode="numeric"
              value={profile.company}
              onChange={(e) => updateField("company", e.target.value)}
              placeholder="8"
              className="military-input w-full min-w-0 h-10 px-3 text-sm tabular-nums"
            />
            <select
              aria-label="Chọn nhanh Đại đội"
              value={COMPANY_OPTIONS.includes(profile.company) ? profile.company : ""}
              onChange={(e) => {
                if (e.target.value) updateField("company", e.target.value);
              }}
              className="military-select-chip w-20 h-10 px-1.5 text-xs font-medium cursor-pointer"
            >
              <option value="">Chọn</option>
              {COMPANY_OPTIONS.map((num) => (
                <option key={num} value={num}>
                  c{num}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div>
        <label htmlFor="province-input" className="block text-xs font-semibold text-[#23372B] mb-1.5">
          Tỉnh / Địa danh tiêu đề
        </label>
        <div className="flex gap-1.5">
          <input
            id="province-input"
            type="text"
            value={profile.province}
            onChange={(e) => updateField("province", e.target.value)}
            placeholder="Bắc Ninh"
            className="military-input w-full min-w-0 h-10 px-3 text-sm"
          />
          <select
            aria-label="Chọn nhanh tỉnh"
            value={PROVINCE_PRESETS.includes(profile.province) ? profile.province : ""}
            onChange={(e) => {
              if (e.target.value) updateField("province", e.target.value);
            }}
            className="military-select-chip w-28 h-10 px-2 text-xs font-medium cursor-pointer"
          >
            <option value="">Chọn tỉnh</option>
            {PROVINCE_PRESETS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label htmlFor="role-select" className="block text-xs font-semibold text-[#23372B] mb-1.5">
            Người tổng hợp
          </label>
          <select
            id="role-select"
            value={profile.compilerRole}
            onChange={(e) => updateField("compilerRole", e.target.value as CompilerRole)}
            className="military-input w-full h-10 px-3 text-sm cursor-pointer"
          >
            <option value="CHÍNH TRỊ VIÊN">CHÍNH TRỊ VIÊN</option>
            <option value="CHÍNH TRỊ VIÊN PHÓ">CHÍNH TRỊ VIÊN PHÓ</option>
          </select>
        </div>

        <div>
          <label htmlFor="signer-input" className="block text-xs font-semibold text-[#23372B] mb-1.5">
            Tên người ký (Cấp bậc + Họ tên)
          </label>
          <input
            id="signer-input"
            type="text"
            value={profile.signerName}
            onChange={(e) => updateField("signerName", e.target.value)}
            placeholder="Thượng úy Dương Văn Hợi"
            className="military-input w-full h-10 px-3 text-sm"
          />
        </div>
      </div>

      <div className="pt-4 border-t border-[#153322]/10 space-y-3.5">
        <p className="text-xs font-bold text-[#132E1F]">
          Thông số sinh hoạt mặc định (có thể sửa nhanh theo từng tuần)
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="default-time-input" className="block text-xs font-medium text-[#4A5B51] mb-1.5">
              Giờ quán triệt
            </label>
            <div className="flex gap-1.5">
              <input
                id="default-time-input"
                type="text"
                value={profile.defaultTime}
                onChange={(e) => updateField("defaultTime", e.target.value)}
                placeholder="20 giờ 00"
                className="military-input w-full min-w-0 h-10 px-3 text-sm tabular-nums"
              />
              <select
                aria-label="Chọn nhanh giờ quán triệt"
                value={TIME_PRESETS.includes(profile.defaultTime) ? profile.defaultTime : ""}
                onChange={(e) => {
                  if (e.target.value) updateField("defaultTime", e.target.value);
                }}
                className="military-select-chip w-24 h-10 px-1.5 text-xs font-medium cursor-pointer"
              >
                <option value="">Chọn</option>
                {TIME_PRESETS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="default-participants" className="block text-xs font-medium text-[#4A5B51] mb-1.5">
              Quân số mặc định (để trống nếu điền tay)
            </label>
            <input
              id="default-participants"
              type="text"
              value={profile.defaultParticipants}
              onChange={(e) => updateField("defaultParticipants", e.target.value)}
              placeholder="Để trống ->       đ/c"
              className="military-input w-full h-10 px-3 text-sm tabular-nums"
            />
          </div>
        </div>

        <div>
          <label htmlFor="default-method-input" className="block text-xs font-medium text-[#4A5B51] mb-1.5">
            Hình thức thực hiện
          </label>
          <div className="flex gap-1.5">
            <input
              id="default-method-input"
              type="text"
              value={profile.defaultMethod}
              onChange={(e) => updateField("defaultMethod", e.target.value)}
              placeholder="Quán triệt tập trung."
              className="military-input w-full min-w-0 h-10 px-3 text-sm"
            />
            <select
              aria-label="Chọn nhanh hình thức"
              value={METHOD_PRESETS.includes(profile.defaultMethod) ? profile.defaultMethod : ""}
              onChange={(e) => {
                if (e.target.value) updateField("defaultMethod", e.target.value);
              }}
              className="military-select-chip w-28 h-10 px-2 text-xs font-medium cursor-pointer"
            >
              <option value="">Chọn mẫu</option>
              {METHOD_PRESETS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={handleSave}
          className="btn-glass-secondary inline-flex items-center justify-center gap-2 h-10 px-4 text-xs font-semibold rounded-xl whitespace-nowrap cursor-pointer"
        >
          {savedNotice ? (
            <Check className="w-3.5 h-3.5 text-[#15803D]" />
          ) : (
            <Save className="w-3.5 h-3.5 text-[#B57F0C]" />
          )}
          <span>{savedNotice ? "Đã lưu vào trình duyệt" : "Lưu hồ sơ đơn vị"}</span>
        </button>
      </div>
    </section>
  );
}
