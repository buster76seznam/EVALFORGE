# EvalForge

**AI Evaluation Workbench** — a developer tool for evaluating the quality of AI-generated responses. Deterministic by design: no paid services, no API keys, no external model calls. Everything runs locally on your machine with a persistent SQLite database.

---

## 2. What it is / what it is not

**It is:**

- A real, full-stack Next.js application (not a mock or UI prototype).
- A persistent SQLite database via Prisma, storing datasets, samples, evaluation runs, and results.
- A working evaluation engine with five deterministic metrics, run comparison, and import/export.
- A validated REST API with Zod schemas and typed responses.
- A Commander-based CLI (`cli/index.ts`) for dataset and run management.
- A test suite: unit, integration, and Playwright end-to-end tests.
- Containerized with Docker and linted/type-checked in CI.

**It is not:**

- A connection to OpenAI, Anthropic, or any other LLM provider. No API keys are required or used.
- A mock frontend with hardcoded data. All data is read from and written to SQLite.
- A multi-user SaaS. There is no authentication or authorization layer.

---

## 3. Features

- **Datasets CRUD** — create, list, paginate, search, retrieve, and delete datasets.
- **Import/Export** — import dataset samples from CSV or JSON; export datasets and run results.
- **Five deterministic metrics** — exact match, token precision/recall/F1, required keywords, max length, JSON validity (with optional schema).
- **Multi-step evaluation flow** — create a run against a dataset with a metric config; results are computed and stored deterministically.
- **Run comparison** — compare aggregate metrics across runs side by side.
- **Settings & theme** — workspace name and UI theme (light/dark/system) persisted in the database.
- **Command-line interface** — dataset list/import, run create/list/show/export via `npx tsx cli/index.ts`.
- **Tests** — unit tests, integration tests against an isolated SQLite DB, and Playwright E2E tests covering the full flow.
- **CI** — GitHub Actions running lint, typecheck, tests, build, and E2E.
- **Docker** — Dockerfile and docker-compose.yml with a persistent volume for SQLite data.

---

## 4. Screenshots

Desktop:

| Page | Screenshot |
|------|------------|
| Dashboard overview | <img src="docs/screenshots/overview.png" alt="Dashboard overview showing datasets and recent runs" width="600"> |
| Datasets list | <img src="docs/screenshots/datasets-list.png" alt="Datasets listing page with search and pagination" width="600"> |
| Dataset detail | <img src="docs/screenshots/dataset-detail.png" alt="Dataset detail view showing samples and associated runs" width="600"> |
| New evaluation | <img src="docs/screenshots/new-eval.png" alt="New evaluation run creation form" width="600"> |
| Run detail | <img src="docs/screenshots/run-detail.png" alt="Evaluation run detail with per-sample results" width="600"> |
| Run comparison | <img src="docs/screenshots/compare.png" alt="Side-by-side comparison of evaluation runs" width="600"> |
| Settings | <img src="docs/screenshots/settings.png" alt="Workspace settings and theme selection" width="600"> |

Mobile:

| Page | Screenshot |
|------|------------|
| Dashboard overview | <img src="docs/screenshots/overview-mobile.png" alt="Dashboard overview on a mobile viewport" width="320"> |
| Datasets list | <img src="docs/screenshots/datasets-list-mobile.png" alt="Datasets listing page on a mobile viewport" width="320"> |

---

## 5. Tech stack

- **Framework:** Next.js 15 (App Router)
- **UI:** React 19, Tailwind CSS 4
- **Language:** TypeScript (strict)
- **Icons:** Lucide React
- **Charts:** Recharts
- **Database:** Prisma ORM + SQLite
- **Validation:** Zod
- **Forms:** React Hook Form + @hookform/resolvers
- **CLI:** Commander, tsx
- **Testing:** Vitest (unit + integration, jsdom), Playwright (E2E)
- **Lint/format:** ESLint, Prettier
- **CI:** GitHub Actions
- **Container:** Docker, Docker Compose

---

## 6. Architecture

