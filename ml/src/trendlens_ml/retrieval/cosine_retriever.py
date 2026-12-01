"""Cosine similarity visual retrieval."""

from dataclasses import dataclass

import numpy as np
from numpy.typing import NDArray

from trendlens_ml.embeddings.clip_extractor import l2_normalize


@dataclass(frozen=True)
class SearchMatch:
    """A single nearest-neighbor retrieval result."""

    index: int
    score: float


class CosineRetriever:
    """In-memory Cosine similarity retriever over L2-normalized embeddings."""

    def __init__(self, embeddings: NDArray[np.float32]) -> None:
        arr = np.asarray(embeddings, dtype=np.float32)
        if arr.ndim != 2 or arr.shape[0] == 0:
            raise ValueError(f"Expected non-empty 2D embeddings, got shape {arr.shape}.")
        self._embeddings = l2_normalize(arr)

    @property
    def size(self) -> int:
        """Number of indexed vectors."""
        return int(self._embeddings.shape[0])

    def search(self, query_embedding: NDArray[np.float32], top_k: int = 10) -> list[SearchMatch]:
        """Return top-k items ranked by descending Cosine similarity."""
        if top_k < 1:
            raise ValueError("top_k must be at least 1.")

        query = l2_normalize(np.asarray(query_embedding, dtype=np.float32))
        if query.ndim != 1 or query.shape[0] != self._embeddings.shape[1]:
            raise ValueError(
                f"Query dimension {query.shape} does not match index dim {self._embeddings.shape[1]}."
            )

        scores = self._embeddings @ query
        k = min(top_k, self.size)
        top_indices = np.argsort(scores)[::-1][:k]
        return [SearchMatch(index=int(idx), score=float(scores[idx])) for idx in top_indices]
