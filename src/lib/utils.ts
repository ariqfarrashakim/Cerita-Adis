import { CompressedPhotoResult, CompressedVideoResult, LIMITS } from "./types";

export function safeUrl(url?: string): string {
  if (!url) return "";
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : "";
  } catch {
    return "";
  }
}

export function safeImageSrc(url?: string): string {
  if (!url) return "";
  if (/^data:image\/(webp|jpeg|jpg|png);base64,[A-Za-z0-9+/=]+$/.test(url)) {
    return url.length <= 350000 ? url : "";
  }
  return safeUrl(url);
}

export function safeVideoSrc(url?: string): string {
  if (!url) return "";
  if (/^data:video\/(mp4|webm);base64,[A-Za-z0-9+/=]+$/.test(url)) {
    return url.length <= LIMITS.maxInlineVideoChars ? url : "";
  }
  return safeUrl(url);
}

export function convertDriveVideoUrl(rawUrl: string): { url: string; isEmbed: boolean } {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return { url: "", isEmbed: false };
  const patterns = [
    /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/,
    /drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/,
    /drive\.google\.com\/uc\?(?:.*&)?id=([a-zA-Z0-9_-]+)/,
  ];
  for (const re of patterns) {
    const m = trimmed.match(re);
    if (m && m[1]) {
      return {
        url: `https://drive.google.com/file/d/${m[1]}/preview`,
        isEmbed: true,
      };
    }
  }
  const safe = safeUrl(trimmed);
  return { url: safe, isEmbed: false };
}

export function formatDuration(sec?: number | null): string {
  if (typeof sec !== "number" || !Number.isFinite(sec) || sec <= 0) return "0:00";
  const total = Math.round(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Gagal membaca foto."));
    };
    reader.onerror = () => reject(new Error("Gagal membaca foto."));
    reader.readAsDataURL(blob);
  });
}

export function convertDriveUrl(rawUrl: string): string {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return "";
  const patterns = [
    /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/,
    /drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/,
    /drive\.google\.com\/uc\?(?:.*&)?id=([a-zA-Z0-9_-]+)/,
  ];
  for (const re of patterns) {
    const m = trimmed.match(re);
    if (m && m[1]) {
      return `https://drive.google.com/thumbnail?id=${m[1]}&sz=w1000`;
    }
  }
  return safeUrl(trimmed);
}

