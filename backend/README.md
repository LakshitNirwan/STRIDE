
## STRIDE Schedule Intelligence

- `POST /api/schedule/import/paste` parses VTOP copied course tables and resolves VIT slot tokens against the semester slot map in `schedule.js`.
- `POST /api/schedule/import/image` accepts a base64 image/PDF and uses Gemini when `GEMINI_API_KEY` is configured.
- `GET/PUT /api/schedule/:userId` persists the normalized schedule in PostgreSQL.
- `DATABASE_SSL=false` is recommended for local PostgreSQL; set `DATABASE_SSL=true` for hosted SSL databases.
