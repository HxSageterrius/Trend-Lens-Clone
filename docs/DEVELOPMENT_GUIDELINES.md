# TrendLens 2.0 — Development Guidelines

## 1. Core Engineering Principles

1. **Strict Separation of Concerns**:
   - `ml/` contains pure ML/CV logic (no FastAPI imports, no HTTP/DB coupling).
   - `apps/api/` handles HTTP routing, validation, domain adapters, and PostgreSQL persistence.
   - `apps/web/` handles presentation, state, and typed REST consumption.
2. **Zero Domain Duplication**:
   - Never copy-paste a function, service, or UI component for `fashion` vs. `automobiles`.
   - Parameterize by `domain` and delegate domain-specific parsing/metadata to `apps/api/app/domains/`.
3. **Configuration Over Hardcoding**:
   - Never hardcode file paths, model names, ports, or credentials in source files.
   - Read all configuration from `.env` via `pydantic-settings` (backend) or `NEXT_PUBLIC_*` (frontend).
4. **Minimal, Necessary Abstractions**:
   - Write clear, single-purpose functions and modules. Avoid speculative frameworks or over-engineered patterns.

---

## 2. Dependency Management Rules

- **Python (`apps/api`, `ml/`)**:
  - Always use **`uv`** (`uv sync`, `uv add <pkg>`).
  - Never run global `pip install`.
  - Keep `pyproject.toml` and `uv.lock` committed and up to date.
- **Frontend (`apps/web`)**:
  - Always use **`pnpm`** (`pnpm install`, `pnpm add <pkg>`).
  - Avoid mixing `npm` or `yarn` lockfiles.
- **Minimal Dependencies**:
  - Justify every new package against `docs/TECH_STACK.md` before adding it.

---

## 3. Environment & Security Practices

- **Never Commit Secrets**: `.env` files, API keys, and DB passwords must never be committed. Update `.env.example` whenever a new variable is introduced.
- **Frontend Env Boundary**: Only non-sensitive public values may use `NEXT_PUBLIC_`.
- **Upload Safety**: Validate uploaded image MIME types, extensions, and byte size (`MAX_UPLOAD_SIZE_MB`) on the backend before processing.
- **SQL Safety**: Use SQLAlchemy parameterized queries/ORM; never interpolate user input into raw SQL.
- **Data Loss Prevention**: Never run destructive database commands (`DROP`, `TRUNCATE`, broad `DELETE`) or delete dataset directories without explicit confirmation.

---

## 4. Git Workflow & Commit Conventions

### Branching Strategy
- `main`: Always stable and runnable.
- `dev`: Integration branch for completed features.
- `feat/<scope>-<short-description>`: New features (e.g., `feat/ml-clip-embeddings`, `feat/web-domain-switcher`).
- `fix/<scope>-<short-description>`: Bug fixes (e.g., `fix/api-upload-validation`).
- `docs/<short-description>`: Documentation updates.

### Commit Message Format (Conventional Commits)
Use `<type>(<scope>): <imperative summary>`:
- `feat(api): add cosine similarity search endpoint`
- `fix(ml): normalize CLIP embeddings before K-Means`
- `docs(arch): update system architecture data flow`
- `chore(deps): lock FastAPI and PyTorch versions`
- `test(api): add integration tests for domain registry`

---

## 5. Code Quality & Testing Standards

- **Python**:
  - Type annotations required on all public functions and Pydantic schemas.
  - Formatting & linting via `ruff`; tests via `pytest`.
- **TypeScript / React**:
  - `strict: true` in `tsconfig.json`; no `any` unless explicitly justified.
  - Formatting & linting via ESLint + Prettier; typechecking via `tsc --noEmit`.
- **Testing Expectations**:
  - Every ML module in `ml/tests/` must have deterministic unit tests (using small synthetic tensors/series).
  - Every API endpoint in `apps/api/tests/` must have request/response and validation tests.
