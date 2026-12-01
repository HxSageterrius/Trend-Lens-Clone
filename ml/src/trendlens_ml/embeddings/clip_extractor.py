"""CLIP + PyTorch visual embedding extraction."""

from pathlib import Path
from typing import Iterable

import numpy as np
from numpy.typing import NDArray


def l2_normalize(vectors: NDArray[np.float32]) -> NDArray[np.float32]:
    """L2-normalize a 1D or 2D array of embedding vectors."""
    arr = np.asarray(vectors, dtype=np.float32)
    if arr.ndim == 1:
        norm = float(np.linalg.norm(arr))
        return arr if norm == 0.0 else (arr / norm).astype(np.float32)
    norms = np.linalg.norm(arr, axis=1, keepdims=True)
    norms = np.where(norms == 0.0, 1.0, norms)
    return (arr / norms).astype(np.float32)


def resolve_device(preferred: str = "auto") -> str:
    """Resolve PyTorch compute device ('cuda' or 'cpu')."""
    if preferred in ("cpu", "cuda"):
        return preferred
    try:
        import torch

        return "cuda" if torch.cuda.is_available() else "cpu"
    except ImportError:
        return "cpu"


class ClipEmbeddingExtractor:
    """Extracts L2-normalized visual embeddings using OpenCLIP and PyTorch."""

    def __init__(
        self,
        model_name: str = "ViT-B-32",
        pretrained: str = "laion2b_s34b_b79k",
        device: str = "auto",
    ) -> None:
        self.model_name = model_name
        self.pretrained = pretrained
        self.device = resolve_device(device)
        self._model = None
        self._preprocess = None

    def _load_model(self) -> None:
        if self._model is not None and self._preprocess is not None:
            return
        import open_clip

        model, _, preprocess = open_clip.create_model_and_transforms(
            self.model_name,
            pretrained=self.pretrained,
            device=self.device,
        )
        model.eval()
        self._model = model
        self._preprocess = preprocess

    def extract_image(self, image_path: Path) -> NDArray[np.float32]:
        """Extract a single L2-normalized embedding from an image file."""
        return self.extract_batch([image_path])[0]

    def extract_batch(
        self, image_paths: Iterable[Path], batch_size: int = 32
    ) -> NDArray[np.float32]:
        """Extract L2-normalized embeddings for a sequence of image paths."""
        import torch
        from PIL import Image

        self._load_model()
        assert self._model is not None and self._preprocess is not None

        paths = list(image_paths)
        if not paths:
            return np.empty((0, 0), dtype=np.float32)

        all_embeddings: list[NDArray[np.float32]] = []
        with torch.no_grad():
            for start in range(0, len(paths), batch_size):
                chunk = paths[start : start + batch_size]
                tensors = []
                for path in chunk:
                    with Image.open(path) as img:
                        tensors.append(self._preprocess(img.convert("RGB")))
                batch_tensor = torch.stack(tensors).to(self.device)
                features = self._model.encode_image(batch_tensor)
                features = features / features.norm(dim=-1, keepdim=True)
                all_embeddings.append(features.cpu().numpy().astype(np.float32))

        return np.vstack(all_embeddings)
