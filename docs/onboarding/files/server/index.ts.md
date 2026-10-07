# What This File Is For

`server/index.ts` is the realtime server entry point.

Category:
- Server entry point / WebSocket coordinator.

# Why This File Matters

This file matters because collaboration behavior depends on it.

It teaches:
- How sockets are authenticated and attached to rooms.
- How presence and scene updates are handled differently.
- How server memory and persistent room storage interact.

For a junior developer, this file is a good example of event-driven coordination code where state is partly in memory and partly on disk.

# Key Exports / Main Units

This file does not export public helpers. Its important units are module-level constructs:

- `app`, `server`, `wss`: process-level runtime objects.
- `roomMembers`: in-memory room membership map.
- `serializeParticipants`
- `broadcastParticipants`
- WebSocket `connection` handler
- HTTP `upgrade` handler

# How It Works

## 1. Start the HTTP server and attach WebSocket upgrade handling

Observed from code:
- The Express app is wrapped by a Node HTTP server.
- `WebSocketServer` is created with `noServer: true`.
- The HTTP server manually routes `/ws` upgrades into the WebSocket server.

This pattern gives one process both HTTP and WebSocket responsibilities.

## 2. Keep room presence in memory

Observed from code:
- `roomMembers` is a `Map<string, Map<WebSocket, ClientInfo>>`.

That means:
- presence is process-local
- it disappears if the server restarts
- it is not persisted to `data/db.json`

That is acceptable for presence, but would be dangerous for scene data.

## 3. Authenticate room join

Observed from code:
- On `room/join`, the code first tries JWT verification.
- If token verification throws, it tries share-token lookup.

This creates two access paths:
- edit token path
- readonly share-token path

Important subtlety:
- Readonly capability is derived during join and stored in `ClientInfo`.

## 4. Broadcast presence

Observed from code:
- Presence changes update in-memory client state.
- `broadcastParticipants` sends `room/presence` messages to room members.

This is intentionally lightweight and separate from persistence.

## 5. Persist and rebroadcast scene updates

Observed from code:
- On `scene:update`, readonly clients are ignored.
- Editable scene updates are merged/persisted via `saveRoomScene`.
- The server broadcasts the persisted merged scene as `room/scene`.

This is an important design choice:
- rebroadcast uses server-merged state, not the original untrusted client payload directly.

## 6. Clean up on disconnect

Observed from code:
- On socket close, the socket is removed from all rooms.
- Empty room maps are deleted.

That is basic but necessary housekeeping.

# How It Connects To Other Files

Inbound relationships:
- Started from source by `npm run dev:server` (`tsx watch server/index.ts`). Note: `npm start` runs `node dist-server/index.js`, a committed build that is stale. For example, `dist-server/app.js:92` still registers `app.get("*")`, but the source catch-all is now `app.get(/.*/)` (`server/app.ts:107`).

Outbound relationships:
- Uses `server/app.ts` for the HTTP app.
- Uses `server/auth.ts` for JWT validation.
- Uses `server/store.ts` for room/share lookup and room scene persistence.
- Shares socket message contracts with the frontend via `src/lib/types.ts`.

This file is the key meeting point between:
- client socket behavior
- server-side permission checks
- persistent room state

# Important Design Choices

## In-memory presence, persistent scene

Observed from code:
- Presence lives in memory.
- Scene state is persisted through `saveRoomScene`.

Why this is a good split:
- Presence is ephemeral and cheap to recompute.
- Scene state is durable product data.

## Join-time capability model

Observed from code:
- `readonly` is computed when a client joins and then stored in `ClientInfo`.

Tradeoff:
- Simple and efficient for later message handling.
- If token semantics ever change dynamically, join-time caching could become a source of staleness.

## Server-persisted rebroadcast

Observed from code:
- The broadcast scene is the result of `saveRoomScene`, not the incoming raw payload.

Why this matters:
- The server becomes the authoritative convergence point.

# Things A Junior Dev Should Notice

- The server finds a socket’s room membership by scanning `roomMembers.entries()` when handling non-join messages. That is simple, but not the most scalable lookup strategy.
- There is no explicit schema validation for socket message payloads beyond TypeScript assumptions and a few runtime checks.
- Socket authentication treats JWT failure as a possible readonly-share path, which is intentional but easy to misunderstand.
- Presence and scene events have different durability and performance needs. Do not casually merge them.

# Code Review Lens

Strong review focus:

- correctness risks:
  - can a readonly client ever trigger persistence?
  - can a socket join the wrong room with a mismatched token?
- race conditions:
  - what happens if multiple clients send scene updates at nearly the same time?
  - what if a socket closes during broadcast?
- maintainability:
  - is message handling still understandable as more message types are added?
- memory/state consistency:
  - are disconnected sockets fully removed?
- error handling:
  - what happens if persistence throws during a scene update?
- security:
  - are token and room checks strict enough in both edit and share paths?

# Common Change Scenarios

## 1. Add a new realtime event

Inspect before editing:
- `src/lib/types.ts`
- `src/lib/collab.ts`
- `src/components/SceneBoard.tsx`

## 2. Improve join authentication

Inspect before editing:
- `server/auth.ts`
- `server/app.ts`
- readonly share flow on the frontend

## 3. Change how presence is stored or broadcast

Inspect before editing:
- presence payload shape
- overlay rendering in `SceneBoard`

## 4. Add reconnect catch-up or snapshot semantics

Inspect before editing:
- join flow
- `saveRoomScene`
- startup bootstrap behavior in `App.tsx`

# Suggested Exercises

1. Trace a `scene:update` socket message all the way to disk and back to clients.
2. Explain why `roomMembers` should not be considered the source of truth for room scene data.
3. Propose one test or manual scenario for “readonly viewer tries to send scene update.”
4. Identify one place where a production-grade system would likely need stronger validation or error handling.

# Observed Facts vs Inference

## Observed from code

- The file starts the WebSocket server and manages room membership in memory.
- It distinguishes readonly and editable clients during join.
- Presence is broadcast from in-memory state.
- Scene updates are persisted before broadcast.

## Inference / likely intent

- The author is aiming for reliable-enough realtime behavior without introducing Redis, a CRDT layer, or more infrastructure.
- This file is intentionally a coordination layer, though it may eventually need extraction if the protocol grows.
