# STRIDE backend

Express API backed by PostgreSQL. See the [project README](../README.md) for the local database bootstrap; do not apply the local schema or seed to production.

```sh
npm ci
cp .env.example .env
npm start
npm test
```

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Local or hosted PostgreSQL connection string; private |
| `DATABASE_SSL` | Boolean SSL toggle; true for hosted SSL databases where needed |
| `PORT` | HTTP port, default 5000 |
| `STRIDE_SESSION_SECRET` | Persistent random session signing secret; private, required for stable production sessions |
| `GEMINI_API_KEY` | Optional timetable image/PDF import; private |
| `GEMINI_MODEL` | Optional Gemini model setting |

VTOP text/HTML import uses the local parser without the Gemini key. User schedule access requires a signed session and matching user ID. The server initializes schedule/live-report tables on startup. Tests exercise the pure timetable normalization functions offline.
