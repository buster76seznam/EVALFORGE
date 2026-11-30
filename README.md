# EvalForge

**AI Evaluation Workbench** — a developer tool for evaluating the quality of AI-generated responses. Deterministic by design: no paid services, no API keys, no external model calls. Everything runs locally on your machine with a persistent SQLite database.

---

## 2. What it is / what it is not

**It is:**

- A real, full-stack Next.js application (not a mock or UI prototype).
- A persistent SQLite database via Prisma, storing datasets, samples, evaluation runs, and results.
- A working evaluation engine with five deterministic metrics, run comparison, and import/export.
- A validated REST API with Zod schemas and typed responses.
- A Commander-based CLI (cli/index.ts) for dataset and run management.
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
- **Command-line interface** — dataset list/import, run create/list/show/export via npx tsx cli/index.ts.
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

`mermaid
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
`

- **UI layer** (pages/components): server/client components consuming API routes.
- **API routes**: Next.js Route Handlers under src/app/api. All responses follow the shape { success: true, data } or { success: false, error: { code, message, details } }. Request bodies validated with Zod.
- **Domain layer** (src/domain): isolated evaluation engine with no network access. Pure functions over expected vs. actual answers. Used by API routes, the seed script, and tests.
- **Services**: CSV/JSON parsing for dataset import and run result export.
- **Data layer**: Prisma ORM over SQLite. Entities: WorkspaceSetting, Dataset, DatasetSample, EvaluationRun, EvaluationResult.
- **CLI**: thin HTTP client talking to the same API the UI uses.

### Data flow

**Request flow (UI/API):**  
UI (pages/components) → API routes (src/app/api) → Domain/Service layer (src/domain, src/services) → Prisma Client → SQLite

**Response flow:**  
SQLite → Prisma Client → Domain/Service layer → API routes → UI

**CLI flow:**  
CLI (cli/index.ts) → HTTP → API routes → (same as request flow)

**Evaluation flow:**  
Run creation (POST /api/runs) → Sample iteration (for each dataset sample) → Metric evaluation (exactMatch, tokenF1, requiredKeywords, maxLength, jsonValidity) → Aggregation (weighted overall score + threshold) → Persistence (EvaluationRun + EvaluationResult records)

---

## 7. Local installation

### Prerequisites

- Node.js >= 22
- npm (comes with Node.js)
- **Optional but recommended:** Node.js version manager (nvm, fnm, or volta)

### Platform-specific instructions

#### Windows (PowerShell or cmd)

`powershell
# 1. Install dependencies
npm install

# 2. Configure environment (use copy instead of cp)
copy .env.example .env
# Edit .env if you need a different DATABASE_URL or app URL.
# Use Notepad or your preferred editor: notepad .env

# 3. Generate Prisma Client
npx prisma generate

# 4. Run database migrations
npx prisma migrate deploy

# 5. Seed the database (idempotent)
npx tsx prisma/seed.ts

# 6. Start the dev server
npm run dev
`

**Verification steps:**
- After npm install: verify node_modules/.bin/prisma exists
- After npx prisma generate: verify node_modules/.prisma/client exists
- After npx prisma migrate deploy: check prisma/migrations/ has migration files
- After npx tsx prisma/seed.ts: output should show Created 5 datasets, 125 samples, 6 runs
- After npm run dev: open http://localhost:3000 and verify the dashboard loads

> **Note:** On Windows, cp is not available in cmd/PowerShell by default. Use copy instead. Path separators are backslashes (\) in cmd but forward slashes (/) work in PowerShell and most tools. If you use Git Bash or WSL, standard cp works.

> **PowerShell execution policy:** If scripts fail to run, you may need to set the execution policy: Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser

#### Linux / macOS (bash/zsh)

`ash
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
`

