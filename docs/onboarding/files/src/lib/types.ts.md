# What This File Is For

`src/lib/types.ts` defines the shared application contracts that tie the browser and server together.

Category:
- Shared types / contract file.

# Why This File Matters

This file matters because many architectural decisions are visible here in compressed form.

It teaches:
- What the app considers durable scene state.
- What it considers presence/transient state.
- What shapes move over HTTP and WebSocket boundaries.

In small codebases, a type file is often the fastest way to understand the mental model.

# Key Exports / Main Units

## `LibraryItems`

Aliases Excalidraw library item types for app use.

## `SceneSnapshot`

The core durable scene contract.

Fields:
- `elements`
- `appState`
- `files`
- `libraryItems`
- `updatedAt`
- `name`

## Presence-related types

- `PresenceUser`
- `PresenceState`
- `PresenceParticipant`

These represent ephemeral collaborator information, not the durable scene itself.

## Transport response types

- `RoomBootstrapResponse`
- `ShareResponse`

These define what the frontend expects from server endpoints.

## Routing and realtime unions

- `BoardRoute`
- `CollaborationMessage`

These are especially important because they encode application modes and socket protocol shape.

# How It Works

This file does not contain runtime logic, but it still shapes runtime behavior.

## Durable model

Observed from code:
- `SceneSnapshot` includes elements, partial editor app state, files, library items, and metadata.

This tells you what the app considers worth saving and merging.

## Ephemeral model

Observed from code:
- Presence uses a different set of types.

This is a strong signal that presence should not be treated like scene persistence.

## Transport model

Observed from code:
- `CollaborationMessage` is a discriminated union with join, scene, and presence messages.

That means:
- the socket protocol is explicit
- message handling should branch by `type`
- adding a new message kind requires coordinated changes across client and server

# How It Connects To Other Files

Inbound relationships:
- Used by both frontend and backend files.

Most notable users:
- `src/App.tsx`
- `src/components/SceneBoard.tsx`
- `src/lib/scene.ts`
- `server/index.ts`
- `server/store.ts`

Why that matters:
- This file is one of the few true cross-boundary contracts in the repo.

# Important Design Choices

## Reuse Excalidraw types where possible

Observed from code:
- The app imports Excalidraw’s own element/app-state/file types.

Likely reason:
- Reduce translation layers and stay aligned with the editor library.

Tradeoff:
- Less duplication.
- Stronger coupling to Excalidraw’s type surface.

## Partial app state instead of full app state in snapshots

Observed from code:
- `SceneSnapshot.appState` is `Partial<AppState>`.

Likely reason:
- Only some editor state is worth persisting or merging.

Tradeoff:
- More flexible and lightweight.
- Requires discipline so readers know which fields are actually relied on.

## Explicit collaboration message union

Observed from code:
- Socket messages are modeled as a union rather than generic `{ type: string; payload: any }`.

This is a good design choice. It improves clarity and reduces accidental protocol drift.

# Things A Junior Dev Should Notice

- Types are not runtime validation. Incoming JSON can still violate them.
- `SceneSnapshot` includes both domain data and some editor configuration data. That boundary is useful but easy to muddy.
- `readonly?: boolean` in bootstrap responses is optional, so consumers should not assume it is always present.
- If you add a field to `SceneSnapshot`, you probably need to touch merge logic, persistence logic, and maybe exports/tests.

# Code Review Lens

Reviewers should ask:

- Does this type represent a real cross-boundary contract?
- If a field is added or renamed, were all producers and consumers updated?
- Is the distinction between durable and ephemeral state still clear?
- Does the type shape encourage good architecture or hide ambiguity?

Common correctness risks:
- Shared unions drifting from actual runtime messages.
- New fields added to types without persistence/merge support.
- Type-level certainty masking missing runtime validation.

# Common Change Scenarios

## 1. Add a new scene field

Inspect before editing:
- `src/lib/scene.ts`
- `src/components/SceneBoard.tsx`
- `server/store.ts`
- tests

## 2. Add a new collaboration message

Inspect before editing:
- `src/components/SceneBoard.tsx`
- `src/lib/collab.ts`
- `server/index.ts`

## 3. Add a new route mode

Inspect before editing:
- `src/App.tsx`
- `src/lib/constants.ts`

# Suggested Exercises

1. For each `CollaborationMessage` variant, find where it is produced and where it is consumed.
2. Explain why `PresenceState` should not simply be folded into `SceneSnapshot`.
3. Pick one field in `SceneSnapshot` and trace where it is saved, merged, and rendered.
4. Propose one runtime validation that TypeScript alone does not currently guarantee.

# Observed Facts vs Inference

## Observed from code

- The app uses a shared `SceneSnapshot` type across client and server.
- Presence and durable scene state are modeled separately.
- Realtime messages are expressed as a union keyed by `type`.

## Inference / likely intent

- The author is using types as a lightweight architecture document.
- The data model is designed to support local persistence and shared room sync without a large backend schema layer.
