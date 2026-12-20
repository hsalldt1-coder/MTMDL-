export type CompilerRole = "CHÍNH TRỊ VIÊN" | "CHÍNH TRỊ VIÊN PHÓ";

export interface UnitProfile {
  battalion: string;
  company: string;
  province: string;
  compilerRole: CompilerRole;
  signerName: string;
  defaultTime: string;
  defaultMethod: string;
  defaultParticipants: string;
}

export interface ResearchSource {
  title: string;
  uri: string;
}

export interface WeeklyDirective {
  weekNumber: number;
  startDateISO: string;
  endDateISO: string;
  headerDateISO: string;
  executionDateISO: string;
  executionTime: string;
  method: string;
  participantCount: string;
  legalDocumentTitle: string;
  articleTitle: string;
  articleBody: string;
  isArticleComplete: boolean;
  researchSources?: ResearchSource[];
}

export interface GuidanceDocument {
  id: string;
  createdAt: string;
  sourceLabel: string;
  month: number;
  year: number;
  congVanRef: string;
  keHoachSuDoanRef: string;
  huongDanTrungDoanRef: string;
  weeks: WeeklyDirective[];
}

export interface SavedHistoryEntry {
  id: string;
  savedAt: string;
  title: string;
  unitSummary: string;
  month: number;
  year: number;
  unitProfile: UnitProfile;
  guidance: GuidanceDocument;
}