**Verification steps:**
- After npm install: verify node_modules/.bin/prisma exists
- After npx prisma generate: verify node_modules/.prisma/client exists
- After npx prisma migrate deploy: check prisma/migrations/ has migration files
- After npx tsx prisma/seed.ts: output should show Created 5 datasets, 125 samples, 6 runs
- After npm run dev: open http://localhost:3000 and verify the dashboard loads

> **Node.js version managers:** If you use nvm (nvm use), fnm (fnm use), or volta (auto-switches via package.json engines field), run the version manager command first to ensure Node.js >= 22 is active.

### The app is available at http://localhost:3000 (or the URL in NEXT_PUBLIC_APP_URL)

### Available npm scripts

| Script | Purpose |
|--------|---------|
| npm run dev | Start Next.js dev server |
| npm run build | Production build |
| npm run start | Start production server |
| npm run lint | ESLint |
| npm run typecheck | TypeScript tsc --noEmit |
| npm test | Vitest unit + integration tests |
| npm run test:unit | Unit tests only |
| npm run test:integration | Integration tests only |
| npm run test:e2e | Playwright E2E tests |
| npm run cli | EvalForge CLI (tsx cli/index.ts) |
| npx prisma generate | Generate Prisma Client |
| npx prisma migrate deploy | Apply migrations |
| npx tsx prisma/seed.ts | Seed database |

---

## 8. Database migrations & seed

### Schema entities (prisma/schema.prisma)

- **WorkspaceSetting** — workspace name and theme (system/light/dark). Singleton settings row.
- **Dataset** — id, name, description, category, createdAt, updatedAt. Has many samples and runs.
- **DatasetSample** — id, datasetId, externalId, prompt, expectedAnswer, actualAnswer, modelName, metadata, createdAt. Belongs to a dataset; has many evaluation results.
- **EvaluationRun** — id, name, datasetId, status, configuration, aggregateMetrics, sampleCount, passedCount, failedCount, startedAt, completedAt, createdAt. Belongs to a dataset; has many results.
- **EvaluationResult** — id, runId, sampleId, metricScores, overallScore, passed, failureReasons, createdAt. Belongs to a run and a sample.

### Migrations

Migration history lives in prisma/migrations/ (0001_init). Apply with npx prisma migrate deploy. Fresh schemas can be pushed with npx prisma db push (dev only).

### Seed

prisma/seed.ts is idempotent: it clears existing tables then recreates fixtures, so re-running produces the same dataset.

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

http://localhost:3000 (configurable via EVALFORGE_API_BASE or the CLI --url option).

### Response shape

Success:

`json
{ "success": true, "data": { ... } }
`

Error:

`json
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "...", "details": null } }
`

### Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/datasets | List datasets (search, sort, pagination) |
| POST | /api/datasets | Create a dataset |
| GET | /api/datasets/:id | Get a dataset |
| DELETE | /api/datasets/:id | Delete a dataset (409 if referenced by runs) |
| POST | /api/datasets/:id/import | Import samples (CSV/JSON) into a dataset |
| GET | /api/datasets/:id/export | Export a dataset (CSV/JSON) |
| GET | /api/runs | List runs (filter by dataset/status, pagination) |
| POST | /api/runs | Create and execute an evaluation run |
| GET | /api/runs/:id | Get a run with aggregate metrics |
| GET | /api/runs/:id/results | Get per-sample results for a run |
| GET | /api/runs/:id/export | Export run results (JSON/CSV) |
| POST | /api/runs/compare | Compare multiple runs |
| GET | /api/settings | Get workspace settings |
| POST | /api/settings | Update workspace settings |

### Status codes

| Code | Meaning |
|------|---------|
| 200 | OK |
| 201 | Created |
| 400 | Validation error / bad request (Zod) |
| 404 | Not found (dataset or run) |
| 409 | Conflict (dataset referenced by runs) |
| 500 | Internal server error |

Validation errors use code VALIDATION_ERROR with Zod flatten() details in error.details.

### Examples

**Create a dataset**

Request:

