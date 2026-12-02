"""DBSCAN density and outlier audit with epsilon grid search (SRS FR-3.2, FR-3.3)."""

from dataclasses import dataclass
from typing import Sequence

import numpy as np
from numpy.typing import NDArray

from trendlens_ml.embeddings.clip_extractor import l2_normalize


@dataclass(frozen=True)
class OutlierResult:
    """Output of DBSCAN density-based outlier detection."""

    labels: NDArray[np.int32]
    outlier_indices: list[int]
    outlier_count: int
    eps_used: float
    n_clusters: int
    noise_ratio: float
    used_fallback: bool


class DBSCANOutlierDetector:
    """Runs DBSCAN epsilon grid search in cosine space without overwriting K-Means."""

    def __init__(
        self,
        eps_grid: Sequence[float] = (0.15, 0.20, 0.25, 0.30, 0.35, 0.40, 0.50),
        min_samples: int = 3,
        fallback_eps: float = 0.30,
        max_noise_ratio: float = 0.60,
        metric: str = "cosine",
    ) -> None:
        if min_samples < 1:
            raise ValueError("min_samples must be at least 1.")
        if not eps_grid:
            raise ValueError("eps_grid must not be empty.")
        self.eps_grid = list(eps_grid)
        self.min_samples = min_samples
        self.fallback_eps = fallback_eps
        self.max_noise_ratio = max_noise_ratio
        self.metric = metric

    def detect(self, embeddings: NDArray[np.float32]) -> OutlierResult:
        """Search eps_grid preferring >= 2 clusters and < 60% noise, else fallback eps=0.30."""
        from sklearn.cluster import DBSCAN

        arr = l2_normalize(np.asarray(embeddings, dtype=np.float32))
        if arr.ndim != 2 or arr.shape[0] == 0:
            raise ValueError(f"Expected non-empty 2D embeddings, got shape {arr.shape}.")

        chosen_labels: NDArray[np.int32] | None = None
        chosen_eps = self.fallback_eps
        chosen_clusters = 0
        chosen_noise = 1.0
        used_fallback = False

        for eps in self.eps_grid:
            model = DBSCAN(eps=eps, min_samples=self.min_samples, metric=self.metric)
            labels = model.fit_predict(arr).astype(np.int32)
            n_clusters = len({int(c) for c in labels if c != -1})
            noise_ratio = float(np.mean(labels == -1))
            if n_clusters >= 2 and noise_ratio < self.max_noise_ratio:
                chosen_labels = labels
                chosen_eps = eps
                chosen_clusters = n_clusters
                chosen_noise = noise_ratio
                break

        if chosen_labels is None:
            used_fallback = True
            chosen_eps = self.fallback_eps
            model = DBSCAN(eps=chosen_eps, min_samples=self.min_samples, metric=self.metric)
            chosen_labels = model.fit_predict(arr).astype(np.int32)
            chosen_clusters = len({int(c) for c in chosen_labels if c != -1})
            chosen_noise = float(np.mean(chosen_labels == -1))

        outlier_indices = np.where(chosen_labels == -1)[0].astype(int).tolist()
        return OutlierResult(
            labels=chosen_labels,
            outlier_indices=outlier_indices,
            outlier_count=len(outlier_indices),
            eps_used=chosen_eps,
            n_clusters=chosen_clusters,
            noise_ratio=chosen_noise,
            used_fallback=used_fallback,
        )
