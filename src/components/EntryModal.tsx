import React, { useEffect, useRef, useState } from "react";
import { Calendar, Film, ImagePlus, Link2, MapPin, X } from "lucide-react";
import {
  ChildSettings,
  CompressedPhotoResult,
  CompressedVideoResult,
  LIMITS,
  PLACE_CATEGORIES,
  PhotoSource,
  PlaceItem,
  StoryItem,
} from "../lib/types";
import {
  calculateDetailedAge,
  compressImage,
  compressVideo,
  convertDriveUrl,
  extractPhotoDate,
  formatBytes,
  formatDateIndo,
  formatDuration,
  safeImageSrc,
  safeVideoSrc,
  todayISO,
} from "../lib/utils";
import { PlaceSearchInput, SelectedMapPlace } from "./PlaceSearchInput";

export interface NewPhotoUpload {
  id: string;
  compressed: CompressedPhotoResult;
}

export interface EntrySavePayload {
  type: "story" | "place";
  id?: string;
  fields: Record<string, string | number | null>;
  photoMode: PhotoSource;
  compressed: CompressedPhotoResult | null;
  linkRaw: string;
  removeExistingPhoto: boolean;
  oldPhotoPath: string;
  // Multi-photo story fields
  keptPhotoUrls?: string[];
  newUploads?: CompressedPhotoResult[];
  newLinks?: string[];
  // Short video (<30s) story fields
  newVideo?: CompressedVideoResult | null;
  removeExistingVideo?: boolean;
  oldVideoPath?: string;
}

interface EntryModalProps {
  type: "story" | "place";
  item: StoryItem | PlaceItem | null;
  childSettings: ChildSettings;
  mapsEnabled: boolean;
  defaultShowLocation?: boolean;
  onClose: () => void;
  onSave: (payload: EntrySavePayload) => Promise<void>;
}

interface DraftLinkItem {
  id: string;
  raw: string;
  preview: string;
}

