"""K-Means visual clustering with cosine silhouette k-selection (SRS FR-3.1)."""

from dataclasses import dataclass

import numpy as np
from numpy.typing import NDArray

from trendlens_ml.embeddings.clip_extractor import l2_normalize


@dataclass(frozen=True)
class ClusterResult:
    """Output of K-Means clustering over visual embeddings."""

    k: int
    labels: NDArray[np.int32]
    centroids: NDArray[np.float32]
    exemplar_indices: dict[int, int]
    inertia: float
    silhouette: float | None
    scores_by_k: dict[int, float]


class KMeansClusterer:
    """Domain-agnostic K-Means clusterer choosing k by cosine silhouette over [k_min, k_max]."""

    def __init__(
        self,
        k_min: int = 4,
        k_max: int = 10,
        random_state: int = 42,
    ) -> None:
        if k_min < 2 or k_max < k_min:
            raise ValueError("k_min must be >= 2 and k_max >= k_min.")
        self.k_min = k_min
        self.k_max = k_max
        self.random_state = random_state

    def fit_predict(self, embeddings: NDArray[np.float32], k: int | None = None) -> ClusterResult:
        """Fit K-Means, searching k in [k_min, k_max] by cosine silhouette when k is None."""
        from sklearn.cluster import KMeans
        from sklearn.metrics import silhouette_score

        arr = l2_normalize(np.asarray(embeddings, dtype=np.float32))
        if arr.ndim != 2 or arr.shape[0] < self.k_min:
            raise ValueError(
                f"Expected at least {self.k_min} 2D embeddings, got shape {arr.shape}."
            )

        if k is not None:
            candidate_ks = [k]
        else:
            max_valid = min(self.k_max, arr.shape[0] - 1)
            candidate_ks = list(range(self.k_min, max(self.k_min, max_valid) + 1))

        best_model: KMeans | None = None
        best_labels: NDArray[np.int32] | None = None
        best_k = candidate_ks[0]
        best_sil = -1.0
        scores_by_k: dict[int, float] = {}

        for cand_k in candidate_ks:
            model = KMeans(n_clusters=cand_k, random_state=self.random_state, n_init=10)
            labels = model.fit_predict(arr).astype(np.int32)
            sil = float(silhouette_score(arr, labels, metric="cosine"))
            scores_by_k[cand_k] = sil
            if best_model is None or sil > best_sil:
                best_model = model
                best_labels = labels
                best_k = cand_k
                best_sil = sil

        assert best_model is not None and best_labels is not None
        centroids = l2_normalize(best_model.cluster_centers_.astype(np.float32))

        exemplar_indices: dict[int, int] = {}
        for cluster_idx in range(best_k):
            member_positions = np.where(best_labels == cluster_idx)[0]
            if len(member_positions) == 0:
                continue
            sims = arr[member_positions] @ centroids[cluster_idx]
            best_local = int(np.argmax(sims))
            exemplar_indices[cluster_idx] = int(member_positions[best_local])

        return ClusterResult(
            k=best_k,
            labels=best_labels,
            centroids=centroids,
            exemplar_indices=exemplar_indices,
            inertia=float(best_model.inertia_),
            silhouette=best_sil,
            scores_by_k=scores_by_k,
        )
