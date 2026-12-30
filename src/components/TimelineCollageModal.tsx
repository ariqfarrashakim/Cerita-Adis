import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Film,
  LayoutGrid,
  Loader2,
  Share2,
  Sparkles,
  X,
} from "lucide-react";
import {
  ChildSettings,
  DEFAULT_CHILD_FULL_NAME,
  DEFAULT_CHILD_LOGO,
  DEFAULT_CHILD_NICKNAME,
  TimelineEntry,
} from "../lib/types";
import { calculateAgeLabel, formatDateIndo, formatDuration, safeImageSrc, safeVideoSrc } from "../lib/utils";

export type CollageMode = "month" | "custom" | "all";
export type CollageThemeId = "blush" | "sage" | "cream";
export type CollageLayoutId = "polaroid" | "grid" | "filmstrip";

export interface TimelineCollageModalProps {
  entries: TimelineEntry[];
  childSettings: ChildSettings;
  initialMode?: CollageMode;
  initialMonthKey?: string;
  onClose: () => void;
  onToast?: (msg: string, tone?: "info" | "error") => void;
}

interface CollageTheme {
  id: CollageThemeId;
  label: string;
  swatch: string;
  bgTop: string;
  bgMid: string;
  bgBot: string;
  glowA: string;
  glowB: string;
  frameStroke: string;
  accent: string;
  accentSoft: string;
  accentInk: string;
  ink: string;
  inkMuted: string;
  tapeA: string;
  tapeB: string;
  noteBg: string;
  noteLine: string;
  divider: string;
}

const THEMES: Record<CollageThemeId, CollageTheme> = {
  blush: {
    id: "blush",
    label: "Pastel Blush",
    swatch: "#E8A9BB",
    bgTop: "#FFF9FB",
    bgMid: "#F8EBF0",
    bgBot: "#EAF0EC",
    glowA: "rgba(217, 143, 164, 0.28)",
    glowB: "rgba(116, 152, 136, 0.14)",
    frameStroke: "#EBCED7",
    accent: "#C56B86",
    accentSoft: "#FBEBF0",
    accentInk: "#8F4159",
    ink: "#261E21",
    inkMuted: "#68585E",
    tapeA: "rgba(240, 198, 211, 0.82)",
    tapeB: "rgba(205, 224, 214, 0.80)",
    noteBg: "#FFF5F8",
    noteLine: "#F1DAE1",
    divider: "#E4C8D1",
  },
  sage: {
    id: "sage",
    label: "Sage Garden",
    swatch: "#6F9684",
    bgTop: "#F9FBFA",
    bgMid: "#EAF1ED",
    bgBot: "#F6EFE9",
    glowA: "rgba(70, 107, 91, 0.18)",
    glowB: "rgba(217, 143, 164, 0.14)",
    frameStroke: "#CEDCD4",
    accent: "#466B5B",
    accentSoft: "#E7F0EB",
    accentInk: "#2E4C3F",
    ink: "#1D2421",
    inkMuted: "#55645D",
    tapeA: "rgba(190, 214, 200, 0.84)",
    tapeB: "rgba(238, 211, 203, 0.80)",
    noteBg: "#F3F8F5",
    noteLine: "#D7E4DC",
    divider: "#C8D7CE",
  },
  cream: {
    id: "cream",
    label: "Warm Cream",
    swatch: "#DFB89A",
    bgTop: "#FFFDF7",
    bgMid: "#F7ECE1",
    bgBot: "#F6E9EB",
    glowA: "rgba(222, 174, 134, 0.24)",
    glowB: "rgba(217, 143, 164, 0.16)",
    frameStroke: "#E7D5C6",
    accent: "#A86950",
    accentSoft: "#F9EFE7",
    accentInk: "#7B4631",
    ink: "#2B221D",
    inkMuted: "#6F5D52",
    tapeA: "rgba(236, 208, 181, 0.84)",
    tapeB: "rgba(239, 205, 214, 0.80)",
    noteBg: "#FDF7F0",
    noteLine: "#EBDDD0",
    divider: "#E1CEBE",
  },
};

interface CollageItem {
  id: string;
  entryKey: string;
  date: string;
  title: string;
  body: string;
  placeLabel: string;
  mediaKind: "photo" | "video" | "note";
  photoSrc?: string;
  videoSrc?: string;
  videoDurationSec?: number | null;
}

interface SlideSpec {
  id: string;
  kind: "cover" | "collage";
  label: string;
  items: CollageItem[];
  allItemsForCover?: CollageItem[];
  stats?: {
    entriesCount: number;
    mediaCount: number;
    citiesCount: number;
    dateRange: string;
    ageText: string;
  };
}

const CARD_W = 1080;
const CARD_H = 1920;

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | HTMLCanvasElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const iw = source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const ih = source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
  if (!iw || !ih) return;
  const targetRatio = dw / dh;
  const srcRatio = iw / ih;
  let sx = 0;
  let sy = 0;
  let sw = iw;
  let sh = ih;
  if (srcRatio > targetRatio) {
    sw = ih * targetRatio;
    sx = (iw - sw) / 2;
  } else {
    sh = iw / targetRatio;
    sy = (ih - sh) / 2;
  }
  ctx.drawImage(source, sx, sy, sw, sh, dx, dy, dw, dh);
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return [];
  const words = cleaned.split(" ");
  const lines: string[] = [];
  let current = "";
  for (let i = 0; i < words.length; i++) {
    const candidate = current ? `${current} ${words[i]}` : words[i];
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = words[i];
      if (lines.length === maxLines) break;
    }
  }
  if (lines.length < maxLines && current) lines.push(current);

  const joined = lines.join(" ");
  if (lines.length > 0 && joined.length < cleaned.length) {
    let last = lines[lines.length - 1];
    while (last.length > 3 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1).trimEnd();
    }
    lines[lines.length - 1] = `${last}…`;
  }
  return lines;
}

function formatShortDate(iso?: string): string {
  if (!iso) return "";
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

function formatMonthLabel(monthKey: string): string {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) return "Lainnya";
  const [y, m] = monthKey.split("-").map(Number);
  const dt = new Date(y, m - 1, 1);
  if (Number.isNaN(dt.getTime())) return monthKey;
  return dt.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
}

function formatDateRangeLabel(items: CollageItem[]): string {
  const dates = items.map((i) => i.date).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  if (dates.length === 0) return "";
  const first = dates[0];
  const last = dates[dates.length - 1];
  if (first === last) return formatDateIndo(first);
  const f = new Date(Number(first.slice(0, 4)), Number(first.slice(5, 7)) - 1, Number(first.slice(8, 10)));
  const l = new Date(Number(last.slice(0, 4)), Number(last.slice(5, 7)) - 1, Number(last.slice(8, 10)));
  if (f.getFullYear() === l.getFullYear() && f.getMonth() === l.getMonth()) {
    return `${f.getDate()}–${l.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}`;
  }
  if (f.getFullYear() === l.getFullYear()) {
    return `${f.toLocaleDateString("id-ID", { day: "numeric", month: "short" })} – ${l.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}`;
  }
  return `${f.toLocaleDateString("id-ID", { month: "short", year: "numeric" })} – ${l.toLocaleDateString("id-ID", { month: "short", year: "numeric" })}`;
}

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 36) || "kolase"
  );
}

function loadImage(src: string, useCors: boolean): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (useCors) img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Image load failed"));
    img.src = src;
  });
}

function captureVideoFrame(src: string): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    const isRemote = /^https?:\/\//i.test(src) && !src.startsWith(window.location.origin);
    if (isRemote) video.crossOrigin = "anonymous";
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";

    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error("Video frame timeout"));
    }, 4500);

    const cleanup = () => {
      window.clearTimeout(timer);
      video.onloadeddata = null;
      video.onseeked = null;
      video.onerror = null;
      video.removeAttribute("src");
      video.load();
    };

    const grab = () => {
      if (settled) return;
      settled = true;
      try {
        const w = Math.min(720, video.videoWidth || 480);
        const h = Math.round(((video.videoHeight || 480) / (video.videoWidth || 480)) * w);
        const c = document.createElement("canvas");
        c.width = Math.max(2, w);
        c.height = Math.max(2, h);
        const ctx = c.getContext("2d");
        if (!ctx) throw new Error("No context");
        ctx.drawImage(video, 0, 0, c.width, c.height);
        // Probe taint safety
        ctx.getImageData(0, 0, 1, 1);
        cleanup();
        resolve(c);
      } catch (err) {
        cleanup();
        reject(err);
      }
    };

    video.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error("Video load failed"));
    };

    video.onloadeddata = () => {
      const targetTime = Math.min(0.35, Math.max(0, (video.duration || 0) * 0.1));
      if (targetTime > 0.02) {
        video.onseeked = grab;
        try {
          video.currentTime = targetTime;
        } catch {
          grab();
        }
      } else {
        grab();
      }
    };

    video.src = src;
  });
}