export const EntryModal: React.FC<EntryModalProps> = ({
  type,
  item,
  childSettings,
  mapsEnabled,
  defaultShowLocation = false,
  onClose,
  onSave,
}) => {
  const isStory = type === "story";
  const isEdit = Boolean(item);
  const storyItem = isStory ? (item as StoryItem | null) : null;
  const placeItem = !isStory ? (item as PlaceItem | null) : null;

  const [date, setDate] = useState(item?.date || todayISO());
  const [title, setTitle] = useState(storyItem?.title || "");
  const [storyText, setStoryText] = useState(storyItem?.story || "");
  const tag = storyItem?.tag || "Milestone";

  const [placeName, setPlaceName] = useState(storyItem?.placeName || placeItem?.name || "");
  const [city, setCity] = useState(storyItem?.city || placeItem?.city || "");
  const [address, setAddress] = useState(storyItem?.address || placeItem?.address || "");
  const [placeId, setPlaceId] = useState(storyItem?.placeId || placeItem?.placeId || "");
  const [lat, setLat] = useState<number | null>(
    typeof storyItem?.lat === "number"
      ? storyItem.lat
      : typeof placeItem?.lat === "number"
        ? placeItem.lat
        : null
  );
  const [lng, setLng] = useState<number | null>(
    typeof storyItem?.lng === "number"
      ? storyItem.lng
      : typeof placeItem?.lng === "number"
        ? placeItem.lng
        : null
  );
  const hasInitialLocation = Boolean(
    storyItem?.placeName ||
      storyItem?.city ||
      storyItem?.address ||
      (typeof storyItem?.lat === "number" && typeof storyItem?.lng === "number")
  );
  const [showLocation, setShowLocation] = useState(Boolean(defaultShowLocation || hasInitialLocation));
  const category = placeItem?.category || PLACE_CATEGORIES[0];
  const [note, setNote] = useState(placeItem?.note || "");

  // Multi-photo state (stories)
  const initialStoryUrls = (() => {
    if (!storyItem) return [];
    const list = Array.isArray(storyItem.photoUrls) ? storyItem.photoUrls : [];
    const cleaned = list.map((u) => safeImageSrc(u)).filter(Boolean);
    if (cleaned.length > 0) return cleaned;
    const single = safeImageSrc(storyItem.photoUrl);
    return single ? [single] : [];
  })();

  const [keptUrls, setKeptUrls] = useState<string[]>(initialStoryUrls);
  const [newUploads, setNewUploads] = useState<NewPhotoUpload[]>([]);
  const [newLinks, setNewLinks] = useState<DraftLinkItem[]>([]);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [draftLinkUrl, setDraftLinkUrl] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const newUploadsRef = useRef<NewPhotoUpload[]>([]);
  newUploadsRef.current = newUploads;

  // Short video state (< 30s, auto-compressed)
  const existingVideoUrl = isStory ? safeVideoSrc(storyItem?.videoUrl) : "";
  const [removeExistingVideo, setRemoveExistingVideo] = useState(false);
  const [newVideo, setNewVideo] = useState<CompressedVideoResult | null>(null);
  const [videoCompressing, setVideoCompressing] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const newVideoRef = useRef<CompressedVideoResult | null>(null);
  newVideoRef.current = newVideo;

  // Legacy single-photo state (places)
  const initialMode: PhotoSource =
    item?.photoSource === "inline"
      ? "storage"
      : item?.photoSource || (item?.photoUrl ? "link" : "none");
  const [photoMode, setPhotoMode] = useState<PhotoSource>(initialMode);
  const [format, setFormat] = useState<"image/webp" | "image/jpeg">("image/webp");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [compressed, setCompressed] = useState<CompressedPhotoResult | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [linkRaw, setLinkRaw] = useState(
    item?.photoSource === "link" ? item.photoUrlRaw || item.photoUrl || "" : ""
  );
  const [removeExisting, setRemoveExisting] = useState(false);

  const [detectedPhotoDate, setDetectedPhotoDate] = useState<{
    date: string;
    source: "exif" | "filename" | "modified";
  } | null>(null);
  const [dateFromPhoto, setDateFromPhoto] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    return () => {
      if (compressed?.previewUrl) URL.revokeObjectURL(compressed.previewUrl);
    };
  }, [compressed]);

  useEffect(() => {
    return () => {
      newUploadsRef.current.forEach((u) => {
        URL.revokeObjectURL(u.compressed.previewUrl);
      });
    };
  }, []);

  useEffect(() => {
    return () => {
      if (newVideoRef.current?.previewUrl) {
        URL.revokeObjectURL(newVideoRef.current.previewUrl);
      }
    };
  }, []);

  const totalStoryPhotos = keptUrls.length + newUploads.length + newLinks.length;
  const remainingSlots = Math.max(0, LIMITS.maxPhotosPerStory - totalStoryPhotos);

  const handleMapSelect = (picked: SelectedMapPlace) => {
    setPlaceName(picked.name.slice(0, LIMITS.placeNameMax));
    if (picked.city) setCity(picked.city.slice(0, LIMITS.cityMax));
    setAddress(picked.address.slice(0, LIMITS.addressMax));
    setPlaceId(picked.placeId.slice(0, LIMITS.placeIdMax));
    setLat(picked.lat);
    setLng(picked.lng);
  };

  // Multi-photo file handler for stories
  const handleMultiFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;

    const slots = LIMITS.maxPhotosPerStory - (keptUrls.length + newUploads.length + newLinks.length);
    if (slots <= 0) {
      setError(`Maksimal ${LIMITS.maxPhotosPerStory} foto per cerita.`);
      return;
    }

    const pickedFiles = files.slice(0, slots);
    if (files.length > slots) {
      setError(`Hanya ${slots} foto lagi yang ditambahkan (maks. ${LIMITS.maxPhotosPerStory} foto).`);
    } else {
      setError("");
    }

    setCompressing(true);
    try {
      // Auto-detect date from first photo if entry is new and date wasn't manually set
      if (!isEdit && pickedFiles[0] && totalStoryPhotos === 0) {
        const detected = await extractPhotoDate(pickedFiles[0]);
        if (detected) {
          setDetectedPhotoDate(detected);
          setDate(detected.date);
          setDateFromPhoto(true);
        }
      }

      const targetMaxKb = pickedFiles.length + totalStoryPhotos > 1 ? 105 : 185;
      const targetDim = pickedFiles.length + totalStoryPhotos > 1 ? 720 : 800;

      const results: NewPhotoUpload[] = [];
      for (const file of pickedFiles) {
        const res = await compressImage(file, targetDim, 0.62, "image/webp", targetMaxKb);
        results.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          compressed: res,
        });
      }
      setNewUploads((prev) => [...prev, ...results]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses foto.");
    } finally {
      setCompressing(false);
    }
  };

  const handleAddStoryLink = () => {
    const raw = draftLinkUrl.trim();
    if (!raw) return;
    if (remainingSlots <= 0) {
      setError(`Maksimal ${LIMITS.maxPhotosPerStory} foto per cerita.`);
      return;
    }
    const converted = convertDriveUrl(raw);
    if (!converted || converted.length > LIMITS.urlMax) {
      setError("Link foto tidak valid.");
      return;
    }
    setError("");
    setNewLinks((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, raw, preview: converted },
    ]);
    setDraftLinkUrl("");
    setShowLinkInput(false);
  };

  const removeNewUpload = (id: string) => {
    setNewUploads((prev) => {
      const target = prev.find((u) => u.id === id);
      if (target) URL.revokeObjectURL(target.compressed.previewUrl);
      return prev.filter((u) => u.id !== id);
    });
  };

  const handleVideoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    setVideoProgress(0);
    setVideoCompressing(true);
    try {
      const res = await compressVideo(file, {
        maxDurationSec: LIMITS.maxVideoDurationSec,
        maxDim: 480,
        onProgress: (pct) => setVideoProgress(pct),
      });
      setNewVideo((prev) => {
        if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
        return res;
      });
      setRemoveExistingVideo(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses video.");
    } finally {
      setVideoCompressing(false);
      setVideoProgress(0);
    }
  };

  const handleRemoveNewVideo = () => {
    setNewVideo((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
  };

  // Single-photo compression (legacy places)
  const runCompression = async (file: File | null, targetFmt: "image/webp" | "image/jpeg") => {
    if (!file) return;
    setCompressing(true);
    setError("");
    try {
      const result = await compressImage(file, 800, 0.65, targetFmt);
      setCompressed((prev) => {
        if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
        return result;
      });
    } catch (err) {
      setCompressed(null);
      setError(err instanceof Error ? err.message : "Gagal memproses foto.");
    } finally {
      setCompressing(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setSelectedFile(file);
    if (file) {
      void runCompression(file, format);
      void extractPhotoDate(file).then((detected) => {
        if (!detected) {
          setDetectedPhotoDate(null);
          return;
        }
        setDetectedPhotoDate(detected);
        if (!isEdit || detected.source === "exif" || detected.source === "filename") {
          setDate(detected.date);
          setDateFromPhoto(true);
        }
      });
    } else {
      setDetectedPhotoDate(null);
    }
  };

  const handleFormatChange = (newFmt: "image/webp" | "image/jpeg") => {
    setFormat(newFmt);
    if (selectedFile) {
      void runCompression(selectedFile, newFmt);
    }
  };

  const detailedAge = calculateDetailedAge(childSettings.birthDate, date);
  const existingPhoto = safeImageSrc(item?.photoUrl);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date)) {
      setError("Format tanggal belum valid.");
      return;
    }

    if (!isStory) {
      if (photoMode === "link") {
        if (!linkRaw.trim()) {
          setError("Masukkan link foto terlebih dahulu.");
          return;
        }
        const converted = convertDriveUrl(linkRaw);
        if (!converted || converted.length > LIMITS.urlMax) {
          setError("Link foto tidak valid.");
          return;
        }
      } else if (photoMode === "storage") {
        if (!compressed && (!isEdit || !existingPhoto || removeExisting)) {
          setError("Pilih file foto terlebih dahulu.");
          return;
        }
      }
    }

    setSaving(true);
    try {
      const fields: Record<string, string | number | null> = isStory
        ? {
            date,
            title: title.trim().slice(0, LIMITS.titleMax),
            story: storyText.trim().slice(0, LIMITS.storyMax),
            tag,
            placeName: placeName.trim().slice(0, LIMITS.placeNameMax),
            city: city.trim().slice(0, LIMITS.cityMax),
            address: address.trim().slice(0, LIMITS.addressMax),
            placeId: placeId.trim().slice(0, LIMITS.placeIdMax),
            lat,
            lng,
          }
        : {
            name: placeName.trim().slice(0, LIMITS.placeNameMax),
            city: city.trim().slice(0, LIMITS.cityMax),
            address: address.trim().slice(0, LIMITS.addressMax),
            placeId: placeId.trim().slice(0, LIMITS.placeIdMax),
            lat,
            lng,
            date,
            category,
            note: note.trim().slice(0, LIMITS.noteMax),
          };

      await onSave({
        type,
        id: item?.id,
        fields,
        photoMode: isStory
          ? totalStoryPhotos > 0
            ? "storage"
            : "none"
          : photoMode,
        compressed,
        linkRaw: linkRaw.trim().slice(0, LIMITS.urlMax),
        removeExistingPhoto: isStory ? totalStoryPhotos === 0 : removeExisting,
        oldPhotoPath: item?.photoPath || "",
        keptPhotoUrls: isStory ? keptUrls : undefined,
        newUploads: isStory ? newUploads.map((u) => u.compressed) : undefined,
        newLinks: isStory ? newLinks.map((l) => l.preview) : undefined,
        newVideo: isStory ? newVideo : undefined,
        removeExistingVideo: isStory ? removeExistingVideo : undefined,
        oldVideoPath: isStory ? storyItem?.videoPath || "" : "",
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan.");
      setSaving(false);
    }
  };

  const savingPct = compressed
    ? Math.max(0, Math.round((1 - compressed.compressedSize / compressed.originalSize) * 100))
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#131A17]/50 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full sm:max-w-[620px] max-h-[94vh] bg-white rounded-t-[20px] sm:rounded-2xl shadow-xl flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-line flex items-center justify-between gap-3 shrink-0">
          <h2 className="font-editorial text-[22px] font-semibold text-ink">
            {isStory
              ? isEdit
                ? "Edit Diary"
                : "Catatan Diary Baru"
              : isEdit
                ? "Edit Tempat"
                : "Tempat Baru"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-10 h-10 rounded-lg border border-line bg-white flex items-center justify-center text-ink-muted hover:bg-surface-subtle hover:text-ink transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="px-6 py-5 overflow-y-auto flex flex-col gap-4">
            {isStory ? (
              <>
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="entry-date"
                    className="text-[13px] font-semibold text-ink flex items-center justify-between gap-2"
                  >
                    <span>Tanggal</span>
                    {dateFromPhoto && (
                      <span className="text-[11px] font-medium text-sage">Dari foto</span>
                    )}
                  </label>
                  <input
                    id="entry-date"
                    type="date"
                    required
                    value={date}
                    onChange={(e) => {
                      setDate(e.target.value);
                      setDateFromPhoto(false);
                    }}
                    className="h-[42px] rounded-lg border border-line-strong bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none focus:ring-2 focus:ring-sage-tint"
                  />
                </div>

                {detailedAge && (
                  <div className="rounded-xl border border-blush-border bg-blush-soft px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-blush-ink">
                      <Calendar className="w-4 h-4 shrink-0" />
                      <span>
                        Usia {childSettings.childName}: {detailedAge.full}
                      </span>
                    </span>
                    {detailedAge.dayCount !== null && (
                      <span className="text-xs font-medium text-blush-ink/80 tabular-nums">
                        Hari ke-{detailedAge.dayCount}
                      </span>
                    )}
                  </div>
                )}

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="entry-title" className="text-[13px] font-semibold text-ink">
                    Judul
                  </label>
                  <input
                    id="entry-title"
                    required
                    maxLength={LIMITS.titleMax}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Pertama kali panggil Ayah"
                    className="h-[42px] rounded-lg border border-line-strong bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none focus:ring-2 focus:ring-sage-tint"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="entry-story" className="text-[13px] font-semibold text-ink">
                    Cerita
                  </label>
                  <textarea
                    id="entry-story"
                    required
                    maxLength={LIMITS.storyMax}
                    value={storyText}
                    onChange={(e) => setStoryText(e.target.value)}
                    placeholder={`Tulis keseharian ${childSettings.childName} hari ini...`}
                    className="min-h-[120px] rounded-lg border border-line-strong bg-white px-3 py-2.5 text-sm leading-relaxed text-ink focus:border-blush-accent focus:outline-none focus:ring-2 focus:ring-blush resize-y"
                  />
                </div>

                {/* Optional Location section */}
                <div className="pt-1">
                  {!showLocation ? (
                    <button
                      type="button"
                      onClick={() => setShowLocation(true)}
                      className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg border border-dashed border-line-strong text-[13px] font-medium text-ink-muted hover:border-sage hover:text-sage hover:bg-sage-tint/60 transition-colors"
                    >
                      <MapPin className="w-4 h-4" />
                      <span>Tambah lokasi (opsional)</span>
                    </button>
                  ) : (
                    <div className="rounded-xl border border-line bg-surface-subtle/60 p-4 flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                          <MapPin className="w-4 h-4 text-sage" />
                          Lokasi
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setPlaceName("");
                            setCity("");
                            setAddress("");
                            setPlaceId("");
                            setLat(null);
                            setLng(null);
                            setShowLocation(false);
                          }}
                          className="text-xs font-semibold text-ink-muted hover:text-danger"
                        >
                          Hapus lokasi
                        </button>
                      </div>

                      {mapsEnabled && <PlaceSearchInput onSelect={handleMapSelect} />}

                      {lat !== null && lng !== null && (
                        <div className="rounded-lg border border-sage-border bg-sage-tint px-3 py-2 flex items-center justify-between gap-2 text-xs text-sage-hover">
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <MapPin className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">
                              {address || `${lat.toFixed(4)}, ${lng.toFixed(4)}`}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setLat(null);
                              setLng(null);
                              setAddress("");
                              setPlaceId("");
                            }}
                            className="font-semibold text-danger hover:underline shrink-0"
                          >
                            Hapus pin
                          </button>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="flex flex-col gap-1">
                          <label
                            htmlFor="story-place-name"
                            className="text-[12px] font-medium text-ink-muted"
                          >
                            Nama Tempat
                          </label>
                          <input
                            id="story-place-name"
                            maxLength={LIMITS.placeNameMax}
                            value={placeName}
                            onChange={(e) => setPlaceName(e.target.value)}
                            placeholder="Taman Kota"
                            className="h-[40px] rounded-lg border border-line-strong bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none focus:ring-2 focus:ring-sage-tint"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label
                            htmlFor="story-place-city"
                            className="text-[12px] font-medium text-ink-muted"
                          >
                            Kota
                          </label>
                          <input
                            id="story-place-city"
                            maxLength={LIMITS.cityMax}
                            value={city}
                            onChange={(e) => setCity(e.target.value)}
                            placeholder="Bandung"
                            className="h-[40px] rounded-lg border border-line-strong bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none focus:ring-2 focus:ring-sage-tint"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <hr className="border-line my-1" />

                {/* Multi-photo uploader for stories */}
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-ink">
                      Foto{" "}
                      <span className="text-ink-soft font-normal tabular-nums">
                        ({totalStoryPhotos}/{LIMITS.maxPhotosPerStory})
                      </span>
                    </span>
                    <div className="flex items-center gap-2">
                      {remainingSlots > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => setShowLinkInput((v) => !v)}
                            className="h-8 px-2.5 rounded-lg border border-line-strong bg-white text-xs font-medium text-ink-muted hover:text-ink hover:bg-surface-subtle inline-flex items-center gap-1.5"
                          >
                            <Link2 className="w-3.5 h-3.5" />
                            <span>Link</span>
                          </button>
                          <button
                            type="button"
                            disabled={compressing}
                            onClick={() => fileInputRef.current?.click()}
                            className="h-8 px-3 rounded-lg bg-sage-tint border border-sage-border text-xs font-semibold text-sage-hover hover:bg-sage hover:text-white transition-colors inline-flex items-center gap-1.5 disabled:opacity-60"
                          >
                            <ImagePlus className="w-3.5 h-3.5" />
                            <span>{compressing ? "Memproses..." : "Tambah Foto"}</span>
                          </button>
                        </>
                      )}
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={(e) => void handleMultiFileChange(e)}
                        className="hidden"
                      />
                    </div>
                  </div>

                  {showLinkInput && remainingSlots > 0 && (
                    <div className="flex gap-2">
                      <input
                        type="url"
                        maxLength={LIMITS.urlMax}
                        value={draftLinkUrl}
                        onChange={(e) => setDraftLinkUrl(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddStoryLink();
                          }
                        }}
                        placeholder="https://drive.google.com/file/d/.../view"
                        className="flex-1 h-[38px] rounded-lg border border-line-strong bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none focus:ring-2 focus:ring-sage-tint"
                      />
                      <button
                        type="button"
                        onClick={handleAddStoryLink}
                        className="h-[38px] px-3.5 rounded-lg bg-sage text-xs font-semibold text-white hover:bg-sage-hover shrink-0"
                      >
                        Tambah
                      </button>
                    </div>
                  )}

                  {totalStoryPhotos === 0 && !compressing && (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="rounded-xl border border-dashed border-line-strong bg-surface-subtle/50 hover:bg-sage-tint/40 hover:border-sage py-6 px-4 flex flex-col items-center justify-center gap-1.5 text-ink-muted hover:text-sage transition-colors"
                    >
                      <ImagePlus className="w-5 h-5" />
                      <span className="text-[13px] font-medium">
                        Pilih 1–{LIMITS.maxPhotosPerStory} foto sekaligus
                      </span>
                    </button>
                  )}

                  {(keptUrls.length > 0 || newUploads.length > 0 || newLinks.length > 0) && (
                    <div className="grid grid-cols-3 gap-2.5">
                      {keptUrls.map((url, idx) => (
                        <div
                          key={`kept-${idx}`}
                          className="relative aspect-square rounded-xl overflow-hidden border border-line bg-surface-subtle group"
                        >
                          <img
                            src={url}
                            alt={`Foto ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            aria-label="Hapus foto"
                            onClick={() =>
                              setKeptUrls((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-ink/75 text-white flex items-center justify-center hover:bg-danger transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                          <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-ink/60 text-[10px] font-semibold text-white tabular-nums">
                            {idx + 1}
                          </span>
                        </div>
                      ))}

                      {newUploads.map((up, idx) => (
                        <div
                          key={up.id}
                          className="relative aspect-square rounded-xl overflow-hidden border border-sage-border bg-surface-subtle"
                        >
                          <img
                            src={up.compressed.previewUrl}
                            alt={`Foto baru ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            aria-label="Hapus foto"
                            onClick={() => removeNewUpload(up.id)}
                            className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-ink/75 text-white flex items-center justify-center hover:bg-danger transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                          <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-sage/85 text-[10px] font-semibold text-white tabular-nums">
                            {formatBytes(up.compressed.compressedSize)}
                          </span>
                        </div>
                      ))}

                      {newLinks.map((lk, idx) => (
                        <div
                          key={lk.id}
                          className="relative aspect-square rounded-xl overflow-hidden border border-sage-border bg-surface-subtle"
                        >
                          <img
                            src={lk.preview}
                            alt={`Foto link ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            aria-label="Hapus foto"
                            onClick={() =>
                              setNewLinks((prev) => prev.filter((item) => item.id !== lk.id))
                            }
                            className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-ink/75 text-white flex items-center justify-center hover:bg-danger transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                          <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-ink/60 text-[10px] font-semibold text-white">
                            Link
                          </span>
                        </div>
                      ))}

                      {remainingSlots > 0 && (
                        <button
                          type="button"
                          disabled={compressing}
                          onClick={() => fileInputRef.current?.click()}
                          className="aspect-square rounded-xl border border-dashed border-line-strong bg-surface-subtle/40 hover:bg-sage-tint/40 hover:border-sage flex flex-col items-center justify-center gap-1 text-ink-soft hover:text-sage transition-colors disabled:opacity-60"
                        >
                          <ImagePlus className="w-5 h-5" />
                          <span className="text-[11px] font-medium">Tambah</span>
                        </button>
                      )}
                    </div>
                  )}

                  {detectedPhotoDate && date !== detectedPhotoDate.date && (
                    <div className="text-xs text-sage font-medium">
                      Tanggal foto terdeteksi: {formatDateIndo(detectedPhotoDate.date)}
                      <button
                        type="button"
                        onClick={() => {
                          setDate(detectedPhotoDate.date);
                          setDateFromPhoto(true);
                        }}
                        className="ml-2 underline font-semibold text-sage-hover"
                      >
                        Pakai tanggal
                      </button>
                    </div>
                  )}
                </div>

                <hr className="border-line my-1" />

                {/* Short video uploader (<30s, auto-compressed) */}
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-ink">
                      Video Pendek{" "}
                      <span className="text-ink-soft font-normal">
                        (&lt; {LIMITS.maxVideoDurationSec} detik, otomatis dikompres)
                      </span>
                    </span>
                    <button
                      type="button"
                      disabled={videoCompressing}
                      onClick={() => videoInputRef.current?.click()}
                      className="h-8 px-3 rounded-lg bg-blush border border-blush-border text-xs font-semibold text-blush-ink hover:bg-blush-accent hover:text-white transition-colors inline-flex items-center gap-1.5 disabled:opacity-60 shrink-0"
                    >
                      <Film className="w-3.5 h-3.5" />
                      <span>
                        {videoCompressing
                          ? `${videoProgress}%`
                          : newVideo || (existingVideoUrl && !removeExistingVideo)
                            ? "Ganti Video"
                            : "Tambah Video"}
                      </span>
                    </button>
                    <input
                      ref={videoInputRef}
                      type="file"
                      accept="video/*"
                      onChange={(e) => void handleVideoFileChange(e)}
                      className="hidden"
                    />
                  </div>

                  {videoCompressing && (
                    <div className="rounded-xl border border-blush-border bg-blush-soft p-3.5 flex flex-col gap-2">
                      <div className="flex items-center justify-between text-xs font-medium text-blush-ink">
                        <span>Mengompresi video agar ringan...</span>
                        <span className="tabular-nums font-semibold">{videoProgress}%</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-white overflow-hidden border border-blush-border/60">
                        <div
                          className="h-full bg-blush-accent transition-all duration-200 rounded-full"
                          style={{ width: `${Math.max(4, videoProgress)}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {!videoCompressing && newVideo && (
                    <div className="rounded-xl border border-blush-border bg-blush-soft/70 p-3 flex flex-col gap-2.5">
                      <video
                        src={newVideo.previewUrl}
                        controls
                        playsInline
                        className="w-full max-h-[220px] rounded-lg bg-black/90 object-contain"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted tabular-nums">
                        <span>
                          <strong className="text-blush-ink font-semibold">
                            {formatDuration(newVideo.durationSec)}
                          </strong>{" "}
                          · {formatBytes(newVideo.originalSize)} →{" "}
                          <strong className="text-sage font-semibold">
                            {formatBytes(newVideo.compressedSize)}
                          </strong>
                          {newVideo.originalSize > newVideo.compressedSize && (
                            <span className="ml-1.5 text-sage font-semibold">
                              (hemat{" "}
                              {Math.round(
                                (1 - newVideo.compressedSize / newVideo.originalSize) * 100
                              )}
                              %)
                            </span>
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={handleRemoveNewVideo}
                          className="font-semibold text-danger hover:underline"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  )}

                  {!videoCompressing && !newVideo && existingVideoUrl && !removeExistingVideo && (
                    <div className="rounded-xl border border-blush-border bg-blush-soft/70 p-3 flex flex-col gap-2.5">
                      <video
                        src={existingVideoUrl}
                        controls
                        playsInline
                        className="w-full max-h-[220px] rounded-lg bg-black/90 object-contain"
                      />
                      <div className="flex items-center justify-between gap-2 text-xs text-ink-muted tabular-nums">
                        <span>
                          Video tersimpan
                          {storyItem?.videoDurationSec
                            ? ` · ${formatDuration(storyItem.videoDurationSec)}`
                            : ""}
                          {storyItem?.videoCompressedKb ? ` · ${storyItem.videoCompressedKb} KB` : ""}
                        </span>
                        <button
                          type="button"
                          onClick={() => setRemoveExistingVideo(true)}
                          className="font-semibold text-danger hover:underline"
                        >
                          Hapus video
                        </button>
                      </div>
                    </div>
                  )}

                  {!videoCompressing && !newVideo && (!existingVideoUrl || removeExistingVideo) && (
                    <button
                      type="button"
                      onClick={() => videoInputRef.current?.click()}
                      className="rounded-xl border border-dashed border-blush-border bg-blush-soft/40 hover:bg-blush hover:border-blush-accent py-4 px-4 flex items-center justify-center gap-2 text-blush-ink/80 hover:text-blush-ink transition-colors"
                    >
                      <Film className="w-4 h-4" />
                      <span className="text-[13px] font-medium">
                        Pilih video pendek (&lt; {LIMITS.maxVideoDurationSec} detik)
                      </span>
                    </button>
                  )}
                </div>
              </>
            ) : (
              /* Legacy Place Edit Form */
              <>
                {mapsEnabled && <PlaceSearchInput onSelect={handleMapSelect} />}

                {lat !== null && lng !== null && (
                  <div className="rounded-lg border border-sage-border bg-sage-tint px-3 py-2 flex items-center justify-between gap-2 text-xs text-sage-hover">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{address || `${lat.toFixed(4)}, ${lng.toFixed(4)}`}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setLat(null);
                        setLng(null);
                        setAddress("");
                        setPlaceId("");
                      }}
                      className="font-semibold text-danger hover:underline shrink-0"
                    >
                      Hapus pin
                    </button>
                  </div>
                )}

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="place-name" className="text-[13px] font-semibold text-ink">
                    Nama Tempat
                  </label>
                  <input
                    id="place-name"
                    required
                    maxLength={LIMITS.placeNameMax}
                    value={placeName}
                    onChange={(e) => setPlaceName(e.target.value)}
                    placeholder="Taman Kota"
                    className="h-[42px] rounded-lg border border-line-strong bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none focus:ring-2 focus:ring-sage-tint"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="place-city" className="text-[13px] font-semibold text-ink">
                      Kota
                    </label>
                    <input
                      id="place-city"
                      required
                      maxLength={LIMITS.cityMax}
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Bandung"
                      className="h-[42px] rounded-lg border border-line-strong bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none focus:ring-2 focus:ring-sage-tint"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="place-date" className="text-[13px] font-semibold text-ink flex items-center justify-between gap-2">
                      <span>Tanggal</span>
                      {dateFromPhoto && (
                        <span className="text-[11px] font-medium text-sage">Dari foto</span>
                      )}
                    </label>
                    <input
                      id="place-date"
                      type="date"
                      required
                      value={date}
                      onChange={(e) => {
                        setDate(e.target.value);
                        setDateFromPhoto(false);
                      }}
                      className="h-[42px] rounded-lg border border-line-strong bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none focus:ring-2 focus:ring-sage-tint"
                    />
                  </div>
                </div>

                {detailedAge && (
                  <div className="rounded-xl border border-sage-border bg-sage-tint px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-sage-hover">
                      <Calendar className="w-4 h-4 shrink-0" />
                      <span>
                        Usia {childSettings.childName}: {detailedAge.full}
                      </span>
                    </span>
                    {detailedAge.dayCount !== null && (
                      <span className="text-xs font-medium text-sage tabular-nums">
                        Hari ke-{detailedAge.dayCount}
                      </span>
                    )}
                  </div>
                )}

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="place-note" className="text-[13px] font-semibold text-ink">
                    Catatan
                  </label>
                  <textarea
                    id="place-note"
                    maxLength={LIMITS.noteMax}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={`Reaksi ${childSettings.childName}...`}
                    className="min-h-[88px] rounded-lg border border-line-strong bg-white px-3 py-2.5 text-sm leading-relaxed text-ink focus:border-sage focus:outline-none focus:ring-2 focus:ring-sage-tint resize-y"
                  />
                </div>

                <hr className="border-line my-1" />

                <div className="flex flex-col gap-2">
                  <span className="text-[13px] font-semibold text-ink">Foto</span>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ["none", "Tanpa Foto"],
                        ["storage", "Upload"],
                        ["link", "Link Drive"],
                      ] as const
                    ).map(([mode, label]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setPhotoMode(mode)}
                        className={`min-h-[40px] px-2.5 rounded-lg border text-xs font-medium transition-colors ${
                          photoMode === mode
                            ? "border-sage bg-sage-tint text-sage-hover font-semibold"
                            : "border-line-strong bg-white text-ink-muted hover:bg-surface-subtle"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {existingPhoto && !removeExisting && (
                  <div className="rounded-lg border border-sage-border bg-sage-tint px-3.5 py-2 flex items-center justify-between gap-3 text-xs text-sage-hover">
                    <span>Foto tersimpan</span>
                    <button
                      type="button"
                      onClick={() => {
                        setRemoveExisting(true);
                        setPhotoMode("none");
                      }}
                      className="font-semibold text-danger hover:underline whitespace-nowrap"
                    >
                      Hapus
                    </button>
                  </div>
                )}

                {photoMode === "storage" && (
                  <div className="flex flex-col gap-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        id="photo-file"
                        type="file"
                        accept="image/*"
                        onChange={handleFileChange}
                        className="h-[42px] rounded-lg border border-line-strong bg-white px-2.5 py-2 text-xs text-ink"
                      />
                      <select
                        id="photo-fmt"
                        value={format}
                        onChange={(e) =>
                          handleFormatChange(e.target.value as "image/webp" | "image/jpeg")
                        }
                        className="h-[42px] rounded-lg border border-line-strong bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none focus:ring-2 focus:ring-sage-tint"
                      >
                        <option value="image/webp">WebP (hemat)</option>
                        <option value="image/jpeg">JPEG</option>
                      </select>
                    </div>

                    {compressing && (
                      <p className="text-xs text-ink-soft">Mengompresi...</p>
                    )}

                    {compressed && !compressing && (
                      <div className="rounded-xl border border-sage-border bg-sage-tint p-3 grid grid-cols-1 sm:grid-cols-[80px_1fr] gap-3 items-center">
                        <img
                          src={compressed.previewUrl}
                          alt="Pratinjau"
                          className="w-full sm:w-[80px] h-36 sm:h-[80px] rounded-lg object-cover bg-white"
                        />
                        <div className="text-xs text-ink-muted tabular-nums flex flex-col gap-1">
                          <span className="font-semibold text-sage-hover">
                            Hemat {savingPct}% · {compressed.compressedDims}
                          </span>
                          <span>
                            <strong className="font-mono font-medium text-ink">
                              {formatBytes(compressed.originalSize)}
                            </strong>{" "}
                            →{" "}
                            <strong className="font-mono font-medium text-ink">
                              {formatBytes(compressed.compressedSize)}
                            </strong>
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {photoMode === "link" && (
                  <input
                    id="photo-link"
                    type="url"
                    maxLength={LIMITS.urlMax}
                    value={linkRaw}
                    onChange={(e) => setLinkRaw(e.target.value)}
                    placeholder="https://drive.google.com/file/d/.../view"
                    className="h-[42px] rounded-lg border border-line-strong bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none focus:ring-2 focus:ring-sage-tint"
                  />
                )}
              </>
            )}

            {error && (
              <div className="rounded-lg border border-[#F2CCCC] bg-danger-tint px-3.5 py-2.5 text-xs text-danger">
                {error}
              </div>
            )}
          </div>

          <div className="px-6 py-3.5 border-t border-line bg-white flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-lg border border-line-strong bg-white text-sm font-semibold text-ink hover:bg-surface-subtle transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || compressing || videoCompressing}
              className="h-10 px-4 rounded-lg bg-sage text-sm font-semibold text-white hover:bg-sage-hover transition-colors disabled:opacity-60"
            >
              {saving ? "Menyimpan..." : videoCompressing ? "Mengompresi..." : "Simpan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
