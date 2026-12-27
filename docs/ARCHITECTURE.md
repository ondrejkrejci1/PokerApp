# Architecture and data flow

## Runtime boundaries

The WPF window is the source of truth for clock and table state. A dispatcher timer triggers updates; elapsed time comes from a Stopwatch, not accumulated tick counts. UI controls, saves, and incoming web exchanges run on the WPF dispatcher.

The browser companion is an embedded single-page HTML document. TableHost starts a TCP listener on an OS-selected port, normally bound to loopback. The optional LAN listener is explicitly enabled and selects a private IPv4 address. A background accept thread dispatches requests to the thread pool; state exchanges are marshalled back onto the dispatcher.

## Browser exchange

The randomly generated URL fragment provides a per-host key. The page reads it and passes it in an X-Key header for the API endpoint. GET /api returns the current snapshot and revision; POST /api takes a revision plus a serialized snapshot or undo request. The server rejects stale revisions, checks structural constraints and chip conservation, persists the accepted snapshot, then generates a fresh revision. UI controls are temporarily disabled during a write. Polling is paused while modal edits or a write are in progress.

The protocol is intentionally limited to this local companion and is not a public API.

## Persistence

The per-user local application-data directory contains separate game and stack files for compatibility. Ledger snapshots are stored in JSON; replacement uses temporary files, with a backup for the ledger. An unreadable table snapshot locks editing so invalid data is not silently discarded. Undo snapshots are held in memory only, limited to 50. Back up files while the app is closed before migration.

## Known technical debt

The UI, state management and infrastructure are coupled in two partial classes. Future work could introduce model/view-model separation and a typed persistence boundary. The custom HTTP parser is deliberately minimal and unsuitable for public network exposure. The server verifies structural limits and chip conservation but does not independently replay or validate every client-side operation. There is no multi-instance locking or transport encryption. Current Windows build and integration behavior are not verified in the Linux preparation environment.
