# Codebase Map

> Snapshot note: this repo is an organized snapshot of `elirc/e11` from before its later rework. That repo changes `server/store.ts` to add a room-existence guard in `createShareRecord` and adds an `astraupskill/` course, and neither is present here. Its two onboarding refinements were adapted to this code: the `npm start` warning was carried over, and the share-guard note was rewritten to describe this snapshot's unguarded behavior. `data/db.json` was omitted from this import (see `SECURITY_FILTERED_FILES.md`).

## What Kind Of Application This Is

This repository is a small full-stack collaborative whiteboard application.

Observed from code:
- The frontend is a React + TypeScript single-page app built with Vite.
- The main editor surface is powered by `@excalidraw/excalidraw`.
- The backend is an Express app plus a WebSocket server.
- The app supports local autosave, room-based collaboration, read-only share links, and export/import flows.
- Persistence is split between browser storage on the client and a file-backed JSON store on the server.

Inference / likely intent:
- This is an MVP that optimizes for working end-to-end behavior over maximal abstraction.
- The code prefers a small number of straightforward files instead of deep service layers.

## Major Architectural Layers

### 1. Browser app / UI composition

Key files:
- `src/App.tsx`
- `src/components/SceneBoard.tsx`

Responsibility:
- Decide which mode the user is in: landing page, local board, live room, or read-only share.
- Bootstrap scene data from local storage and, when relevant, from the backend.
- Render the main editor and connect it to persistence and collaboration behaviors.

### 2. Client-side domain helpers

Key files:
- `src/lib/types.ts`
- `src/lib/scene.ts`
- `src/lib/storage.ts`
- `src/lib/api.ts`
- `src/lib/collab.ts`

Responsibility:
- Define the shared scene and collaboration contracts.
- Merge scene snapshots.
- Read/write browser storage.
- Talk to HTTP endpoints and WebSocket endpoints.

### 3. HTTP API boundary

Key file:
- `server/app.ts`

Responsibility:
- Create rooms.
- Resolve editable rooms.
- Create and resolve read-only share links.
- Accept asset uploads.

### 4. Realtime boundary

Key file:
- `server/index.ts`

Responsibility:
- Accept WebSocket connections.
- Authenticate room join attempts.
- Track ephemeral presence.
- Broadcast merged scene snapshots.

### 5. Persistence boundary

Key file:
- `server/store.ts`

Responsibility:
- Store rooms and share-link metadata in `data/db.json`.
- Merge and persist room scenes.
- Write uploaded asset buffers to disk.

### 6. Tooling / runtime packaging

Key files:
- `package.json`
- `vite.config.ts`
- `src/main.tsx`

Responsibility:
- Start the frontend and backend in development.
- Build the frontend as a PWA.
- Proxy browser requests to the local API and WebSocket server.

## Major Runtime Boundaries

This repo has a few boundaries that matter more than the directory count might suggest:

- Browser UI boundary: React state, Excalidraw editor state, IndexedDB/local storage.
- HTTP boundary: room creation, room fetch, share-link creation, share resolution, asset upload.
- WebSocket boundary: join, scene updates, presence updates.
- Persistence boundary: browser storage for local-first work, server JSON file for shared rooms.
- Third-party editor boundary: Excalidraw owns many editing behaviors and undo/redo internals.

For a junior developer, the most important habit is to notice when code crosses one of these boundaries. Bugs often appear not inside one function, but at the handoff between systems.

## Most Important Directories

### `src/`

Observed from code:
- Contains the browser application.
- `App.tsx` is the main composition/root flow file.
- `components/SceneBoard.tsx` is the main editor integration point.
- `lib/` contains most of the app-specific logic.

Why it matters:
- This is where user actions become storage writes, exports, API calls, and socket messages.

### `src/lib/`

Observed from code:
- Contains contracts, scene merge logic, storage helpers, geometry helpers, and transport wrappers.

Why it matters:
- This directory is small, but it carries most of the application-specific reasoning.
- In a repo that wraps a strong third-party component, helper modules often hold the most important “house rules.”

### `server/`

Observed from code:
- Contains the Express app, auth helper, persistence helper, and WebSocket server.

Why it matters:
- This is where permissions, share semantics, and collaboration coordination live.

### `data/`

Observed from code:
- Stores `db.json` and assets.
- This directory is not committed in this snapshot. `ensureStorage()` (`server/store.ts:29-39`) creates `data/`, `data/assets/` and an empty `{ rooms: {}, shares: {} }` `db.json` on first access, relative to `process.cwd()`. That means starting the server from a different directory silently creates a second, empty database.

Why it matters:
- This is effectively the server-side database for the MVP.
- It is simple, but it is still a persistence boundary and should be treated with the same care as a “real” database layer.

### `dist/` and `dist-server/`

Observed from code:
- Build outputs for frontend and backend.
- `dist/` is gitignored and absent. `dist-server/` **is** committed, in two layouts: a flat `dist-server/*.js` and a nested `dist-server/server/*.js`, where the nested copy matches the current `tsconfig.server.json` (`rootDir: "."`). `npm start` runs the flat `dist-server/index.js`, and that copy is behind the source (see `files/server/index.ts.md`). Use `npm run dev:server` when reading behavior.

