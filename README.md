# STRIDE — campus navigation

[Live app](https://stridee-ecru.vercel.app/) · React / Vite · Node.js / Express · PostgreSQL

STRIDE helps VIT Vellore students navigate mapped buildings and plan their next class. It treats rooms, corridors and vertical connections as a weighted graph and calculates routes directly in the browser.

## What it does

- Weighted, multi-floor Dijkstra routing on an SVG map with pan/zoom and floor-transition indicators.
- Current timetable import from copied VTOP text/HTML; optional image/PDF import via Gemini, with map destination confirmation.
- Per-user schedule persistence, next-class navigation and schedule journey preview.
- Live campus reports: closures can trigger route recalculation; crowd reports remain informational.
- STRIDE's Eye location scanning and shared map pins.

The checked-in `database_seed.sql` contains **385 node tuples representing 381 distinct IDs and 687 edge records across four buildings** (MB, PRP, SJT, TT). Four node IDs occur twice with conflicting metadata. The offline demo fixture normalizes duplicates using the last row for each ID; this is not a claim about the production database or verified physical map accuracy.

## Architecture

```mermaid
flowchart LR
  UI["React UI / SVG map"] --> API["Express REST API"]
  API --> DB[("PostgreSQL: graph, users, schedules, reports")]
  DB --> API
  API --> UI
  UI --> GRAPH["Indexed graph + Dijkstra min-heap"]
  GRAPH --> UI
  API -. "optional timetable image extraction" .-> GEM["Gemini API"]
```

| Layer | Source |
|---|---|
| Frontend shell and feature coordination | [endfront/src/App.jsx](endfront/src/App.jsx) |
| Map rendering and interactions | [endfront/src/components/MapCanvas.jsx](endfront/src/components/MapCanvas.jsx) |
| Pure routing logic | [endfront/src/utils/pathfinding.js](endfront/src/utils/pathfinding.js) |
| REST API, authentication and persistence | [backend/server.js](backend/server.js) |
| Timetable normalization | [backend/schedule.js](backend/schedule.js) |
| Static map seed | [database_seed.sql](database_seed.sql) |

### Routing implementation

The API returns a building-specific graph; React indexes its vertices and builds weighted adjacency lists once for the current graph and closure set. A binary min-heap selects the next unvisited vertex. Floor changes carry an extra cost to prefer recognized elevator, staircase and lobby connections. Dijkstra finds the minimum weighted route, not physical travel time. The implementation retains the previous node-insertion ordering for tied distances and returns an empty route when endpoints are missing, blocked or disconnected.

Graph construction uses O(V+E) time and space. The lazy heap queue may hold O(E) entries and gives O((V+E) log(V+E)) worst-case route time, compared with the previous O(V·E) repeated endpoint lookups and O(V²+E) scan-based route selection.

## Run locally

Requirements: Node.js 24, npm, and a local PostgreSQL database with `psql`. All commands below run from the repository root on a POSIX-compatible shell (Git Bash works on Windows).

1. Install dependencies:

   ```sh
   npm --prefix backend ci
   npm --prefix endfront ci
   ```

2. Initialize a **new, empty local development database**. Use credentials for your local PostgreSQL instance only:

   ```sh
   createdb stride_dev
   psql -d stride_dev -v ON_ERROR_STOP=1 -f database_local.sql
   node endfront/scripts/prepare-local-seed.mjs | psql -d stride_dev -v ON_ERROR_STOP=1
   ```

   [database_local.sql](database_local.sql) is a local bootstrap schema, **not a production migration**. The normalized local seed is generated from the checked-in source to avoid PostgreSQL's multiple-upsert conflict on duplicate IDs. Do not apply it to a hosted or production database; production data and those four ambiguous IDs need separate domain validation.

3. Copy environment templates and set the local database connection:

   ```sh
   cp backend/.env.example backend/.env
   cp endfront/.env.example endfront/.env
   ```

   Set `DATABASE_URL` in `backend/.env` to your local development database and retain `DATABASE_SSL=false`. Set `STRIDE_SESSION_SECRET` to a persistent randomly generated secret; optional `GEMINI_API_KEY` is needed only for image import. VTOP text import does not require Gemini. Set `VITE_API_URL=http://localhost:5000` for the frontend.

4. In separate terminals, run:

   ```sh
   npm --prefix backend start
   npm --prefix endfront run dev
   ```

   Visit the Vite development URL shown in the terminal. The backend creates schedule and live-report tables at startup. Register a local test account; use synthetic timetable examples, not private campus schedules.

## Tests and benchmark

```sh
npm --prefix endfront test
npm --prefix backend test
npm --prefix endfront run build
npm --prefix endfront run benchmark
```

The tests cover weighted routes, closures, invalid/unreachable endpoints, ties, multi-floor indicators, fixture integrity and timetable normalization. They exercise 256 deterministic building-specific route queries with an independent version of the previous algorithm.

| CPU-only graph construction + route computation, offline fixture | Median per query |
|---|---:|
| Prior scan-based algorithm | 0.202 ms |
| Indexed graph + heap | 0.063 ms |

One reproducible run: Node 24.24.0, Linux x64, AMD EPYC 9V74, 256 queries, 3 warmups, 9 measured rounds each, alternating order; **3.22×** median workload speedup and 256/256 identical paths. Both variants include rebuilding the graph per query. The UI additionally memoizes the graph, but that cache is not included in the timing. The baseline reproduces the prior endpoint search and linear unvisited-node scan; the benchmark isolates computation, not network latency, frame rate, real walking time or user experience. Timings depend on hardware and load.

GitHub Actions runs dependency installation, routing/normalization tests, frontend build and backend syntax checks without live credentials.

## API overview

| Endpoint | Purpose |
|---|---|
| `GET /api/buildings` | Available buildings |
| `GET /api/search?q=…&b=…` | Node/room lookup |
| `GET /api/graph/:building` | Building nodes and edges |
| `POST /api/auth/register`, `POST /api/auth/login` | Account session |
| `POST /api/schedule/import/paste`, `POST /api/schedule/import/image` | Timetable import |
| `GET/PUT /api/schedule/:userId` | Own schedule (authenticated) |
| `GET/POST /api/live/incidents` | Campus reports; authenticated creation |
| `POST /api/live/incidents/:id/resolve` | Reporter resolution |

## Deployment and secret hygiene

Supply real credentials only through backend hosting environment settings and keep local `.env` files untracked. Never put a private value in a `VITE_*` variable; Vite bundles those into public frontend assets. Configure a persistent high-entropy `STRIDE_SESSION_SECRET` in the backend host. When it is missing, the server uses a random process-local signing value; sessions then expire on process restarts and cannot be shared across replicas.

Deleting a committed credential does not invalidate copies or Git history. If any database credential was exposed, rotate/revoke it at the provider and update the backend host's configuration before relying on this change. No production data or deployment settings are modified by these source changes.

See [backend setup](backend/README.md) and [frontend setup](endfront/README.md) for component details.
