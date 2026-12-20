export type NewsRegion = "domestic" | "international";

export type NewsTopic = "quoc_phong" | "bien_dao" | "the_gioi";

export interface MilitaryNewsItem {
  id: string;
  region: NewsRegion;
  topic: NewsTopic;
  isSpotlight: boolean;
  title: string;
  keyPoints: string[];
  sourceName: string;
  sourceUrl: string;
  publishedLabel: string;
}

export interface MilitaryNewsDigest {
  fetchedAt: string;
  nextAutoUpdateAt: string;
  cachedFromServer: boolean;
  items: MilitaryNewsItem[];
}