```mermaid
graph TD
    subgraph UI [UI layer]
        Pages["Next.js App Router pages"]
        Components["React components (Tailwind, Lucide, Recharts)"]
    end

    subgraph API [API routes /src/app/api]
        Datasets["GET/POST /api/datasets"]
        DatasetId["GET/DELETE /api/datasets/:id"]
        DatasetImport["POST /api/datasets/:id/import"]
        DatasetExport["GET /api/datasets/:id/export"]
        Runs["GET/POST /api/runs"]
        RunId["GET /api/runs/:id"]
        RunResults["GET /api/runs/:id/results"]
        RunExport["GET /api/runs/:id/export"]
        RunCompare["POST /api/runs/compare"]
        Settings["GET/POST /api/settings"]
    end

    subgraph Domain [Domain / evaluation engine - isolated, no external services]
        Evaluate["evaluate.ts - per-sample metric evaluation"]
        Metrics["exactMatch, tokenF1, requiredKeywords, maxLength, jsonValidity"]
        Aggregate["aggregate.ts - weighted overall score"]
        Types["types.ts - EvaluationConfig, MetricConfig, NormalizationConfig"]
    end

    subgraph Services [Import/export services]
        ImportExport["CSV/JSON dataset import & run export"]
    end

    subgraph DB [Data layer]
        Prisma["Prisma Client"]
        SQLite[("SQLite database\n(dev.db / test.db)")]
    end

    subgraph CLI [Command-line interface]
        Cli["cli/index.ts - Commander commands\ndataset | run"]
    end

    Pages --> API
    Components --> API
    API --> Prisma
    API --> Domain
    API --> Services
    Domain --> Prisma
    Services --> Prisma
    Prisma --> SQLite
    Cli -.-> API
    Cli -.-> Settings
```

- **UI layer** (pages/components): server/client components consuming API routes.
- **API routes**: Next.js Route Handlers under `src/app/api`. All responses follow the shape `{ success: true, data }` or `{ success: false, error: { code, message, details } }`. Request bodies validated with Zod.
- **Domain layer** (`src/domain`): isolated evaluation engine with no network access. Pure functions over expected vs. actual answers. Used by API routes, the seed script, and tests.
- **Services**: CSV/JSON parsing for dataset import and run result export.
- **Data layer**: Prisma ORM over SQLite. Entities: `WorkspaceSetting`, `Dataset`, `DatasetSample`, `EvaluationRun`, `EvaluationResult`.
- **CLI**: thin HTTP client talking to the same API the UI uses.


---

## 7. Local installation

Prerequisites:

- Node.js >= 22
- npm

Steps:

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env if you need a different DATABASE_URL or app URL.

# 3. Generate Prisma Client
npx prisma generate

# 4. Run database migrations
npx prisma migrate deploy

# 5. Seed the database (idempotent)
npx tsx prisma/seed.ts

# 6. Start the dev server
npm run dev
```

The app is available at http://localhost:3000 (or the URL in `NEXT_PUBLIC_APP_URL`).

Available npm scripts:

| Script | Purpose |
|--------|---------|
| `npm run dev` | Start Next.js dev server |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript `tsc --noEmit` |
| `npm test` | Vitest unit + integration tests |
| `npm run test:unit` | Unit tests only |
| `npm run test:integration` | Integration tests only |
| `npm run test:e2e` | Playwright E2E tests |
| `npm run cli` | EvalForge CLI (`tsx cli/index.ts`) |
| `npx prisma generate` | Generate Prisma Client |
| `npx prisma migrate deploy` | Apply migrations |
| `npx tsx prisma/seed.ts` | Seed database |

---

## 8. Database migrations & seed

### Schema entities (`prisma/schema.prisma`)

- **WorkspaceSetting** — workspace name and theme (`system`/`light`/`dark`). Singleton settings row.
- **Dataset** — `id`, `name`, `description`, `category`, `createdAt`, `updatedAt`. Has many samples and runs.
- **DatasetSample** — `id`, `datasetId`, `externalId`, `prompt`, `expectedAnswer`, `actualAnswer`, `modelName`, `metadata`, `createdAt`. Belongs to a dataset; has many evaluation results.
- **EvaluationRun** — `id`, `name`, `datasetId`, `status`, `configuration`, `aggregateMetrics`, `sampleCount`, `passedCount`, `failedCount`, `startedAt`, `completedAt`, `createdAt`. Belongs to a dataset; has many results.
- **EvaluationResult** — `id`, `runId`, `sampleId`, `metricScores`, `overallScore`, `passed`, `failureReasons`, `createdAt`. Belongs to a run and a sample.

### Migrations

Migration history lives in `prisma/migrations/` (`0001_init`). Apply with `npx prisma migrate deploy`. Fresh schemas can be pushed with `npx prisma db push` (dev only).

### Seed

`prisma/seed.ts` is idempotent: it clears existing tables then recreates fixtures, so re-running produces the same dataset.

Seed output: **5 datasets, 125 samples (25 each), 6 runs**:

| Dataset | Samples | Category |
|---------|---------|----------|
| General Knowledge QA | 25 | general |
| Mathematical Reasoning | 25 | math |
| Instruction Following | 25 | instruction |
| Structured JSON Output | 25 | structured |
| Code Generation | 25 | code |

Runs use single-metric configs (exact match, token F1, max length, JSON validity) and one balanced config across all five metrics.


---

## 9. API documentation

### Base URL

`http://localhost:3000` (configurable via `EVALFORGE_API_BASE` or the CLI `--url` option).

