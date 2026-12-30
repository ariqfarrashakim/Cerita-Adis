import React, { useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Minus, Ruler, Scale, TrendingUp } from "lucide-react";
import { ChildSettings, GrowthItem } from "../lib/types";
import { calculateAgeLabel, formatDateIndo } from "../lib/utils";

interface GrowthViewProps {
  records: GrowthItem[];
  childSettings: ChildSettings;
  canEdit: boolean;
  onAdd: () => void;
  onEdit: (item: GrowthItem) => void;
  onDelete: (item: GrowthItem) => void;
}

interface DataPoint {
  id: string;
  date: string;
  value: number;
  delta: number | null;
  note?: string;
}

type RangeKey = "all" | "3m" | "6m" | "1y";

function daysBetween(aISO: string, bISO: string): number {
  const [ay, am, ad] = aISO.split("-").map(Number);
  const [by, bm, bd] = bISO.split("-").map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86400000);
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

function computeLinearTrend(points: Array<{ x: number; y: number }>) {
  if (points.length < 2) return null;
  const n = points.length;
  const sumX = points.reduce((s, p) => s + p.x, 0);
  const sumY = points.reduce((s, p) => s + p.y, 0);
  const sumXY = points.reduce((s, p) => s + p.x * p.y, 0);
  const sumX2 = points.reduce((s, p) => s + p.x * p.x, 0);
  const denom = n * sumX2 - sumX * sumX;
  if (denom === 0) return null;
  const slope = (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;
  return {
    x1: points[0].x,
    y1: intercept + slope * points[0].x,
    x2: points[n - 1].x,
    y2: intercept + slope * points[n - 1].x,
  };
}

function cutoffDateISO(range: RangeKey, latestISO: string): string | null {
  if (range === "all" || !latestISO) return null;
  const [y, m, d] = latestISO.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  if (range === "3m") dt.setMonth(dt.getMonth() - 3);
  else if (range === "6m") dt.setMonth(dt.getMonth() - 6);
  else if (range === "1y") dt.setFullYear(dt.getFullYear() - 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

const MetricChart: React.FC<{
  title: string;
  unit: string;
  color: string;
  tintId: string;
  icon: React.ReactNode;
  points: DataPoint[];
  birthDate: string;
  monthlyRate: number | null;
}> = ({ title, unit, color, tintId, icon, points, birthDate, monthlyRate }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 520;
  const height = 224;
  const padL = 42;
  const padR = 20;
  const padT = 22;
  const padB = 34;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const { coords, ticks, linePath, areaPath, trendLine } = useMemo(() => {
    if (points.length === 0) {
      return { coords: [], ticks: [], linePath: "", areaPath: "", trendLine: null };
    }
    const vals = points.map((p) => p.value);
    const minV = Math.min(...vals);
    const maxV = Math.max(...vals);
    const span = Math.max(maxV - minV, unit === "cm" ? 4 : 1);
    const low = Math.max(0, Math.floor((minV - span * 0.25) * 2) / 2);
    const high = Math.ceil((maxV + span * 0.25) * 2) / 2;
    const range = Math.max(high - low, 1);

    const firstDate = points[0].date;
    const totalDays = Math.max(daysBetween(firstDate, points[points.length - 1].date), 1);

    const mapped = points.map((p) => {
      const x =
        points.length === 1
          ? padL + innerW / 2
          : padL + (daysBetween(firstDate, p.date) / totalDays) * innerW;
      const y = padT + (1 - (p.value - low) / range) * innerH;
      return { ...p, x, y };
    });

    const lp = mapped
      .map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(" ");

    const ap =
      mapped.length > 1
        ? `${lp} L ${mapped[mapped.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${mapped[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
        : "";

    const tickCount = 3;
    const yTicks = Array.from({ length: tickCount + 1 }, (_, i) => {
      const ratio = i / tickCount;
      const val = high - ratio * range;
      return { y: padT + ratio * innerH, label: val % 1 === 0 ? String(val) : val.toFixed(1) };
    });

    const trend = computeLinearTrend(mapped);

    return { coords: mapped, ticks: yTicks, linePath: lp, areaPath: ap, trendLine: trend };
  }, [innerH, innerW, points, unit]);

  const activePoint = hoverIdx !== null ? coords[hoverIdx] : coords[coords.length - 1];

  return (
    <div className="bg-white border border-line rounded-2xl p-5 sm:p-6 shadow-[0_1px_2px_rgba(29,36,33,0.04)] flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span
              className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${color}1A`, color }}
            >
              {icon}
            </span>
            <h3 className="font-editorial text-[19px] font-semibold text-ink">{title}</h3>
          </div>
          {monthlyRate !== null && (
            <div className="text-[11px] text-ink-soft mt-1 ml-10 tabular-nums">
              Rata-rata{" "}
              <span className="font-semibold" style={{ color }}>
                {monthlyRate >= 0 ? `+${monthlyRate}` : monthlyRate} {unit}/bln
              </span>
            </div>
          )}
        </div>

        {activePoint && (
          <div className="text-right tabular-nums">
            <div className="font-editorial text-[20px] font-semibold leading-tight" style={{ color }}>
              {activePoint.value} {unit}
            </div>
            <div className="text-[11px] text-ink-soft">
              {formatDateIndo(activePoint.date)}
              {calculateAgeLabel(birthDate, activePoint.date)
                ? ` · ${calculateAgeLabel(birthDate, activePoint.date)}`
                : ""}
            </div>
            {activePoint.delta !== null && (
              <div className="text-[11px] font-semibold mt-0.5" style={{ color }}>
                {activePoint.delta > 0 ? `+${activePoint.delta}` : activePoint.delta} {unit} dari sebelumnya
              </div>
            )}
          </div>
        )}
      </div>

      {points.length === 0 ? (
        <div className="h-[170px] rounded-xl bg-surface-subtle flex items-center justify-center text-xs text-ink-soft">
          Belum ada data {title.toLowerCase()} pada periode ini.
        </div>
      ) : (
        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto min-w-[280px] select-none"
            onMouseLeave={() => setHoverIdx(null)}
          >
            <defs>
              <linearGradient id={tintId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity="0.22" />
                <stop offset="100%" stopColor={color} stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {ticks.map((t) => (
              <g key={t.y}>
                <line
                  x1={padL}
                  y1={t.y}
                  x2={width - padR}
                  y2={t.y}
                  stroke="#E3E8E5"
                  strokeDasharray="3 4"
                />
                <text
                  x={padL - 8}
                  y={t.y + 4}
                  textAnchor="end"
                  fill="#7B8882"
                  fontSize="10"
                  className="tabular-nums"
                >
                  {t.label}
                </text>
              </g>
            ))}

            {areaPath && <path d={areaPath} fill={`url(#${tintId})`} />}

            {trendLine && (
              <line
                x1={trendLine.x1}
                y1={trendLine.y1}
                x2={trendLine.x2}
                y2={trendLine.y2}
                stroke={color}
                strokeOpacity="0.45"
                strokeWidth="1.5"
                strokeDasharray="5 5"
              />
            )}

            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke={color}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {coords.map((pt, idx) => {
              const isSelected =
                hoverIdx === idx || (hoverIdx === null && idx === coords.length - 1);
              return (
                <g
                  key={pt.id}
                  onMouseEnter={() => setHoverIdx(idx)}
                  onClick={() => setHoverIdx(idx)}
                  className="cursor-pointer"
                >
                  <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isSelected ? 5.5 : 3.5}
                    fill={isSelected ? color : "#FFFFFF"}
                    stroke={color}
                    strokeWidth="2.2"
                  />
                  {(idx === 0 || idx === coords.length - 1 || coords.length <= 5 || isSelected) && (
                    <text
                      x={pt.x}
                      y={height - 10}
                      textAnchor="middle"
                      fill={isSelected ? "#1D2421" : "#7B8882"}
                      fontWeight={isSelected ? 600 : 400}
                      fontSize="10"
                    >
                      {new Date(`${pt.date}T00:00:00`).toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "short",
                      })}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
          {coords.length >= 2 && (
            <div className="flex items-center justify-end gap-4 mt-1 pr-2 text-[11px] text-ink-soft">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-0.5 rounded-full" style={{ backgroundColor: color }} />
                Pengukuran
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-4 h-0 border-t-[1.5px] border-dashed"
                  style={{ borderColor: color, opacity: 0.6 }}
                />
                Garis tren
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const DeltaBars: React.FC<{
  title: string;
  unit: string;
  color: string;
  points: DataPoint[];
}> = ({ title, unit, color, points }) => {
  const deltas = useMemo(
    () =>
      points
        .filter((p): p is DataPoint & { delta: number } => p.delta !== null)
        .slice(-6),
    [points]
  );

  if (deltas.length === 0) return null;

  const maxAbs = Math.max(...deltas.map((d) => Math.abs(d.delta)), 0.1);

  return (
    <div className="bg-white border border-line rounded-2xl p-5 shadow-[0_1px_2px_rgba(29,36,33,0.04)]">
      <div className="flex items-center justify-between gap-2 mb-4">
        <h4 className="font-editorial text-[17px] font-semibold text-ink">{title}</h4>
        <span className="text-[11px] text-ink-soft">Perbandingan antar catatan</span>
      </div>
      <div className="flex flex-col gap-2.5">
        {deltas.map((d) => {
          const pct = Math.max(6, Math.round((Math.abs(d.delta) / maxAbs) * 100));
          const isNeg = d.delta < 0;
          return (
            <div key={d.id} className="grid grid-cols-[74px_1fr_62px] gap-3 items-center text-xs">
              <span className="text-ink-muted tabular-nums">
                {new Date(`${d.date}T00:00:00`).toLocaleDateString("id-ID", {
                  day: "numeric",
                  month: "short",
                })}
              </span>
              <div className="h-2.5 rounded-full bg-surface-subtle overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: isNeg ? "#B34040" : color,
                  }}
                />
              </div>
              <span
                className="text-right font-semibold tabular-nums"
                style={{ color: isNeg ? "#B34040" : color }}
              >
                {d.delta > 0 ? `+${d.delta}` : d.delta} {unit}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const GrowthView: React.FC<GrowthViewProps> = ({
  records,
  childSettings,
  canEdit,
  onAdd,
  onEdit,
  onDelete,
}) => {
  const [range, setRange] = useState<RangeKey>("all");

  const chronological = useMemo(
    () =>
      [...records].sort((a, b) => {
        const cmp = a.date.localeCompare(b.date);
        if (cmp !== 0) return cmp;
        return (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0);
      }),
    [records]
  );

  const latestRecordDate = chronological[chronological.length - 1]?.date || "";

  const allHeightPoints = useMemo<DataPoint[]>(() => {
    const raw = chronological.filter(
      (r): r is GrowthItem & { heightCm: number } => typeof r.heightCm === "number"
    );
    return raw.map((r, i) => ({
      id: r.id,
      date: r.date,
      value: r.heightCm,
      delta: i > 0 ? round1(r.heightCm - raw[i - 1].heightCm) : null,
      note: r.note,
    }));
  }, [chronological]);

  const allWeightPoints = useMemo<DataPoint[]>(() => {
    const raw = chronological.filter(
      (r): r is GrowthItem & { weightKg: number } => typeof r.weightKg === "number"
    );
    return raw.map((r, i) => ({
      id: r.id,
      date: r.date,
      value: r.weightKg,
      delta: i > 0 ? round2(r.weightKg - raw[i - 1].weightKg) : null,
      note: r.note,
    }));
  }, [chronological]);

  const cutoff = useMemo(() => cutoffDateISO(range, latestRecordDate), [latestRecordDate, range]);

  const heightPoints = useMemo(
    () => (cutoff ? allHeightPoints.filter((p) => p.date >= cutoff) : allHeightPoints),
    [allHeightPoints, cutoff]
  );

  const weightPoints = useMemo(
    () => (cutoff ? allWeightPoints.filter((p) => p.date >= cutoff) : allWeightPoints),
    [allWeightPoints, cutoff]
  );

  const heightDeltaById = useMemo(
    () => new Map(allHeightPoints.map((p) => [p.id, p.delta])),
    [allHeightPoints]
  );
  const weightDeltaById = useMemo(
    () => new Map(allWeightPoints.map((p) => [p.id, p.delta])),
    [allWeightPoints]
  );

  const computeMonthlyRate = (pts: DataPoint[], precision: 1 | 2): number | null => {
    if (pts.length < 2) return null;
    const days = daysBetween(pts[0].date, pts[pts.length - 1].date);
    if (days < 7) return null;
    const rate = ((pts[pts.length - 1].value - pts[0].value) / days) * 30.4375;
    return precision === 1 ? round1(rate) : round2(rate);
  };

  const heightMonthlyRate = useMemo(() => computeMonthlyRate(heightPoints, 1), [heightPoints]);
  const weightMonthlyRate = useMemo(() => computeMonthlyRate(weightPoints, 2), [weightPoints]);

  const latestHeight = allHeightPoints[allHeightPoints.length - 1] || null;
  const totalHeightGain =
    heightPoints.length >= 2
      ? round1(heightPoints[heightPoints.length - 1].value - heightPoints[0].value)
      : null;

  const latestWeight = allWeightPoints[allWeightPoints.length - 1] || null;
  const totalWeightGain =
    weightPoints.length >= 2
      ? round2(weightPoints[weightPoints.length - 1].value - weightPoints[0].value)
      : null;

  const renderDeltaIndicator = (val: number | null | undefined, unit: string, color: string) => {
    if (val === null || val === undefined) return null;
    const Icon = val > 0 ? ArrowUpRight : val < 0 ? ArrowDownRight : Minus;
    return (
      <span
        className="inline-flex items-center gap-0.5 text-xs font-medium tabular-nums"
        style={{ color: val < 0 ? "#B34040" : color }}
      >
        <Icon className="w-3.5 h-3.5" />
        {val > 0 ? `+${val}` : val} {unit}
      </span>
    );
  };

  const rangeSpanLabel =
    range === "all"
      ? "sejak awal tercatat"
      : range === "3m"
        ? "3 bulan terakhir"
        : range === "6m"
          ? "6 bulan terakhir"
          : "1 tahun terakhir";

  return (
    <div className="flex flex-col gap-6">
      {/* KPI Dashboard Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border-y border-line py-5 gap-y-5">
        <div className="pr-4 sm:pr-6">
          <div className="text-[11px] uppercase tracking-[0.12em] text-ink-soft mb-1">
            Tinggi Terakhir
          </div>
          <div className="font-editorial text-[clamp(1.6rem,3vw,2.1rem)] font-semibold leading-none text-ink tabular-nums">
            {latestHeight ? `${latestHeight.value} cm` : "—"}
          </div>
          <div className="mt-1.5 min-h-[18px]">
            {renderDeltaIndicator(latestHeight?.delta, "cm", "#466B5B")}
          </div>
        </div>

        <div className="pl-4 lg:px-6 border-l border-line">
          <div className="text-[11px] uppercase tracking-[0.12em] text-ink-soft mb-1">
            Berat Terakhir
          </div>
          <div className="font-editorial text-[clamp(1.6rem,3vw,2.1rem)] font-semibold leading-none text-ink tabular-nums">
            {latestWeight ? `${latestWeight.value} kg` : "—"}
          </div>
          <div className="mt-1.5 min-h-[18px]">
            {renderDeltaIndicator(latestWeight?.delta, "kg", "#B8734A")}
          </div>
        </div>

        <div className="pt-3 lg:pt-0 pr-4 lg:px-6 border-t lg:border-t-0 lg:border-l border-line">
          <div className="text-[11px] uppercase tracking-[0.12em] text-ink-soft mb-1">
            Tren Tinggi
          </div>
          <div className="font-editorial text-[clamp(1.35rem,2.4vw,1.7rem)] font-semibold leading-tight text-sage tabular-nums">
            {heightMonthlyRate !== null
              ? `${heightMonthlyRate >= 0 ? "+" : ""}${heightMonthlyRate} cm/bln`
              : totalHeightGain !== null
                ? `${totalHeightGain >= 0 ? "+" : ""}${totalHeightGain} cm`
                : "—"}
          </div>
          <div className="text-[11px] text-ink-soft mt-1">
            {rangeSpanLabel}
          </div>
        </div>

        <div className="pt-3 lg:pt-0 pl-4 lg:pl-6 border-t lg:border-t-0 border-l border-line">
          <div className="text-[11px] uppercase tracking-[0.12em] text-ink-soft mb-1">
            Tren Berat
          </div>
          <div className="font-editorial text-[clamp(1.35rem,2.4vw,1.7rem)] font-semibold leading-tight text-[#B8734A] tabular-nums">
            {weightMonthlyRate !== null
              ? `${weightMonthlyRate >= 0 ? "+" : ""}${weightMonthlyRate} kg/bln`
              : totalWeightGain !== null
                ? `${totalWeightGain >= 0 ? "+" : ""}${totalWeightGain} kg`
                : "—"}
          </div>
          <div className="text-[11px] text-ink-soft mt-1">
            {rangeSpanLabel}
          </div>
        </div>
      </div>

      {/* Empty state */}
      {records.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line-strong bg-white py-14 px-6 text-center">
          <p className="text-sm text-ink-muted mb-4">Belum ada catatan tinggi &amp; berat.</p>
          {canEdit && (
            <button
              type="button"
              onClick={onAdd}
              className="h-10 px-4 rounded-lg bg-sage text-sm font-semibold text-white hover:bg-sage-hover"
            >
              Catat Sekarang
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Trend Filter & Overview Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-ink-muted">
              <TrendingUp className="w-4 h-4 text-sage shrink-0" />
              <span>
                {totalHeightGain !== null || totalWeightGain !== null ? (
                  <>
                    Total kenaikan{" "}
                    <span className="text-ink font-medium">{rangeSpanLabel}</span>:{" "}
                    {totalHeightGain !== null && (
                      <strong className="text-sage tabular-nums">
                        {totalHeightGain >= 0 ? "+" : ""}
                        {totalHeightGain} cm
                      </strong>
                    )}
                    {totalHeightGain !== null && totalWeightGain !== null && " · "}
                    {totalWeightGain !== null && (
                      <strong className="text-[#B8734A] tabular-nums">
                        {totalWeightGain >= 0 ? "+" : ""}
                        {totalWeightGain} kg
                      </strong>
                    )}
                  </>
                ) : (
                  "Tambahkan minimal 2 catatan untuk melihat tren kenaikan."
                )}
              </span>
            </div>

            <div className="inline-flex items-center rounded-full border border-line-strong bg-white p-0.5 text-xs">
              {(
                [
                  ["all", "Semua"],
                  ["3m", "3 Bln"],
                  ["6m", "6 Bln"],
                  ["1y", "1 Thn"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setRange(key)}
                  className={`h-7 px-3 rounded-full font-semibold transition-colors ${
                    range === key
                      ? "bg-sage text-white"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Trend Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <MetricChart
              title="Tinggi Badan"
              unit="cm"
              color="#466B5B"
              tintId="growth-height-fill"
              icon={<Ruler className="w-4 h-4" />}
              points={heightPoints}
              birthDate={childSettings.birthDate}
              monthlyRate={heightMonthlyRate}
            />
            <MetricChart
              title="Berat Badan"
              unit="kg"
              color="#B8734A"
              tintId="growth-weight-fill"
              icon={<Scale className="w-4 h-4" />}
              points={weightPoints}
              birthDate={childSettings.birthDate}
              monthlyRate={weightMonthlyRate}
            />
          </div>

          {/* Interval Change Bars */}
          {(heightPoints.length >= 2 || weightPoints.length >= 2) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <DeltaBars
                title="Perubahan Tinggi"
                unit="cm"
                color="#466B5B"
                points={heightPoints}
              />
              <DeltaBars
                title="Perubahan Berat"
                unit="kg"
                color="#B8734A"
                points={weightPoints}
              />
            </div>
          )}

          {/* Measurement History */}
          <div className="bg-white border border-line rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(29,36,33,0.04)]">
            <div className="px-5 py-3.5 border-b border-line flex items-center justify-between">
              <h3 className="font-editorial text-[18px] font-semibold text-ink">Riwayat</h3>
              <span className="text-xs text-ink-muted tabular-nums">{records.length} catatan</span>
            </div>
            <ul className="divide-y divide-line">
              {records.map((rec) => {
                const age = calculateAgeLabel(childSettings.birthDate, rec.date);
                const hDelta = heightDeltaById.get(rec.id);
                const wDelta = weightDeltaById.get(rec.id);
                return (
                  <li
                    key={`${rec.capsuleId || "main"}-${rec.id}`}
                    className="px-5 py-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                        <span className="font-semibold text-ink tabular-nums">
                          {formatDateIndo(rec.date)}
                        </span>
                        {age && (
                          <span className="text-xs font-semibold text-sage">
                            {childSettings.childName} {age}
                          </span>
                        )}
                      </div>
                      {rec.note && (
                        <p className="text-xs text-ink-muted mt-1 leading-relaxed">{rec.note}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <div className="flex items-center gap-4 text-sm font-semibold tabular-nums">
                        {rec.heightCm !== null && (
                          <div className="text-right">
                            <div className="text-sage">{rec.heightCm} cm</div>
                            {hDelta !== null && hDelta !== undefined && (
                              <div className="text-[11px] font-medium text-ink-soft">
                                {hDelta > 0 ? `+${hDelta}` : hDelta}
                              </div>
                            )}
                          </div>
                        )}
                        {rec.weightKg !== null && (
                          <div className="text-right">
                            <div className="text-[#B8734A]">{rec.weightKg} kg</div>
                            {wDelta !== null && wDelta !== undefined && (
                              <div className="text-[11px] font-medium text-ink-soft">
                                {wDelta > 0 ? `+${wDelta}` : wDelta}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                      {canEdit && (
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => onEdit(rec)}
                            className="h-8 px-2.5 rounded-md text-xs font-semibold text-ink-muted hover:bg-surface-subtle hover:text-ink"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(rec)}
                            className="h-8 px-2.5 rounded-md text-xs font-semibold text-danger hover:bg-danger-tint"
                          >
                            Hapus
                          </button>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      )}
    </div>
  );
};