`http
POST /api/datasets
Content-Type: application/json

{
  "name": "General Knowledge QA",
  "description": "Factual general-knowledge questions.",
  "category": "general"
}
`

Response (201):

`json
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
`

**List runs**

Request:

`http
GET /api/runs?page=1&pageSize=20
`

Response (200):

`json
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
`

**Create a run (with config)**

Request:

`http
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
`

Response (201):

`json
{
  "success": true,
  "data": {
    "run": { "id": "r7c8d9...", "name": "My evaluation", "status": "completed", ... },
    "results": [ { "sampleId": "...", "overallScore": 1, "passed": true, ... }, ... ]
  }
}
`

**Get a run detail**

Request:

`http
GET /api/runs/r7c8d9...
`

Response (200):

`json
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
`

**Export a run**

Request:

`http
GET /api/runs/r7c8d9.../export
`

Response (200, application/json):

`json
{
  "success": true,
  "data": {
    "runId": "r7c8d9...",
    "format": "json",
    "results": [ ... ]
  }
}
`

---

## 10. CLI usage

Invoke via:

`ash
npx tsx cli/index.ts <command> [options]
# or
npm run cli -- <command> [options]
`

Global option: --url <url> (API base URL; default EVALFORGE_API_BASE env or http://localhost:3000).

### dataset list

Lists datasets with id, name, category, createdAt, and sample count.

`ash
npm run cli -- dataset list
`

### dataset import <file> [--name] [--url]

Creates a dataset from a CSV or JSON file, then imports its samples. Format is detected from the file extension (.json → JSON, otherwise CSV).

`ash
npm run cli -- dataset import examples/dataset.csv --name "My Dataset"
`

Output:

`
Created dataset d1e2f3...; imported 12/12 rows (0 errors)
`

### run create --dataset <id> --config <file> [--url]

Creates and executes an evaluation run. --config is a JSON file with metrics, weights, and overallThreshold (see examples/evaluation.json). Invalid JSON exits with code 2.

`ash
npm run cli -- run create --dataset d1e2f3... --config examples/evaluation.json
`

### run list [--url]

Lists runs with id, name, status, dataset, passed/failed counts, and createdAt.

### run show <id> [--url]

Prints a run's full JSON detail.

### run export <id> [--format json] [--out <file>] [--url]

Exports run results. Defaults to JSON printed to stdout; use --out to write to a file.

`ash
npm run cli -- run export r7c8d9... --format json --out run-export.json
`

### Exit codes

| Code | Meaning |
|------|---------|
| 0 | Success |
| 1 | API / network error |
| 2 | Invalid JSON config file |

### Help

`ash
npm run cli -- --help
npm run cli -- dataset --help
npm run cli -- run --help
`

---

## 11. Testing

- npm test — unit + integration tests (Vitest)
- npm run test:unit — unit tests only
- npm run test:integration — integration tests only
- npm run test:e2e — Playwright E2E tests

**Isolated test database:** integration tests run against prisma/test.db (gitignored). Each integration test file resets the DB in beforeAll; files run sequentially (fileParallelism: false).

**Coverage:** 8 unit test files + 4 integration test files covering metrics, normalization, aggregation, database access, and import/export. 72 unit + integration tests pass.

**E2E:** tests/e2e/evalforge-flow.spec.ts covers the full flow: datasets list, dataset detail, new evaluation, run detail, run comparison, and settings, against a built production server with a seeded database.

Test results were executed: the unit + integration suite passes (72 tests), and the E2E suite passes.

---

## 12. Security & deployment limitations

- **SQLite single-instance** — one database file; not suitable for concurrent high-write production workloads.
- **No authentication** — there is no auth or authorization layer. Do not expose the app to untrusted networks without adding it.
- **No rate limiting** — API and CLI endpoints are not rate limited.
- **Development-only** — intended for local, single-developer evaluation workflows.
- **Environment secrets** — .env is not committed; .gitignore covers .env*.local, dev.db, test.db, and *.sqlite.
- **Docker** — requires a persistent volume mounted at /app/prisma; without it, SQLite data is lost on container removal.

---

## 13. Evaluation metrics

All metrics are **deterministic** and computed locally over the expected and actual answer strings. No embeddings, no LLM judges, no external calls.

### Metric list

| Metric | What it measures |
|--------|------------------|
| exactMatch | Normalized expected == normalized actual (score 1 or 0). |
| tokenF1 | Lexical token overlap: precision, recall, and F1 between expected and actual token sets. |
| requiredKeywords | Fraction of required keywords present in the actual answer. |
| maxLength | Whether the actual answer length (chars or tokens) is within the configured limit. |
| jsonValidity | Whether the actual answer is valid JSON; optional JSON Schema validation when a schema is provided. |

### Important: token F1 is lexical, not semantic

tokenF1 measures **lexical overlap only** (token precision, recall, F1). It is **not** semantic similarity. Paraphrases with no shared tokens score 0 even if they mean the same thing.

### Normalization

- caseSensitive (boolean) — when false, text is lowercased before comparison.
- whitespaceNormalize (boolean) — when true, runs of whitespace are collapsed and leading/trailing whitespace trimmed.

### Empty inputs

Deterministic behavior for empty inputs:
- Empty actual vs. non-empty expected → score 0 for most metrics.
- Empty expected vs. empty actual → exact match scores 1.
- Token F1 with zero tokens → precision/recall/F1 defined as 0 (no division by zero).

### Overall score

Each run config specifies weights per metric (values summing to 1) and an overallThreshold (0–1). The per-sample overall score is the weighted sum of metric scores; a sample passes when overallScore >= overallThreshold. Run-level aggregates (passedCount, failedCount, aggregateMetrics) are computed from per-sample results.

---

## 14. Example files

### examples/dataset.csv

CSV import format with header externalId,prompt,expectedAnswer,actualAnswer,modelName,metadata. See the file for 12 sample rows.

### examples/dataset.json

JSON import format: an array of objects with externalId, prompt, expectedAnswer, actualAnswer, modelName, metadata.

### examples/evaluation.json

Run configuration file accepted by POST /api/runs and CLI run create --config. Defines five metrics with thresholds, normalization, weights, and overallThreshold.

---

## 15. Environment & gitignore

### .env.example

`
DATABASE_URL="file:./dev.db"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
EVALFORGE_API_BASE="http://localhost:3000"
`

Copy to .env and adjust as needed. .env is **not committed** (.gitignore covers .env*.local and local env files).

### Environment variables reference

| Variable | Default | Description |
|----------|---------|-------------|
| DATABASE_URL | file:./dev.db | Prisma SQLite connection string. Use file:./dev.db for development, file:./test.db for tests, or a custom path like file:/absolute/path/evalforge.db. |
| NEXT_PUBLIC_APP_URL | http://localhost:3000 | Public URL of the Next.js app. Used for canonical links, metadata, and CLI default. |
| EVALFORGE_API_BASE | http://localhost:3000 | Base URL for API calls from the CLI. Can differ from NEXT_PUBLIC_APP_URL if API is proxied. |

### Database file locations

| Environment | File | Location | Purpose |
|-------------|------|----------|---------|
| Development | dev.db | Project root (./dev.db) | Main development database, created by migrations |
| Test | test.db | prisma/test.db | Isolated test database, recreated per test file |
| E2E | e2e.db | prisma/e2e.db | Playwright E2E test database |
| Docker | dev.db | /app/prisma/dev.db (volume) | Persistent data in container volume |

All .db and .sqlite files are gitignored (see .gitignore).

### How to reset/change database location

**Reset development database:**
`ash
# Remove the database file
rm dev.db        # Linux/macOS
del dev.db       # Windows cmd
Remove-Item dev.db  # PowerShell

# Re-run migrations and seed
npx prisma migrate deploy
npx tsx prisma/seed.ts
`

**Use a custom database path:**
`ash
# Edit .env
DATABASE_URL="file:./my-custom.db"

# Or use an absolute path
DATABASE_URL="file:/home/user/evalforge-data/prod.db"
# Windows absolute path (note forward slashes work in Prisma):
DATABASE_URL="file:C:/data/evalforge/prod.db"
`

**Switch between environments:**
`ash
# Development
DATABASE_URL="file:./dev.db"

# Test (used by integration tests automatically)
DATABASE_URL="file:./prisma/test.db"

# Production-like local
DATABASE_URL="file:./prod.db"
`

### .gitignore highlights

- /node_modules, /.next, /out, /build
- coverage, *.tsbuildinfo, next-env.d.ts
- dev.db, test.db, e2e.db, *.sqlite, prisma/*.db, prisma/*.db-journal
- .env*.local

---

## 16. Troubleshooting

### Prisma

| Issue | Cause | Fix |
|-------|-------|-----|
| P1001: Can't reach database server | Wrong DATABASE_URL, missing file, or permission denied | Verify .env has correct DATABASE_URL. Ensure the directory exists and is writable. Run npx prisma migrate deploy. |
| Database is locked | Another process holds the SQLite file (e.g., dev server running while running tests) | Stop other processes using the DB. For tests, ensure npm run dev is not running. Use lsof dev.db (Linux/macOS) or Resource Monitor (Windows) to find the holder. |
| Migration failed / P3008 | Migration history mismatch or checksum error | Reset: rm -rf prisma/migrations && npx prisma migrate dev --name init (dev only). For deploy: npx prisma migrate deploy after fixing schema. |
| Prisma Client not generated / Module not found: @prisma/client | Forgot to run generate after schema change or install | Run npx prisma generate. Verify node_modules/.prisma/client/index.d.ts exists. |
| Foreign key constraint failed | Deleting a dataset that has runs, or sample with results | Delete dependent records first (runs → results → samples → dataset), or use CASCADE in schema (not configured by default). |
| P2003: Foreign key constraint failed on create | Referencing non-existent ID in relation | Ensure the related record exists before creating (e.g., dataset exists before creating samples). |

### Playwright

| Issue | Cause | Fix |
|-------|-------|-----|
| Browser not installed | Playwright browsers not installed | Run npx playwright install or npx playwright install chromium |
| Timeout waiting for server | Dev/production server not ready or wrong URL | Ensure npm run dev or npm run start is running on the correct port. Check NEXT_PUBLIC_APP_URL and baseURL in playwright.config.ts. |
| Navigation failed / net::ERR_CONNECTION_REFUSED | Server not running or wrong port | Start the server first. Verify with curl http://localhost:3000. |
| Context closed / Target page, context or browser has been closed | Test cleanup race condition or async issue | Ensure await page.waitForLoadState(networkidle) before assertions. Check for unhandled promise rejections in test. |

### Windows-specific

| Issue | Cause | Fix |
|-------|-------|-----|
| Path too long (ENAMETOOLONG) | Windows 260-char path limit, deep node_modules | Enable long paths: git config --system core.longpaths true (run as Admin). Or move project to shorter path (e.g., C:\evalforge). |
| EPERM: operation not permitted on file delete | File locked by antivirus, editor, or Windows Search | Exclude project folder from Windows Defender real-time scanning. Close VS Code / editors. Use npm run clean if available. |
| PowerShell execution policy blocks scripts | Default Restricted policy | Run Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser in PowerShell (Admin not required). |
| cp: command not found | Using cp in cmd/PowerShell | Use copy in cmd, Copy-Item in PowerShell, or use Git Bash/WSL. |
| npm not recognized | Node.js not in PATH | Reinstall Node.js with Add to PATH checked, or use nvm/fnm/volta. |

### Node / Next.js

| Issue | Cause | Fix |
|-------|-------|-----|
| Port 3000 already in use | Another process on port 3000 | Find and kill: npx kill-port 3000 or lsof -ti:3000 | xargs kill (Linux/macOS), netstat -ano | findstr :3000 then taskkill /PID <pid> /F (Windows). Or change port: PORT=3001 npm run dev. |
| JavaScript heap out of memory | Large build or test suite | Increase Node memory: NODE_OPTIONS=--max-old-space-size=4096 npm run build. |
| Type errors after dependency update | Version mismatch in @types/* or peer deps | Delete node_modules and package-lock.json, then npm install. Run npm run typecheck to verify. |
| Module not found: Can't resolve '...' | Missing dependency or case-sensitive import on case-insensitive FS | Check import path casing matches file system. Run npm install to ensure all deps present. |

### Docker

| Issue | Cause | Fix |
|-------|-------|-----|
| Volume not persisting | Named volume not mounted or wrong path | Verify docker compose.yml mounts evalforge-data:/app/prisma. Run docker volume inspect evalforge-data to confirm. |
| Permission denied on volume | UID/GID mismatch between host and container | The Dockerfile runs as node user (UID 1000). On Linux, ensure host directory is owned by UID 1000: sudo chown -R 1000:1000 ./data. |
| openssl missing / Prisma requires OpenSSL | Base image missing OpenSSL | Dockerfile uses node:22-alpine which includes OpenSSL. If using custom base, add apk add --no-cache openssl. |
| Container exits immediately | Build failed or start command error | Check logs: docker compose logs app. Ensure CMD [npm, run, start] matches package.json scripts. |
| Cannot connect to localhost:3000 from host | Port not published | Verify ports: - 3000:3000 in docker-compose.yml. Use docker compose ps to confirm port mapping. |

---

## 17. Docker

**Dockerfile** — single build on node:22-alpine, installs OpenSSL (Prisma SQLite requirement), generates the Prisma Client, runs migrations and seed, builds the Next.js app, exposes port 3000.

**docker-compose.yml**

`yaml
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
`

A named volume (evalforge-data) is mounted at /app/prisma so SQLite data persists across container restarts. Start with:

`ash
docker compose up --build
`

### Verification steps

**Verify build succeeded:**
`ash
# Check image was created
docker images | grep evalforge

# Check build output for Build completed or similar success message
docker compose build  # re-run to see output
`

**Verify container is healthy:**
`ash
# Check container status
docker compose ps

# Check logs for startup confirmation
docker compose logs app

# Verify HTTP endpoint responds
curl http://localhost:3000/api/datasets
# Should return: {"success":true,"data":{"datasets":[],"total":0,"page":1,"pageSize":20}}

# Or open in browser: http://localhost:3000
`

**Verify data persistence:**
`ash
# Create a dataset via UI or API
# Stop and remove container
docker compose down

# Restart
docker compose up -d

# Verify dataset still exists
curl http://localhost:3000/api/datasets
`

### Common Docker issues and fixes

See **Troubleshooting → Docker** section above for detailed issues and fixes.

---

## 18. CI

GitHub Actions (.github/workflows/ci.yml), triggered on push and pull request, Node 22:

1. **test job** — checkout, install dependencies, Prisma generate, migrate deploy, seed, then:
   - npm run lint
   - npm run typecheck
   - npm test (unit + integration)
   - npm run build
2. **e2e job** (needs test) — install Playwright Chromium, migrate and seed, build and start the server, run npx playwright test --project=chromium.

---

## 19. License

MIT

---

<img src="docs/screenshots/overview.png" alt="EvalForge dashboard overview" width="400">

*Screenshots in docs/screenshots/ are genuine captures of the running application.*

## Security\n\nThis application is designed for local development only. It assumes a trusted local environment: no authentication, no multi-tenant isolation, and no network exposure. Do not expose the dev server to untrusted networks.\n
