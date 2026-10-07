# What This File Is For

`server/store.ts` is the backend persistence helper for the MVP.

Category:
- Persistence adapter / storage helper.

# Why This File Matters

This file matters because it is where server-side durability actually happens.

It teaches:
- How the app stores rooms and share metadata without a database.
- How collaboration writes are merged before being saved.
- How simple persistence decisions still create architectural constraints.

A junior developer should study this file because “temporary” storage layers often become long-lived, and bugs here affect user trust directly.

# Key Exports / Main Units

## `createRoomRecord`

Creates a new room with an empty scene and timestamps.

## `getRoomRecord`

Loads one room by ID.

## `saveRoomScene`

Loads a room, merges the incoming scene, updates timestamps, and writes it back.

This is the most important persistence operation.

## `createShareRecord`

Creates a readonly-share record for a room. In this snapshot it does **not** check that the room exists (`store.ts:87-97` goes straight from `readDb()` to writing `db.shares[token]`). The only gate is in the caller: `POST /api/share-links` requires an edit-scoped token whose `roomId` matches the body (`app.ts:49-54`). A share pointing at a missing room is only caught later, when `GET /api/share/:token` returns `404 Room missing` (`app.ts:70-74`).

## `getShareRecord`

Loads share metadata by token.

## `saveAssetBuffer`

Writes an uploaded asset file to disk.

Important internal helpers:
- `ensureStorage`
- `readDb`
- `writeDb`

# How It Works

## 1. Ensure storage paths exist

Observed from code:
- The helper creates `data/`, `data/assets/`, and initializes `data/db.json` if missing.

This means the store is self-initializing.

## 2. Read and write the full database file

Observed from code:
- `readDb` reads and parses the entire JSON file.
- `writeDb` writes the entire JSON file back.

That is simple and easy to understand, but it is not optimized for concurrency or scale.

## 3. Persist room lifecycle

Observed from code:
- New rooms get an empty scene and timestamps.
- Room scenes are updated through `saveRoomScene`, which calls `mergeScenes`.

This is important:
- persistence is not a blind overwrite
- store-level writes rely on shared merge semantics

## 4. Persist share metadata

Observed from code:
- Share records map share token -> room id + created time.

This is enough for readonly share resolution.

## 5. Persist assets

Observed from code:
- Asset uploads are written to files named with a generated ID prefix and original name suffix.

Observed gap:
- The returned metadata is not yet integrated into a complete retrieval flow.

# How It Connects To Other Files

Inbound relationships:
- Used by `server/app.ts` for room/share HTTP flows and assets.
- Used by `server/index.ts` for scene persistence during collaboration.

Outbound relationships:
- Uses `src/lib/scene.ts` for merge logic.
- Uses `src/lib/types.ts` for the `SceneSnapshot` contract.

Architectural meaning:
- This file is the durable server-side source of truth for shared room state in the current MVP.

# Important Design Choices

## File-backed JSON instead of a database

Observed from code:
- The persistence store is a single JSON file plus asset files.

Likely reason:
- Keep the MVP extremely easy to run locally.

Tradeoff:
- Great for onboarding and local development.
- Weak for concurrent writes, multi-process deployments, and large data volumes.

## Shared merge logic between client and server

Observed from code:
- `saveRoomScene` calls `mergeScenes` from the shared logic module.

Why that is powerful:
- It keeps collaboration semantics consistent across boundaries.

Tradeoff:
- Shared logic between frontend and backend can be elegant, but it also means a bad merge change affects both sides at once.

## Self-healing startup initialization

Observed from code:
- Missing storage files/directories are created automatically.

Likely reason:
- Reduce setup friction.

Tradeoff:
- Convenient, but it can hide accidental path/environment issues until later.

# Things A Junior Dev Should Notice

- This storage layer reads and writes the whole database file. That is fine here, but it changes how you should think about concurrency.
- `saveRoomScene` throws if the room does not exist. Callers need to decide how to surface that.
- Asset persistence exists, but asset lifecycle completeness does not. Do not assume “save file” means “feature done.”
- Persistence helpers should stay boring. If this file starts owning business rules unrelated to storage, that is usually a smell.

# Code Review Lens

Reviewers should focus on:

- correctness risks:
  - can room scenes be lost on concurrent writes?
  - are timestamps updated consistently?
- durability:
  - what happens if write fails after in-memory mutation but before file write completes?
- maintainability:
  - is storage logic staying distinct from HTTP/socket logic?
- state consistency:
  - does saved scene always go through merge semantics?
- edge cases:
  - missing DB file
  - corrupt JSON
  - asset name/path oddities
- testability:
  - can this logic be tested without the whole server process?

# Common Change Scenarios

## 1. Replace JSON-file storage with a database

Inspect before editing:
- all exports in this file
- callers in `server/app.ts` and `server/index.ts`
- timestamp and merge semantics

## 2. Add more room metadata

Inspect before editing:
- `DatabaseShape`
- room creation and fetch paths
- frontend response expectations

## 3. Add asset metadata lookup or retrieval

Inspect before editing:
- `saveAssetBuffer`
- asset API routes in `server/app.ts`
- any frontend assumptions about file usage

## 4. Harden corruption handling

Inspect before editing:
- `readDb`
- route/socket callers that assume parsed data exists

# Suggested Exercises

1. Explain why `saveRoomScene` calls `mergeScenes` instead of just assigning `nextScene`.
2. Identify one concurrency limitation of the current read-whole-file / write-whole-file design.
3. Propose one safe next step to make this store more production-ready without a full rewrite.
4. Find one edge case involving `db.json` corruption and describe how the app would behave today.

# Observed Facts vs Inference

## Observed from code

- Rooms and shares are stored in `data/db.json`.
- Assets are written to `data/assets/`.
- Room scene updates are merged before being persisted.
- Missing storage paths are created automatically.

## Inference / likely intent

- The store is intentionally optimized for simplicity and local development.
- The author expects the persistence layer to evolve later, but wanted stable behavior quickly.
