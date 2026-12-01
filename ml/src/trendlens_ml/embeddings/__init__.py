"""CLIP + PyTorch visual embedding extraction."""

from trendlens_ml.embeddings.clip_extractor import (
    ClipEmbeddingExtractor,
    l2_normalize,
    resolve_device,
)

__all__ = ["ClipEmbeddingExtractor", "l2_normalize", "resolve_device"]
