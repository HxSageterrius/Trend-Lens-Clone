"""Facebook Prophet time-series forecasting & holdout MAPE/WAPE evaluation (SRS FR-5.1–FR-5.6)."""

from dataclasses import dataclass
from datetime import date
from typing import Sequence

import numpy as np


@dataclass(frozen=True)
class TimeSeriesPoint:
    """Observed monthly cluster share (%) at a given date."""

    ds: date
    y: float


@dataclass(frozen=True)
class ForecastPoint:
    """Monthly or rolled-up yearly forecast point with 80% interval."""

    ds: date
    yhat: float
    yhat_lower: float
    yhat_upper: float
    is_forecast: bool


@dataclass(frozen=True)
class YearlyForecastRow:
    """Yearly rolled-up forecast entry stored in PostgreSQL `forecasts` table."""

    year: int
    yhat: float
    lower: float
    upper: float


@dataclass(frozen=True)
class ClusterForecastSummary:
    """Complete forecast package for a single cluster."""

    monthly_points: list[ForecastPoint]
    yearly_forecasts: list[YearlyForecastRow]
    # Plain 6-month holdout MAPE (FR-5.4). None when no holdout month has a
    # non-zero actual share — MAPE is undefined there, never a fake number.
    holdout_mape: float | None
    engine: str  # "Prophet" or "Statistical Engine — Prophet Fallback"
    trajectory_label: str  # "Emerging" | "Declining" | "Stable"
    # Weighted holdout error (WAPE) for the same 6-month holdout, reported
    # alongside MAPE because it stays defined on near-zero shares.
    holdout_wape: float | None = None


@dataclass(frozen=True)
class ForecastMetrics:
    """Holdout evaluation metrics for forecast accuracy."""

    mae: float
    rmse: float
    mape: float | None  # plain MAPE; None when no actual is non-zero
    wape: float | None = None  # weighted MAPE; None when total actual is ~0


def classify_trajectory(yoy_delta_pp: float, threshold_pp: float = 5.0) -> str:
    """Classify trajectory per SRS FR-5.5 (+5.0 / -5.0 percentage points YoY)."""
    if yoy_delta_pp > threshold_pp:
        return "Emerging"
    if yoy_delta_pp < -threshold_pp:
        return "Declining"
    return "Stable"


def _clamp_pct(value: float) -> float:
    """Clamp predicted cluster share (%) cleanly to valid [0.0, 100.0] percentage bounds."""
    return min(100.0, max(0.0, float(value)))


def compute_mape(actual: Sequence[float], predicted: Sequence[float]) -> float | None:
    """Compute plain MAPE (%) over holdout months with a non-zero actual share.

    Months where the actual share is zero (or near-zero) are excluded: MAPE
    divides by the actual, so it is undefined there. Returns None when no
    holdout month qualifies — the caller must report it as unavailable,
    never as 0.0 or any invented value.
    """
    y_true = np.asarray(actual, dtype=np.float64)
    y_pred = np.asarray(predicted, dtype=np.float64)
    nonzero = np.abs(y_true) > 1e-6
    if not bool(np.any(nonzero)):
        return None
    return float(np.mean(np.abs(y_true[nonzero] - y_pred[nonzero]) / np.abs(y_true[nonzero])) * 100.0)


def compute_wape(actual: Sequence[float], predicted: Sequence[float]) -> float | None:
    """Compute Weighted MAPE (WAPE %) for the holdout slice.

    WAPE = sum(|actual - predicted|) / sum(|actual|) * 100. It stays
    defined on near-zero shares where plain MAPE explodes, which is why
    both metrics are reported together. Returns None when the total actual
    share is (near-)zero — WAPE is undefined there.
    """
    y_true = np.asarray(actual, dtype=np.float64)
    y_pred = np.asarray(predicted, dtype=np.float64)
    total_actual = float(np.sum(np.abs(y_true)))
    if total_actual <= 1e-6:
        return None
    return float((np.sum(np.abs(y_true - y_pred)) / total_actual) * 100.0)