### Response shape

Success:

```json
{ "success": true, "data": { ... } }
```

Error:

```json
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "...", "details": null } }
```

### Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/datasets` | List datasets (search, sort, pagination) |
| POST | `/api/datasets` | Create a dataset |
| GET | `/api/datasets/:id` | Get a dataset |
| DELETE | `/api/datasets/:id` | Delete a dataset (409 if referenced by runs) |
| POST | `/api/datasets/:id/import` | Import samples (CSV/JSON) into a dataset |
| GET | `/api/datasets/:id/export` | Export a dataset (CSV/JSON) |
| GET | `/api/runs` | List runs (filter by dataset/status, pagination) |
| POST | `/api/runs` | Create and execute an evaluation run |
| GET | `/api/runs/:id` | Get a run with aggregate metrics |
| GET | `/api/runs/:id/results` | Get per-sample results for a run |
| GET | `/api/runs/:id/export` | Export run results (JSON/CSV) |
| POST | `/api/runs/compare` | Compare multiple runs |
| GET | `/api/settings` | Get workspace settings |
| POST | `/api/settings` | Update workspace settings |

### Status codes

| Code | Meaning |
|------|---------|
| 200 | OK |
| 201 | Created |
| 400 | Validation error / bad request (Zod) |
| 404 | Not found (dataset or run) |
| 409 | Conflict (dataset referenced by runs) |
| 500 | Internal server error |

Validation errors use code `VALIDATION_ERROR` with Zod `flatten()` details in `error.details`.

### Examples

**Create a dataset**

Request:

```http
POST /api/datasets
Content-Type: application/json

{
  "name": "General Knowledge QA",
  "description": "Factual general-knowledge questions.",
  "category": "general"
}
```

Response (201):

```json
{
  "success": true,
  "data": {
    "id": "d1e2f3...",
    "name": "General Knowledge QA",
    "description": "Factual general-knowledge questions.",
    "category": "general",
    "createdAt": "2026-11-29T...",
    "updatedAt": "2026-11-29T..."
  }
}
```

**List runs**

Request:

```http
GET /api/runs?page=1&pageSize=20
```

Response (200):

```json
{
  "success": true,
  "data": {
    "runs": [
      {
        "id": "r4a5b6...",
        "name": "General QA - Exact Match",
        "datasetId": "d1e2f3...",
        "status": "completed",
        "sampleCount": 25,
        "passedCount": 20,
        "failedCount": 5,
        "createdAt": "2026-11-29T...",
        "dataset": { "id": "d1e2f3...", "name": "General Knowledge QA" }
      }
    ],
    "total": 6,
    "page": 1,
    "pageSize": 20
  }
}
```

**Create a run (with config)**

Request:

```http
POST /api/runs
Content-Type: application/json

{
  "name": "My evaluation",
  "datasetId": "d1e2f3...",
  "config": {
    "metrics": [
      { "kind": "exactMatch", "config": { "threshold": 0.8, "normalization": { "caseSensitive": false, "whitespaceNormalize": true } } },
      { "kind": "tokenF1", "config": { "threshold": 0.5, "normalization": { "caseSensitive": false, "whitespaceNormalize": true } } }
    ],
    "weights": { "exactMatch": 0.5, "tokenF1": 0.5 },
    "overallThreshold": 0.5
  }
}
```

Response (201):

```json
{
  "success": true,
  "data": {
    "run": { "id": "r7c8d9...", "name": "My evaluation", "status": "completed", ... },
    "results": [ { "sampleId": "...", "overallScore": 1, "passed": true, ... }, ... ]
  }
}
```

**Get a run detail**

