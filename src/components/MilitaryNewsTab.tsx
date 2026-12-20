import {
  AlertCircle,
  Clock,
  ExternalLink,
  Globe,
  Loader2,
  Newspaper,
  RefreshCw,
  Shield,
} from "lucide-react";
import { useMemo, useState } from "react";
import type { MilitaryNewsDigest, MilitaryNewsItem, NewsTopic } from "../types/news";

interface MilitaryNewsTabProps {
  digest: MilitaryNewsDigest | null;
  isLoading: boolean;
  errorMessage: string | null;
  onManualRefresh: () => Promise<void>;
}

type TopicFilter = "all" | NewsTopic;
type RegionFilter = "all" | "domestic" | "international";

const TOPIC_LABELS: Record<NewsTopic, string> = {
  quoc_phong: "Quốc phòng",
  bien_dao: "Biển đảo",
  the_gioi: "Thế giới",
};

const TOPIC_FILTER_OPTIONS: Array<{ id: TopicFilter; label: string }> = [
  { id: "all", label: "Tất cả chủ đề" },
  { id: "quoc_phong", label: "Quốc phòng" },
  { id: "bien_dao", label: "Biển đảo" },
  { id: "the_gioi", label: "Thế giới" },
];

const REGION_FILTER_OPTIONS: Array<{ id: RegionFilter; label: string }> = [
  { id: "all", label: "Trong nước & Quốc tế" },
  { id: "domestic", label: "Trong nước" },
  { id: "international", label: "Quốc tế" },
];

