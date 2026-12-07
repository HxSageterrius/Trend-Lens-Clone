"use client";

import { motion } from "motion/react";
import { useMemo, useState } from "react";

import type { ForecastResponse } from "@/types/api";

export interface ChartSeriesPoint {
  ds: string;
  actual_y: number | null;
  yhat: number;
  yhat_lower: number;
  yhat_upper: number;
  is_forecast: boolean;
}

export function forecastToChartPoints(
  forecast: ForecastResponse | null,
  windowFilter: "3y" | "all" = "all"
): ChartSeriesPoint[] {
  if (!forecast) return [];
  const histPts: ChartSeriesPoint[] = forecast.history.map((h) => ({
    ds: h.ds,
    actual_y: h.share,
    yhat: h.share,
    yhat_lower: h.share,
    yhat_upper: h.share,
    is_forecast: false,
  }));
  const trimmedHist =
    windowFilter === "3y" && histPts.length > 36 ? histPts.slice(-36) : histPts;

  const fcPts: ChartSeriesPoint[] = forecast.forecasts.map((f) => ({
    ds: `${f.year}-07-01`,
    actual_y: null,
    yhat: f.yhat,
    yhat_lower: f.lower,
    yhat_upper: f.upper,
    is_forecast: true,
  }));

  return [...trimmedHist, ...fcPts];
}

interface TrendChartProps {
  forecast: ForecastResponse | null;
  compareForecast?: ForecastResponse | null;
  windowFilter?: "3y" | "all";
  loading?: boolean;
  error?: string | null;
}

