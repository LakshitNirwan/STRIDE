# STRIDE frontend

React + Vite interface for the campus map, route selection, floor indicators, schedules, live reports and shared location pins.

From this directory:

```sh
npm ci
cp .env.example .env
npm run dev
npm test
npm run build
npm run benchmark
```

`VITE_API_URL` points to the Express backend. Frontend environment values are public; do not put secrets here. Run the backend against a dedicated local database as described in the [project README](../README.md).

The routing engine is kept in `src/utils/pathfinding.js` and tested without React or a live database. `usePathfinder` memoizes graph construction by map and blocked-node set while preserving the existing route rendering contract.
