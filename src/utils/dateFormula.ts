/**
 * Parse YYYY-MM-DD safely at local noon to prevent DST / timezone day-shift.
 */
export function parseISODate(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(year, month - 1, day, 12, 0, 0, 0);
  if (
    d.getFullYear() !== year ||
    d.getMonth() !== month - 1 ||
    d.getDate() !== day
  ) {
    return null;
  }
  return d;
}

export function formatDateToISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysISO(iso: string, days: number): string {
  const parsed = parseISODate(iso);
  if (!parsed) return iso;
  parsed.setDate(parsed.getDate() + days);
  return formatDateToISO(parsed);
}

/**
 * Công thức ấn định ngày tiêu đề văn bản (B2):
 * Chủ nhật liền trước ngày bắt đầu tuần.
 * VD: Tuần bắt đầu Thứ Hai 30/11/2026 -> Chủ nhật 29/11/2026.
 */
export function computeHeaderSundayISO(weekStartISO: string): string {
  const start = parseISODate(weekStartISO);
  if (!start) return weekStartISO;
  const dayOfWeek = start.getDay(); // 0 = Sun, 1 = Mon, ...
  const offset = dayOfWeek === 0 ? 0 : dayOfWeek;
  start.setDate(start.getDate() - offset);
  return formatDateToISO(start);
}

/**
 * Công thức ấn định ngày quán triệt (B2):
 * Ngày tiêu đề (Chủ nhật) tiến thêm 2 ngày = Thứ Ba của tuần đó.
 * VD: 29/11/2026 + 2 = 01/12/2026.
 */
export function computeExecutionTuesdayISO(headerDateISO: string): string {
  return addDaysISO(headerDateISO, 2);
}

export function formatSlashDate(iso: string): string {
  const d = parseISODate(iso);
  if (!d) return iso;
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

export function formatVietnameseDateLong(iso: string): string {
  const d = parseISODate(iso);
  if (!d) return iso;
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `ngày ${day} tháng ${month} năm ${year}`;
}

export function ensureSentenceEnd(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return "";
  if (/[.;:!?]$/.test(trimmed)) return trimmed;
  return `${trimmed}.`;
}