Why a junior dev should care:
- Do not treat these as source-of-truth code.
- If something looks confusingly duplicated, prefer the TypeScript source in `src/` and `server/`.

### `src/lib/*.js`

Observed from code:
- There are JavaScript files alongside TypeScript files in `src/lib/`.

Inference / likely intent:
- These appear to be generated artifacts from a previous server build path or temporary output, not hand-maintained source.

Why a junior dev should be careful:
- If you edit the `.js` files instead of the `.ts` files, your changes may be lost or ignored.

## How Data Flows Through The App

## 1. Local board flow

1. User lands on `/`.
2. `src/App.tsx` creates a local board and stores an empty scene snapshot in browser storage.
3. `App.tsx` routes to `/board/local`.
4. `App.tsx` bootstraps scene data from IndexedDB-like browser storage via `src/lib/storage.ts`.
5. `SceneBoard.tsx` renders Excalidraw with that initial scene.
6. User edits trigger `onChange`.
7. `SceneBoard.tsx` converts editor state into the app’s `SceneSnapshot`.
8. The snapshot is throttled and persisted locally.

## 2. Live room flow

1. User clicks “New live room.”
2. `src/lib/api.ts` calls `POST /api/rooms`.
3. `server/app.ts` creates a room via `server/store.ts`, signs an edit token, and returns both.
4. The browser routes to `/room/:id?t=...`.
5. `App.tsx` fetches the room snapshot over HTTP and also loads any local autosave for that room key.
6. `src/lib/scene.ts` merges local and remote snapshots.
7. `SceneBoard.tsx` opens a WebSocket using `src/lib/collab.ts`.
8. `server/index.ts` authenticates the join and returns the latest scene plus presence list.
9. Local edits are sent as scene snapshots over WebSocket.
10. `server/store.ts` persists merged room state and the server broadcasts the resulting scene to room members.

## 3. Read-only share flow

1. An editor user calls `POST /api/share-links`.
2. The server creates a share token tied to a room.
3. A viewer opens `/share/:token`.
4. `App.tsx` fetches the share scene using `GET /api/share/:token`.
5. `SceneBoard.tsx` runs in `viewModeEnabled`.
6. The share link can read room state but should not mutate it.

## Key Concepts And Invariants

### Scene snapshot vs UI/transient state

Observed from code:
- `SceneSnapshot` stores elements, partial app state, files, library items, timestamps, and a name.
- Presence is handled separately from scene snapshots.

Why this matters:
- Shared state should be stable and replayable.
- Transient cursor/presence data should not pollute durable scene persistence.

### Merge by element version, not blind overwrite

Observed from code:
- `src/lib/scene.ts` compares `version`, then `updated`, then `versionNonce`.

Why this matters:
- Collaboration code becomes much less reliable if you overwrite whole scenes without element-aware merge rules.

### Edit token vs read-only share token

Observed from code:
- JWT payloads carry `roomId` and `scope`.
- Share URLs are created separately and returned as read-only room access.

Why this matters:
- The codebase uses different concepts for “can see” and “can edit.”
- Strong reviewers should treat any blur between those as a security bug.

### Presence is ephemeral

Observed from code:
- Presence is stored in memory inside the WebSocket server.
- Presence is broadcast separately from room scene writes.

Why this matters:
- Presence should not slow down persistence.
- Presence disappearing on reconnect is acceptable; scene loss is not.

### Local-first fallback

Observed from code:
- `App.tsx` falls back to local autosave if remote fetch fails.

Why this matters:
- The app chooses availability over strict server authority during bootstrap.
- That improves usability, but it raises merge and consistency questions.

## Where A Junior Dev Should Be Careful

- Do not confuse source files with generated files. Prefer `.ts` and `.tsx` over generated `.js`, `dist/`, and `dist-server/`.
- Be careful when touching scene merge logic. A “small cleanup” there can silently corrupt collaboration behavior.
- Treat readonly/edit permissions as architectural boundaries, not UI choices.
- Watch for race conditions between local autosave, remote fetch, and socket-delivered updates.
- Excalidraw owns a lot of editor behavior. When changing editor integration code, verify what is app logic versus library behavior.
- The backend currently trusts some input shapes more than a hardened production system would. Avoid adding new endpoints without thinking about validation and payload limits.

## Big Picture Risks / Complexity Hotspots

- Realtime merge behavior: the app currently synchronizes whole scene snapshots, not fine-grained CRDT operations.
- Persistence simplicity: file-backed JSON storage is easy to understand, but concurrency and scale characteristics are limited.
- Partial app-state persistence: saving only selected app-state fields is useful, but easy to get subtly wrong.
- Presence vs scene coordination: these are correctly separated conceptually, but bugs can appear if a change mixes durable and ephemeral concerns.
- Asset support is incomplete: upload exists, but asset fetch/streaming is not fully implemented yet.
- Security maturity is MVP-level: token-based permission boundaries exist, but deeper validation, encryption, and abuse resistance are limited.
