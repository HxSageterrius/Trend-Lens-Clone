"""CLIP ViT-B/32 (512-dim) and ResNet-50 (2048-dim) visual feature extraction."""

from pathlib import Path
from typing import Iterable

import numpy as np
from numpy.typing import NDArray


def l2_normalize(vectors: NDArray[np.float32]) -> NDArray[np.float32]:
    """L2-normalize a 1D or 2D array of embedding vectors onto the unit sphere."""
    arr = np.asarray(vectors, dtype=np.float32)
    if arr.ndim == 1:
        norm = float(np.linalg.norm(arr))
        return arr if norm == 0.0 else (arr / norm).astype(np.float32)
    norms = np.linalg.norm(arr, axis=1, keepdims=True)
    norms = np.where(norms == 0.0, 1.0, norms)
    return (arr / norms).astype(np.float32)


def resolve_device(preferred: str = "cpu") -> str:
    """Resolve PyTorch compute device ('cpu' or 'cuda')."""
    if preferred in ("cpu", "cuda"):
        return preferred
    try:
        import torch

        return "cuda" if torch.cuda.is_available() else "cpu"
    except ImportError:
        return "cpu"


class ClipEmbeddingExtractor:
    """Extracts L2-normalized 512-dim CLIP ViT-B/32 visual embeddings (FR-2.1, FR-2.2)."""

    def __init__(
        self,
        model_name: str = "openai/clip-vit-base-patch32",
        device: str = "cpu",
    ) -> None:
        self.model_name = model_name
        self.device = resolve_device(device)
        self._model = None
        self._processor = None

    def _load_model(self) -> None:
        if self._model is not None and self._processor is not None:
            return
        from transformers import CLIPModel, CLIPProcessor

        self._processor = CLIPProcessor.from_pretrained(self.model_name)
        self._model = CLIPModel.from_pretrained(self.model_name).to(self.device)
        self._model.eval()

    def extract_image(self, image_path: Path) -> NDArray[np.float32]:
        """Extract a single L2-normalized 512-dim embedding from an image file."""
        return self.extract_batch([image_path], batch_size=1)[0]

    def extract_bytes(self, image_bytes: bytes) -> NDArray[np.float32]:
        """Extract a single L2-normalized 512-dim embedding from raw image bytes."""
        from io import BytesIO

        from PIL import Image
        import torch

        self._load_model()
        assert self._model is not None and self._processor is not None

        with Image.open(BytesIO(image_bytes)) as img:
            rgb = img.convert("RGB").resize((224, 224), Image.Resampling.BICUBIC)
        with torch.no_grad():
            inputs = self._processor(images=[rgb], return_tensors="pt").to(self.device)
            outputs = self._model.get_image_features(**inputs)
            features = outputs.pooler_output if hasattr(outputs, "pooler_output") else outputs
            if features.ndim > 2:
                features = features[:, 0, :]
            arr = features.detach().cpu().numpy().astype(np.float32)
        return l2_normalize(arr)[0]

    def extract_batch(
        self, image_paths: Iterable[Path], batch_size: int = 32
    ) -> NDArray[np.float32]:
        """Extract L2-normalized 512-dim embeddings in batches (FR-2.4)."""
        from PIL import Image
        import torch

        self._load_model()
        assert self._model is not None and self._processor is not None

        paths = list(image_paths)
        if not paths:
            return np.empty((0, 512), dtype=np.float32)

        all_embeddings: list[NDArray[np.float32]] = []
        with torch.no_grad():
            for start in range(0, len(paths), batch_size):
                chunk = paths[start : start + batch_size]
                images = []
                for path in chunk:
                    with Image.open(path) as img:
                        images.append(img.convert("RGB").resize((224, 224), Image.Resampling.BICUBIC))
                inputs = self._processor(images=images, return_tensors="pt").to(self.device)
                outputs = self._model.get_image_features(**inputs)
                # Handle both Tensor and BaseModelOutputWithPooling across transformers versions
                features = outputs.pooler_output if hasattr(outputs, "pooler_output") else outputs
                if features.ndim > 2:
                    features = features[:, 0, :]
                arr = features.detach().cpu().numpy().astype(np.float32)
                all_embeddings.append(l2_normalize(arr))

        return np.vstack(all_embeddings)


class ResNet50Extractor:
    """Extracts L2-normalized 2048-dim ResNet-50 baseline embeddings (FR-2.3)."""

    def __init__(self, device: str = "cpu") -> None:
        self.device = resolve_device(device)
        self._model = None
        self._transform = None

    def _load_model(self) -> None:
        if self._model is not None and self._transform is not None:
            return
        import torch.nn as nn
        from torchvision.models import ResNet50_Weights, resnet50

        weights = ResNet50_Weights.DEFAULT
        model = resnet50(weights=weights)
        model.fc = nn.Identity()
        model = model.to(self.device)
        model.eval()
        self._model = model
        self._transform = weights.transforms()

    def extract_batch(
        self, image_paths: Iterable[Path], batch_size: int = 32
    ) -> NDArray[np.float32]:
        """Extract L2-normalized 2048-dim baseline embeddings in batches."""
        from PIL import Image
        import torch

        self._load_model()
        assert self._model is not None and self._transform is not None

        paths = list(image_paths)
        if not paths:
            return np.empty((0, 2048), dtype=np.float32)

        all_embeddings: list[NDArray[np.float32]] = []
        with torch.no_grad():
            for start in range(0, len(paths), batch_size):
                chunk = paths[start : start + batch_size]
                tensors = []
                for path in chunk:
                    with Image.open(path) as img:
                        tensors.append(self._transform(img.convert("RGB")))
                batch_tensor = torch.stack(tensors).to(self.device)
                features = self._model(batch_tensor).detach().cpu().numpy().astype(np.float32)
                all_embeddings.append(l2_normalize(features))

        return np.vstack(all_embeddings)