Request:

```http
GET /api/runs/r7c8d9...
```

Response (200):

```json
{
  "success": true,
  "data": {
    "id": "r7c8d9...",
    "name": "My evaluation",
    "datasetId": "d1e2f3...",
    "status": "completed",
    "configuration": { ... },
    "aggregateMetrics": { "overallScore": 0.84, "passed": 21, "failed": 4 },
    "sampleCount": 25,
    "passedCount": 21,
    "failedCount": 4,
    "startedAt": "2026-11-29T...",
    "completedAt": "2026-11-29T...",
    "createdAt": "2026-11-29T...",
    "dataset": { "id": "d1e2f3...", "name": "General Knowledge QA" }
  }
}
```

**Export a run**

Request:

```http
GET /api/runs/r7c8d9.../export
```

Response (200, `application/json`):

```json
{
  "success": true,
  "data": {
    "runId": "r7c8d9...",
    "format": "json",
    "results": [ ... ]
  }
}
```


---

## 10. CLI usage

Invoke via:

```bash
npx tsx cli/index.ts <command> [options]
# or
npm run cli -- <command> [options]
```

Global option: `--url <url>` (API base URL; default `EVALFORGE_API_BASE` env or `http://localhost:3000`).

### `dataset list`

Lists datasets with id, name, category, createdAt, and sample count.

```bash
npm run cli -- dataset list
```

### `dataset import <file> [--name] [--url]`

Creates a dataset from a CSV or JSON file, then imports its samples. Format is detected from the file extension (`.json` › JSON, otherwise CSV).

```bash
npm run cli -- dataset import examples/dataset.csv --name "My Dataset"
```

Output:

```
Created dataset d1e2f3...; imported 12/12 rows (0 errors)
```

### `run create --dataset <id> --config <file> [--url]`

Creates and executes an evaluation run. `--config` is a JSON file with `metrics`, `weights`, and `overallThreshold` (see `examples/evaluation.json`). Invalid JSON exits with code 2.

```bash
npm run cli -- run create --dataset d1e2f3... --config examples/evaluation.json
```

### `run list [--url]`

Lists runs with id, name, status, dataset, passed/failed counts, and createdAt.

### `run show <id> [--url]`

Prints a run's full JSON detail.

### `run export <id> [--format json] [--out <file>] [--url]`

Exports run results. Defaults to JSON printed to stdout; use `--out` to write to a file.

```bash
npm run cli -- run export r7c8d9... --format json --out run-export.json
```

### Exit codes

| Code | Meaning |
|------|---------|
| 0 | Success |
| 1 | API / network error |
| 2 | Invalid JSON config file |

### Help

```bash
npm run cli -- --help
npm run cli -- dataset --help
npm run cli -- run --help
```

---

## 11. Testing

- `npm test` — unit + integration tests (Vitest)
- `npm run test:unit` — unit tests only
- `npm run test:integration` — integration tests only
- `npm run test:e2e` — Playwright E2E tests

**Isolated test database:** integration tests run against `prisma/test.db` (gitignored). Each integration test file resets the DB in `beforeAll`; files run sequentially (`fileParallelism: false`).

**Coverage:** 8 unit test files + 3 integration test files + a shared setup.ts helper (11 test files total) covering metrics, normalization, aggregation, database access, and import/export. 72 unit + integration tests pass.

**E2E:** `tests/e2e/evalforge-flow.spec.ts` covers the full flow: datasets list, dataset detail, new evaluation, run detail, run comparison, and settings, against a built production server with a seeded database.

Verification status (as of the latest local review):

- **Verified:** `npm run typecheck` passes, and the unit + integration suite passes (72 tests across 11 files) via `npm test`.
- **Not conclusively verified here:** the Playwright E2E suite (`tests/e2e/evalforge-flow.spec.ts`) and the Docker/Compose runtime were not re-executed as part of this review. The E2E spec and Dockerfile are present and CI is configured to run them, but treat E2E and container startup as unverified until run in your environment.

---

## 12. Security & deployment limitations

- **SQLite single-instance** — one database file; not suitable for concurrent high-write production workloads.
- **No authentication** — there is no auth or authorization layer. Do not expose the app to untrusted networks without adding it.
- **No rate limiting** — API and CLI endpoints are not rate limited.
- **Development-only** — intended for local, single-developer evaluation workflows.
- **Environment secrets** — `.env` is not committed; `.gitignore` covers `.env*.local`, `dev.db`, `test.db`, and `*.sqlite`.
- **Docker** — requires a persistent volume mounted at `/app/prisma`; without it, SQLite data is lost on container removal.

