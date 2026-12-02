"""CLIP ViT-B/32 and ResNet-50 visual embedding extraction."""

from trendlens_ml.embeddings.clip_extractor import (
    ClipEmbeddingExtractor,
    ResNet50Extractor,
    l2_normalize,
    resolve_device,
)

__all__ = ["ClipEmbeddingExtractor", "ResNet50Extractor", "l2_normalize", "resolve_device"]
