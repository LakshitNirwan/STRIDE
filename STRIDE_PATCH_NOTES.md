# STRIDE Schedule Intelligence - Stability Patch

This build keeps the requested 10-minute session window anchored to login time. Refresh/activity does not extend it.

Implemented stability fixes:
- Schedule sidebar remains open after Show on Map / class navigation.
- Schedule sidebar UI state survives refresh within the session window.
- Fixed schedule-row delete/route control overlap.
- Show on Map now restores the destination floor when available.
- VTOP import replaces the previous timetable instead of merging stale entries.
- VTOP course-name cleanup and Lab/Soft Skill/Online classification improved.
- Venue resolver maps VTOP labels such as SJT315/PRP137 to STRIDE room nodes using building + room number.
- Import Save is blocked until physical classes have verified map destinations.
- Search requests are cancelled when superseded; empty searches no longer fetch the entire node table.
- Graph requests are cancelled when the selected building changes quickly.
- Search API capped at 250 results.
- JSON request body capped at 12 MB.
- Schedule API now requires a signed 10-minute bearer session and verifies the requested user ID matches the session user.
- Login/register return a signed session token and expiry.
- Schedule table initialization is awaited before server startup.
- Backend CORS is no longer a blanket wildcard.

Intentionally not changed:
- Walking-time intelligence.
- Session expiration semantics: expiry is still exactly 10 minutes from login.
- Schedule UI state persistence behavior.