function formatDateTimeVi(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function NewsArticleCard({
  item,
  variant,
}: {
  item: MilitaryNewsItem;
  variant: "spotlight" | "list";
}) {
  const regionLabel = item.region === "domestic" ? "Trong nước" : "Quốc tế";
  const topicLabel = TOPIC_LABELS[item.topic];

  if (variant === "spotlight") {
    return (
      <article className="military-spotlight-card rounded-2xl p-6 shadow-xl flex flex-col justify-between gap-4 transition-transform duration-200 hover:-translate-y-0.5">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-[#9A6A04] tabular-nums">
            <span className="uppercase tracking-wide">Tiêu điểm {regionLabel}</span>
            <span aria-hidden="true" className="text-[#153322]/25">·</span>
            <span className="text-[#132E1F]">{topicLabel}</span>
            <span aria-hidden="true" className="text-[#153322]/25">·</span>
            <span className="font-medium text-[#4A5B51]">{item.publishedLabel}</span>
          </div>

          <h3 className="text-lg sm:text-xl font-bold text-[#132E1F] leading-snug text-balance">
            {item.title}
          </h3>

          <ul className="space-y-2 text-sm text-[#243029] leading-relaxed">
            {item.keyPoints.slice(0, 3).map((point, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5 rounded-[2px] bg-[#C89216] mt-2 shrink-0"
                />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="pt-3.5 border-t border-[#153322]/10 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[#4A5B51] font-medium">Nguồn: {item.sourceName}</span>
          {item.sourceUrl ? (
            <a
              href={item.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-[#132E1F] hover:text-[#9A6A04] hover:underline whitespace-nowrap transition-colors"
            >
              <span>Đọc bài viết gốc</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          ) : (
            <span className="text-[#78867D]">Tin tổng hợp</span>
          )}
        </div>
      </article>
    );
  }

  return (
    <article className="p-5 space-y-2.5 hover:bg-white/60 transition-colors">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#4A5B51] tabular-nums">
        <span className="font-semibold text-[#132E1F]">{topicLabel}</span>
        <span aria-hidden="true">·</span>
        <span>{item.sourceName}</span>
        <span aria-hidden="true">·</span>
        <span>{item.publishedLabel}</span>
      </div>

      <h4 className="text-base font-bold text-[#15241B] leading-snug">{item.title}</h4>

      <ul className="space-y-1.5 text-sm text-[#2B3D32] leading-relaxed">
        {item.keyPoints.slice(0, 3).map((point, idx) => (
          <li key={idx} className="flex items-start gap-2">
            <span
              aria-hidden="true"
              className="w-1.5 h-1.5 rounded-[2px] bg-[#153322] mt-2 shrink-0 opacity-75"
            />
            <span>{point}</span>
          </li>
        ))}
      </ul>

      {item.sourceUrl && (
        <div className="pt-1">
          <a
            href={item.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#132E1F] hover:text-[#9A6A04] hover:underline whitespace-nowrap transition-colors"
          >
            <span>Link bài gốc ({item.sourceName})</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}
    </article>
  );
}

export function MilitaryNewsTab({
  digest,
  isLoading,
  errorMessage,
  onManualRefresh,
}: MilitaryNewsTabProps) {
  const [topicFilter, setTopicFilter] = useState<TopicFilter>("all");
  const [regionFilter, setRegionFilter] = useState<RegionFilter>("all");

  const allItems = digest?.items ?? [];

  const filteredItems = useMemo(() => {
    return allItems.filter((item) => {
      if (topicFilter !== "all" && item.topic !== topicFilter) return false;
      if (regionFilter !== "all" && item.region !== regionFilter) return false;
      return true;
    });
  }, [allItems, topicFilter, regionFilter]);

  const { spotlightItems, domesticList, internationalList } = useMemo(() => {
    const domesticPool = filteredItems.filter((i) => i.region === "domestic");
    const internationalPool = filteredItems.filter((i) => i.region === "international");

    const topDomestic =
      domesticPool.find((i) => i.isSpotlight) ?? domesticPool[0] ?? null;
    const topInternational =
      internationalPool.find((i) => i.isSpotlight) ?? internationalPool[0] ?? null;

    const spotlights: MilitaryNewsItem[] = [];
    if (topDomestic) spotlights.push(topDomestic);
    if (topInternational) spotlights.push(topInternational);

    const spotlightIdSet = new Set(spotlights.map((s) => s.id));

    return {
      spotlightItems: spotlights,
      domesticList: domesticPool.filter((i) => !spotlightIdSet.has(i.id)),
      internationalList: internationalPool.filter((i) => !spotlightIdSet.has(i.id)),
    };
  }, [filteredItems]);

  const showTwoColumns = domesticList.length > 0 && internationalList.length > 0;

  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-7">
      {/* Page Title & Sync Status */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#153322]/12">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-bold text-[#132E1F] tracking-tight text-balance">
            Bảng tin quân sự nổi bật (Trong nước &amp; Quốc tế)
          </h1>
          <p className="text-xs sm:text-sm text-[#4A5B51]">
            Tổng hợp tin nóng quốc phòng, biển đảo và an ninh thế giới theo 2–3 dòng trọng tâm kèm liên kết bài gốc · Tự động cập nhật mỗi 8 giờ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {digest?.fetchedAt && (
            <div className="text-xs text-[#4A5B51] flex items-center gap-1.5 tabular-nums whitespace-nowrap">
              <Clock className="w-3.5 h-3.5 text-[#132E1F] shrink-0" />
              <span>Cập nhật: {formatDateTimeVi(digest.fetchedAt)}</span>
            </div>
          )}

          <button
            type="button"
            disabled={isLoading}
            onClick={() => void onManualRefresh()}
            className="btn-military-gradient inline-flex items-center justify-center gap-2 h-10 px-4 text-xs sm:text-sm font-semibold disabled:opacity-60 rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#F6D776]" />
            ) : (
              <RefreshCw className="w-4 h-4 text-[#F6D776]" />
            )}
            <span>{isLoading ? "Đang cập nhật tin..." : "Làm mới tin"}</span>
          </button>
        </div>
      </div>

      {/* Topic & Region Frosted Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Lọc theo chủ đề"
          className="flex flex-wrap items-center gap-1 p-1 bg-white/70 backdrop-blur-md border border-[#153322]/12 rounded-xl shadow-sm"
        >
          {TOPIC_FILTER_OPTIONS.map((opt) => {
            const active = topicFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTopicFilter(opt.id)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? "bg-[#132E1F] text-[#F6D776] shadow-sm"
                    : "text-[#3B4C42] hover:text-[#132E1F] hover:bg-white/80"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div
          role="group"
          aria-label="Lọc theo khu vực"
          className="flex flex-wrap items-center gap-1 p-1 bg-white/70 backdrop-blur-md border border-[#153322]/12 rounded-xl shadow-sm"
        >
          {REGION_FILTER_OPTIONS.map((opt) => {
            const active = regionFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRegionFilter(opt.id)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? "bg-[#132E1F] text-white shadow-sm"
                    : "text-[#3B4C42] hover:text-[#132E1F] hover:bg-white/80"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Error Banner */}
      {errorMessage && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 p-4 rounded-2xl border border-[#FECACA] bg-[#FEF2F2]/90 backdrop-blur-md text-xs text-[#991B1B] shadow-md"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => void onManualRefresh()}
            className="font-semibold underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* Initial Loading Skeleton */}
      {isLoading && allItems.length === 0 ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="military-glass-card rounded-2xl p-6 shadow-xl space-y-3"
              >
                <div className="h-3.5 w-44 bg-[#153322]/10 rounded-lg" />
                <div className="h-6 w-5/6 bg-[#153322]/12 rounded-lg" />
                <div className="space-y-2 pt-2">
                  <div className="h-4 w-full bg-[#153322]/8 rounded-lg" />
                  <div className="h-4 w-11/12 bg-[#153322]/8 rounded-lg" />
                  <div className="h-4 w-4/5 bg-[#153322]/8 rounded-lg" />
                </div>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-center gap-2 py-4 text-xs font-medium text-[#4A5B51]">
            <Loader2 className="w-4 h-4 animate-spin text-[#132E1F]" />
            <span>Đang tổng hợp tin tức quân sự trong nước &amp; quốc tế mới nhất...</span>
          </div>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="military-glass-card rounded-2xl p-10 text-center shadow-xl space-y-3">
          <Newspaper className="w-8 h-8 mx-auto text-[#4A5B51]" />
          <p className="text-sm font-bold text-[#132E1F]">
            {allItems.length === 0
              ? "Chưa có dữ liệu bảng tin quân sự"
              : "Không có tin tức nào thuộc bộ lọc đang chọn"}
          </p>
          <p className="text-xs text-[#4A5B51]">
            {allItems.length === 0
              ? "Bấm Làm mới tin để tổng hợp các bản tin quân sự nổi bật trong nước và quốc tế."
              : "Hãy chọn lại Tất cả chủ đề hoặc bấm Làm mới tin để cập nhật thêm tin mới."}
          </p>
          <div className="pt-1 flex justify-center gap-2.5">
            {allItems.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setTopicFilter("all");
                  setRegionFilter("all");
                }}
                className="btn-glass-secondary h-9 px-4 text-xs font-semibold rounded-xl cursor-pointer"
              >
                Xem tất cả tin
              </button>
            )}
            <button
              type="button"
              disabled={isLoading}
              onClick={() => void onManualRefresh()}
              className="btn-military-gradient h-9 px-4 text-xs font-semibold rounded-xl cursor-pointer"
            >
              Làm mới tin
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-7">
          {/* Top Section: Spotlight Lead Stories */}
          {spotlightItems.length > 0 && (
            <section aria-labelledby="spotlight-heading" className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="spotlight-heading"
                  className="text-sm font-bold uppercase tracking-wide text-[#132E1F]"
                >
                  Điểm tin tiêu điểm
                </h2>
                <span className="text-xs text-[#4A5B51] tabular-nums">
                  Hiển thị {filteredItems.length} bản tin trọng tâm
                </span>
              </div>

              <div
                className={`grid grid-cols-1 ${
                  spotlightItems.length > 1 ? "lg:grid-cols-2" : ""
                } gap-6 items-stretch`}
              >
                {spotlightItems.map((item) => (
                  <NewsArticleCard key={item.id} item={item} variant="spotlight" />
                ))}
              </div>
            </section>
          )}

          {/* Bottom Section: Organized Domestic & International Lists */}
          {(domesticList.length > 0 || internationalList.length > 0) && (
            <div
              className={`grid grid-cols-1 ${
                showTwoColumns ? "lg:grid-cols-2" : ""
              } gap-6 xl:gap-8 items-start`}
            >
              {domesticList.length > 0 && (
                <section
                  aria-labelledby="domestic-news-heading"
                  className="military-glass-card rounded-2xl shadow-xl overflow-hidden"
                >
                  <div className="px-5 py-4 bg-white/55 border-b border-[#153322]/10 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Shield className="w-4 h-4 text-[#B57F0C] shrink-0" />
                      <h2
                        id="domestic-news-heading"
                        className="text-sm sm:text-base font-bold text-[#132E1F]"
                      >
                        Tin quân sự Trong nước
                      </h2>
                    </div>
                    <span className="text-xs text-[#4A5B51] tabular-nums">
                      {domesticList.length} tin
                    </span>
                  </div>
                  <div className="divide-y divide-[#153322]/10">
                    {domesticList.map((item) => (
                      <NewsArticleCard key={item.id} item={item} variant="list" />
                    ))}
                  </div>
                </section>
              )}

              {internationalList.length > 0 && (
                <section
                  aria-labelledby="international-news-heading"
                  className="military-glass-card rounded-2xl shadow-xl overflow-hidden"
                >
                  <div className="px-5 py-4 bg-white/55 border-b border-[#153322]/10 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Globe className="w-4 h-4 text-[#B57F0C] shrink-0" />
                      <h2
                        id="international-news-heading"
                        className="text-sm sm:text-base font-bold text-[#132E1F]"
                      >
                        Tin quân sự Quốc tế
                      </h2>
                    </div>
                    <span className="text-xs text-[#4A5B51] tabular-nums">
                      {internationalList.length} tin
                    </span>
                  </div>
                  <div className="divide-y divide-[#153322]/10">
                    {internationalList.map((item) => (
                      <NewsArticleCard key={item.id} item={item} variant="list" />
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
