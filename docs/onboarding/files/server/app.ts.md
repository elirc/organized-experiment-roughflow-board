# What This File Is For

`server/app.ts` defines the HTTP API layer.

Category:
- API route/controller file.

# Why This File Matters

This file matters because it is the main server-side trust boundary for request/response flows.

It teaches:
- How room and share-link lifecycle is exposed over HTTP.
- Where permission checks happen for editable routes.
- How thin route handlers delegate to persistence helpers.

For a junior developer, this file is a good study in “controllers should coordinate, not own all business logic.”

# Key Exports / Main Units

## `createApp`

Builds and returns the Express application.

Important route handlers inside it:
- `POST /api/rooms`
- `GET /api/rooms/:id`
- `POST /api/share-links`
- `GET /api/share/:token`
- `POST /api/assets`
- `GET /api/assets/:id`
- frontend fallback route

# How It Works

## 1. Create room

Observed from code:
- `POST /api/rooms` creates a room record.
- It signs an edit token and returns room metadata plus the initial scene.

This is the start of the editable collaboration lifecycle.

## 2. Fetch editable room

Observed from code:
- `GET /api/rooms/:id` verifies the provided token.
- It ensures the token belongs to the requested room and has `edit` scope.

This route is a good example of path parameter + token consistency checking.

## 3. Create readonly share link

Observed from code:
- `POST /api/share-links` verifies the supplied edit token before creating a share token.

Important review instinct:
- Share creation is permission-sensitive because it expands access.

## 4. Resolve readonly share

Observed from code:
- `GET /api/share/:token` loads share metadata, then loads the room, then responds with `readonly: true`.

This route makes share-mode bootstrap possible on the frontend.

## 5. Asset upload

Observed from code:
- `multer` is configured with a file-size limit.
- Upload writes the asset buffer to disk via `server/store.ts`.

Observed gap:
- Asset retrieval is not fully implemented; `GET /api/assets/:id` currently returns `501`.

## 6. Serve the built frontend

Observed from code:
- Static assets are served from `dist`.
- A fallback route sends `index.html`.

This is how the backend can also serve the built SPA in production mode.

# How It Connects To Other Files

Inbound relationships:
- `server/index.ts` creates the HTTP server from this app.
- Tests call `createApp` directly in `server/app.test.ts`.

Outbound relationships:
- Uses `server/auth.ts` for token verification.
- Uses `server/store.ts` for room/share persistence and asset writes.

Architectural role:
- This file is the synchronous request/response boundary between browser and server persistence logic.

# Important Design Choices

## Thin routes, delegated persistence

Observed from code:
- Route handlers mostly verify, fetch, and respond.
- Storage details live in `server/store.ts`.

Why that is good:
- It keeps transport concerns and persistence concerns from collapsing into one file.

## Room-scoped edit token checks

Observed from code:
- The room fetch route checks both `scope` and `roomId`.

Why that matters:
- “Valid token” is not enough. It must also authorize this specific resource.

## Share route returns `readonly: true`

Observed from code:
- Read-only status is made explicit in the response contract.

Why that matters:
- Frontend mode should be driven by contract, not guesswork.

# Things A Junior Dev Should Notice

- A TypeScript type does not validate request body contents. The route still needs runtime checks.
- `POST /api/share-links` trusts `request.body.roomId` enough to compare it to the token payload, but there is still little general input validation elsewhere.
- The asset upload path has a size limit, which is good, but the broader asset lifecycle is incomplete.
- The frontend fallback route is production-serving logic, not API logic. It belongs here, but it is conceptually different from the `/api/*` handlers.

# Code Review Lens

Focus on:

- correctness risks:
  - Are token scope and room ownership checked everywhere they should be?
- security:
  - Can a readonly caller ever reach an edit path?
  - Are request bodies and files validated enough?
- edge cases:
  - missing room
  - missing share record
  - invalid token
- maintainability:
  - Is the route staying thin or accumulating business logic?
- error handling:
  - Are internal errors distinguishable from not-found or forbidden conditions?
- testability:
  - Is there a direct route-level test for the permission rule being changed?

# Common Change Scenarios

## 1. Add a new room-related API endpoint

Inspect before editing:
- `server/store.ts`
- `src/lib/api.ts`
- frontend bootstrap or action flows

## 2. Tighten permission checks

Inspect before editing:
- `server/auth.ts`
- `server/index.ts`
- any frontend assumptions about readonly/edit behavior

## 3. Implement asset retrieval

Inspect before editing:
- asset upload path here
- `server/store.ts`
- frontend file usage expectations in `SceneBoard`

## 4. Add stronger request validation

Inspect before editing:
- all current route bodies and query parsing
- shared response contract types

# Suggested Exercises

1. Trace how a share link is created starting from the frontend button.
2. Find every place where room ownership is checked and compare how strict the checks are.
3. Propose one negative test for `/api/rooms/:id` and one for `/api/share-links`.
4. Explain why `createApp` is easier to test than a module that immediately starts listening on a port.

# Observed Facts vs Inference

## Observed from code

- The file defines room, share-link, and asset HTTP routes.
- Edit routes verify JWT-based room scope.
- Share resolution returns a readonly marker.
- Asset retrieval is intentionally unfinished.

## Inference / likely intent

- The backend is designed as a minimal MVP API that supports the browser app rather than a general-purpose platform.
- The author is trying to keep route handlers small and move persistence details out of them.
