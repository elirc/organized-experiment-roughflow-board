# Reading Order

This repo is small, but it mixes UI composition, realtime behavior, persistence, and third-party editor integration. A good reading order should reduce cognitive load instead of maximizing speed.

## Recommended Reading Path

## Stage 1: Start With The Shape Of The System

Read:
- `package.json`
- `vite.config.ts`
- `docs/onboarding/00-codebase-map.md`

Why this stage comes first:
- Before reading logic, you should know what processes exist and how they are started.
- This tells you there are really two applications here: a browser app and a Node server.

What to learn:
- Which commands run the app.
- Which runtime boundaries exist.
- Which parts are first-party code vs third-party tooling.

Checkpoint:
- After this stage, you should understand that the app is a Vite frontend talking to an Express/WebSocket backend, with PWA packaging and local-first behavior.

## Stage 2: Learn The Core Contracts Before The Control Flow

Read:
- `src/lib/types.ts`
- `src/lib/scene.ts`
- `docs/onboarding/files/src/lib/types.ts.md`
- `docs/onboarding/files/src/lib/scene.ts.md`

Why this stage comes before UI and server entry points:
- If you do not understand the scene and collaboration contracts, the rest of the repo feels like arbitrary plumbing.
- Pure-ish logic is easier to learn than component orchestration.

What to learn:
- What a `SceneSnapshot` is.
- How presence differs from durable scene state.
- How scene merge works and what fields are considered authoritative.

Checkpoint:
- After this stage, you should understand the application’s main shared data model and the merge strategy used when multiple sources of truth exist.

## Stage 3: Read The Browser Root Composition

Read:
- `src/App.tsx`
- `docs/onboarding/files/src/App.tsx.md`

Why this stage comes here:
- `App.tsx` becomes much easier once you already know what a scene snapshot and route mode look like.

What to learn:
- How the app decides between local, room, and share modes.
- How bootstrap combines local autosave with remote room/share fetches.
- Where local persistence starts.

Checkpoint:
- After this stage, you should understand how the app enters each user flow and how initial scene state is assembled.

## Stage 4: Read The Editor Integration File Slowly

Read:
- `src/components/SceneBoard.tsx`
- `docs/onboarding/files/src/components/SceneBoard.tsx.md`

Why this stage comes after `App.tsx`:
- This is the densest client file.
- It is easier to reason about once you know who creates it and what props it receives.

What to learn:
- How Excalidraw is wrapped instead of rewritten.
- How local changes become persisted snapshots.
- How presence, imports/exports, and readonly mode are layered onto the editor.

Checkpoint:
- After this stage, you should understand the main client-side action loop: user edit -> snapshot -> autosave -> optional socket broadcast.

## Stage 5: Read The HTTP Boundary

Read:
- `server/app.ts`
- `server/store.ts`
- `docs/onboarding/files/server/app.ts.md`
- `docs/onboarding/files/server/store.ts.md`

Why this stage comes before WebSocket code:
- HTTP routes define the durable room/share lifecycle.
- The socket layer makes more sense once you understand how rooms and tokens are created and stored.

What to learn:
- Which API endpoints exist and what permissions they enforce.
- How room and share metadata is stored.
- How persistence is intentionally simple in this MVP.

Checkpoint:
- After this stage, you should understand how a room is created, how a share link is resolved, and where persistent server truth lives.

## Stage 6: Read The Realtime Coordination Layer

Read:
- `server/index.ts`
- `docs/onboarding/files/server/index.ts.md`

Why this stage comes last:
- It depends on almost every earlier concept: tokens, rooms, snapshots, presence, persistence, and merge behavior.

What to learn:
- How socket joins are authenticated.
- How presence differs from scene updates.
- How the server rebroadcasts room state.

Checkpoint:
- After this stage, you should understand the full multiplayer loop and where race conditions are most likely to appear.

## Suggested Tracing Exercises

## Exercise 1: Trace “Create Live Room”

Start at:
- `src/App.tsx`

Trace through:
- `src/lib/api.ts`
- `server/app.ts`
- `server/store.ts`
- back to `src/App.tsx`
- then into `src/components/SceneBoard.tsx`

Goal:
- Understand how a user action creates both a persistent room and an editable browser route.

## Exercise 2: Trace “One Drawing Change In A Room”

Start at:
- `src/components/SceneBoard.tsx` `handleChange`

Trace through:
- local `SceneSnapshot` construction
- throttled persistence
- WebSocket send via `src/lib/collab.ts`
- `server/index.ts`
- `server/store.ts`
- rebroadcast to room members
- `applySceneToEditor`

Goal:
- See the difference between local optimistic state and server-persisted shared state.

## Exercise 3: Trace “Read-Only Share Link”

Start at:
- `src/components/SceneBoard.tsx` `onCreateReadonlyShare`

Trace through:
- `src/lib/api.ts`
- `server/app.ts`
- route handling in `src/App.tsx`
- readonly mode in `SceneBoard.tsx`

Goal:
- Understand how permissions flow across the stack instead of only through UI flags.

## Exercise 4: Trace “Bootstrap After Refresh”

Start at:
- `src/App.tsx` bootstrap effect

Trace:
- local library read
- local scene read
- optional remote fetch
- merge
- initial Excalidraw data

Goal:
- Learn where startup consistency decisions live.

## How To Read This Repo Productively

- Start by identifying boundaries, not syntax.
- When a file looks busy, ask which parts are app logic and which parts are library integration.
- When a helper looks small, ask whether it encodes an important invariant anyway.
- If a code path touches persistence or permissions, slow down.
- Prefer tracing one real feature end-to-end over reading every file once.

## A Practical Study Rhythm

For each stage:
1. Read the file once quickly and write down its job in one sentence.
2. Read it again and list inbound and outbound dependencies.
3. Pick one realistic bug the file could cause.
4. Check the matching onboarding explainer and compare your understanding.

That habit builds judgment, not just familiarity.