export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function formatDateIndo(iso?: string): string {
  if (!iso) return "-";
  const parts = String(iso).split("-");
  if (parts.length !== 3) return iso;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export interface DetailedAge {
  years: number;
  months: number;
  days: number;
  short: string;
  full: string;
  dayCount: number | null;
  isBeforeBirth: boolean;
}

export function calculateDetailedAge(
  birthISO?: string,
  eventISO?: string
): DetailedAge | null {
  if (!birthISO || !eventISO) return null;
  const [by, bm, bd] = birthISO.split("-").map(Number);
  const [ey, em, ed] = eventISO.split("-").map(Number);
  const birth = new Date(by, bm - 1, bd);
  const ev = new Date(ey, em - 1, ed);
  if (Number.isNaN(birth.getTime()) || Number.isNaN(ev.getTime())) return null;

  const utcBirth = Date.UTC(by, bm - 1, bd);
  const utcEv = Date.UTC(ey, em - 1, ed);
  const diffDays = Math.round((utcEv - utcBirth) / 86400000);

  if (diffDays < 0) {
    const absDays = Math.abs(diffDays);
    return {
      years: 0,
      months: 0,
      days: absDays,
      short: `${absDays} hari sebelum lahir`,
      full: `${absDays} hari sebelum lahir`,
      dayCount: null,
      isBeforeBirth: true,
    };
  }

  let years = ev.getFullYear() - birth.getFullYear();
  let months = ev.getMonth() - birth.getMonth();
  let days = ev.getDate() - birth.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonth = new Date(ev.getFullYear(), ev.getMonth(), 0);
    days += prevMonth.getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const shortParts: string[] = [];
  const fullParts: string[] = [];
  if (years > 0) {
    shortParts.push(`${years} thn`);
    fullParts.push(`${years} tahun`);
  }
  if (months > 0) {
    shortParts.push(`${months} bln`);
    fullParts.push(`${months} bulan`);
  }
  if (days > 0 || shortParts.length === 0) {
    shortParts.push(`${days} hr`);
    fullParts.push(`${days} hari`);
  }

  return {
    years,
    months,
    days,
    short: shortParts.join(" "),
    full: fullParts.join(" "),
    dayCount: diffDays + 1,
    isBeforeBirth: false,
  };
}

export function calculateAgeLabel(birthISO?: string, eventISO?: string): string {
  return calculateDetailedAge(birthISO, eventISO)?.short || "";
}

export interface DetectedPhotoDate {
  date: string; // YYYY-MM-DD
  source: "exif" | "filename" | "modified";
}

function isValidCalendarDate(y: number, m: number, d: number): boolean {
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const check = new Date(y, m - 1, d);
  return (
    check.getFullYear() === y &&
    check.getMonth() === m - 1 &&
    check.getDate() === d
  );
}

function formatISODate(y: number, m: number, d: number): string {
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function readAscii(view: DataView, offset: number, length: number): string {
  let out = "";
  const end = Math.min(view.byteLength, offset + length);
  for (let i = offset; i < end; i++) {
    const ch = view.getUint8(i);
    if (ch === 0) break;
    out += String.fromCharCode(ch);
  }
  return out;
}

function parseExifDateString(raw: string): string | null {
  const m = raw.match(/^(\d{4}):(\d{2}):(\d{2})/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  return isValidCalendarDate(y, mo, d) ? formatISODate(y, mo, d) : null;
}

function parseJpegExifDate(buffer: ArrayBuffer): string | null {
  const view = new DataView(buffer);
  if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) return null;

  let offset = 2;
  while (offset + 4 <= view.byteLength) {
    const marker = view.getUint16(offset, false);
    if (marker === 0xffda || marker === 0xffd9) break; // SOS / EOI
    if ((marker & 0xff00) !== 0xff00) break;

    const length = view.getUint16(offset + 2, false);
    if (length < 2) break;

    if (marker === 0xffe1 && offset + 10 <= view.byteLength) {
      const exifHeader = readAscii(view, offset + 4, 4);
      if (exifHeader === "Exif") {
        const tiffStart = offset + 10;
        if (tiffStart + 8 > view.byteLength) return null;
        const endianMark = view.getUint16(tiffStart, false);
        const littleEndian = endianMark === 0x4949;
        if (!littleEndian && endianMark !== 0x4d4d) return null;
        if (view.getUint16(tiffStart + 2, littleEndian) !== 0x002a) return null;

        const firstIfdOffset = view.getUint32(tiffStart + 4, littleEndian);
        const readIfd = (relOffset: number) => {
          const ifdPos = tiffStart + relOffset;
          if (ifdPos + 2 > view.byteLength) return { date: null as string | null, exifPtr: 0 };
          const entries = view.getUint16(ifdPos, littleEndian);
          let dateStr: string | null = null;
          let fallbackDate: string | null = null;
          let exifPtr = 0;

          for (let i = 0; i < entries; i++) {
            const entryPos = ifdPos + 2 + i * 12;
            if (entryPos + 12 > view.byteLength) break;
            const tag = view.getUint16(entryPos, littleEndian);
            const count = view.getUint32(entryPos + 4, littleEndian);
            const valueOffset = entryPos + 8;

            if (tag === 0x8769) {
              exifPtr = view.getUint32(valueOffset, littleEndian);
            } else if (tag === 0x9003 || tag === 0x9004 || tag === 0x0132) {
              const strOffset = count > 4 ? tiffStart + view.getUint32(valueOffset, littleEndian) : valueOffset;
              if (strOffset < view.byteLength) {
                const parsed = parseExifDateString(readAscii(view, strOffset, count));
                if (parsed) {
                  if (tag === 0x9003) {
                    dateStr = parsed;
                  } else if (!fallbackDate) {
                    fallbackDate = parsed;
                  }
                }
              }
            }
          }
          return { date: dateStr || fallbackDate, exifPtr };
        };

        const ifd0 = readIfd(firstIfdOffset);
        if (ifd0.exifPtr > 0) {
          const exifIfd = readIfd(ifd0.exifPtr);
          if (exifIfd.date) return exifIfd.date;
        }
        if (ifd0.date) return ifd0.date;
      }
    }

    offset += 2 + length;
  }
  return null;
}

function parseDateFromFilename(name: string): string | null {
  // Match YYYY-MM-DD or YYYY_MM_DD (e.g. WhatsApp_Image_2026-12-14)
  const sepMatch = name.match(/(?:^|\D)(20\d{2})[-_.](\d{2})[-_.](\d{2})(?:\D|$)/);
  if (sepMatch) {
    const y = Number(sepMatch[1]);
    const mo = Number(sepMatch[2]);
    const d = Number(sepMatch[3]);
    if (isValidCalendarDate(y, mo, d)) return formatISODate(y, mo, d);
  }
  // Match compact YYYYMMDD (e.g. IMG_20261214_104332.jpg)
  const compactMatch = name.match(/(?:^|\D)(20\d{2})(\d{2})(\d{2})(?:\D|$)/);
  if (compactMatch) {
    const y = Number(compactMatch[1]);
    const mo = Number(compactMatch[2]);
    const d = Number(compactMatch[3]);
    if (isValidCalendarDate(y, mo, d)) return formatISODate(y, mo, d);
  }
  return null;
}

export async function extractPhotoDate(file: File): Promise<DetectedPhotoDate | null> {
  // 1. Try JPEG EXIF DateTimeOriginal / DateTimeDigitized / DateTime
  if (file.type === "image/jpeg" || /\.jpe?g$/i.test(file.name)) {
    try {
      const slice = file.slice(0, 131072);
      const buffer = await slice.arrayBuffer();
      const exifDate = parseJpegExifDate(buffer);
      if (exifDate) return { date: exifDate, source: "exif" };
    } catch {
      // Fall through to filename / lastModified
    }
  }

  // 2. Try filename pattern (IMG_20261214, WhatsApp_Image_2026-12-14, etc.)
  const fileNameDate = parseDateFromFilename(file.name);
  if (fileNameDate) return { date: fileNameDate, source: "filename" };

  // 3. Fallback to file.lastModified if plausible
  if (file.lastModified && file.lastModified > 0) {
    const d = new Date(file.lastModified);
    const now = Date.now() + 86400000;
    if (!Number.isNaN(d.getTime()) && d.getFullYear() >= 2020 && d.getTime() <= now) {
      return {
        date: formatISODate(d.getFullYear(), d.getMonth() + 1, d.getDate()),
        source: "modified",
      };
    }
  }

  return null;
}

export function formatBytes(bytes: number): string {
  if (!bytes && bytes !== 0) return "-";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function formatTimestamp(d: Date | null): string {
  if (!d) return "Belum ada";
  return d.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function friendlyAuthError(err: unknown): string {
  const e = err as { code?: string; message?: string };
  switch (e?.code) {
    case "auth/popup-blocked":
      return "Jendela login Google diblokir browser. Izinkan popup lalu coba lagi.";
    case "auth/popup-closed-by-user":
      return "Login dibatalkan sebelum selesai.";
    case "auth/invalid-email":
      return "Format email tidak valid.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Email atau password salah. Pastikan akun sudah aktif di Firebase.";
    case "auth/operation-not-allowed":
      return "Metode Email/Password belum diaktifkan di Firebase Console.";
    case "auth/too-many-requests":
      return "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.";
    case "auth/network-request-failed":
      return "Koneksi internet terputus. Coba periksa jaringan lalu ulangi.";
    default:
      return "Gagal masuk. Silakan coba beberapa saat lagi.";
  }
}

export function friendlyStorageError(err: unknown): string {
  const e = err as { code?: string; message?: string };
  if (
    e?.code === "storage/unauthorized" ||
    e?.code === "storage/unknown" ||
    e?.code === "storage/bucket-not-found"
  ) {
    return "Upload foto langsung belum aktif di server. Kamu bisa memilih opsi 'Link Eksternal' (mis. Google Drive) sebagai gantinya.";
  }
  return "Gagal mengunggah foto. Coba gunakan opsi 'Link Eksternal' (mis. Google Drive).";
}

export async function compressImage(
  file: File,
  maxDim = 800,
  quality = 0.65,
  mimeType = "image/webp",
  maxKb = 210
): Promise<CompressedPhotoResult> {
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("File gambar tidak dapat dibaca."));
      el.src = bitmapUrl;
    });

    const origW = img.naturalWidth;
    const origH = img.naturalHeight;

    const encodeAt = async (dimLimit: number, q: number) => {
      let targetW = origW;
      let targetH = origH;
      if (origW > dimLimit || origH > dimLimit) {
        if (origW >= origH) {
          targetW = dimLimit;
          targetH = Math.round((origH / origW) * dimLimit);
        } else {
          targetH = dimLimit;
          targetW = Math.round((origW / origH) * dimLimit);
        }
      }
      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Browser belum mendukung kompresi gambar.");
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);

      let chosenMime = mimeType;
      let blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, chosenMime, q));
      if (!blob || (chosenMime === "image/webp" && blob.type !== "image/webp")) {
        chosenMime = "image/jpeg";
        blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, chosenMime, q));
      }
      if (!blob) throw new Error("Gagal mengompresi foto.");
      return { blob, chosenMime, targetW, targetH };
    };

    let result = await encodeAt(maxDim, quality);
    const maxBytes = maxKb * 1024;
    if (result.blob.size > maxBytes) {
      const step1 = await encodeAt(maxDim, Math.min(quality, 0.52));
      if (step1.blob.size < result.blob.size) result = step1;
    }
    if (result.blob.size > maxBytes) {
      const step2 = await encodeAt(Math.min(maxDim, 640), 0.48);
      if (step2.blob.size < result.blob.size) result = step2;
    }

    const ext = result.chosenMime === "image/webp" ? "webp" : "jpg";
    const previewUrl = URL.createObjectURL(result.blob);
    return {
      blob: result.blob,
      previewUrl,
      mimeType: result.chosenMime,
      ext,
      originalSize: file.size,
      compressedSize: result.blob.size,
      originalDims: `${origW}×${origH}`,
      compressedDims: `${result.targetW}×${result.targetH}`,
    };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export function getVideoDuration(file: File): Promise<{ duration: number; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;

    const cleanup = () => {
      video.onloadedmetadata = null;
      video.onerror = null;
      video.removeAttribute("src");
      video.load();
      URL.revokeObjectURL(url);
    };

    video.onloadedmetadata = () => {
      const duration = video.duration;
      const width = video.videoWidth;
      const height = video.videoHeight;
      cleanup();
      if (!Number.isFinite(duration) || duration <= 0) {
        reject(new Error("Durasi video tidak dapat dibaca."));
        return;
      }
      resolve({ duration, width, height });
    };

    video.onerror = () => {
      cleanup();
      reject(new Error("File video tidak dapat dibaca oleh browser."));
    };

    video.src = url;
  });
}

