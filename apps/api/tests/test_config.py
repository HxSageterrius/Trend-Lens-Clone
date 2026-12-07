"""Config tests: DATASETS_DIR resolves against the repo root, never the CWD."""

from pathlib import Path

from app.core.config import REPO_ROOT, Settings


def test_datasets_dir_relative_resolves_against_repo_root(tmp_path: Path, monkeypatch) -> None:
    """A relative DATASETS_DIR points at REPO_ROOT/datasets from any CWD."""
    monkeypatch.chdir(tmp_path)  # far away from the repo; CWD must not matter
    settings = Settings(_env_file=None, datasets_dir="./datasets")
    assert settings.datasets_dir == (REPO_ROOT / "datasets").resolve()
    assert settings.datasets_dir.is_dir()


def test_datasets_dir_absolute_passes_through_unchanged(tmp_path: Path) -> None:
    """An absolute DATASETS_DIR is used as-is."""
    settings = Settings(_env_file=None, datasets_dir=str(tmp_path))
    assert settings.datasets_dir == tmp_path.resolve()


def test_datasets_dir_legacy_api_relative_value_still_works(monkeypatch) -> None:
    """A stale `../../datasets` (correct relative to apps/api) still resolves."""
    settings = Settings(_env_file=None, datasets_dir="../../datasets")
    assert settings.datasets_dir == (REPO_ROOT / "datasets").resolve()
    assert settings.datasets_dir.is_dir()
