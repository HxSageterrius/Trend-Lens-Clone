"use client";

import { useState } from "react";

import type { ForecastPoint } from "@/types/api";

interface TrendChartProps {
  points: ForecastPoint[];
  comparePoints?: ForecastPoint[];
  compareLabel?: string;
  isSample?: boolean;
}

export function TrendChart({
  points,
  comparePoints = [],
  compareLabel,
  isSample = false,
}: TrendChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (points.length === 0) {
    return (
      <div className="flex h-52 items-center justify-center rounded-xl border border-dashed border-neutral-200 bg-neutral-50 text-sm text-neutral-500">
        No forecast series available for this cluster yet.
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
  const maxVal = Math.max(...allValues, 60);
  const range = maxVal - minVal || 1;

  const xFor = (i: number) =>
    padLeft + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW);
  const yFor = (val: number) =>
    padTop + innerH - ((val - minVal) / range) * innerH;

  const historical = points
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => !p.is_forecast);
  const forecast = points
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
    historical.length > 0 && forecast.length > 0
      ? [historical[historical.length - 1], ...forecast]
      : forecast;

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

  return (
    <div className="relative">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-600">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 bg-neutral-900" />
            Historical
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-amber-500" />
            Forecast
          </span>
          {comparePath && (
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 border-t-2 border-dotted border-indigo-500" />
              {compareLabel ?? "Comparison"}
            </span>
          )}
        </div>
        {activePoint && activeY !== null ? (
          <span className="rounded-full bg-neutral-900 px-2.5 py-0.5 text-[11px] font-medium text-white">
            {activePoint.ds.slice(0, 7)}: {activeY.toFixed(1)}%{" "}
            {activePoint.is_forecast
              ? `(${activePoint.yhat_lower.toFixed(0)}–${activePoint.yhat_upper.toFixed(0)}%)`
              : "(Observed)"}
          </span>
        ) : (
          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700">
            {isSample ? "Preview · Hover or Tab points" : "Hover or Tab points"}
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-52 w-full overflow-visible select-none"
        role="img"
        aria-label="Interactive trend forecast chart"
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
          <polygon
            points={`${bandUpper} ${bandLower}`}
            fill="rgba(245, 184, 46, 0.22)"
          />
        )}

        {histPath && (
          <path
            d={histPath}
            fill="none"
            stroke="#18181B"
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {forecastPath && (
          <path
            d={forecastPath}
            fill="none"
            stroke="#F59E0B"
            strokeWidth={2.4}
            strokeDasharray="5 4"
            strokeLinecap="round"
            strokeLinejoin="round"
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
              key={p.ds}
              tabIndex={0}
              role="button"
              aria-label={`${p.ds.slice(0, 7)}: ${yVal.toFixed(1)}%`}
              className="cursor-pointer focus:outline-none"
              onMouseEnter={() => setHoveredIdx(i)}
              onFocus={() => setHoveredIdx(i)}
              onBlur={() => setHoveredIdx(null)}
            >
              <circle cx={cx} cy={cy} r={14} fill="transparent" />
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
                r={isHovered ? 4.8 : 3.4}
                fill={p.is_forecast ? "#F59E0B" : "#18181B"}
                stroke="#FFFFFF"
                strokeWidth={1.5}
              />
            </g>
          );
        })}

        {points.map((p, i) => {
          if (points.length > 8 && i % 2 !== 0 && i !== points.length - 1) {
            return null;
          }
          return (
            <text
              key={`${p.ds}-label`}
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

      <div className="mt-2 flex items-center justify-center gap-1.5 rounded-lg border border-amber-200/70 bg-amber-50/70 px-3 py-1.5 text-[11px] font-medium text-amber-800">
        <span>&#9888;</span>
        <span>Forecast estimate &mdash; not observed data</span>
      </div>
    </div>
  );
}