function pickSupportedVideoMime(): { mimeType: string; ext: string } | null {
  if (typeof MediaRecorder === "undefined") return null;
  const candidates = [
    { mimeType: "video/webm;codecs=vp9,opus", ext: "webm" },
    { mimeType: "video/webm;codecs=vp8,opus", ext: "webm" },
    { mimeType: "video/webm", ext: "webm" },
    { mimeType: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", ext: "mp4" },
    { mimeType: "video/mp4", ext: "mp4" },
  ];
  for (const c of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
    } catch {
      // ignore unsupported
    }
  }
  return null;
}

export async function compressVideo(
  file: File,
  options?: {
    maxDurationSec?: number;
    maxDim?: number;
    onProgress?: (pct: number) => void;
  }
): Promise<CompressedVideoResult> {
  const maxDuration = options?.maxDurationSec ?? LIMITS.maxVideoDurationSec;
  const meta = await getVideoDuration(file);

  if (meta.duration >= maxDuration) {
    throw new Error(
      `Durasi video ${Math.ceil(meta.duration)} detik. Maksimal di bawah ${maxDuration} detik ya.`
    );
  }

  const maxDim = options?.maxDim ?? 480;
  const origW = meta.width || 480;
  const origH = meta.height || 480;
  let targetW = origW;
  let targetH = origH;
  if (origW > maxDim || origH > maxDim) {
    if (origW >= origH) {
      targetW = maxDim;
      targetH = Math.round((origH / origW) * maxDim);
    } else {
      targetH = maxDim;
      targetW = Math.round((origW / origH) * maxDim);
    }
  }
  // Ensure even dimensions for video encoders
  targetW = Math.max(2, targetW % 2 === 0 ? targetW : targetW - 1);
  targetH = Math.max(2, targetH % 2 === 0 ? targetH : targetH - 1);

  const chosenMime = pickSupportedVideoMime();
  if (!chosenMime) {
    const ext = file.type.includes("mp4") ? "mp4" : "webm";
    return {
      blob: file,
      previewUrl: URL.createObjectURL(file),
      mimeType: file.type || "video/mp4",
      ext,
      originalSize: file.size,
      compressedSize: file.size,
      durationSec: Number(meta.duration.toFixed(1)),
      originalDims: `${origW}×${origH}`,
      compressedDims: `${origW}×${origH}`,
    };
  }

  // Adaptive bitrate targeting compact size (~150-320 kbps depending on duration)
  const targetBytes = 480 * 1024; // ~480 KB target keeps video light & Firestore-friendly when short
  const audioBps = 32_000;
  const computedVideoBps = Math.floor((targetBytes * 8) / Math.max(meta.duration, 1)) - audioBps;
  const videoBitsPerSecond = Math.max(120_000, Math.min(340_000, computedVideoBps));

  const sourceUrl = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.src = sourceUrl;
  video.playsInline = true;
  video.preload = "auto";
  video.crossOrigin = "anonymous";

  let audioCtx: AudioContext | null = null;
  let rafId = 0;
  let safetyTimer = 0;

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new Error("Gagal memuat video untuk dikompres."));
      video.load();
    });

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Browser belum mendukung kompresi video.");

    const fps = 20;
    const canvasStream = canvas.captureStream(fps);
    const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

    // Capture audio track silently without playing to device speakers
    try {
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtxCtor) {
        audioCtx = new AudioCtxCtor();
        const source = audioCtx.createMediaElementSource(video);
        const dest = audioCtx.createMediaStreamDestination();
        source.connect(dest);
        // Intentionally do NOT connect to audioCtx.destination so speaker stays silent
        dest.stream.getAudioTracks().forEach((t) => tracks.push(t));
      } else {
        video.muted = true;
      }
    } catch {
      video.muted = true;
    }

    const combinedStream = new MediaStream(tracks);
    const chunks: BlobPart[] = [];
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(combinedStream, {
        mimeType: chosenMime.mimeType,
        videoBitsPerSecond,
        audioBitsPerSecond: audioBps,
      });
    } catch {
      recorder = new MediaRecorder(combinedStream, { videoBitsPerSecond });
    }

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const drawFrame = () => {
      ctx.drawImage(video, 0, 0, targetW, targetH);
      if (meta.duration > 0) {
        const pct = Math.min(99, Math.round((video.currentTime / meta.duration) * 100));
        options?.onProgress?.(pct);
      }
      if (!video.paused && !video.ended) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    const recordedBlob = await new Promise<Blob>((resolve, reject) => {
      recorder.onerror = () => reject(new Error("Gagal mengompresi video."));
      recorder.onstop = () => {
        const baseMime = chosenMime.ext === "mp4" ? "video/mp4" : "video/webm";
        resolve(new Blob(chunks, { type: baseMime }));
      };

      video.onended = () => {
        if (recorder.state !== "inactive") recorder.stop();
      };

      ctx.drawImage(video, 0, 0, targetW, targetH);
      recorder.start(250);

      void video.play().then(() => {
        drawFrame();
        safetyTimer = window.setTimeout(() => {
          if (!video.ended) video.pause();
          if (recorder.state !== "inactive") recorder.stop();
        }, Math.ceil((meta.duration + 2) * 1000));
      }).catch((err) => {
        if (recorder.state !== "inactive") recorder.stop();
        reject(err instanceof Error ? err : new Error("Gagal memutar video untuk kompresi."));
      });
    });

    options?.onProgress?.(100);

    // Keep original if it was somehow smaller than the re-encoded output
    const useOriginal = recordedBlob.size === 0 || recordedBlob.size >= file.size;
    const finalBlob = useOriginal ? file : recordedBlob;
    const finalMime = useOriginal
      ? file.type || (chosenMime.ext === "mp4" ? "video/mp4" : "video/webm")
      : recordedBlob.type;
    const finalExt = finalMime.includes("mp4") ? "mp4" : "webm";

    return {
      blob: finalBlob,
      previewUrl: URL.createObjectURL(finalBlob),
      mimeType: finalMime,
      ext: finalExt,
      originalSize: file.size,
      compressedSize: finalBlob.size,
      durationSec: Number(meta.duration.toFixed(1)),
      originalDims: `${origW}×${origH}`,
      compressedDims: useOriginal ? `${origW}×${origH}` : `${targetW}×${targetH}`,
    };
  } finally {
    if (rafId) cancelAnimationFrame(rafId);
    if (safetyTimer) window.clearTimeout(safetyTimer);
    video.pause();
    video.onended = null;
    video.onloadeddata = null;
    video.onerror = null;
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(sourceUrl);
    if (audioCtx) {
      void audioCtx.close().catch(() => {});
    }
  }
}
