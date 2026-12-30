import React, { useMemo, useRef, useState } from "react";
import {
  Film,
  Grid3X3,
  Layers,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Play,
  Rows3,
  Search,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { CommentsSection } from "./CommentsSection";
import {
  ChildSettings,
  CommentItem,
  DEFAULT_CHILD_LOGO,
  DEFAULT_CHILD_PHOTO,
  TimelineEntry,
} from "../lib/types";
import {
  calculateAgeLabel,
  formatDateIndo,
  formatDuration,
  safeImageSrc,
  safeVideoSrc,
} from "../lib/utils";

export interface MobileMonthGroup {
  key: string;
  label: string;
  entries: TimelineEntry[];
  previewPhotos: string[];
}

interface MobileInstagramFeedProps {
  entries: TimelineEntry[];
  monthGroups: MobileMonthGroup[];
  allEntriesCount: number;
  loading: boolean;
  childSettings: ChildSettings;
  isAdis: boolean;
  canEdit: boolean;
  isGuest: boolean;
  mapsEnabled: boolean;
  searchValue: string;
  onSearchChange: (value: string) => void;
  currentUserUid: string;
  commentsByEntryKey: Map<string, CommentItem[]>;
  openComments: Record<string, boolean>;
  onToggleComments: (entryKey: string) => void;
  onAddComment: (entry: TimelineEntry, text: string) => Promise<void>;
  onDeleteComment: (comment: CommentItem) => void;
  onShareEntry: (entry: TimelineEntry) => void;
  onOpenCollage: (mode: "all" | "month", monthKey?: string) => void;
  onEditEntry: (entry: TimelineEntry) => void;
  onDeleteEntry: (entry: TimelineEntry) => void;
  onCreateStory: () => void;
  onJumpToMap: (entryKey: string) => void;
  onOpenLightbox: (payload: {
    items: string[];
    index: number;
    title: string;
    subtitle: string;
  }) => void;
  brokenImages: Record<string, boolean>;
  onImageError: (src: string) => void;
}

function shortMonthLabel(fullLabel: string): string {
  const parts = fullLabel.trim().split(/\s+/);
  if (parts.length < 2) return fullLabel.slice(0, 6);
  const mon = parts[0].slice(0, 3);
  const yr = parts[1].slice(-2);
  return `${mon} '${yr}`;
}

interface CarouselProps {
  photos: string[];
  title: string;
  brokenImages: Record<string, boolean>;
  onImageError: (src: string) => void;
  onOpen: (index: number) => void;
}

const PhotoCarousel: React.FC<CarouselProps> = ({
  photos,
  title,
  brokenImages,
  onImageError,
  onOpen,
}) => {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const handleScroll = () => {
    const el = scrollerRef.current;
    if (!el || el.clientWidth === 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx !== activeIndex && idx >= 0 && idx < photos.length) {
      setActiveIndex(idx);
    }
  };

  if (photos.length === 1) {
    const src = photos[0];
    const broken = brokenImages[src];
    return (
      <button
        type="button"
        onClick={() => onOpen(0)}
        className="relative block w-full aspect-[4/5] bg-blush-soft overflow-hidden"
      >
        {!broken ? (
          <img
            src={src}
            alt={title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => onImageError(src)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center p-6 text-xs text-ink-soft">
            Foto gagal dimuat
          </div>
        )}
      </button>
    );
  }

  return (
    <div className="relative w-full bg-blush-soft">
      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar"
      >
        {photos.map((src, idx) => {
          const broken = brokenImages[src];
          return (
            <button
              key={`${src}-${idx}`}
              type="button"
              onClick={() => onOpen(idx)}
              className="relative w-full shrink-0 snap-center aspect-[4/5] overflow-hidden bg-blush-soft"
            >
              {!broken ? (
                <img
                  src={src}
                  alt={`${title} ${idx + 1}`}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() => onImageError(src)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-6 text-xs text-ink-soft">
                  Foto gagal dimuat
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Subtle counter chip */}
      <span className="pointer-events-none absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-xs text-[11px] font-semibold text-white tabular-nums">
        {activeIndex + 1}/{photos.length}
      </span>

      {/* Carousel dots */}
      <div
        aria-hidden="true"
        className="flex items-center justify-center gap-1.5 py-2.5 bg-white"
      >
        {photos.map((_, idx) => (
          <span
            key={idx}
            className={`rounded-full transition-all duration-200 ${
              idx === activeIndex
                ? "w-1.5 h-1.5 bg-blush-accent"
                : "w-1.5 h-1.5 bg-blush-border"
            }`}
          />
        ))}
      </div>
    </div>
  );
};

export const MobileInstagramFeed: React.FC<MobileInstagramFeedProps> = ({
  entries,
  monthGroups,
  allEntriesCount,
  loading,
  childSettings,
  isAdis,
  canEdit,
  isGuest,
  mapsEnabled,
  searchValue,
  onSearchChange,
  currentUserUid,
  commentsByEntryKey,
  openComments,
  onToggleComments,
  onAddComment,
  onDeleteComment,
  onShareEntry,
  onOpenCollage,
  onEditEntry,
  onDeleteEntry,
  onCreateStory,
  onJumpToMap,
  onOpenLightbox,
  brokenImages,
  onImageError,
}) => {
  const [viewMode, setViewMode] = useState<"feed" | "grid">("feed");
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>("all");
  const [searchOpen, setSearchOpen] = useState(false);
  const [expandedCaptions, setExpandedCaptions] = useState<Record<string, boolean>>({});
  const [openMenuKey, setOpenMenuKey] = useState<string | null>(null);

  const visibleEntries = useMemo(() => {
    if (selectedMonthKey === "all") return entries;
    const found = monthGroups.find((g) => g.key === selectedMonthKey);
    return found ? found.entries : entries;
  }, [entries, monthGroups, selectedMonthKey]);

  const avatarSrc = isAdis ? DEFAULT_CHILD_PHOTO : DEFAULT_CHILD_LOGO;
  const activeMonth = monthGroups.find((g) => g.key === selectedMonthKey) || null;
  const currentAge = calculateAgeLabel(childSettings.birthDate, new Date().toISOString().slice(0, 10));

  return (
    <div className="-mx-4 bg-canvas">
      {/* Instagram-style Compact Profile Strip */}
      <div className="px-4 pt-3 pb-2.5 flex items-center justify-between gap-3 bg-white border-b border-blush-border/45">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-11 h-11 rounded-full p-[2px] bg-gradient-to-tr from-[#D98FA4] via-[#F2B7C6] to-[#466B5B] shrink-0">
            <img
              src={avatarSrc}
              alt={childSettings.childName}
              onError={() => onImageError(avatarSrc)}
              className="w-full h-full rounded-full object-cover object-[47%_54%] border-2 border-white bg-blush-soft"
            />
          </div>
          <div className="min-w-0">
            <div className="font-editorial text-[16px] font-semibold text-ink leading-tight truncate">
              Cerita {childSettings.childName}
            </div>
            <div className="text-[11.5px] text-ink-muted truncate tabular-nums">
              {currentAge ? `${currentAge} · ` : ""}
              {allEntriesCount} cerita
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setSearchOpen((prev) => !prev)}
          aria-label="Cari cerita"
          className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors shrink-0 ${
            searchOpen || searchValue
              ? "bg-blush text-blush-ink"
              : "text-ink-muted hover:bg-blush-soft hover:text-blush-ink"
          }`}
        >
          <Search className="w-[18px] h-[18px]" />
        </button>
      </div>

      {/* Expandable Search Input */}
      {(searchOpen || searchValue) && (
        <div className="px-4 py-2.5 bg-white border-b border-blush-border/45">
          <div className="relative">
            <Search className="w-4 h-4 text-ink-soft absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchValue}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari diary atau lokasi..."
              className="w-full h-10 rounded-full bg-blush-soft/75 border border-blush-border/80 pl-10 pr-9 text-sm text-ink placeholder:text-ink-soft focus:border-blush-accent focus:outline-none focus:ring-2 focus:ring-blush"
            />
            {searchValue && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Hapus pencarian"
                className="w-8 h-8 rounded-full flex items-center justify-center text-ink-soft hover:text-ink absolute right-1 top-1/2 -translate-y-1/2"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Instagram-style Stories / Highlights Tray */}
      {monthGroups.length > 0 && (
        <div className="bg-white border-b border-blush-border/55 pt-3 pb-3">
          <div className="flex items-start gap-3 overflow-x-auto no-scrollbar px-4">
            {/* Story Collage Bubble */}
            <button
              type="button"
              onClick={() =>
                onOpenCollage(
                  activeMonth ? "month" : monthGroups.length >= 2 ? "all" : "month",
                  activeMonth?.key || monthGroups[0]?.key
                )
              }
              className="flex flex-col items-center gap-1.5 shrink-0 w-[64px]"
            >
              <span className="w-[60px] h-[60px] rounded-full p-[2.5px] bg-gradient-to-tr from-[#D98FA4] via-[#EFA7BC] to-[#C8D9D0] flex items-center justify-center">
                <span className="w-full h-full rounded-full bg-blush-soft border-2 border-white flex items-center justify-center text-blush-ink">
                  <Sparkles className="w-5 h-5 text-blush-accent" />
                </span>
              </span>
              <span className="text-[11px] font-semibold text-blush-ink leading-tight truncate w-full text-center">
                Kolase
              </span>
            </button>

            {/* All Bubble */}
            <button
              type="button"
              onClick={() => setSelectedMonthKey("all")}
              className="flex flex-col items-center gap-1.5 shrink-0 w-[64px]"
            >
              <span
                className={`w-[60px] h-[60px] rounded-full p-[2.5px] flex items-center justify-center transition-colors ${
                  selectedMonthKey === "all"
                    ? "bg-gradient-to-tr from-[#9A4D65] via-[#D98FA4] to-[#466B5B]"
                    : "bg-blush-border"
                }`}
              >
                <span className="w-full h-full rounded-full overflow-hidden border-2 border-white bg-sage-tint flex items-center justify-center text-[11px] font-bold text-sage">
                  Semua
                </span>
              </span>
              <span
                className={`text-[11px] leading-tight truncate w-full text-center ${
                  selectedMonthKey === "all"
                    ? "font-semibold text-ink"
                    : "font-medium text-ink-muted"
                }`}
              >
                Semua
              </span>
            </button>

            {/* Monthly Highlight Bubbles */}
            {monthGroups.map((group) => {
              const isSelected = selectedMonthKey === group.key;
              const cover = group.previewPhotos[0];
              const showCover = cover && !brokenImages[cover];
              return (
                <button
                  key={group.key}
                  type="button"
                  onClick={() =>
                    setSelectedMonthKey((prev) => (prev === group.key ? "all" : group.key))
                  }
                  className="flex flex-col items-center gap-1.5 shrink-0 w-[64px]"
                >
                  <span
                    className={`w-[60px] h-[60px] rounded-full p-[2.5px] flex items-center justify-center transition-colors ${
                      isSelected
                        ? "bg-gradient-to-tr from-[#9A4D65] via-[#D98FA4] to-[#466B5B]"
                        : "bg-blush-border/90"
                    }`}
                  >
                    {showCover ? (
                      <img
                        src={cover}
                        alt={group.label}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={() => onImageError(cover)}
                        className="w-full h-full rounded-full object-cover border-2 border-white bg-blush-soft"
                      />
                    ) : (
                      <span className="w-full h-full rounded-full border-2 border-white bg-blush-soft flex items-center justify-center font-editorial text-[13px] font-semibold text-blush-ink tabular-nums">
                        {group.entries.length}
                      </span>
                    )}
                  </span>
                  <span
                    className={`text-[11px] leading-tight truncate w-full text-center ${
                      isSelected ? "font-semibold text-ink" : "font-medium text-ink-muted"
                    }`}
                  >
                    {shortMonthLabel(group.label)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Instagram-style Feed / Grid View Switcher */}
      <div className="bg-white border-b border-blush-border/60 grid grid-cols-2">
        <button
          type="button"
          onClick={() => setViewMode("feed")}
          aria-pressed={viewMode === "feed"}
          className={`h-11 flex items-center justify-center gap-2 text-[12.5px] font-semibold border-b-2 transition-colors ${
            viewMode === "feed"
              ? "border-blush-ink text-blush-ink"
              : "border-transparent text-ink-soft hover:text-ink-muted"
          }`}
        >
          <Rows3 className="w-[18px] h-[18px]" />
          <span>Feed</span>
        </button>
        <button
          type="button"
          onClick={() => setViewMode("grid")}
          aria-pressed={viewMode === "grid"}
          className={`h-11 flex items-center justify-center gap-2 text-[12.5px] font-semibold border-b-2 transition-colors ${
            viewMode === "grid"
              ? "border-blush-ink text-blush-ink"
              : "border-transparent text-ink-soft hover:text-ink-muted"
          }`}
        >
          <Grid3X3 className="w-[18px] h-[18px]" />
          <span>Galeri</span>
        </button>
      </div>

      {/* Active Month Context Bar */}
      {activeMonth && (
        <div className="px-4 py-2 bg-blush-soft/75 border-b border-blush-border/50 flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-blush-ink truncate">
            {activeMonth.label} · {activeMonth.entries.length} cerita
          </span>
          <button
            type="button"
            onClick={() => onOpenCollage("month", activeMonth.key)}
            className="h-7 px-2.5 rounded-full bg-white border border-blush-border text-[11px] font-semibold text-blush-ink inline-flex items-center gap-1 shrink-0"
          >
            <Sparkles className="w-3 h-3 text-blush-accent" />
            <span>Story bulan ini</span>
          </button>
        </div>
      )}

      {/* Loading / Empty */}
      {loading ? (
        <div className="py-20 text-center text-sm text-ink-muted">Memuat cerita...</div>
      ) : visibleEntries.length === 0 ? (
        <div className="m-4 rounded-2xl border border-dashed border-blush-border bg-white py-14 px-6 text-center">
          <p className="text-sm text-ink-muted mb-4">
            {allEntriesCount === 0 ? "Belum ada catatan diary." : "Tidak ada cerita yang cocok."}
          </p>
          {allEntriesCount === 0 ? (
            canEdit ? (
              <button
                type="button"
                onClick={onCreateStory}
                className="h-10 px-5 rounded-full bg-sage text-sm font-semibold text-white hover:bg-sage-hover"
              >
                Tulis Diary Pertama
              </button>
            ) : null
          ) : (
            <button
              type="button"
              onClick={() => {
                onSearchChange("");
                setSelectedMonthKey("all");
              }}
              className="h-10 px-5 rounded-full border border-blush-border bg-white text-sm font-semibold text-blush-ink"
            >
              Reset filter
            </button>
          )}
        </div>
      ) : viewMode === "grid" ? (
        /* Instagram-style 3-Column Photo Grid */
        <div className="grid grid-cols-3 gap-[2px] bg-white pt-[2px]">
          {visibleEntries.map((entry) => {
            const firstPhoto = safeImageSrc(entry.photoUrls[0] || entry.photoUrl);
            const hasVideo = Boolean(safeVideoSrc(entry.videoUrl));
            const age = calculateAgeLabel(childSettings.birthDate, entry.date);
            const broken = firstPhoto ? brokenImages[firstPhoto] : false;

            return (
              <button
                key={entry.key}
                type="button"
                onClick={() => {
                  if (entry.photoUrls.length > 0) {
                    onOpenLightbox({
                      items: entry.photoUrls,
                      index: 0,
                      title: entry.title,
                      subtitle: `${formatDateIndo(entry.date)}${
                        age ? ` · ${childSettings.childName} ${age}` : ""
                      }`,
                    });
                  } else {
                    setViewMode("feed");
                  }
                }}
                className="relative aspect-square overflow-hidden bg-blush-soft text-left"
              >
                {firstPhoto && !broken ? (
                  <img
                    src={firstPhoto}
                    alt={entry.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={() => onImageError(firstPhoto)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-blush-soft via-white to-sage-tint/60 p-2.5 flex flex-col items-center justify-center text-center">
                    <span className="font-editorial italic text-[12px] leading-snug text-blush-ink line-clamp-3">
                      {entry.title}
                    </span>
                    <span className="text-[9.5px] text-ink-soft mt-1 tabular-nums">
                      {formatDateIndo(entry.date).replace(/\s\d{4}$/, "")}
                    </span>
                  </div>
                )}

                {entry.photoUrls.length > 1 && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/45 text-white flex items-center justify-center"
                  >
                    <Layers className="w-3.5 h-3.5" />
                  </span>
                )}
                {hasVideo && entry.photoUrls.length <= 1 && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/45 text-white flex items-center justify-center"
                  >
                    <Play className="w-3 h-3 fill-white" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ) : (
        /* Instagram-style Vertical Feed */
        <div className="flex flex-col divide-y divide-blush-border/60 bg-white">
          {visibleEntries.map((entry) => {
            const age = calculateAgeLabel(childSettings.birthDate, entry.date);
            const videoSrc = safeVideoSrc(entry.videoUrl);
            const locationText = [
              entry.placeName && entry.placeName !== entry.title ? entry.placeName : "",
              entry.city || "",
            ]
              .filter(Boolean)
              .join(" · ");
            const hasPin =
              typeof entry.lat === "number" &&
              Number.isFinite(entry.lat) &&
              typeof entry.lng === "number" &&
              Number.isFinite(entry.lng);
            const displayLocation =
              locationText || entry.placeName || (hasPin ? "Lihat di peta" : "");
            const entryComments = commentsByEntryKey.get(entry.key) || [];
            const commentsOpen = Boolean(openComments[entry.key]);
            const bodyExpanded = Boolean(expandedCaptions[entry.key]);
            const isLongBody = Boolean(entry.body && entry.body.length > 140);
            const menuOpen = openMenuKey === entry.key;

            return (
              <article key={entry.key} className="bg-white">
                {/* Post Header */}
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2.5 relative">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-full p-[1.5px] bg-gradient-to-tr from-[#D98FA4] to-[#C8D9D0] shrink-0">
                      <img
                        src={avatarSrc}
                        alt={childSettings.childName}
                        onError={() => onImageError(avatarSrc)}
                        className="w-full h-full rounded-full object-cover object-[47%_54%] border border-white bg-blush-soft"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-1.5 min-w-0">
                        <span className="text-[13.5px] font-semibold text-ink truncate">
                          Cerita {childSettings.childName}
                        </span>
                      </div>
                      {displayLocation ? (
                        hasPin && mapsEnabled ? (
                          <button
                            type="button"
                            onClick={() => onJumpToMap(entry.key)}
                            className="flex items-center gap-1 text-[11.5px] text-sage font-medium truncate max-w-[230px]"
                          >
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span className="truncate">{displayLocation}</span>
                          </button>
                        ) : (
                          <div className="flex items-center gap-1 text-[11.5px] text-ink-muted truncate max-w-[230px]">
                            <MapPin className="w-3 h-3 text-sage shrink-0" />
                            <span className="truncate">{displayLocation}</span>
                          </div>
                        )
                      ) : (
                        <div className="text-[11.5px] text-ink-soft tabular-nums truncate">
                          {formatDateIndo(entry.date)}
                          {age ? ` · ${age}` : ""}
                        </div>
                      )}
                    </div>
                  </div>

                  {canEdit && (
                    <div className="relative shrink-0">
                      <button
                        type="button"
                        onClick={() => setOpenMenuKey(menuOpen ? null : entry.key)}
                        aria-label="Opsi cerita"
                        className="w-10 h-10 rounded-full flex items-center justify-center text-ink-muted hover:bg-blush-soft hover:text-ink"
                      >
                        <MoreHorizontal className="w-5 h-5" />
                      </button>
                      {menuOpen && (
                        <>
                          <div
                            className="fixed inset-0 z-20"
                            onClick={() => setOpenMenuKey(null)}
                          />
                          <div className="absolute right-0 top-10 z-30 w-40 rounded-xl bg-white border border-blush-border shadow-lg overflow-hidden py-1">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuKey(null);
                                onEditEntry(entry);
                              }}
                              className="w-full px-3.5 py-2.5 text-left text-[13px] font-medium text-ink hover:bg-blush-soft flex items-center gap-2.5"
                            >
                              <Pencil className="w-3.5 h-3.5 text-ink-muted" />
                              <span>Edit cerita</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuKey(null);
                                onDeleteEntry(entry);
                              }}
                              className="w-full px-3.5 py-2.5 text-left text-[13px] font-medium text-danger hover:bg-danger-tint flex items-center gap-2.5"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Hapus</span>
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Full-Bleed Media (Carousel / Video / Editorial Quote Card) */}
                {entry.photoUrls.length > 0 ? (
                  <PhotoCarousel
                    photos={entry.photoUrls}
                    title={entry.title}
                    brokenImages={brokenImages}
                    onImageError={onImageError}
                    onOpen={(idx) =>
                      onOpenLightbox({
                        items: entry.photoUrls,
                        index: idx,
                        title: entry.title,
                        subtitle: `${formatDateIndo(entry.date)}${
                          age ? ` · ${childSettings.childName} ${age}` : ""
                        }`,
                      })
                    }
                  />
                ) : !videoSrc ? (
                  <div className="px-6 py-10 bg-gradient-to-br from-blush-soft via-white to-sage-tint/55 border-y border-blush-border/45 text-center">
                    <h2 className="font-editorial italic text-[1.5rem] leading-snug font-semibold text-ink">
                      {entry.title}
                    </h2>
                    {age && (
                      <p className="mt-2 text-xs font-medium text-sage">
                        {childSettings.childName} {age}
                      </p>
                    )}
                  </div>
                ) : null}

                {videoSrc && (
                  <div className="bg-[#131A17] relative">
                    <video
                      src={videoSrc}
                      controls
                      playsInline
                      preload="metadata"
                      className="w-full max-h-[420px] object-contain"
                    />
                    {entry.videoDurationSec ? (
                      <span className="pointer-events-none absolute top-3 left-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/60 text-[11px] font-medium text-white tabular-nums">
                        <Film className="w-3 h-3" />
                        {formatDuration(entry.videoDurationSec)}
                      </span>
                    ) : null}
                  </div>
                )}

                {/* Instagram-style Action Row */}
                <div className="px-2 pt-1.5 flex items-center justify-between gap-2">
                  <div className="flex items-center">
                    <button
                      type="button"
                      onClick={() => onToggleComments(entry.key)}
                      aria-label="Komentar"
                      className={`h-11 px-2.5 rounded-full inline-flex items-center gap-1.5 text-[13px] font-medium transition-colors ${
                        commentsOpen
                          ? "text-blush-ink"
                          : "text-ink hover:text-blush-ink"
                      }`}
                    >
                      <MessageCircle className="w-[22px] h-[22px]" strokeWidth={1.75} />
                      {entryComments.length > 0 && (
                        <span className="tabular-nums text-[12.5px]">
                          {entryComments.length}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onShareEntry(entry)}
                      aria-label="Bagikan ke Instagram Story"
                      title="Bagikan ke Story"
                      className="h-11 w-11 rounded-full inline-flex items-center justify-center text-ink hover:text-blush-ink transition-colors"
                    >
                      <Send className="w-[20px] h-[20px]" strokeWidth={1.75} />
                    </button>
                    {hasPin && mapsEnabled && (
                      <button
                        type="button"
                        onClick={() => onJumpToMap(entry.key)}
                        aria-label="Lihat di Peta"
                        title="Lihat di Peta"
                        className="h-11 w-11 rounded-full inline-flex items-center justify-center text-ink hover:text-sage transition-colors"
                      >
                        <MapPin className="w-[20px] h-[20px]" strokeWidth={1.75} />
                      </button>
                    )}
                  </div>

                  <span className="pr-2 text-[11.5px] font-medium text-ink-soft tabular-nums">
                    {formatDateIndo(entry.date)}
                  </span>
                </div>

                {/* Caption & Age */}
                <div className="px-4 pb-3.5 flex flex-col gap-1.5">
                  {entry.photoUrls.length > 0 || videoSrc ? (
                    <h2 className="font-editorial text-[17px] font-semibold leading-snug text-ink">
                      {entry.title}
                    </h2>
                  ) : null}

                  {entry.body && (
                    <p className="text-[14px] leading-[1.6] text-[#2F3834] whitespace-pre-wrap">
                      {isLongBody && !bodyExpanded
                        ? `${entry.body.slice(0, 140).trimEnd()}... `
                        : entry.body}
                      {isLongBody && !bodyExpanded && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedCaptions((prev) => ({
                              ...prev,
                              [entry.key]: true,
                            }))
                          }
                          className="text-ink-soft font-medium hover:text-blush-ink"
                        >
                          selengkapnya
                        </button>
                      )}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-ink-soft pt-0.5">
                    {age && (
                      <span className="font-medium text-sage">
                        {childSettings.childName} {age}
                      </span>
                    )}
                    {entryComments.length > 0 && !commentsOpen && (
                      <>
                        {age && <span aria-hidden="true">·</span>}
                        <button
                          type="button"
                          onClick={() => onToggleComments(entry.key)}
                          className="text-ink-muted font-medium hover:text-blush-ink tabular-nums"
                        >
                          Lihat {entryComments.length} komentar
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Comments Drawer */}
                {commentsOpen && (
                  <CommentsSection
                    comments={entryComments}
                    currentUserUid={currentUserUid}
                    canModerate={canEdit}
                    readOnly={isGuest}
                    onAdd={(text) => onAddComment(entry, text)}
                    onDelete={onDeleteComment}
                  />
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
