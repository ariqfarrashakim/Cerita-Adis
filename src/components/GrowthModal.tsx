import React, { useState } from "react";
import { Calendar, Ruler, Scale, X } from "lucide-react";
import { ChildSettings, GrowthItem, LIMITS } from "../lib/types";
import { calculateDetailedAge, todayISO } from "../lib/utils";

export interface GrowthSavePayload {
  id?: string;
  capsuleId?: string;
  date: string;
  heightCm: number | null;
  weightKg: number | null;
  note: string;
}

interface GrowthModalProps {
  item: GrowthItem | null;
  childSettings: ChildSettings;
  onClose: () => void;
  onSave: (payload: GrowthSavePayload) => Promise<void>;
}

export const GrowthModal: React.FC<GrowthModalProps> = ({
  item,
  childSettings,
  onClose,
  onSave,
}) => {
  const isEdit = Boolean(item);
  const [date, setDate] = useState(item?.date || todayISO());
  const [heightStr, setHeightStr] = useState(
    item?.heightCm !== null && item?.heightCm !== undefined ? String(item.heightCm) : ""
  );
  const [weightStr, setWeightStr] = useState(
    item?.weightKg !== null && item?.weightKg !== undefined ? String(item.weightKg) : ""
  );
  const [note, setNote] = useState(item?.note || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const detailedAge = calculateDetailedAge(childSettings.birthDate, date);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date)) {
      setError("Format tanggal belum valid.");
      return;
    }

    const parsedH = heightStr.trim() ? Number(heightStr.replace(",", ".")) : null;
    const parsedW = weightStr.trim() ? Number(weightStr.replace(",", ".")) : null;

    if (parsedH === null && parsedW === null) {
      setError("Isi minimal tinggi badan atau berat badan.");
      return;
    }
    if (parsedH !== null && (Number.isNaN(parsedH) || parsedH < 20 || parsedH > 220)) {
      setError("Tinggi badan harus antara 20–220 cm.");
      return;
    }
    if (parsedW !== null && (Number.isNaN(parsedW) || parsedW < 0.5 || parsedW > 60)) {
      setError("Berat badan harus antara 0,5–60 kg.");
      return;
    }

    setSaving(true);
    try {
      await onSave({
        id: item?.id,
        capsuleId: item?.capsuleId,
        date,
        heightCm: parsedH !== null ? Math.round(parsedH * 10) / 10 : null,
        weightKg: parsedW !== null ? Math.round(parsedW * 100) / 100 : null,
        note: note.trim().slice(0, LIMITS.growthNoteMax),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan.");
      setSaving(false);
    }
  };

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
        className="w-full sm:max-w-[460px] bg-white rounded-t-[20px] sm:rounded-2xl shadow-xl flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-line flex items-center justify-between gap-3">
          <h2 className="font-editorial text-[22px] font-semibold text-ink">
            {isEdit ? "Edit Pengukuran" : "Catat Tumbuh"}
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

        <form onSubmit={handleSubmit} className="flex flex-col">
          <div className="px-6 py-5 flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="growth-date" className="text-[13px] font-semibold text-ink">
                Tanggal
              </label>
              <input
                id="growth-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-[42px] rounded-lg border border-line-strong bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none focus:ring-2 focus:ring-sage-tint"
              />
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

            <div className="grid grid-cols-2 gap-3.5">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="growth-height"
                  className="text-[13px] font-semibold text-ink inline-flex items-center gap-1.5"
                >
                  <Ruler className="w-3.5 h-3.5 text-sage" />
                  <span>Tinggi (cm)</span>
                </label>
                <input
                  id="growth-height"
                  type="text"
                  inputMode="decimal"
                  value={heightStr}
                  onChange={(e) => setHeightStr(e.target.value)}
                  placeholder="82.5"
                  className="h-[42px] rounded-lg border border-line-strong bg-white px-3 text-sm tabular-nums text-ink focus:border-sage focus:outline-none focus:ring-2 focus:ring-sage-tint"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="growth-weight"
                  className="text-[13px] font-semibold text-ink inline-flex items-center gap-1.5"
                >
                  <Scale className="w-3.5 h-3.5 text-[#B8734A]" />
                  <span>Berat (kg)</span>
                </label>
                <input
                  id="growth-weight"
                  type="text"
                  inputMode="decimal"
                  value={weightStr}
                  onChange={(e) => setWeightStr(e.target.value)}
                  placeholder="10.8"
                  className="h-[42px] rounded-lg border border-line-strong bg-white px-3 text-sm tabular-nums text-ink focus:border-sage focus:outline-none focus:ring-2 focus:ring-sage-tint"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="growth-note" className="text-[13px] font-semibold text-ink">
                Catatan
              </label>
              <textarea
                id="growth-note"
                maxLength={LIMITS.growthNoteMax}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Posyandu, dokter, atau di rumah..."
                className="min-h-[80px] rounded-lg border border-line-strong bg-white px-3 py-2.5 text-sm leading-relaxed text-ink focus:border-sage focus:outline-none focus:ring-2 focus:ring-sage-tint resize-y"
              />
            </div>

            {error && (
              <div className="rounded-lg border border-[#F2CCCC] bg-danger-tint px-3.5 py-2.5 text-xs text-danger">
                {error}
              </div>
            )}
          </div>

          <div className="px-6 py-3.5 border-t border-line bg-white flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-lg border border-line-strong bg-white text-sm font-semibold text-ink hover:bg-surface-subtle transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 px-4 rounded-lg bg-sage text-sm font-semibold text-white hover:bg-sage-hover transition-colors disabled:opacity-60"
            >
              {saving ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