function drawSparkle(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.quadraticCurveTo(0, 0, 0, r);
  ctx.quadraticCurveTo(0, 0, -r, 0);
  ctx.quadraticCurveTo(0, 0, 0, -r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHeart(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, color: string) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.35);
  ctx.bezierCurveTo(s * 0.65, -s * 0.2, s * 0.55, -s * 0.72, 0, -s * 0.32);
  ctx.bezierCurveTo(-s * 0.55, -s * 0.72, -s * 0.65, -s * 0.2, 0, s * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawWashiTape(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  angleDeg: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((angleDeg * Math.PI) / 180);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-w / 2, -h / 2);
  ctx.lineTo(w / 2, -h / 2 + 2);
  ctx.lineTo(w / 2 - 4, h / 2);
  ctx.lineTo(-w / 2 + 3, h / 2 - 2);
  ctx.closePath();
  ctx.fill();
  // Subtle diagonal texture lines
  ctx.strokeStyle = "rgba(255,255,255,0.28)";
  ctx.lineWidth = 2;
  for (let x = -w / 2 + 12; x < w / 2 - 6; x += 18) {
    ctx.beginPath();
    ctx.moveTo(x, -h / 2 + 2);
    ctx.lineTo(x + 7, h / 2 - 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBackground(ctx: CanvasRenderingContext2D, theme: CollageTheme) {
  const bg = ctx.createLinearGradient(0, 0, 0, CARD_H);
  bg.addColorStop(0, theme.bgTop);
  bg.addColorStop(0.5, theme.bgMid);
  bg.addColorStop(1, theme.bgBot);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  const glow1 = ctx.createRadialGradient(CARD_W * 0.85, CARD_H * 0.08, 40, CARD_W * 0.85, CARD_H * 0.08, 680);
  glow1.addColorStop(0, theme.glowA);
  glow1.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  const glow2 = ctx.createRadialGradient(CARD_W * 0.14, CARD_H * 0.9, 40, CARD_W * 0.14, CARD_H * 0.9, 680);
  glow2.addColorStop(0, theme.glowB);
  glow2.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Subtle dot-grid texture for diary paper feel
  ctx.save();
  ctx.fillStyle = theme.accent;
  ctx.globalAlpha = 0.045;
  for (let y = 96; y < CARD_H - 96; y += 54) {
    for (let x = 84; x < CARD_W - 84; x += 54) {
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Inner editorial frame
  ctx.save();
  roundRectPath(ctx, 42, 42, CARD_W - 84, CARD_H - 84, 40);
  ctx.strokeStyle = theme.frameStroke;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();

  // Tiny corner sparkles
  drawSparkle(ctx, 88, 92, 11, theme.accent + "55");
  drawSparkle(ctx, CARD_W - 88, 92, 11, theme.accent + "55");
  drawSparkle(ctx, 88, CARD_H - 92, 9, theme.accent + "45");
  drawSparkle(ctx, CARD_W - 88, CARD_H - 92, 9, theme.accent + "45");
}

function drawPlayBadge(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, durationText?: string) {
  ctx.save();
  ctx.fillStyle = "rgba(24, 18, 20, 0.56)";
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.88)";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  const ts = radius * 0.44;
  ctx.beginPath();
  ctx.moveTo(cx - ts * 0.55, cy - ts * 0.85);
  ctx.lineTo(cx + ts * 1.0, cy);
  ctx.lineTo(cx - ts * 0.55, cy + ts * 0.85);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  if (durationText) {
    ctx.save();
    ctx.font = '600 18px "Plus Jakarta Sans", system-ui, sans-serif';
    const tw = ctx.measureText(durationText).width;
    const pw = tw + 18;
    const ph = 28;
    roundRectPath(ctx, cx - pw / 2, cy + radius + 8, pw, ph, 14);
    ctx.fillStyle = "rgba(24, 18, 20, 0.62)";
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(durationText, cx, cy + radius + 8 + ph / 2);
    ctx.restore();
  }
}

function drawTileContent(
  ctx: CanvasRenderingContext2D,
  item: CollageItem,
  media: HTMLImageElement | HTMLCanvasElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  theme: CollageTheme,
  showLabel: boolean,
  compact: boolean
) {
  ctx.save();
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.clip();

  if (media) {
    drawCoverImage(ctx, media, x, y, w, h);

    if (item.mediaKind === "video") {
      const r = compact ? 22 : 30;
      drawPlayBadge(
        ctx,
        x + w / 2,
        y + h / 2 - (compact ? 6 : 10),
        r,
        item.videoDurationSec ? formatDuration(item.videoDurationSec) : undefined
      );
    }

    if (showLabel) {
      const gradH = Math.min(h * 0.45, compact ? 92 : 120);
      const grad = ctx.createLinearGradient(0, y + h - gradH, 0, y + h);
      grad.addColorStop(0, "rgba(22, 16, 18, 0)");
      grad.addColorStop(1, "rgba(22, 16, 18, 0.66)");
      ctx.fillStyle = grad;
      ctx.fillRect(x, y + h - gradH, w, gradH);

      const dateStr = formatShortDate(item.date);
      const pad = compact ? 14 : 20;
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = "rgba(255,255,255,0.88)";
      ctx.font = `600 ${compact ? 17 : 20}px "Plus Jakarta Sans", system-ui, sans-serif`;
      if (dateStr) {
        ctx.fillText(dateStr, x + pad, y + h - pad - (compact ? 22 : 26));
      }
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `600 ${compact ? 20 : 25}px "Fraunces", Georgia, serif`;
      const tLines = wrapLines(ctx, item.title, w - pad * 2, 1);
      ctx.fillText(tLines[0] || item.title, x + pad, y + h - pad);
    }
  } else {
    // Styled pastel note / video placeholder card
    ctx.fillStyle = theme.noteBg;
    ctx.fillRect(x, y, w, h);

    // Notebook lines
    ctx.strokeStyle = theme.noteLine;
    ctx.lineWidth = 1.6;
    const step = compact ? 30 : 38;
    for (let ly = y + step * 1.6; ly < y + h - 20; ly += step) {
      ctx.beginPath();
      ctx.moveTo(x + 20, ly);
      ctx.lineTo(x + w - 20, ly);
      ctx.stroke();
    }

    const pad = compact ? 18 : 28;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";

    if (item.mediaKind === "video") {
      drawPlayBadge(
        ctx,
        x + pad + 20,
        y + pad + 22,
        20,
        undefined
      );
      ctx.fillStyle = theme.accentInk;
      ctx.font = `700 ${compact ? 16 : 19}px "Plus Jakarta Sans", system-ui, sans-serif`;
      const durText = item.videoDurationSec ? `Video · ${formatDuration(item.videoDurationSec)}` : "Video";
      ctx.fillText(durText, x + pad + 50, y + pad + 28);
    } else {
      ctx.fillStyle = theme.accent + "55";
      ctx.font = `italic 600 ${compact ? 56 : 74}px "Fraunces", Georgia, serif`;
      ctx.fillText("“", x + pad - 2, y + pad + (compact ? 38 : 50));
    }

    const titleY = y + pad + (compact ? 72 : 92);
    ctx.fillStyle = theme.ink;
    const titleSize = compact ? 22 : 29;
    ctx.font = `italic 600 ${titleSize}px "Fraunces", Georgia, serif`;
    const maxTitleLines = h < 260 ? 2 : 3;
    const titleLines = wrapLines(ctx, item.title, w - pad * 2, maxTitleLines);
    let cy = titleY;
    for (const line of titleLines) {
      ctx.fillText(line, x + pad, cy);
      cy += titleSize * 1.24;
    }

    if (item.body && cy < y + h - 56) {
      cy += 6;
      const bodySize = compact ? 16 : 21;
      const bodyLH = bodySize * 1.38;
      const availLines = Math.max(1, Math.min(4, Math.floor((y + h - 46 - cy) / bodyLH)));
      ctx.fillStyle = theme.inkMuted;
      ctx.font = `400 ${bodySize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      const bodyLines = wrapLines(ctx, item.body, w - pad * 2, availLines);
      for (const line of bodyLines) {
        ctx.fillText(line, x + pad, cy);
        cy += bodyLH;
      }
    }

    if (showLabel && item.date) {
      ctx.fillStyle = theme.accentInk;
      ctx.font = `600 ${compact ? 16 : 19}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillText(formatShortDate(item.date), x + pad, y + h - (compact ? 16 : 22));
    }
  }

  ctx.restore();
}

function drawFooter(
  ctx: CanvasRenderingContext2D,
  childSettings: ChildSettings,
  theme: CollageTheme,
  slideIdx: number,
  totalSlides: number
) {
  const footerLineY = CARD_H - 160;
  ctx.save();
  ctx.strokeStyle = theme.divider;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(190, footerLineY);
  ctx.lineTo(CARD_W - 190, footerLineY);
  ctx.stroke();

  const isAdis =
    childSettings.childName.trim().toLowerCase() === DEFAULT_CHILD_NICKNAME.toLowerCase();
  const fullLabel = isAdis ? DEFAULT_CHILD_FULL_NAME : `Kenangan ${childSettings.childName}`;

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '600 28px "Fraunces", Georgia, serif';
  ctx.fillStyle = theme.accentInk;
  ctx.fillText(fullLabel, CARD_W / 2, footerLineY + 50);

  const sub =
    totalSlides > 1
      ? `cerita ${childSettings.childName.toLowerCase()}  ·  ${slideIdx + 1} / ${totalSlides}`
      : `cerita ${childSettings.childName.toLowerCase()}`;
  ctx.font = '500 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = theme.inkMuted;
  ctx.fillText(sub, CARD_W / 2, footerLineY + 92);
  ctx.restore();
}

function drawHeader(
  ctx: CanvasRenderingContext2D,
  childSettings: ChildSettings,
  logoImg: HTMLImageElement | null,
  theme: CollageTheme,
  title: string,
  subtitle: string
): number {
  let y = 114;

  // Brand row
  ctx.save();
  const brandLabel = `Cerita ${childSettings.childName}`;
  ctx.font = '600 32px "Fraunces", Georgia, serif';
  const brandW = ctx.measureText(brandLabel).width;
  const logoSize = logoImg ? 56 : 0;
  const gap = logoImg ? 14 : 0;
  const totalW = logoSize + gap + brandW;
  const startX = (CARD_W - totalW) / 2;
  if (logoImg) {
    ctx.drawImage(logoImg, startX, y - logoSize / 2, logoSize, logoSize);
  }
  ctx.fillStyle = theme.inkMuted;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(brandLabel, startX + logoSize + gap, y + 1);
  ctx.restore();

  y += 66;

  // Big editorial title
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const tSize = title.length > 26 ? 54 : title.length > 18 ? 64 : 74;
  ctx.font = `600 ${tSize}px "Fraunces", Georgia, serif`;
  ctx.fillStyle = theme.ink;
  const lines = wrapLines(ctx, title, CARD_W - 180, 2);
  for (const line of lines) {
    ctx.fillText(line, CARD_W / 2, y);
    y += tSize * 1.1;
  }
  ctx.restore();

  if (subtitle) {
    y += 10;
    ctx.save();
    ctx.font = '600 26px "Plus Jakarta Sans", system-ui, sans-serif';
    const sw = Math.min(CARD_W - 220, ctx.measureText(subtitle).width + 54);
    roundRectPath(ctx, (CARD_W - sw) / 2, y - 30, sw, 48, 24);
    ctx.fillStyle = theme.accentSoft;
    ctx.fill();
    ctx.strokeStyle = theme.frameStroke;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = theme.accentInk;
    const subLines = wrapLines(ctx, subtitle, CARD_W - 240, 1);
    ctx.fillText(subLines[0] || subtitle, CARD_W / 2, y - 5);
    ctx.restore();
    y += 42;
  } else {
    y += 20;
  }

  return y;
}

function getGridRects(
  count: number,
  x: number,
  y: number,
  w: number,
  h: number,
  gap: number
): Array<{ x: number; y: number; w: number; h: number }> {
  const rects: Array<{ x: number; y: number; w: number; h: number }> = [];
  if (count <= 0) return rects;
  if (count === 1) {
    rects.push({ x, y: y + h * 0.08, w, h: h * 0.84 });
  } else if (count === 2) {
    const ch = (h - gap) / 2;
    rects.push({ x, y, w, h: ch });
    rects.push({ x, y: y + ch + gap, w, h: ch });
  } else if (count === 3) {
    const topH = Math.round(h * 0.56);
    const botH = h - topH - gap;
    const cw = (w - gap) / 2;
    rects.push({ x, y, w, h: topH });
    rects.push({ x, y: y + topH + gap, w: cw, h: botH });
    rects.push({ x: x + cw + gap, y: y + topH + gap, w: cw, h: botH });
  } else if (count === 4) {
    const cw = (w - gap) / 2;
    const ch = (h - gap) / 2;
    for (let i = 0; i < 4; i++) {
      rects.push({
        x: x + (i % 2) * (cw + gap),
        y: y + Math.floor(i / 2) * (ch + gap),
        w: cw,
        h: ch,
      });
    }
  } else if (count === 5) {
    const topH = Math.round(h * 0.44);
    const rowH = (h - topH - gap * 2) / 2;
    const cw = (w - gap) / 2;
    rects.push({ x, y, w, h: topH });
    for (let i = 0; i < 4; i++) {
      rects.push({
        x: x + (i % 2) * (cw + gap),
        y: y + topH + gap + Math.floor(i / 2) * (rowH + gap),
        w: cw,
        h: rowH,
      });
    }
  } else if (count === 6) {
    const cw = (w - gap) / 2;
    const ch = (h - gap * 2) / 3;
    for (let i = 0; i < 6; i++) {
      rects.push({
        x: x + (i % 2) * (cw + gap),
        y: y + Math.floor(i / 2) * (ch + gap),
        w: cw,
        h: ch,
      });
    }
  } else if (count === 7) {
    const topH = Math.round(h * 0.36);
    const rowH = (h - topH - gap * 2) / 2;
    const cw3 = (w - gap * 2) / 3;
    rects.push({ x, y, w, h: topH });
    for (let i = 0; i < 6; i++) {
      rects.push({
        x: x + (i % 3) * (cw3 + gap),
        y: y + topH + gap + Math.floor(i / 3) * (rowH + gap),
        w: cw3,
        h: rowH,
      });
    }
  } else if (count === 8) {
    const r0 = Math.round(h * 0.34);
    const r1 = Math.round((h - r0 - gap * 2) / 2);
    const r2 = h - r0 - r1 - gap * 2;
    const cw2 = (w - gap) / 2;
    const cw3 = (w - gap * 2) / 3;
    rects.push({ x, y, w: cw2, h: r0 });
    rects.push({ x: x + cw2 + gap, y, w: cw2, h: r0 });
    for (let i = 0; i < 3; i++) {
      rects.push({ x: x + i * (cw3 + gap), y: y + r0 + gap, w: cw3, h: r1 });
    }
    for (let i = 0; i < 3; i++) {
      rects.push({ x: x + i * (cw3 + gap), y: y + r0 + r1 + gap * 2, w: cw3, h: r2 });
    }
  } else {
    const cw = (w - gap * 2) / 3;
    const ch = (h - gap * 2) / 3;
    for (let i = 0; i < Math.min(9, count); i++) {
      rects.push({
        x: x + (i % 3) * (cw + gap),
        y: y + Math.floor(i / 3) * (ch + gap),
        w: cw,
        h: ch,
      });
    }
  }
  return rects;
}

interface PolaroidSlot {
  cx: number;
  cy: number;
  w: number;
  h: number;
  angle: number;
}

function getPolaroidSlots(count: number, areaTop: number, areaH: number): PolaroidSlot[] {
  const cyMid = areaTop + areaH / 2;
  if (count === 1) {
    return [{ cx: CARD_W / 2, cy: cyMid, w: 790, h: 980, angle: -1.5 }];
  }
  if (count === 2) {
    return [
      { cx: 430, cy: areaTop + areaH * 0.30, w: 610, h: 630, angle: -3.8 },
      { cx: 650, cy: areaTop + areaH * 0.72, w: 610, h: 630, angle: 3.4 },
    ];
  }
  if (count === 3) {
    return [
      { cx: 360, cy: areaTop + areaH * 0.25, w: 500, h: 560, angle: -4.2 },
      { cx: 745, cy: areaTop + areaH * 0.42, w: 470, h: 540, angle: 3.6 },
      { cx: 410, cy: areaTop + areaH * 0.75, w: 540, h: 540, angle: -1.8 },
    ];
  }
  if (count === 4) {
    return [
      { cx: 320, cy: areaTop + areaH * 0.26, w: 440, h: 520, angle: -3.5 },
      { cx: 760, cy: areaTop + areaH * 0.24, w: 435, h: 520, angle: 2.9 },
      { cx: 330, cy: areaTop + areaH * 0.74, w: 435, h: 520, angle: 2.4 },
      { cx: 760, cy: areaTop + areaH * 0.73, w: 440, h: 520, angle: -3.0 },
    ];
  }
  if (count === 5) {
    return [
      { cx: 310, cy: areaTop + areaH * 0.19, w: 390, h: 430, angle: -3.6 },
      { cx: 765, cy: areaTop + areaH * 0.20, w: 390, h: 430, angle: 3.2 },
      { cx: 540, cy: areaTop + areaH * 0.51, w: 430, h: 430, angle: -1.2 },
      { cx: 310, cy: areaTop + areaH * 0.82, w: 390, h: 430, angle: 2.6 },
      { cx: 770, cy: areaTop + areaH * 0.81, w: 390, h: 430, angle: -2.8 },
    ];
  }
  if (count === 6) {
    const slots: PolaroidSlot[] = [];
    const angles = [-3.2, 2.8, 2.2, -2.6, -2.4, 3.0];
    for (let i = 0; i < 6; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      slots.push({
        cx: col === 0 ? 322 : 758,
        cy: areaTop + areaH * (0.175 + row * 0.325),
        w: 392,
        h: 412,
        angle: angles[i],
      });
    }
    return slots;
  }
  // 7–9 polaroids in playful 3-column scatter
  const slots: PolaroidSlot[] = [];
  const angles = [-3.4, 1.8, 3.2, 2.4, -2.1, -3.0, -2.2, 2.7, -1.6];
  const rows = Math.ceil(count / 3);
  for (let i = 0; i < Math.min(9, count); i++) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const itemsInRow = row === rows - 1 ? count - row * 3 : 3;
    const xOffset = itemsInRow === 3 ? 210 + col * 330 : itemsInRow === 2 ? 360 + col * 360 : 540;
    const yStep = areaH / rows;
    slots.push({
      cx: xOffset,
      cy: areaTop + yStep * row + yStep / 2,
      w: 300,
      h: Math.min(370, yStep - 24),
      angle: angles[i % angles.length],
    });
  }
  return slots;
}

function renderCoverSlide(
  canvas: HTMLCanvasElement,
  slide: SlideSpec,
  childSettings: ChildSettings,
  theme: CollageTheme,
  logoImg: HTMLImageElement | null,
  mediaMap: Map<string, HTMLImageElement | HTMLCanvasElement | null>,
  title: string,
  subtitle: string
) {
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas tidak tersedia");

  drawBackground(ctx, theme);

  // Soft decorative halo circles
  ctx.save();
  ctx.beginPath();
  ctx.arc(CARD_W / 2, 740, 405, 0, Math.PI * 2);
  ctx.fillStyle = theme.accentSoft;
  ctx.globalAlpha = 0.65;
  ctx.fill();
  ctx.restore();

  // Brand top
  let y = 132;
  ctx.save();
  const logoSize = logoImg ? 92 : 0;
  if (logoImg) {
    ctx.drawImage(logoImg, (CARD_W - logoSize) / 2, y - logoSize / 2, logoSize, logoSize);
    y += 78;
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = 'italic 600 32px "Fraunces", Georgia, serif';
  ctx.fillStyle = theme.accentInk;
  ctx.fillText(`Diary ${childSettings.childName}`, CARD_W / 2, y);
  ctx.restore();

  // Featured polaroid fan (up to 3 media items)
  const previewItems = (slide.allItemsForCover || []).filter((it) => mediaMap.get(it.id)).slice(0, 3);
  const fanCenterY = 670;
  if (previewItems.length > 0) {
    const configs =
      previewItems.length === 1
        ? [{ dx: 0, dy: 0, angle: -2, w: 590, h: 680 }]
        : previewItems.length === 2
        ? [
            { dx: -150, dy: -16, angle: -7, w: 460, h: 560 },
            { dx: 155, dy: 24, angle: 6.5, w: 460, h: 560 },
          ]
        : [
            { dx: -215, dy: 22, angle: -9.5, w: 390, h: 490 },
            { dx: 215, dy: 30, angle: 8.5, w: 390, h: 490 },
            { dx: 0, dy: -22, angle: -1.5, w: 440, h: 540 },
          ];

    // Reorder so center item paints on top
    previewItems.forEach((it, idx) => {
      const cfg = configs[idx];
      const media = mediaMap.get(it.id) || null;
      ctx.save();
      ctx.translate(CARD_W / 2 + cfg.dx, fanCenterY + cfg.dy);
      ctx.rotate((cfg.angle * Math.PI) / 180);

      ctx.save();
      ctx.shadowColor = "rgba(38, 28, 32, 0.16)";
      ctx.shadowBlur = 42;
      ctx.shadowOffsetY = 20;
      ctx.fillStyle = "#FFFFFF";
      roundRectPath(ctx, -cfg.w / 2, -cfg.h / 2, cfg.w, cfg.h, 24);
      ctx.fill();
      ctx.restore();

      const pad = 20;
      const bottomPad = 68;
      drawTileContent(
        ctx,
        it,
        media,
        -cfg.w / 2 + pad,
        -cfg.h / 2 + pad,
        cfg.w - pad * 2,
        cfg.h - pad - bottomPad,
        14,
        theme,
        false,
        true
      );
      if (it.date) {
        ctx.fillStyle = theme.inkMuted;
        ctx.font = '600 20px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(formatShortDate(it.date), 0, cfg.h / 2 - bottomPad / 2);
      }
      drawWashiTape(ctx, 0, -cfg.h / 2 + 4, 118, 30, idx % 2 === 0 ? -4 : 5, idx % 2 === 0 ? theme.tapeA : theme.tapeB);
      ctx.restore();
    });
  }

  // Main Cover Title
  let textY = 1130;
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const tSize = title.length > 22 ? 68 : 82;
  ctx.font = `600 ${tSize}px "Fraunces", Georgia, serif`;
  ctx.fillStyle = theme.ink;
  const tLines = wrapLines(ctx, title, CARD_W - 180, 2);
  for (const line of tLines) {
    ctx.fillText(line, CARD_W / 2, textY);
    textY += tSize * 1.1;
  }
  ctx.restore();

  if (subtitle) {
    textY += 16;
    ctx.save();
    ctx.font = '500 32px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = theme.inkMuted;
    ctx.textAlign = "center";
    const subLines = wrapLines(ctx, subtitle, CARD_W - 220, 2);
    for (const line of subLines) {
      ctx.fillText(line, CARD_W / 2, textY);
      textY += 44;
    }
    ctx.restore();
  }

  // Tiny heart divider
  drawHeart(ctx, CARD_W / 2, textY + 28, 22, theme.accent + "99");

  // Summary stats card
  if (slide.stats) {
    const statY = Math.max(textY + 72, 1380);
    const boxW = CARD_W - 190;
    const boxH = 190;
    const boxX = (CARD_W - boxW) / 2;

    ctx.save();
    ctx.shadowColor = "rgba(38, 28, 32, 0.08)";
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 14;
    ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
    roundRectPath(ctx, boxX, statY, boxW, boxH, 32);
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundRectPath(ctx, boxX, statY, boxW, boxH, 32);
    ctx.strokeStyle = theme.frameStroke;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    const cols = [
      { value: String(slide.stats.entriesCount), label: "Catatan" },
      { value: String(slide.stats.mediaCount), label: "Foto & Video" },
      { value: slide.stats.citiesCount > 0 ? String(slide.stats.citiesCount) : "♥", label: slide.stats.citiesCount > 0 ? "Kota" : "Kenangan" },
    ];
    const colW = boxW / cols.length;
    cols.forEach((c, idx) => {
      const cx = boxX + colW * idx + colW / 2;
      if (idx > 0) {
        ctx.save();
        ctx.strokeStyle = theme.divider;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(boxX + colW * idx, statY + 42);
        ctx.lineTo(boxX + colW * idx, statY + boxH - 42);
        ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = '600 54px "Fraunces", Georgia, serif';
      ctx.fillStyle = theme.accentInk;
      ctx.fillText(c.value, cx, statY + 76);

      ctx.font = '600 22px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = theme.inkMuted;
      ctx.fillText(c.label, cx, statY + 136);
      ctx.restore();
    });

    if (slide.stats.dateRange) {
      ctx.save();
      ctx.textAlign = "center";
      ctx.font = '600 24px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = theme.accentInk;
      ctx.fillText(slide.stats.dateRange, CARD_W / 2, statY + boxH + 54);
      ctx.restore();
    }
  }
}

function renderCollageSlide(
  canvas: HTMLCanvasElement,
  slide: SlideSpec,
  childSettings: ChildSettings,
  theme: CollageTheme,
  layout: CollageLayoutId,
  logoImg: HTMLImageElement | null,
  mediaMap: Map<string, HTMLImageElement | HTMLCanvasElement | null>,
  title: string,
  subtitle: string,
  showLabels: boolean,
  slideIdx: number,
  totalSlides: number
) {
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas tidak tersedia");

  drawBackground(ctx, theme);

  const headerBottom = drawHeader(ctx, childSettings, logoImg, theme, title, subtitle);
  const areaTop = headerBottom + 24;
  const areaBottom = CARD_H - 208;
  const areaH = Math.max(600, areaBottom - areaTop);
  const items = slide.items;

  if (layout === "polaroid") {
    const slots = getPolaroidSlots(items.length, areaTop, areaH);
    const compact = items.length >= 6;
    items.forEach((it, idx) => {
      const slot = slots[idx];
      if (!slot) return;
      const media = mediaMap.get(it.id) || null;
      ctx.save();
      ctx.translate(slot.cx, slot.cy);
      ctx.rotate((slot.angle * Math.PI) / 180);

      // Soft drop shadow
      ctx.save();
      ctx.shadowColor = "rgba(38, 28, 32, 0.14)";
      ctx.shadowBlur = compact ? 26 : 36;
      ctx.shadowOffsetY = compact ? 12 : 16;
      ctx.fillStyle = "#FFFFFF";
      roundRectPath(ctx, -slot.w / 2, -slot.h / 2, slot.w, slot.h, compact ? 16 : 22);
      ctx.fill();
      ctx.restore();

      // Delicate border
      ctx.save();
      roundRectPath(ctx, -slot.w / 2, -slot.h / 2, slot.w, slot.h, compact ? 16 : 22);
      ctx.strokeStyle = "#EFE4E8";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      const pad = compact ? 12 : 18;
      const bottomPad = showLabels ? (compact ? 58 : 78) : pad;
      drawTileContent(
        ctx,
        it,
        media,
        -slot.w / 2 + pad,
        -slot.h / 2 + pad,
        slot.w - pad * 2,
        slot.h - pad - bottomPad,
        compact ? 8 : 12,
        theme,
        false,
        compact
      );

      if (showLabels) {
        const capY = slot.h / 2 - bottomPad / 2;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = theme.ink;
        ctx.font = `600 ${compact ? 17 : 22}px "Fraunces", Georgia, serif`;
        const titleLine = wrapLines(ctx, it.title, slot.w - pad * 2 - 10, 1)[0] || it.title;
        ctx.fillText(titleLine, 0, capY - (compact ? 10 : 12));

        ctx.fillStyle = theme.accentInk;
        ctx.font = `600 ${compact ? 13 : 16}px "Plus Jakarta Sans", system-ui, sans-serif`;
        ctx.fillText(formatShortDate(it.date), 0, capY + (compact ? 11 : 15));
      }

      // Washi tape strip
      drawWashiTape(
        ctx,
        0,
        -slot.h / 2 + 2,
        compact ? 74 : 108,
        compact ? 22 : 28,
        idx % 2 === 0 ? -3.5 : 4.5,
        idx % 2 === 0 ? theme.tapeA : theme.tapeB
      );
      ctx.restore();
    });
  } else if (layout === "grid") {
    const marginX = 82;
    const frameW = CARD_W - marginX * 2;
    const framePad = 20;
    const innerW = frameW - framePad * 2;
    const innerH = areaH - framePad * 2;

    // White gallery frame backing
    ctx.save();
    ctx.shadowColor = "rgba(38, 28, 32, 0.12)";
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 18;
    ctx.fillStyle = "#FFFFFF";
    roundRectPath(ctx, marginX, areaTop, frameW, areaH, 32);
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundRectPath(ctx, marginX, areaTop, frameW, areaH, 32);
    ctx.strokeStyle = theme.frameStroke;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    const rects = getGridRects(items.length, marginX + framePad, areaTop + framePad, innerW, innerH, 14);
    const compact = items.length >= 6;
    items.forEach((it, idx) => {
      const r = rects[idx];
      if (!r) return;
      drawTileContent(
        ctx,
        it,
        mediaMap.get(it.id) || null,
        r.x,
        r.y,
        r.w,
        r.h,
        18,
        theme,
        showLabels,
        compact
      );
    });
  } else {
    // Filmstrip Diary layout
    const stripX = 104;
    const stripW = CARD_W - stripX * 2;

    // Dark-soft rose/sage/charcoal filmstrip band
    const bandColor = theme.id === "sage" ? "#2E3A35" : theme.id === "cream" ? "#3C312B" : "#3A2B30";
    ctx.save();
    ctx.shadowColor = "rgba(26, 18, 22, 0.22)";
    ctx.shadowBlur = 44;
    ctx.shadowOffsetY = 18;
    ctx.fillStyle = bandColor;
    roundRectPath(ctx, stripX, areaTop, stripW, areaH, 28);
    ctx.fill();
    ctx.restore();

    // Sprocket holes along both sides
    ctx.save();
    ctx.fillStyle = theme.bgMid;
    const holeW = 24;
    const holeH = 34;
    for (let hy = areaTop + 34; hy < areaTop + areaH - 34; hy += 74) {
      roundRectPath(ctx, stripX + 20, hy, holeW, holeH, 6);
      ctx.fill();
      roundRectPath(ctx, stripX + stripW - 20 - holeW, hy, holeW, holeH, 6);
      ctx.fill();
    }
    ctx.restore();

    const innerX = stripX + 70;
    const innerW = stripW - 140;
    const innerTop = areaTop + 34;
    const innerH = areaH - 68;
    const gap = 22;

    const useTwoCols = items.length > 4;
    const cols = useTwoCols ? 2 : 1;
    const rows = Math.ceil(items.length / cols);
    const cellW = (innerW - gap * (cols - 1)) / cols;
    const cellH = (innerH - gap * (rows - 1)) / rows;

    items.forEach((it, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const rx = innerX + col * (cellW + gap);
      const ry = innerTop + row * (cellH + gap);

      drawTileContent(
        ctx,
        it,
        mediaMap.get(it.id) || null,
        rx,
        ry,
        cellW,
        cellH,
        12,
        theme,
        showLabels,
        useTwoCols || items.length >= 4
      );

      // Frame number stamp
      ctx.save();
      ctx.font = '600 15px ui-monospace, SFMono-Regular, monospace';
      ctx.fillStyle = "rgba(255,255,255,0.52)";
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.fillText(String(idx + 1).padStart(2, "0"), rx + cellW - 12, ry + 26);
      ctx.restore();
    });
  }

  drawFooter(ctx, childSettings, theme, slideIdx, totalSlides);
}

export function TimelineCollageModal({
  entries,
  childSettings,
  initialMode = "month",
  initialMonthKey,
  onClose,
  onToast,
}: TimelineCollageModalProps) {
  const availableMonths = useMemo(() => {
    const map = new Map<string, TimelineEntry[]>();
    for (const e of entries) {
      const mKey = e.date && /^\d{4}-\d{2}/.test(e.date) ? e.date.slice(0, 7) : "lainnya";
      const arr = map.get(mKey);
      if (arr) arr.push(e);
      else map.set(mKey, [e]);
    }
    return [...map.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([key, list]) => ({ key, label: formatMonthLabel(key), count: list.length, entries: list }));
  }, [entries]);

  const [mode, setMode] = useState<CollageMode>(initialMode);
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(
    initialMonthKey || availableMonths[0]?.key || ""
  );
  const [customRange, setCustomRange] = useState<"all" | "7d" | "30d" | "range">("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selectedKeys, setSelectedKeys] = useState<string[]>(() =>
    entries.slice(0, 6).map((e) => e.key)
  );
  const [themeId, setThemeId] = useState<CollageThemeId>("blush");
  const [layoutId, setLayoutId] = useState<CollageLayoutId>("polaroid");
  const [perSlide, setPerSlide] = useState<4 | 6 | 9>(6);
  const [mediaOnly, setMediaOnly] = useState(false);
  const [includeCover, setIncludeCover] = useState(initialMode === "all");
  const [showLabels, setShowLabels] = useState(true);
  const [customTitle, setCustomTitle] = useState("");
  const [customSubtitle, setCustomSubtitle] = useState("");

  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [rendering, setRendering] = useState(true);
  const [slideUrls, setSlideUrls] = useState<string[]>([]);
  const [slideBlobs, setSlideBlobs] = useState<Blob[]>([]);
  const [corsNotice, setCorsNotice] = useState(false);
  const [downloadingAll, setDownloadingAll] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [showControlsMobile, setShowControlsMobile] = useState(false);

  const mediaCacheRef = useRef<Map<string, HTMLImageElement | HTMLCanvasElement | null>>(new Map());
  const logoCacheRef = useRef<HTMLImageElement | null | undefined>(undefined);
  const prevUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    setMode(initialMode);
    if (initialMonthKey) setSelectedMonthKey(initialMonthKey);
    if (initialMode === "all") setIncludeCover(true);
  }, [initialMode, initialMonthKey]);

  // Convert timeline entries into flat CollageItems (for custom picker, 1 item per entry; for month/all, take up to 2 photos per entry if multi-photo or 1 representative item)
  const buildCollageItems = (list: TimelineEntry[], expandPhotos: boolean): CollageItem[] => {
    const out: CollageItem[] = [];
    for (const e of list) {
      const placeLabel = [
        e.placeName && e.placeName !== e.title ? e.placeName : "",
        e.city || "",
      ]
        .filter(Boolean)
        .join(" · ");
      const validPhotos = (e.photoUrls || []).map((u) => safeImageSrc(u)).filter(Boolean);
      const validVideo = safeVideoSrc(e.videoUrl);

      if (validPhotos.length > 0) {
        const take = expandPhotos ? validPhotos.slice(0, 2) : [validPhotos[0]];
        take.forEach((src, pIdx) => {
          out.push({
            id: `${e.key}-p${pIdx}`,
            entryKey: e.key,
            date: e.date,
            title: e.title,
            body: e.body,
            placeLabel,
            mediaKind: "photo",
            photoSrc: src,
          });
        });
      } else if (validVideo) {
        out.push({
          id: `${e.key}-v0`,
          entryKey: e.key,
          date: e.date,
          title: e.title,
          body: e.body,
          placeLabel,
          mediaKind: "video",
          videoSrc: validVideo,
          videoDurationSec: e.videoDurationSec ?? null,
        });
      } else if (!mediaOnly) {
        out.push({
          id: `${e.key}-n0`,
          entryKey: e.key,
          date: e.date,
          title: e.title,
          body: e.body,
          placeLabel,
          mediaKind: "note",
        });
      }
    }
    return out;
  };

  // Filtered list for custom picker
  const customFilteredEntries = useMemo(() => {
    const now = new Date();
    return entries.filter((e) => {
      if (mediaOnly) {
        const hasPhoto = (e.photoUrls || []).some((u) => safeImageSrc(u));
        const hasVideo = Boolean(safeVideoSrc(e.videoUrl));
        if (!hasPhoto && !hasVideo) return false;
      }
      if (customRange === "7d" || customRange === "30d") {
        const days = customRange === "7d" ? 7 : 30;
        const cutoff = new Date(now.getTime() - days * 86400000);
        const cutoffStr = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, "0")}-${String(cutoff.getDate()).padStart(2, "0")}`;
        if (e.date < cutoffStr) return false;
      } else if (customRange === "range") {
        if (dateFrom && e.date < dateFrom) return false;
        if (dateTo && e.date > dateTo) return false;
      }
      return true;
    });
  }, [customRange, dateFrom, dateTo, entries, mediaOnly]);

  const sourceEntries = useMemo(() => {
    if (mode === "month") {
      return availableMonths.find((m) => m.key === selectedMonthKey)?.entries || [];
    }
    if (mode === "custom") {
      const keySet = new Set(selectedKeys);
      return entries.filter((e) => keySet.has(e.key));
    }
    return entries;
  }, [availableMonths, entries, mode, selectedKeys, selectedMonthKey]);

  const collageItems = useMemo(() => {
    // Expand up to 2 photos per entry in month/all mode for richer collages
    const raw = buildCollageItems(sourceEntries, mode !== "custom");
    return raw;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceEntries, mediaOnly, mode]);

  const defaultTitle = useMemo(() => {
    if (mode === "month") {
      return selectedMonthKey ? formatMonthLabel(selectedMonthKey) : `Cerita ${childSettings.childName}`;
    }
    if (mode === "custom") {
      return `Momen Pilihan`;
    }
    return `Recap ${childSettings.childName}`;
  }, [childSettings.childName, mode, selectedMonthKey]);

  const defaultSubtitle = useMemo(() => {
    const newestDate = sourceEntries[0]?.date;
    const age = newestDate ? calculateAgeLabel(childSettings.birthDate, newestDate) : "";
    if (mode === "month") {
      return age ? `${childSettings.childName} ${age} · ${sourceEntries.length} catatan` : `${sourceEntries.length} catatan bulan ini`;
    }
    if (mode === "custom") {
      return `${sourceEntries.length} momen favorit ${childSettings.childName}`;
    }
    return `${sourceEntries.length} catatan dalam linimasa`;
  }, [childSettings.birthDate, childSettings.childName, mode, sourceEntries]);

  const effectiveTitle = customTitle.trim() || defaultTitle;
  const effectiveSubtitle = customSubtitle.trim() || defaultSubtitle;

  const slides: SlideSpec[] = useMemo(() => {
    if (collageItems.length === 0) return [];
    const chunks: CollageItem[][] = [];
    for (let i = 0; i < collageItems.length; i += perSlide) {
      chunks.push(collageItems.slice(i, i + perSlide));
    }

    const cities = new Set(
      sourceEntries
        .map((e) => (e.city || "").trim().toLowerCase())
        .filter(Boolean)
    );
    const mediaCount = collageItems.filter((it) => it.mediaKind !== "note").length;
    const newestDate = sourceEntries[0]?.date;
    const ageText = newestDate ? calculateAgeLabel(childSettings.birthDate, newestDate) : "";

    const out: SlideSpec[] = [];
    if (includeCover) {
      out.push({
        id: "cover",
        kind: "cover",
        label: "Sampul",
        items: [],
        allItemsForCover: collageItems,
        stats: {
          entriesCount: sourceEntries.length,
          mediaCount,
          citiesCount: cities.size,
          dateRange: formatDateRangeLabel(collageItems),
          ageText,
        },
      });
    }

    chunks.forEach((items, idx) => {
      out.push({
        id: `slide-${idx + 1}`,
        kind: "collage",
        label: `Slide ${idx + 1}`,
        items,
      });
    });

    return out;
  }, [childSettings.birthDate, collageItems, includeCover, perSlide, sourceEntries]);

  // Clamp active slide index
  useEffect(() => {
    if (activeSlideIdx >= slides.length) {
      setActiveSlideIdx(Math.max(0, slides.length - 1));
    }
  }, [activeSlideIdx, slides.length]);

  // Render slides to PNG blobs whenever config changes
  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      if (slides.length === 0) {
        prevUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
        prevUrlsRef.current = [];
        setSlideUrls([]);
        setSlideBlobs([]);
        setRendering(false);
        return;
      }

      setRendering(true);
      setCorsNotice(false);

      try {
        if ("fonts" in document) {
          try {
            await document.fonts.ready;
          } catch {
            // fallback font
          }
        }

        // Load logo once
        if (logoCacheRef.current === undefined) {
          try {
            logoCacheRef.current = await loadImage(DEFAULT_CHILD_LOGO, false);
          } catch {
            logoCacheRef.current = null;
          }
        }
        const logoImg = logoCacheRef.current;

        // Preload media for all items across slides (cached)
        const neededItems = new Map<string, CollageItem>();
        for (const s of slides) {
          for (const it of s.items) neededItems.set(it.id, it);
          for (const it of s.allItemsForCover || []) neededItems.set(it.id, it);
        }

        let skippedRemote = false;
        await Promise.all(
          [...neededItems.values()].map(async (it) => {
            if (mediaCacheRef.current.has(it.id)) return;
            if (it.mediaKind === "photo" && it.photoSrc) {
              const isRemote = /^https?:\/\//i.test(it.photoSrc) && !it.photoSrc.startsWith(window.location.origin);
              try {
                const img = await loadImage(it.photoSrc, isRemote);
                mediaCacheRef.current.set(it.id, img);
              } catch {
                if (isRemote) skippedRemote = true;
                mediaCacheRef.current.set(it.id, null);
              }
            } else if (it.mediaKind === "video" && it.videoSrc) {
              try {
                const frame = await captureVideoFrame(it.videoSrc);
                mediaCacheRef.current.set(it.id, frame);
              } catch {
                mediaCacheRef.current.set(it.id, null);
              }
            } else {
              mediaCacheRef.current.set(it.id, null);
            }
          })
        );

        const theme = THEMES[themeId];
        const nextBlobs: Blob[] = [];
        const nextUrls: string[] = [];

        for (let i = 0; i < slides.length; i++) {
          if (cancelled) return;
          const slide = slides[i];
          const canvas = document.createElement("canvas");
          try {
            if (slide.kind === "cover") {
              renderCoverSlide(canvas, slide, childSettings, theme, logoImg, mediaCacheRef.current, effectiveTitle, effectiveSubtitle);
            } else {
              renderCollageSlide(
                canvas,
                slide,
                childSettings,
                theme,
                layoutId,
                logoImg,
                mediaCacheRef.current,
                effectiveTitle,
                effectiveSubtitle,
                showLabels,
                i,
                slides.length
              );
            }
            const blob = await new Promise<Blob | null>((resolve, reject) => {
              try {
                canvas.toBlob((b) => resolve(b), "image/png");
              } catch (e) {
                reject(e);
              }
            });
            if (!blob) throw new Error("Blob failed");
            nextBlobs.push(blob);
            nextUrls.push(URL.createObjectURL(blob));
          } catch {
            // Canvas tainted fallback: render without remote images
            skippedRemote = true;
            const safeMap = new Map<string, HTMLImageElement | HTMLCanvasElement | null>();
            for (const [k, v] of mediaCacheRef.current.entries()) {
              if (v instanceof HTMLCanvasElement) safeMap.set(k, v);
              else if (v && (v.src.startsWith("data:") || v.src.startsWith(window.location.origin))) {
                safeMap.set(k, v);
              } else {
                safeMap.set(k, null);
              }
            }
            if (slide.kind === "cover") {
              renderCoverSlide(canvas, slide, childSettings, theme, logoImg, safeMap, effectiveTitle, effectiveSubtitle);
            } else {
              renderCollageSlide(
                canvas,
                slide,
                childSettings,
                theme,
                layoutId,
                logoImg,
                safeMap,
                effectiveTitle,
                effectiveSubtitle,
                showLabels,
                i,
                slides.length
              );
            }
            const safeBlob = await new Promise<Blob | null>((resolve) =>
              canvas.toBlob((b) => resolve(b), "image/png")
            );
            if (safeBlob) {
              nextBlobs.push(safeBlob);
              nextUrls.push(URL.createObjectURL(safeBlob));
            }
          }
        }

        if (cancelled) {
          nextUrls.forEach((u) => URL.revokeObjectURL(u));
          return;
        }

        prevUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
        prevUrlsRef.current = nextUrls;
        setSlideBlobs(nextBlobs);
        setSlideUrls(nextUrls);
        if (skippedRemote) setCorsNotice(true);
      } finally {
        if (!cancelled) setRendering(false);
      }
    };

    const timer = window.setTimeout(() => void run(), 120);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [childSettings, effectiveSubtitle, effectiveTitle, layoutId, showLabels, slides, themeId]);

  useEffect(() => {
    return () => {
      prevUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      prevUrlsRef.current = [];
    };
  }, []);

  const currentBlob = slideBlobs[activeSlideIdx] || null;
  const currentUrl = slideUrls[activeSlideIdx] || "";
  const baseSlug = `kolase-${slugify(childSettings.childName)}-${slugify(effectiveTitle)}`;

  const canShareCurrent = useMemo(() => {
    if (!currentBlob || typeof navigator === "undefined" || !navigator.share) return false;
    try {
      const f = new File([currentBlob], `${baseSlug}-${activeSlideIdx + 1}.png`, { type: "image/png" });
      return typeof navigator.canShare === "function" ? navigator.canShare({ files: [f] }) : false;
    } catch {
      return false;
    }
  }, [activeSlideIdx, baseSlug, currentBlob]);

  const handleDownloadOne = (idx: number) => {
    const url = slideUrls[idx];
    if (!url) return;
    const link = document.createElement("a");
    link.href = url;
    link.download = `${baseSlug}-${idx + 1}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    onToast?.(slideUrls.length > 1 ? `Slide ${idx + 1} tersimpan.` : "Kolase tersimpan. Siap diunggah ke InstaStory.");
  };

  const handleDownloadAll = async () => {
    if (slideUrls.length === 0) return;
    setDownloadingAll(true);
    try {
      for (let i = 0; i < slideUrls.length; i++) {
        const link = document.createElement("a");
        link.href = slideUrls[i];
        link.download = `${baseSlug}-${i + 1}.png`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        if (i < slideUrls.length - 1) {
          await new Promise((r) => window.setTimeout(r, 280));
        }
      }
      onToast?.(`${slideUrls.length} slide kolase tersimpan ke perangkat.`);
    } finally {
      setDownloadingAll(false);
    }
  };

  const handleShareCurrent = async () => {
    if (!currentBlob) return;
    setSharing(true);
    try {
      const file = new File([currentBlob], `${baseSlug}-${activeSlideIdx + 1}.png`, { type: "image/png" });
      await navigator.share({
        files: [file],
        title: effectiveTitle,
        text: `${effectiveTitle} — Cerita ${childSettings.childName}`,
      });
    } catch (err) {
      if ((err as { name?: string })?.name !== "AbortError") {
        onToast?.("Gunakan tombol Download lalu unggah ke Instagram Story.", "info");
      }
    } finally {
      setSharing(false);
    }
  };

  const toggleSelectEntry = (key: string) => {
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  return (
    <div
      className="fixed inset-0 z-[78] bg-[#1D1518]/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Buat Kolase Instagram Story"
        className="w-full max-w-[960px] max-h-[94vh] bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col border border-blush-border"
      >
        {/* Top bar */}
        <div className="px-5 py-3.5 border-b border-blush-border bg-blush-soft/70 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-white border border-blush-border flex items-center justify-center text-blush-ink shrink-0">
              <Sparkles className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="font-editorial text-[19px] font-semibold text-ink leading-tight truncate">
                Kolase Story Linimasa
              </h2>
              <p className="text-xs text-ink-muted truncate">
                Recap bulanan, pilihan sendiri, atau semua linimasa · 9:16 siap InstaStory
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-9 h-9 rounded-full hover:bg-white text-ink-muted hover:text-ink flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode tabs */}
        <div className="px-4 sm:px-5 py-2.5 border-b border-line bg-white flex items-center justify-between gap-2 flex-wrap shrink-0">
          <div className="inline-flex rounded-xl bg-canvas border border-blush-border p-1 gap-1">
            {(
              [
                { id: "month", label: "Per Bulan" },
                { id: "custom", label: "Pilih Sendiri" },
                { id: "all", label: "Semua Slide" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setMode(t.id);
                  setCustomTitle("");
                  setCustomSubtitle("");
                  if (t.id === "all") setIncludeCover(true);
                  setActiveSlideIdx(0);
                }}
                className={`h-8 px-3 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                  mode === t.id
                    ? "bg-white text-blush-ink shadow-xs border border-blush-border"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowControlsMobile((v) => !v)}
            className="md:hidden h-8 px-3 rounded-lg border border-blush-border bg-blush-soft text-xs font-semibold text-blush-ink inline-flex items-center gap-1.5"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>{showControlsMobile ? "Lihat Preview" : "Atur Kolase"}</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {/* Left: Controls panel */}
          <div
            className={`w-full md:w-[390px] lg:w-[420px] shrink-0 border-b md:border-b-0 md:border-r border-line overflow-y-auto p-4 sm:p-5 space-y-5 bg-white ${
              showControlsMobile ? "block flex-1" : "hidden md:block"
            }`}
          >
            {/* Mode-specific source selection */}
            {mode === "month" && (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-ink uppercase tracking-wide">
                  Pilih Bulan
                </label>
                {availableMonths.length === 0 ? (
                  <p className="text-xs text-ink-muted">Belum ada catatan di linimasa.</p>
                ) : (
                  <select
                    value={selectedMonthKey}
                    onChange={(e) => {
                      setSelectedMonthKey(e.target.value);
                      setCustomTitle("");
                      setCustomSubtitle("");
                      setActiveSlideIdx(0);
                    }}
                    className="w-full h-10 rounded-xl border border-blush-border bg-blush-soft/40 px-3 text-sm font-medium text-ink focus:border-blush-accent focus:outline-none focus:ring-2 focus:ring-blush"
                  >
                    {availableMonths.map((m) => (
                      <option key={m.key} value={m.key}>
                        {m.label} ({m.count} catatan)
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            {mode === "custom" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-ink uppercase tracking-wide">
                    Pilih Momen ({selectedKeys.length})
                  </label>
                  <div className="flex items-center gap-2 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setSelectedKeys(customFilteredEntries.slice(0, 6).map((e) => e.key))}
                      className="text-sage hover:underline"
                    >
                      6 terbaru
                    </button>
                    <span className="text-line-strong">·</span>
                    <button
                      type="button"
                      onClick={() => setSelectedKeys([])}
                      className="text-ink-muted hover:text-danger"
                    >
                      Kosongkan
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: "all", label: "Semua" },
                      { id: "7d", label: "7 hari" },
                      { id: "30d", label: "30 hari" },
                      { id: "range", label: "Rentang" },
                    ] as const
                  ).map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setCustomRange(r.id)}
                      className={`h-7 px-2.5 rounded-full text-[11.5px] font-medium border transition-colors ${
                        customRange === r.id
                          ? "bg-blush border-blush-accent text-blush-ink"
                          : "bg-white border-line text-ink-muted hover:border-blush-border"
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>

                {customRange === "range" && (
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                      className="h-9 rounded-lg border border-line-strong px-2 text-xs text-ink"
                    />
                    <input
                      type="date"
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                      className="h-9 rounded-lg border border-line-strong px-2 text-xs text-ink"
                    />
                  </div>
                )}

                <div className="max-h-[190px] overflow-y-auto rounded-xl border border-blush-border bg-canvas/70 p-2 grid grid-cols-3 gap-2">
                  {customFilteredEntries.length === 0 ? (
                    <p className="col-span-3 text-center text-xs text-ink-muted py-6">
                      Tidak ada catatan pada filter ini.
                    </p>
                  ) : (
                    customFilteredEntries.map((e) => {
                      const active = selectedKeys.includes(e.key);
                      const thumb = safeImageSrc(e.photoUrls[0]);
                      const hasVid = Boolean(safeVideoSrc(e.videoUrl));
                      return (
                        <button
                          key={e.key}
                          type="button"
                          onClick={() => toggleSelectEntry(e.key)}
                          className={`relative aspect-square rounded-lg overflow-hidden border-2 text-left transition-all ${
                            active
                              ? "border-blush-accent ring-2 ring-blush"
                              : "border-transparent opacity-80 hover:opacity-100"
                          }`}
                        >
                          {thumb ? (
                            <img src={thumb} alt={e.title} className="w-full h-full object-cover" />
                          ) : hasVid ? (
                            <div className="w-full h-full bg-blush-soft flex flex-col items-center justify-center p-1 text-blush-ink">
                              <Film className="w-5 h-5 mb-0.5" />
                              <span className="text-[9px] font-semibold text-center line-clamp-2 leading-tight">
                                {e.title}
                              </span>
                            </div>
                          ) : (
                            <div className="w-full h-full bg-[#FDF5F8] flex items-center justify-center p-1.5 text-ink">
                              <span className="text-[9.5px] font-editorial italic text-center line-clamp-3 leading-tight">
                                {e.title}
                              </span>
                            </div>
                          )}
                          <span
                            className={`absolute top-1 right-1 w-5 h-5 rounded-full flex items-center justify-center border ${
                              active
                                ? "bg-blush-accent border-white text-white"
                                : "bg-black/35 border-white/70 text-transparent"
                            }`}
                          >
                            <Check className="w-3 h-3" />
                          </span>
                          <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 to-transparent px-1 py-0.5 text-[9px] font-medium text-white truncate">
                            {formatShortDate(e.date)}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {mode === "all" && (
              <div className="rounded-xl bg-blush-soft/75 border border-blush-border px-3.5 py-2.5 text-xs text-ink-muted leading-relaxed">
                Otomatis menyusun <span className="font-semibold text-ink">{entries.length} catatan</span> menjadi{" "}
                <span className="font-semibold text-blush-ink">{slides.length} slide</span> Story yang rapi & siap diunggah berurutan.
              </div>
            )}

            {/* Theme picker */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-ink uppercase tracking-wide">
                Tema Warna
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(Object.values(THEMES) as CollageTheme[]).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setThemeId(t.id)}
                    className={`h-10 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                      themeId === t.id
                        ? "border-blush-accent bg-blush-soft text-ink shadow-xs"
                        : "border-line bg-white text-ink-muted hover:border-blush-border"
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/10 shrink-0"
                      style={{ backgroundColor: t.swatch }}
                    />
                    <span className="truncate">{t.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Layout picker */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-ink uppercase tracking-wide">
                Gaya Kolase
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "polaroid", label: "Polaroid" },
                    { id: "grid", label: "Grid Majalah" },
                    { id: "filmstrip", label: "Filmstrip" },
                  ] as const
                ).map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setLayoutId(l.id)}
                    className={`h-9 rounded-xl border text-xs font-semibold transition-all ${
                      layoutId === l.id
                        ? "border-blush-accent bg-blush-soft text-blush-ink"
                        : "border-line bg-white text-ink-muted hover:border-blush-border"
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Items per slide */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-ink uppercase tracking-wide">
                Kepadatan per Slide
              </label>
              <div className="grid grid-cols-3 gap-2">
                {([4, 6, 9] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      setPerSlide(n);
                      setActiveSlideIdx(0);
                    }}
                    className={`h-9 rounded-xl border text-xs font-semibold transition-all ${
                      perSlide === n
                        ? "border-sage bg-sage-tint text-sage"
                        : "border-line bg-white text-ink-muted hover:border-sage-border"
                    }`}
                  >
                    {n} / slide
                  </button>
                ))}
              </div>
            </div>

            {/* Title / Subtitle override */}
            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-ink uppercase tracking-wide">
                Judul di Story
              </label>
              <input
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder={defaultTitle}
                maxLength={60}
                className="w-full h-9 rounded-xl border border-line-strong px-3 text-sm text-ink placeholder:text-ink-soft focus:border-blush-accent focus:outline-none focus:ring-2 focus:ring-blush"
              />
              <input
                value={customSubtitle}
                onChange={(e) => setCustomSubtitle(e.target.value)}
                placeholder={defaultSubtitle}
                maxLength={80}
                className="w-full h-9 rounded-xl border border-line-strong px-3 text-xs text-ink placeholder:text-ink-soft focus:border-blush-accent focus:outline-none focus:ring-2 focus:ring-blush"
              />
            </div>

            {/* Toggles */}
            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2.5 text-xs font-medium text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeCover}
                  onChange={(e) => {
                    setIncludeCover(e.target.checked);
                    setActiveSlideIdx(0);
                  }}
                  className="rounded border-blush-border text-blush-accent focus:ring-blush"
                />
                <span>Tambahkan slide sampul (cover + statistik)</span>
              </label>
              <label className="flex items-center gap-2.5 text-xs font-medium text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={showLabels}
                  onChange={(e) => setShowLabels(e.target.checked)}
                  className="rounded border-blush-border text-blush-accent focus:ring-blush"
                />
                <span>Tampilkan tanggal & judul di tiap foto</span>
              </label>
              <label className="flex items-center gap-2.5 text-xs font-medium text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={mediaOnly}
                  onChange={(e) => setMediaOnly(e.target.checked)}
                  className="rounded border-blush-border text-blush-accent focus:ring-blush"
                />
                <span>Hanya tampilkan catatan berfoto / video</span>
              </label>
            </div>
          </div>

          {/* Right: Live Preview */}
          <div
            className={`flex-1 min-h-0 flex flex-col items-center justify-center bg-canvas p-4 sm:p-5 overflow-y-auto ${
              showControlsMobile ? "hidden md:flex" : "flex"
            }`}
          >
            {slides.length === 0 ? (
              <div className="text-center max-w-[280px] py-10">
                <p className="font-editorial text-lg text-ink mb-1">Belum ada momen dipilih</p>
                <p className="text-xs text-ink-muted">
                  Pilih bulan lain, pilih minimal 1 catatan, atau matikan filter hanya foto/video.
                </p>
              </div>
            ) : (
              <div className="w-full flex flex-col items-center gap-3">
                <div className="relative flex items-center justify-center gap-2 sm:gap-4 w-full">
                  {slides.length > 1 && (
                    <button
                      type="button"
                      disabled={activeSlideIdx === 0}
                      onClick={() => setActiveSlideIdx((i) => Math.max(0, i - 1))}
                      aria-label="Slide sebelumnya"
                      className="w-9 h-9 rounded-full bg-white border border-blush-border text-ink flex items-center justify-center shadow-xs hover:bg-blush-soft disabled:opacity-30 shrink-0"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  )}

                  <div className="w-full max-w-[250px] sm:max-w-[285px] aspect-[9/16] rounded-2xl overflow-hidden border border-blush-border bg-white shadow-[0_18px_40px_-20px_rgba(38,24,30,0.3)] flex items-center justify-center relative">
                    {rendering ? (
                      <div className="flex flex-col items-center gap-2 text-xs text-ink-muted px-4 text-center">
                        <Loader2 className="w-5 h-5 animate-spin text-blush-accent" />
                        <span>Merangkai {slides.length} slide kolase...</span>
                      </div>
                    ) : currentUrl ? (
                      <img
                        src={currentUrl}
                        alt={`Kolase Story Slide ${activeSlideIdx + 1}`}
                        className="w-full h-full object-contain"
                      />
                    ) : null}
                  </div>

                  {slides.length > 1 && (
                    <button
                      type="button"
                      disabled={activeSlideIdx >= slides.length - 1}
                      onClick={() => setActiveSlideIdx((i) => Math.min(slides.length - 1, i + 1))}
                      aria-label="Slide berikutnya"
                      className="w-9 h-9 rounded-full bg-white border border-blush-border text-ink flex items-center justify-center shadow-xs hover:bg-blush-soft disabled:opacity-30 shrink-0"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Slide switcher pills */}
                {slides.length > 1 && (
                  <div className="flex items-center gap-1.5 flex-wrap justify-center max-w-[360px]">
                    {slides.map((s, idx) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setActiveSlideIdx(idx)}
                        className={`h-7 px-2.5 rounded-full text-[11px] font-semibold transition-all border ${
                          idx === activeSlideIdx
                            ? "bg-blush-accent border-blush-accent text-white"
                            : "bg-white border-blush-border text-ink-muted hover:text-blush-ink"
                        }`}
                      >
                        {s.kind === "cover" ? "Sampul" : idx + 1}
                      </button>
                    ))}
                  </div>
                )}

                {corsNotice && (
                  <p className="text-[11px] text-amber bg-amber-tint border border-[#EFE0BF] rounded-lg px-3 py-1.5 text-center max-w-[340px]">
                    Sebagian foto eksternal tidak mengizinkan ekspor langsung, sehingga ditampilkan sebagai kartu catatan agar tetap bisa diunduh.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer actions */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-blush-border bg-white flex flex-wrap items-center justify-end gap-2.5 shrink-0">
          {canShareCurrent && (
            <button
              type="button"
              disabled={rendering || !currentBlob || sharing}
              onClick={() => void handleShareCurrent()}
              className="h-10 px-4 rounded-xl border border-blush-border bg-blush-soft text-blush-ink text-xs sm:text-sm font-semibold hover:bg-blush transition-colors inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Share2 className="w-4 h-4" />
              <span>{sharing ? "Membuka..." : "Bagikan Slide Ini"}</span>
            </button>
          )}

          <button
            type="button"
            disabled={rendering || !currentUrl}
            onClick={() => handleDownloadOne(activeSlideIdx)}
            className={`h-10 px-4 rounded-xl text-xs sm:text-sm font-semibold transition-colors inline-flex items-center gap-1.5 disabled:opacity-50 ${
              slideUrls.length > 1
                ? "border border-line-strong bg-white text-ink hover:bg-surface-subtle"
                : "bg-sage text-white hover:bg-sage-hover flex-1 sm:flex-initial justify-center"
            }`}
          >
            <Download className="w-4 h-4" />
            <span>{slideUrls.length > 1 ? `Download Slide ${activeSlideIdx + 1}` : "Download Kolase Story"}</span>
          </button>

          {slideUrls.length > 1 && (
            <button
              type="button"
              disabled={rendering || downloadingAll}
              onClick={() => void handleDownloadAll()}
              className="h-10 px-4 rounded-xl bg-sage text-white text-xs sm:text-sm font-semibold hover:bg-sage-hover transition-colors inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>{downloadingAll ? "Menyimpan..." : `Download Semua (${slideUrls.length})`}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
