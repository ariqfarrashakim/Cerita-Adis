import { useEffect, useRef, useState } from "react";
import { Download, Loader2, Share2, X } from "lucide-react";
import {
  ChildSettings,
  DEFAULT_CHILD_FULL_NAME,
  DEFAULT_CHILD_LOGO,
  DEFAULT_CHILD_NICKNAME,
  TimelineEntry,
} from "../lib/types";
import { calculateAgeLabel, formatDateIndo } from "../lib/utils";

interface StoryShareModalProps {
  entry: TimelineEntry;
  childSettings: ChildSettings;
  onClose: () => void;
  onToast?: (msg: string, tone?: "info" | "error") => void;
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
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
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
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function loadImage(src: string, useCors: boolean): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (useCors) {
      img.crossOrigin = "anonymous";
    }
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Image load failed"));
    img.src = src;
  });
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const paragraphs = text.replace(/\r\n/g, "\n").split("\n");
  const lines: string[] = [];

  for (let p = 0; p < paragraphs.length; p++) {
    const para = paragraphs[p].trim();
    if (!para) {
      if (lines.length > 0 && lines.length < maxLines) {
        lines.push("");
      }
      continue;
    }
    const words = para.split(/\s+/);
    let current = "";
    for (let i = 0; i < words.length; i++) {
      const candidate = current ? `${current} ${words[i]}` : words[i];
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = words[i];
        if (lines.length === maxLines) {
          break;
        }
      }
    }
    if (lines.length === maxLines) break;
    if (current) {
      lines.push(current);
      if (lines.length === maxLines) break;
    }
  }

  // Trim trailing blank line
  while (lines.length > 0 && lines[lines.length - 1] === "") {
    lines.pop();
  }

  // Add ellipsis if content exceeded maxLines
  const normalizedInput = text.replace(/\s+/g, " ").trim();
  const normalizedRendered = lines.join(" ").replace(/\s+/g, " ").trim();
  if (
    lines.length > 0 &&
    normalizedRendered.length < normalizedInput.length &&
    !lines[lines.length - 1].endsWith("...")
  ) {
    let last = lines[lines.length - 1];
    while (last.length > 3 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1).trimEnd();
    }
    lines[lines.length - 1] = `${last}…`;
  }

  return lines;
}

function drawPinGlyph(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, color: string) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, -size * 0.16, size * 0.42, Math.PI, 0, false);
  ctx.bezierCurveTo(size * 0.42, size * 0.18, 0, size * 0.56, 0, size * 0.56);
  ctx.bezierCurveTo(0, size * 0.56, -size * 0.42, size * 0.18, -size * 0.42, -size * 0.16);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(0, -size * 0.16, size * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "cerita"
  );
}

