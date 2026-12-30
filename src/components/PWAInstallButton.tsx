import React, { useState } from "react";
import { Download, Smartphone, X } from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";

interface PWAInstallButtonProps {
  variant?: "compact" | "pill" | "card";
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = "compact" }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  // On desktop/non-iOS browsers without native install prompt, only render the informative card variant
  const canDirectInstall = isInstallable;
  const showTrigger = canDirectInstall || isIOS || variant === "card";
  if (!showTrigger) return null;

  const handleClick = async () => {
    if (canDirectInstall) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  const buttonNode =
    variant === "card" ? (
      <div className="bg-white border border-blush-border rounded-2xl p-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <span className="w-10 h-10 rounded-xl bg-blush-soft border border-blush-border flex items-center justify-center text-blush-ink shrink-0">
              <Smartphone className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-editorial text-[20px] font-semibold leading-snug text-ink">
                Pasang sebagai Aplikasi
              </h2>
              <p className="text-xs text-ink-muted leading-relaxed mt-1">
                Tambahkan <span className="font-semibold text-ink">Cerita Adis</span> ke layar utama
                HP agar tampil seperti aplikasi penuh. Semua catatan, foto, dan komentar tetap
                tersinkron langsung ke database online.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleClick()}
            className="h-10 px-4 rounded-xl bg-blush-soft border border-blush-border text-sm font-semibold text-blush-ink hover:bg-blush hover:border-blush-accent transition-colors inline-flex items-center gap-2 shrink-0"
          >
            <Download className="w-4 h-4 text-blush-accent" />
            <span>{canDirectInstall ? "Pasang Aplikasi" : isIOS ? "Cara Pasang di iPhone" : "Cara Pasang"}</span>
          </button>
        </div>
      </div>
    ) : variant === "pill" ? (
      <button
        type="button"
        onClick={() => void handleClick()}
        className="h-10 px-4 rounded-full border border-blush-border bg-white/85 text-[13px] font-semibold text-blush-ink hover:bg-blush-soft hover:border-blush-accent transition-colors inline-flex items-center justify-center gap-2"
      >
        <Download className="w-3.5 h-3.5 text-blush-accent" />
        <span>Pasang di HP</span>
      </button>
    ) : (
      <button
        type="button"
        onClick={() => void handleClick()}
        title="Pasang sebagai Aplikasi"
        aria-label="Pasang sebagai Aplikasi"
        className="h-9 px-2.5 sm:px-3 rounded-lg border border-blush-border bg-blush-soft text-[12.5px] font-semibold text-blush-ink hover:bg-blush hover:border-blush-accent transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5 text-blush-accent shrink-0" />
        <span className="hidden sm:inline">Pasang</span>
      </button>
    );

  return (
    <>
      {buttonNode}
      {showGuide && (
        <div
          className="fixed inset-0 z-[80] bg-[#1D1518]/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Cara Memasang Aplikasi"
            className="w-full max-w-[380px] bg-white border border-blush-border rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-blush-border bg-blush-soft/70 flex items-center justify-between gap-2">
              <h3 className="font-editorial text-[19px] font-semibold text-ink">
                {isIOS ? "Pasang di iPhone / iPad" : "Pasang di HP / Browser"}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Tutup"
                className="w-8 h-8 rounded-full hover:bg-white text-ink-muted hover:text-ink flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 text-sm text-ink-muted leading-relaxed space-y-3">
              {isIOS ? (
                <ol className="list-decimal list-inside space-y-2 text-ink">
                  <li>
                    Buka <strong>Cerita Adis</strong> di browser <strong>Safari</strong>.
                  </li>
                  <li>
                    Ketuk tombol <strong>Bagikan (Share)</strong> di bagian bawah layar.
                  </li>
                  <li>
                    Pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.
                  </li>
                  <li>
                    Ketuk <strong>Tambah (Add)</strong> — ikon Cerita Adis langsung muncul di HP.
                  </li>
                </ol>
              ) : (
                <ol className="list-decimal list-inside space-y-2 text-ink">
                  <li>
                    Buka aplikasi ini di <strong>Chrome</strong> (Android) atau <strong>Edge</strong>.
                  </li>
                  <li>
                    Ketuk menu titik tiga (<strong>⋮</strong>) di pojok kanan atas browser.
                  </li>
                  <li>
                    Pilih <strong>Pasang aplikasi / Tambahkan ke layar utama</strong>.
                  </li>
                </ol>
              )}
              <p className="text-xs text-ink-soft pt-1">
                Setiap cerita, foto, video, dan komentar selalu terhubung langsung ke database online.
              </p>
            </div>
            <div className="px-5 py-3.5 border-t border-line flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="h-9 px-4 rounded-xl bg-sage text-xs font-semibold text-white hover:bg-sage-hover"
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
