"""DBSCAN outlier and emerging-trend detection."""

from dataclasses import dataclass

import numpy as np
from numpy.typing import NDArray


@dataclass(frozen=True)
class OutlierResult:
    """Output of DBSCAN density-based outlier detection."""

    labels: NDArray[np.int32]
    outlier_indices: list[int]
    outlier_count: int


class DBSCANOutlierDetector:
    """Detects visual outliers (noise label -1) in embedding space via DBSCAN."""

    def __init__(self, eps: float = 0.35, min_samples: int = 5, metric: str = "cosine") -> None:
        if eps <= 0:
            raise ValueError("eps must be positive.")
        if min_samples < 1:
            raise ValueError("min_samples must be at least 1.")
        self.eps = eps
        self.min_samples = min_samples
        self.metric = metric

    def detect(self, embeddings: NDArray[np.float32]) -> OutlierResult:
        """Run DBSCAN and return indices of points classified as noise (-1)."""
        from sklearn.cluster import DBSCAN

        if embeddings.ndim != 2 or embeddings.shape[0] == 0:
            raise ValueError(f"Expected non-empty 2D embeddings, got shape {embeddings.shape}.")

        model = DBSCAN(eps=self.eps, min_samples=self.min_samples, metric=self.metric)
        labels = model.fit_predict(embeddings).astype(np.int32)
        outlier_indices = np.where(labels == -1)[0].astype(int).tolist()
        return OutlierResult(
            labels=labels,
            outlier_indices=outlier_indices,
            outlier_count=len(outlier_indices),
        )