async function renderStoryCard(
  canvas: HTMLCanvasElement,
  entry: TimelineEntry,
  childSettings: ChildSettings,
  photos: HTMLImageElement[],
  logoImg: HTMLImageElement | null
) {
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas tidak tersedia");

  // 1. Soft editorial diary gradient background (warm ivory + subtle blush + sage)
  const bg = ctx.createLinearGradient(0, 0, 0, CARD_H);
  bg.addColorStop(0, "#FDF9FA");
  bg.addColorStop(0.52, "#F6F1F3");
  bg.addColorStop(1, "#E7EFEA");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Subtle pastel pink & sage radial glows in corners
  const glow1 = ctx.createRadialGradient(CARD_W * 0.86, CARD_H * 0.08, 40, CARD_W * 0.86, CARD_H * 0.08, 660);
  glow1.addColorStop(0, "rgba(217, 143, 164, 0.22)");
  glow1.addColorStop(1, "rgba(217, 143, 164, 0)");
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  const glow2 = ctx.createRadialGradient(CARD_W * 0.14, CARD_H * 0.9, 40, CARD_W * 0.14, CARD_H * 0.9, 640);
  glow2.addColorStop(0, "rgba(70, 107, 91, 0.12)");
  glow2.addColorStop(1, "rgba(70, 107, 91, 0)");
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // 2. Delicate inner frame
  ctx.save();
  roundRectPath(ctx, 44, 44, CARD_W - 88, CARD_H - 88, 38);
  ctx.strokeStyle = "#E8CFD7";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();

  const marginX = 96;
  const contentW = CARD_W - marginX * 2;

  // 3. Header brand strip
  const headerY = 128;
  let brandOffset = 0;
  ctx.save();
  const brandLabel = `Cerita ${childSettings.childName}`;
  ctx.font = '600 40px "Fraunces", Georgia, serif';
  const brandWidth = ctx.measureText(brandLabel).width;
  const logoSize = logoImg ? 78 : 0;
  const gapLogo = logoImg ? 20 : 0;
  const totalBrandW = logoSize + gapLogo + brandWidth;
  const startBrandX = (CARD_W - totalBrandW) / 2;

  if (logoImg) {
    ctx.drawImage(logoImg, startBrandX, headerY - logoSize / 2, logoSize, logoSize);
    brandOffset = logoSize + gapLogo;
  }
  ctx.fillStyle = "#1D2421";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(brandLabel, startBrandX + brandOffset, headerY + 2);
  ctx.restore();

  const age = calculateAgeLabel(childSettings.birthDate, entry.date);
  const dateText = formatDateIndo(entry.date);
  const locationParts = [
    entry.placeName && entry.placeName !== entry.title ? entry.placeName : entry.placeName || "",
    entry.city || "",
  ].filter(Boolean);
  const locationText =
    locationParts.length > 0
      ? entry.placeName && entry.city && entry.placeName !== entry.city
        ? `${entry.placeName} · ${entry.city}`
        : locationParts[0]
      : "";

  const footerLineY = CARD_H - 166;
  const hasPhotos = photos.length > 0;

  if (hasPhotos) {
    // 4a. Photo keepsake card
    const cardTop = 216;
    const cardW = contentW;
    const cardPad = 24;
    const innerW = cardW - cardPad * 2;
    const photoAreaH = photos.length === 1 ? 820 : 760;

    // White polaroid backing with soft drop shadow
    ctx.save();
    ctx.shadowColor = "rgba(29, 36, 33, 0.14)";
    ctx.shadowBlur = 46;
    ctx.shadowOffsetY = 22;
    ctx.fillStyle = "#FFFFFF";
    roundRectPath(ctx, marginX, cardTop, cardW, photoAreaH + cardPad * 2, 34);
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundRectPath(ctx, marginX, cardTop, cardW, photoAreaH + cardPad * 2, 34);
    ctx.strokeStyle = "#E3E8E5";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    const px = marginX + cardPad;
    const py = cardTop + cardPad;
    const gap = 10;

    ctx.save();
    roundRectPath(ctx, px, py, innerW, photoAreaH, 22);
    ctx.clip();

    if (photos.length === 1) {
      drawCoverImage(ctx, photos[0], px, py, innerW, photoAreaH);
    } else if (photos.length === 2) {
      const halfW = (innerW - gap) / 2;
      drawCoverImage(ctx, photos[0], px, py, halfW, photoAreaH);
      drawCoverImage(ctx, photos[1], px + halfW + gap, py, halfW, photoAreaH);
    } else if (photos.length === 3) {
      const leftW = Math.round(innerW * 0.54);
      const rightW = innerW - leftW - gap;
      const halfH = (photoAreaH - gap) / 2;
      drawCoverImage(ctx, photos[0], px, py, leftW, photoAreaH);
      drawCoverImage(ctx, photos[1], px + leftW + gap, py, rightW, halfH);
      drawCoverImage(ctx, photos[2], px + leftW + gap, py + halfH + gap, rightW, halfH);
    } else {
      const cellW = (innerW - gap) / 2;
      const cellH = (photoAreaH - gap) / 2;
      drawCoverImage(ctx, photos[0], px, py, cellW, cellH);
      drawCoverImage(ctx, photos[1], px + cellW + gap, py, cellW, cellH);
      drawCoverImage(ctx, photos[2], px, py + cellH + gap, cellW, cellH);
      drawCoverImage(ctx, photos[3], px + cellW + gap, py + cellH + gap, cellW, cellH);
    }
    ctx.restore();

    // 5a. Text section below photo
    let cursorY = cardTop + photoAreaH + cardPad * 2 + 78;

    // Date & age
    ctx.save();
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    ctx.font = '600 30px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = "#56635D";
    ctx.fillText(dateText, marginX, cursorY);
    if (age) {
      const dateW = ctx.measureText(dateText).width;
      ctx.fillStyle = "#C3CFC9";
      ctx.fillText("  ·  ", marginX + dateW, cursorY);
      const dotW = ctx.measureText("  ·  ").width;
      ctx.fillStyle = "#466B5B";
      ctx.font = '700 30px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(`${childSettings.childName} ${age}`, marginX + dateW + dotW, cursorY);
    }
    ctx.restore();

    cursorY += 74;

    // Title
    const titleFontSize = entry.title.length > 44 ? 54 : 62;
    ctx.save();
    ctx.font = `600 ${titleFontSize}px "Fraunces", Georgia, serif`;
    ctx.fillStyle = "#1D2421";
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    const titleLines = wrapLines(ctx, entry.title, contentW, 2);
    for (const line of titleLines) {
      ctx.fillText(line, marginX, cursorY);
      cursorY += titleFontSize * 1.18;
    }
    ctx.restore();

    // Location line
    if (locationText) {
      cursorY += 6;
      ctx.save();
      drawPinGlyph(ctx, marginX + 14, cursorY - 12, 26, "#466B5B");
      ctx.font = '600 28px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = "#466B5B";
      ctx.textBaseline = "alphabetic";
      ctx.textAlign = "left";
      const locLines = wrapLines(ctx, locationText, contentW - 44, 1);
      ctx.fillText(locLines[0] || locationText, marginX + 42, cursorY);
      ctx.restore();
      cursorY += 54;
    } else {
      cursorY += 16;
    }

    // Body excerpt
    if (entry.body?.trim()) {
      const availableH = Math.max(0, footerLineY - 46 - cursorY);
      const lineH = 50;
      const maxBodyLines = Math.max(1, Math.min(6, Math.floor(availableH / lineH)));
      if (availableH >= lineH) {
        ctx.save();
        ctx.font = '400 32px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillStyle = "#36403C";
        ctx.textBaseline = "alphabetic";
        ctx.textAlign = "left";
        const bodyLines = wrapLines(ctx, entry.body.trim(), contentW, maxBodyLines);
        for (const line of bodyLines) {
          if (line === "") {
            cursorY += lineH * 0.65;
          } else {
            ctx.fillText(line, marginX, cursorY);
            cursorY += lineH;
          }
        }
        ctx.restore();
      }
    }
  } else {
    // 4b. Editorial text-only quote card
    const cardTop = 300;
    const cardH = 1230;

    ctx.save();
    ctx.shadowColor = "rgba(29, 36, 33, 0.10)";
    ctx.shadowBlur = 44;
    ctx.shadowOffsetY = 20;
    ctx.fillStyle = "#FFFFFF";
    roundRectPath(ctx, marginX, cardTop, contentW, cardH, 36);
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundRectPath(ctx, marginX, cardTop, contentW, cardH, 36);
    ctx.strokeStyle = "#E3E8E5";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Sage left accent strip
    roundRectPath(ctx, marginX, cardTop, 14, cardH, 7);
    ctx.fillStyle = "#466B5B";
    ctx.fill();
    ctx.restore();

    const textX = marginX + 76;
    const innerTextW = contentW - 140;
    let cursorY = cardTop + 128;

    // Date & age
    ctx.save();
    ctx.font = '600 30px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = "#56635D";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(dateText, textX, cursorY);
    if (age) {
      cursorY += 46;
      ctx.font = '700 30px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = "#466B5B";
      ctx.fillText(`${childSettings.childName} ${age}`, textX, cursorY);
    }
    ctx.restore();

    cursorY += 108;

    // Decorative quote mark
    ctx.save();
    ctx.font = 'italic 600 120px "Fraunces", Georgia, serif';
    ctx.fillStyle = "rgba(70, 107, 91, 0.18)";
    ctx.fillText("“", textX - 10, cursorY);
    ctx.restore();

    cursorY += 20;

    // Title
    const titleFontSize = entry.title.length > 48 ? 60 : 72;
    ctx.save();
    ctx.font = `italic 600 ${titleFontSize}px "Fraunces", Georgia, serif`;
    ctx.fillStyle = "#1D2421";
    const titleLines = wrapLines(ctx, entry.title, innerTextW, 3);
    for (const line of titleLines) {
      ctx.fillText(line, textX, cursorY);
      cursorY += titleFontSize * 1.18;
    }
    ctx.restore();

    if (locationText) {
      cursorY += 12;
      ctx.save();
      drawPinGlyph(ctx, textX + 14, cursorY - 12, 26, "#466B5B");
      ctx.font = '600 28px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = "#466B5B";
      const locLines = wrapLines(ctx, locationText, innerTextW - 44, 1);
      ctx.fillText(locLines[0] || locationText, textX + 42, cursorY);
      ctx.restore();
      cursorY += 62;
    } else {
      cursorY += 28;
    }

    // Divider line
    ctx.save();
    ctx.strokeStyle = "#E3E8E5";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(textX, cursorY);
    ctx.lineTo(textX + 120, cursorY);
    ctx.stroke();
    ctx.restore();
    cursorY += 64;

    // Body text
    if (entry.body?.trim()) {
      const availableH = Math.max(0, cardTop + cardH - 96 - cursorY);
      const lineH = 56;
      const maxLines = Math.max(1, Math.min(11, Math.floor(availableH / lineH)));
      ctx.save();
      ctx.font = '400 35px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = "#36403C";
      const bodyLines = wrapLines(ctx, entry.body.trim(), innerTextW, maxLines);
      for (const line of bodyLines) {
        if (line === "") {
          cursorY += lineH * 0.65;
        } else {
          ctx.fillText(line, textX, cursorY);
          cursorY += lineH;
        }
      }
      ctx.restore();
    }
  }

  // 6. Footer
  ctx.save();
  ctx.strokeStyle = "#CDD9D2";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(marginX + 120, footerLineY);
  ctx.lineTo(CARD_W - marginX - 120, footerLineY);
  ctx.stroke();

  const isAdis =
    childSettings.childName.trim().toLowerCase() === DEFAULT_CHILD_NICKNAME.toLowerCase();
  const footerSubtitle = isAdis ? DEFAULT_CHILD_FULL_NAME : `Kenangan ${childSettings.childName}`;

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '600 28px "Fraunces", Georgia, serif';
  ctx.fillStyle = "#466B5B";
  ctx.fillText(footerSubtitle, CARD_W / 2, footerLineY + 52);

  ctx.font = '500 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = "#7B8882";
  ctx.fillText(`cerita ${childSettings.childName.toLowerCase()}`, CARD_W / 2, footerLineY + 94);
  ctx.restore();
}