export function TrendChart({
  forecast,
  compareForecast = null,
  windowFilter = "all",
  loading = false,
  error = null,
}: TrendChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const points = useMemo(
    () => forecastToChartPoints(forecast, windowFilter),
    [forecast, windowFilter]
  );
  const comparePoints = useMemo(
    () => forecastToChartPoints(compareForecast, windowFilter),
    [compareForecast, windowFilter]
  );

  if (loading) {
    return (
      <div
        className="h-56 animate-pulse rounded-xl border border-neutral-200 bg-neutral-100 motion-reduce:animate-none"
        aria-busy="true"
        aria-label="Loading forecast chart"
      />
    );
  }

  if (error) {
    return (
      <div className="flex h-52 items-center justify-center rounded-xl border border-red-200 bg-red-50 px-4 text-center text-xs text-red-700">
        {error}
      </div>
    );
  }

  if (!forecast || points.length === 0) {
    return (
      <div className="flex h-52 items-center justify-center rounded-xl border border-dashed border-neutral-200 bg-neutral-50 px-4 text-center text-xs text-neutral-500">
        No data loaded &mdash; run the pipeline (`ml/run_pipeline.py`) to compute
        Prophet forecasts.
      </div>
    );
  }

  const width = 560;
  const height = 220;
  const padLeft = 40;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 28;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const allValues = [
    ...points.flatMap((p) => [
      p.actual_y ?? p.yhat,
      p.yhat,
      p.yhat_lower,
      p.yhat_upper,
    ]),
    ...comparePoints.map((p) => (p.is_forecast ? p.yhat : (p.actual_y ?? p.yhat))),
  ];
  const minVal = Math.min(...allValues, 0);
  const maxVal = Math.max(...allValues, 25);
  const range = maxVal - minVal || 1;

  const xFor = (i: number) =>
    padLeft + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW);
  const yFor = (val: number) =>
    padTop + innerH - ((val - minVal) / range) * innerH;

  const historical = points
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => !p.is_forecast);
  const future = points
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => p.is_forecast);

  const histPath = historical
    .map(({ p, i }, idx) => {
      const yVal = p.actual_y ?? p.yhat;
      return `${idx === 0 ? "M" : "L"}${xFor(i).toFixed(1)},${yFor(yVal).toFixed(1)}`;
    })
    .join(" ");

  const histAreaPath =
    historical.length > 1
      ? `${histPath} L${xFor(historical[historical.length - 1].i).toFixed(1)},${(padTop + innerH).toFixed(1)} L${xFor(historical[0].i).toFixed(1)},${(padTop + innerH).toFixed(1)} Z`
      : "";

  const forecastWithAnchor =
    historical.length > 0 && future.length > 0
      ? [historical[historical.length - 1], ...future]
      : future;

  const forecastPath = forecastWithAnchor
    .map(({ p, i }, idx) => {
      const yVal = idx === 0 && !p.is_forecast ? (p.actual_y ?? p.yhat) : p.yhat;
      return `${idx === 0 ? "M" : "L"}${xFor(i).toFixed(1)},${yFor(yVal).toFixed(1)}`;
    })
    .join(" ");

  const comparePath =
    comparePoints.length > 1
      ? comparePoints
          .slice(0, points.length)
          .map((p, i) => {
            const yVal = p.is_forecast ? p.yhat : (p.actual_y ?? p.yhat);
            return `${i === 0 ? "M" : "L"}${xFor(i).toFixed(1)},${yFor(yVal).toFixed(1)}`;
          })
          .join(" ")
      : "";

  const bandUpper = forecastWithAnchor
    .map(({ p, i }) => `${xFor(i).toFixed(1)},${yFor(p.yhat_upper).toFixed(1)}`)
    .join(" ");
  const bandLower = [...forecastWithAnchor]
    .reverse()
    .map(({ p, i }) => `${xFor(i).toFixed(1)},${yFor(p.yhat_lower).toFixed(1)}`)
    .join(" ");

  const yTicks = [0, 0.33, 0.66, 1].map((t) => minVal + t * range);
  const activePoint = hoveredIdx !== null ? points[hoveredIdx] : null;
  const activeY = activePoint
    ? activePoint.is_forecast
      ? activePoint.yhat
      : (activePoint.actual_y ?? activePoint.yhat)
    : null;

  const tickStep = Math.max(1, Math.ceil(points.length / 7));

  return (
    <div className="relative">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-600">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 bg-neutral-900" />
            Observed Share
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-amber-500" />
            {forecast.engine} ({forecast.interval_level} interval)
          </span>
          {comparePath && compareForecast && (
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 border-t-2 border-dotted border-indigo-500" />
              {compareForecast.cluster_name}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {activePoint && activeY !== null ? (
            <span className="rounded-full bg-neutral-900 px-2.5 py-0.5 text-[11px] font-medium text-white">
              {activePoint.is_forecast ? activePoint.ds.slice(0, 4) : activePoint.ds.slice(0, 7)}:{" "}
              {activeY.toFixed(1)}%{" "}
              {activePoint.is_forecast
                ? `(${activePoint.yhat_lower.toFixed(1)}–${activePoint.yhat_upper.toFixed(1)}%)`
                : "(Observed)"}
            </span>
          ) : (
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-semibold text-amber-800">
              6-Mo Holdout MAPE: {forecast.holdout_mape != null ? `${forecast.holdout_mape.toFixed(2)}%` : "n/a"}
              {" · "}WAPE: {forecast.holdout_wape != null ? `${forecast.holdout_wape.toFixed(2)}%` : "n/a"}
            </span>
          )}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-52 w-full overflow-visible select-none"
        role="img"
        aria-label={`Prophet forecast chart for ${forecast.cluster_name}`}
        onMouseLeave={() => setHoveredIdx(null)}
      >
        <defs>
          <linearGradient id="histFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(24, 24, 27, 0.12)" />
            <stop offset="100%" stopColor="rgba(24, 24, 27, 0.0)" />
          </linearGradient>
        </defs>

        {yTicks.map((tick, idx) => {
          const y = yFor(tick);
          return (
            <g key={idx}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#E5E7EB"
                strokeDasharray="3 3"
              />
              <text
                x={padLeft - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-neutral-400 text-[10px]"
              >
                {Math.round(tick)}%
              </text>
            </g>
          );
        })}

        {histAreaPath && <path d={histAreaPath} fill="url(#histFill)" />}

        {forecastWithAnchor.length > 1 && (
          <motion.polygon
            key={`band-${forecast.domain}-${forecast.cluster_id}-${windowFilter}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4, delay: 0.2, ease: "easeOut" }}
            points={`${bandUpper} ${bandLower}`}
            fill="rgba(245, 184, 46, 0.22)"
          />
        )}

        {histPath && (
          <motion.path
            key={`hist-${forecast.domain}-${forecast.cluster_id}-${windowFilter}`}
            d={histPath}
            fill="none"
            stroke="#18181B"
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.55, ease: "easeOut" }}
          />
        )}

        {forecastPath && (
          <motion.path
            key={`fc-${forecast.domain}-${forecast.cluster_id}-${windowFilter}`}
            d={forecastPath}
            fill="none"
            stroke="#F59E0B"
            strokeWidth={2.4}
            strokeDasharray="5 4"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.15, ease: "easeOut" }}
          />
        )}

        {comparePath && (
          <path
            d={comparePath}
            fill="none"
            stroke="#6366F1"
            strokeWidth={2}
            strokeDasharray="2 3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {hoveredIdx !== null && (
          <line
            x1={xFor(hoveredIdx)}
            y1={padTop}
            x2={xFor(hoveredIdx)}
            y2={padTop + innerH}
            stroke="#D4D4D8"
            strokeDasharray="2 2"
          />
        )}

        {points.map((p, i) => {
          const yVal = p.is_forecast ? p.yhat : (p.actual_y ?? p.yhat);
          const cx = xFor(i);
          const cy = yFor(yVal);
          const isHovered = hoveredIdx === i;
          return (
            <g
              key={`${p.ds}-${i}`}
              tabIndex={0}
              role="button"
              aria-label={`${p.ds.slice(0, 7)}: ${yVal.toFixed(1)}%`}
              className="cursor-pointer focus:outline-none"
              onMouseEnter={() => setHoveredIdx(i)}
              onFocus={() => setHoveredIdx(i)}
              onBlur={() => setHoveredIdx(null)}
            >
              <circle cx={cx} cy={cy} r={11} fill="transparent" />
              {isHovered && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={7}
                  fill={
                    p.is_forecast
                      ? "rgba(245, 158, 11, 0.25)"
                      : "rgba(24, 24, 27, 0.18)"
                  }
                />
              )}
              <circle
                cx={cx}
                cy={cy}
                r={isHovered ? 4.8 : p.is_forecast ? 3.8 : 2.2}
                fill={p.is_forecast ? "#F59E0B" : "#18181B"}
                stroke="#FFFFFF"
                strokeWidth={1.2}
              />
            </g>
          );
        })}

        {points.map((p, i) => {
          if (i % tickStep !== 0 && i !== points.length - 1) {
            return null;
          }
          return (
            <text
              key={`${p.ds}-${i}-label`}
              x={xFor(i)}
              y={height - 6}
              textAnchor="middle"
              className={`text-[10px] ${
                hoveredIdx === i
                  ? "fill-neutral-900 font-semibold"
                  : "fill-neutral-400"
              }`}
            >
              {p.ds.slice(0, 4)}
            </text>
          );
        })}
      </svg>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200/70 bg-amber-50/70 px-3 py-1.5 text-[11px] font-medium text-amber-800">
        <span>
          Engine: {forecast.engine} &middot; Trajectory: {forecast.trajectory}
        </span>
        <span>Dashed segment (2026–2028) shows 80% uncertainty bounds</span>
      </div>
    </div>
  );
}