## 13. Evaluation metrics

All metrics are **deterministic** and computed locally over the expected and actual answer strings. No embeddings, no LLM judges, no external calls.

### Metric list

| Metric | What it measures |
|--------|------------------|
| `exactMatch` | Normalized expected == normalized actual (score 1 or 0). |
| `tokenF1` | Lexical token overlap: precision, recall, and F1 between expected and actual token sets. |
| `requiredKeywords` | Fraction of required keywords present in the actual answer. |
| `maxLength` | Whether the actual answer length (chars or tokens) is within the configured limit. |
| `jsonValidity` | Whether the actual answer is valid JSON; optional JSON Schema validation when a `schema` is provided. |

### Important: token F1 is lexical, not semantic

`tokenF1` measures **lexical overlap only** (token precision, recall, F1). It is **not** semantic similarity. Paraphrases with no shared tokens score 0 even if they mean the same thing.

### Normalization

- `caseSensitive` (boolean) — when false, text is lowercased before comparison.
- `whitespaceNormalize` (boolean) — when true, runs of whitespace are collapsed and leading/trailing whitespace trimmed.

### Empty inputs

Deterministic behavior for empty inputs:
- Empty actual vs. non-empty expected › score 0 for most metrics.
- Empty expected vs. empty actual › exact match scores 1.
- Token F1 with zero tokens › precision/recall/F1 defined as 0 (no division by zero).

### Overall score

Each run config specifies `weights` per metric (values summing to 1) and an `overallThreshold` (0–1). The per-sample overall score is the weighted sum of metric scores; a sample passes when `overallScore >= overallThreshold`. Run-level aggregates (`passedCount`, `failedCount`, `aggregateMetrics`) are computed from per-sample results.

---

## 14. Example files

### `examples/dataset.csv`

CSV import format with header `externalId,prompt,expectedAnswer,actualAnswer,modelName,metadata`. See the file for 12 sample rows.

### `examples/dataset.json`

JSON import format: an array of objects with `externalId`, `prompt`, `expectedAnswer`, `actualAnswer`, `modelName`, `metadata`.

### `examples/evaluation.json`

Run configuration file accepted by `POST /api/runs` and CLI `run create --config`. Defines five metrics with thresholds, normalization, weights, and `overallThreshold`.

---

## 15. Environment & gitignore

### `.env.example`

```
DATABASE_URL="file:./dev.db"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
EVALFORGE_API_BASE="http://localhost:3000"
```

Copy to `.env` and adjust as needed. `.env` is **not committed** (`.gitignore` covers `.env*.local` and local env files).

### `.gitignore` highlights

- `/node_modules`, `/.next`, `/out`, `/build`
- `coverage`, `*.tsbuildinfo`, `next-env.d.ts`
- `dev.db`, `test.db`, `*.sqlite`, `prisma/*.db`, `prisma/*.db-journal`
- `.env*.local`

---

## 16. Docker

**Dockerfile** — single build on `node:22-alpine`, installs OpenSSL (Prisma SQLite requirement), generates the Prisma Client, runs migrations and seed, builds the Next.js app, exposes port 3000.

**docker-compose.yml**

```yaml
services:
  app:
    build: .
    ports:
      - "3000:3000"
    volumes:
      - evalforge-data:/app/prisma
    env_file:
      - .env
volumes:
  evalforge-data:
```

A named volume (`evalforge-data`) is mounted at `/app/prisma` so SQLite data persists across container restarts. Start with:

```bash
docker compose up --build
```

---

## 17. CI

GitHub Actions (`.github/workflows/ci.yml`), triggered on push and pull request, Node 22:

1. **test job** — checkout, install dependencies, Prisma generate, migrate deploy, seed, then:
   - `npm run lint`
   - `npm run typecheck`
   - `npm test` (unit + integration)
   - `npm run build`
2. **e2e job** (needs test) — install Playwright Chromium, migrate and seed, build and start the server, run `npx playwright test --project=chromium`.

---

## 18. License

MIT

---

<img src="docs/screenshots/overview.png" alt="EvalForge dashboard overview" width="400">

*Screenshots in `docs/screenshots/` are genuine captures of the running application.*




