import type { SavedHistoryEntry, UnitProfile } from "../types/directive";
import type { MilitaryNewsDigest } from "../types/news";
import { DEFAULT_UNIT_PROFILE } from "../data/sampleGuidance";

const PROFILE_STORAGE_KEY = "mtmdl_unit_profile_v1";
const HISTORY_STORAGE_KEY = "mtmdl_history_v1";
const NEWS_DIGEST_STORAGE_KEY = "mtmdl_military_news_digest_v1";
export const NEWS_AUTO_REFRESH_INTERVAL_MS = 8 * 60 * 60 * 1000;

export function loadSavedUnitProfile(): UnitProfile {
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return DEFAULT_UNIT_PROFILE;
    const parsed = JSON.parse(raw) as Partial<UnitProfile>;
    return {
      ...DEFAULT_UNIT_PROFILE,
      ...parsed,
    };
  } catch {
    return DEFAULT_UNIT_PROFILE;
  }
}

export function saveUnitProfile(profile: UnitProfile): void {
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadSavedHistory(): SavedHistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHistoryEntry(entry: SavedHistoryEntry): SavedHistoryEntry[] {
  const existing = loadSavedHistory().filter((item) => item.id !== entry.id);
  const updated = [entry, ...existing].slice(0, 25);
  try {
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors gracefully
  }
  return updated;
}

export function deleteHistoryEntry(id: string): SavedHistoryEntry[] {
  const updated = loadSavedHistory().filter((item) => item.id !== id);
  try {
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore
  }
  return updated;
}

export function loadSavedNewsDigest(): MilitaryNewsDigest | null {
  try {
    const raw = window.localStorage.getItem(NEWS_DIGEST_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MilitaryNewsDigest;
    if (!parsed || !Array.isArray(parsed.items) || !parsed.fetchedAt) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveNewsDigest(digest: MilitaryNewsDigest): void {
  try {
    window.localStorage.setItem(NEWS_DIGEST_STORAGE_KEY, JSON.stringify(digest));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function isNewsDigestStale(digest: MilitaryNewsDigest | null): boolean {
  if (!digest || !digest.fetchedAt || digest.items.length === 0) return true;
  const fetchedMs = Date.parse(digest.fetchedAt);
  if (Number.isNaN(fetchedMs)) return true;
  return Date.now() - fetchedMs >= NEWS_AUTO_REFRESH_INTERVAL_MS;
}

export function clearAllLocalStorageData(): void {
  try {
    window.localStorage.removeItem(PROFILE_STORAGE_KEY);
    window.localStorage.removeItem(HISTORY_STORAGE_KEY);
    window.localStorage.removeItem(NEWS_DIGEST_STORAGE_KEY);
  } catch {
    // Ignore
  }
}