export function StoryShareModal({
  entry,
  childSettings,
  onClose,
  onToast,
}: StoryShareModalProps) {
  const [rendering, setRendering] = useState(true);
  const [previewUrl, setPreviewUrl] = useState("");
  const [pngBlob, setPngBlob] = useState<Blob | null>(null);
  const [corsNotice, setCorsNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [sharing, setSharing] = useState(false);
  const previewUrlRef = useRef("");

  const fileName = `cerita-${slugify(childSettings.childName)}-${entry.date || "story"}-${slugify(
    entry.title
  )}.png`;

  useEffect(() => {
    let cancelled = false;

    const buildCard = async () => {
      setRendering(true);
      setErrorMsg("");
      setCorsNotice(false);

      try {
        if ("fonts" in document) {
          try {
            await document.fonts.ready;
          } catch {
            // proceed with fallback font
          }
        }

        // Load logo (same-origin)
        let logoImg: HTMLImageElement | null = null;
        try {
          logoImg = await loadImage(DEFAULT_CHILD_LOGO, false);
        } catch {
          logoImg = null;
        }

        // Load up to 4 entry photos with CORS support when remote
        const rawUrls = (entry.photoUrls || []).slice(0, 4);
        const loadedPhotos: HTMLImageElement[] = [];
        let hadSkippedExternal = false;

        for (const src of rawUrls) {
          const isRemote = /^https?:\/\//i.test(src) && !src.startsWith(window.location.origin);
          try {
            const img = await loadImage(src, isRemote);
            loadedPhotos.push(img);
          } catch {
            if (isRemote) hadSkippedExternal = true;
          }
        }

        const canvas = document.createElement("canvas");
        let blob: Blob | null = null;

        try {
          await renderStoryCard(canvas, entry, childSettings, loadedPhotos, logoImg);
          blob = await new Promise<Blob | null>((resolve, reject) => {
            try {
              canvas.toBlob((b) => resolve(b), "image/png");
            } catch (e) {
              reject(e);
            }
          });
        } catch {
          // Canvas tainted by cross-origin photo — retry without remote photos
          hadSkippedExternal = true;
          const safePhotos = loadedPhotos.filter(
            (img) => img.src.startsWith("data:") || img.src.startsWith(window.location.origin)
          );
          await renderStoryCard(canvas, entry, childSettings, safePhotos, logoImg);
          blob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob((b) => resolve(b), "image/png")
          );
        }

        if (!blob) throw new Error("Gagal membuat gambar kartu.");
        if (cancelled) return;

        if (previewUrlRef.current) {
          URL.revokeObjectURL(previewUrlRef.current);
        }
        const nextUrl = URL.createObjectURL(blob);
        previewUrlRef.current = nextUrl;
        setPreviewUrl(nextUrl);
        setPngBlob(blob);
        if (hadSkippedExternal) {
          setCorsNotice(true);
        }
      } catch {
        if (!cancelled) {
          setErrorMsg("Gagal menyiapkan gambar Story. Coba lagi.");
        }
      } finally {
        if (!cancelled) setRendering(false);
      }
    };

    void buildCard();

    return () => {
      cancelled = true;
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = "";
      }
    };
  }, [childSettings, entry]);

  const canNativeShareFile = (() => {
    if (!pngBlob || typeof navigator === "undefined" || !navigator.share) return false;
    try {
      const f = new File([pngBlob], fileName, { type: "image/png" });
      return typeof navigator.canShare === "function" ? navigator.canShare({ files: [f] }) : false;
    } catch {
      return false;
    }
  })();

  const handleNativeShare = async () => {
    if (!pngBlob) return;
    setSharing(true);
    try {
      const file = new File([pngBlob], fileName, { type: "image/png" });
      await navigator.share({
        files: [file],
        title: entry.title,
        text: `${entry.title} — Cerita ${childSettings.childName}`,
      });
    } catch (err) {
      const name = (err as { name?: string })?.name;
      if (name !== "AbortError") {
        onToast?.("Gunakan tombol Download lalu unggah ke Instagram Story.", "info");
      }
    } finally {
      setSharing(false);
    }
  };

  const handleDownload = () => {
    if (!previewUrl) return;
    const link = document.createElement("a");
    link.href = previewUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    onToast?.("Gambar tersimpan. Siap diunggah ke Instagram Story.");
  };

  return (
    <div
      className="fixed inset-0 z-[75] bg-[#131A17]/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Bagikan ke Instagram Story"
        className="w-full max-w-[440px] max-h-[92vh] bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col"
      >
        <div className="px-5 py-3.5 border-b border-line flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="font-editorial text-[19px] font-semibold text-ink leading-tight">
              Bagikan ke Story
            </h2>
            <p className="text-xs text-ink-muted">Format vertikal 9:16 siap Instagram Story</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-9 h-9 rounded-full hover:bg-surface-subtle text-ink-muted hover:text-ink flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 flex flex-col items-center gap-3.5 bg-canvas">
          <div className="w-full max-w-[260px] sm:max-w-[280px] aspect-[9/16] rounded-xl overflow-hidden border border-line bg-white shadow-[0_12px_32px_-18px_rgba(29,36,33,0.28)] flex items-center justify-center">
            {rendering ? (
              <div className="flex flex-col items-center gap-2 text-ink-muted text-xs">
                <Loader2 className="w-5 h-5 animate-spin text-sage" />
                <span>Menyiapkan kartu...</span>
              </div>
            ) : errorMsg ? (
              <div className="p-4 text-center text-xs text-danger">{errorMsg}</div>
            ) : previewUrl ? (
              <img
                src={previewUrl}
                alt={`Kartu Story ${entry.title}`}
                className="w-full h-full object-contain"
              />
            ) : null}
          </div>

          {corsNotice && (
            <p className="text-[12px] text-amber bg-amber-tint border border-[#EFE0BF] rounded-lg px-3 py-2 text-center leading-relaxed">
              Sebagian foto eksternal tidak mengizinkan ekspor otomatis, sehingga kartu ditampilkan
              dengan versi yang aman diunduh.
            </p>
          )}
        </div>

        <div className="px-5 py-4 border-t border-line bg-white flex flex-col gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5">
            {canNativeShareFile && (
              <button
                type="button"
                disabled={rendering || !pngBlob || sharing}
                onClick={() => void handleNativeShare()}
                className="flex-1 h-11 px-4 rounded-xl bg-sage text-white text-sm font-semibold hover:bg-sage-hover transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Share2 className="w-4 h-4" />
                <span>{sharing ? "Membuka..." : "Bagikan ke Story"}</span>
              </button>
            )}
            <button
              type="button"
              disabled={rendering || !previewUrl}
              onClick={handleDownload}
              className={`h-11 px-4 rounded-xl text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-50 ${
                canNativeShareFile
                  ? "border border-line-strong bg-white text-ink hover:bg-surface-subtle"
                  : "flex-1 bg-sage text-white hover:bg-sage-hover"
              }`}
            >
              <Download className="w-4 h-4" />
              <span>{canNativeShareFile ? "Download" : "Download Gambar Story"}</span>
            </button>
          </div>
          {!canNativeShareFile && (
            <p className="text-[11px] text-ink-soft text-center">
              Simpan gambar ini, lalu unggah ke Instagram Story dari galeri.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