def evaluate_forecast_error(actual: Sequence[float], predicted: Sequence[float]) -> ForecastMetrics:
    """Compute MAE, RMSE, plain MAPE, and WAPE between actual and predicted values."""
    if len(actual) != len(predicted) or len(actual) == 0:
        raise ValueError("actual and predicted must be non-empty sequences of equal length.")
    y_true = np.asarray(actual, dtype=np.float64)
    y_pred = np.asarray(predicted, dtype=np.float64)
    errors = y_true - y_pred
    return ForecastMetrics(
        mae=float(np.mean(np.abs(errors))),
        rmse=float(np.sqrt(np.mean(errors**2))),
        mape=compute_mape(y_true, y_pred),
        wape=compute_wape(y_true, y_pred),
    )


class ProphetForecaster:
    """SRS-compliant Prophet forecaster (80% interval, 36-month horizon, zero clamp, holdout MAPE)."""

    def __init__(
        self,
        freq: str = "MS",
        interval_width: float = 0.80,
        holdout_months: int = 6,
        target_years: Sequence[int] = (2026, 2027, 2028),
    ) -> None:
        self.freq = freq
        self.interval_width = interval_width
        self.holdout_months = holdout_months
        self.target_years = list(target_years)

    def _fit_prophet(
        self, history: Sequence[TimeSeriesPoint], periods: int
    ) -> tuple[list[ForecastPoint], str]:
        import pandas as pd
        from prophet import Prophet

        sorted_hist = sorted(history, key=lambda p: p.ds)
        span_days = (sorted_hist[-1].ds - sorted_hist[0].ds).days
        has_full_year = span_days >= 365 and len(sorted_hist) >= 12
        last_observed = sorted_hist[-1].ds

        df = pd.DataFrame([{"ds": pd.Timestamp(pt.ds), "y": float(pt.y)} for pt in sorted_hist])

        try:
            model = Prophet(
                interval_width=self.interval_width,
                yearly_seasonality=has_full_year,
                weekly_seasonality=False,
                daily_seasonality=False,
            )
            model.fit(df)
            future = model.make_future_dataframe(periods=periods, freq=self.freq)
            forecast_df = model.predict(future)

            points: list[ForecastPoint] = []
            for _, row in forecast_df.iterrows():
                pt_date = row["ds"].date()
                points.append(
                    ForecastPoint(
                        ds=pt_date,
                        yhat=_clamp_pct(row["yhat"]),
                        yhat_lower=_clamp_pct(row["yhat_lower"]),
                        yhat_upper=_clamp_pct(row["yhat_upper"]),
                        is_forecast=pt_date > last_observed,
                    )
                )
            return points, "Prophet"
        except Exception:
            # FR-5.2: Explicit fallback disclosure if Prophet fails to converge
            return self._fallback_forecast(sorted_hist, periods), "Statistical Engine — Prophet Fallback"

    def _fallback_forecast(
        self, sorted_hist: Sequence[TimeSeriesPoint], periods: int
    ) -> list[ForecastPoint]:
        """Linear mean-drift fallback strictly clamped at zero."""
        ys = np.array([p.y for p in sorted_hist], dtype=np.float64)
        mean_val = float(np.mean(ys))
        std_val = float(np.std(ys)) if len(ys) > 1 else 2.0
        half_band = 1.2816 * max(std_val, 1.0)  # ~80% normal interval

        points: list[ForecastPoint] = [
            ForecastPoint(
                ds=p.ds,
                yhat=_clamp_pct(p.y),
                yhat_lower=_clamp_pct(p.y - half_band),
                yhat_upper=_clamp_pct(p.y + half_band),
                is_forecast=False,
            )
            for p in sorted_hist
        ]
        last_ds = sorted_hist[-1].ds
        for step in range(1, periods + 1):
            year = last_ds.year + (last_ds.month - 1 + step) // 12
            month = ((last_ds.month - 1 + step) % 12) + 1
            points.append(
                ForecastPoint(
                    ds=date(year, month, 1),
                    yhat=_clamp_pct(mean_val),
                    yhat_lower=_clamp_pct(mean_val - half_band),
                    yhat_upper=_clamp_pct(mean_val + half_band),
                    is_forecast=True,
                )
            )
        return points

    def forecast_with_evaluation(
        self, history: Sequence[TimeSeriesPoint], periods: int = 36
    ) -> ClusterForecastSummary:
        """Fit Prophet, evaluate 6-month holdout MAPE, and roll up 2026-2028 yearly forecasts."""
        if len(history) < 2:
            raise ValueError("At least 2 historical points are required for forecasting.")
        if periods < 1:
            raise ValueError("periods must be at least 1.")

        sorted_hist = sorted(history, key=lambda p: p.ds)

        # FR-5.4: 6-month holdout evaluation (never in-sample fit). Both plain
        # MAPE and WAPE are reported; either is None when the holdout slice
        # cannot define it (e.g. all-zero actuals), never 0.0.
        holdout_n = min(self.holdout_months, max(1, len(sorted_hist) // 3))
        train_slice = sorted_hist[:-holdout_n]
        test_slice = sorted_hist[-holdout_n:]
        holdout_mape: float | None = None
        holdout_wape: float | None = None
        if len(train_slice) >= 2:
            holdout_preds, _ = self._fit_prophet(train_slice, periods=holdout_n)
            future_preds = [p for p in holdout_preds if p.is_forecast][:len(test_slice)]
            if len(future_preds) == len(test_slice):
                holdout_mape = compute_mape(
                    [p.y for p in test_slice], [p.yhat for p in future_preds]
                )
                holdout_wape = compute_wape(
                    [p.y for p in test_slice], [p.yhat for p in future_preds]
                )

        # Full fit for 2026-2028 forecast
        last_hist_year = sorted_hist[-1].ds.year
        max_target_year = max(self.target_years) if self.target_years else last_hist_year + 3
        months_needed = max(periods, max(0, (max_target_year - last_hist_year) * 12))
        monthly_points, engine = self._fit_prophet(sorted_hist, periods=months_needed)

        # Roll up monthly forecasts to yearly averages for target_years (2026-2028)
        yearly_forecasts: list[YearlyForecastRow] = []
        for yr in self.target_years:
            yr_pts = [p for p in monthly_points if p.ds.year == yr]
            if yr_pts:
                yearly_forecasts.append(
                    YearlyForecastRow(
                        year=yr,
                        yhat=_clamp_pct(float(np.mean([p.yhat for p in yr_pts]))),
                        lower=_clamp_pct(float(np.mean([p.yhat_lower for p in yr_pts]))),
                        upper=_clamp_pct(float(np.mean([p.yhat_upper for p in yr_pts]))),
                    )
                )

        # Trajectory based on last two historical years or last observed vs first forecast year
        obs_by_year: dict[int, list[float]] = {}
        for pt in sorted_hist:
            obs_by_year.setdefault(pt.ds.year, []).append(pt.y)
        obs_years = sorted(obs_by_year.keys())
        if len(obs_years) >= 2:
            yoy_delta = float(np.mean(obs_by_year[obs_years[-1]]) - np.mean(obs_by_year[obs_years[-2]]))
        elif yearly_forecasts and obs_years:
            yoy_delta = yearly_forecasts[0].yhat - float(np.mean(obs_by_year[obs_years[-1]]))
        else:
            yoy_delta = 0.0

        return ClusterForecastSummary(
            monthly_points=monthly_points,
            yearly_forecasts=yearly_forecasts,
            holdout_mape=holdout_mape,
            engine=engine,
            trajectory_label=classify_trajectory(yoy_delta),
            holdout_wape=holdout_wape,
        )
