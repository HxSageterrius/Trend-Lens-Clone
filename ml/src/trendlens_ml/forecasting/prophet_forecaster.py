"""Facebook Prophet time-series forecasting for visual trend clusters."""

from dataclasses import dataclass
from datetime import date
from typing import Sequence

import numpy as np


@dataclass(frozen=True)
class TimeSeriesPoint:
    """Observed cluster frequency at a given date."""

    ds: date
    y: float


@dataclass(frozen=True)
class ForecastPoint:
    """Historical fit or future forecast point produced by Prophet."""

    ds: date
    yhat: float
    yhat_lower: float
    yhat_upper: float
    is_forecast: bool


@dataclass(frozen=True)
class ForecastMetrics:
    """Holdout evaluation metrics for forecast accuracy."""

    mae: float
    rmse: float


def evaluate_forecast_error(actual: Sequence[float], predicted: Sequence[float]) -> ForecastMetrics:
    """Compute MAE and RMSE between actual and predicted values."""
    if len(actual) != len(predicted) or len(actual) == 0:
        raise ValueError("actual and predicted must be non-empty sequences of equal length.")
    y_true = np.asarray(actual, dtype=np.float64)
    y_pred = np.asarray(predicted, dtype=np.float64)
    errors = y_true - y_pred
    return ForecastMetrics(
        mae=float(np.mean(np.abs(errors))),
        rmse=float(np.sqrt(np.mean(errors**2))),
    )


class ProphetForecaster:
    """Domain-agnostic Prophet forecaster for cluster trend time series."""

    def __init__(self, freq: str = "W", interval_width: float = 0.80) -> None:
        self.freq = freq
        self.interval_width = interval_width

    def forecast(
        self, history: Sequence[TimeSeriesPoint], periods: int = 12
    ) -> list[ForecastPoint]:
        """Fit Prophet on historical (ds, y) points and forecast future periods."""
        import pandas as pd
        from prophet import Prophet

        if len(history) < 2:
            raise ValueError("At least 2 historical points are required for forecasting.")
        if periods < 1:
            raise ValueError("periods must be at least 1.")

        df = pd.DataFrame([{"ds": pt.ds, "y": pt.y} for pt in history])
        last_observed = max(pt.ds for pt in history)

        model = Prophet(interval_width=self.interval_width)
        model.fit(df)

        future = model.make_future_dataframe(periods=periods, freq=self.freq)
        forecast_df = model.predict(future)

        results: list[ForecastPoint] = []
        for _, row in forecast_df.iterrows():
            point_date = row["ds"].date()
            results.append(
                ForecastPoint(
                    ds=point_date,
                    yhat=float(row["yhat"]),
                    yhat_lower=float(row["yhat_lower"]),
                    yhat_upper=float(row["yhat_upper"]),
                    is_forecast=point_date > last_observed,
                )
            )
        return results
