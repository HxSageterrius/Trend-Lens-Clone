"""K-Means visual clustering pipeline."""

from dataclasses import dataclass

import numpy as np
from numpy.typing import NDArray


@dataclass(frozen=True)
class ClusterResult:
    """Output of K-Means clustering over visual embeddings."""

    labels: NDArray[np.int32]
    centroids: NDArray[np.float32]
    inertia: float
    silhouette: float | None


class KMeansClusterer:
    """Domain-agnostic K-Means clusterer for L2-normalized CLIP embeddings."""

    def __init__(self, n_clusters: int = 8, random_state: int = 42) -> None:
        if n_clusters < 2:
            raise ValueError("n_clusters must be at least 2.")
        self.n_clusters = n_clusters
        self.random_state = random_state

    def fit_predict(self, embeddings: NDArray[np.float32]) -> ClusterResult:
        """Fit K-Means and return cluster assignments, centroids, and quality metrics."""
        from sklearn.cluster import KMeans
        from sklearn.metrics import silhouette_score

        if embeddings.ndim != 2 or embeddings.shape[0] < self.n_clusters:
            raise ValueError(
                f"Expected at least {self.n_clusters} 2D embeddings, got shape {embeddings.shape}."
            )

        model = KMeans(
            n_clusters=self.n_clusters,
            random_state=self.random_state,
            n_init="auto",
        )
        labels = model.fit_predict(embeddings).astype(np.int32)
        centroids = model.cluster_centers_.astype(np.float32)

        unique_labels = np.unique(labels)
        sil: float | None = None
        if len(unique_labels) > 1 and embeddings.shape[0] > len(unique_labels):
            sil = float(silhouette_score(embeddings, labels, metric="cosine"))

        return ClusterResult(
            labels=labels,
            centroids=centroids,
            inertia=float(model.inertia_),
            silhouette=sil,
        )
