# What This File Is For

`src/components/SceneBoard.tsx` is the application’s editor integration layer.

In plain language:
- It wraps Excalidraw.
- It translates editor activity into the app’s scene snapshot model.
- It handles imports, exports, local persistence triggers, room sync, presence sync, and readonly mode.

Category:
- UI integration component / state-and-side-effect coordinator.

# Why This File Matters

This is probably the single most important client-side file to study.

It teaches:
- How to integrate a powerful third-party editor without losing control of app behavior.
- How optimistic local updates interact with shared room state.
- How to keep durable scene updates separate from ephemeral presence updates.
- How to layer product concerns on top of a generic editor.

If a junior developer wants to understand “what really happens when I draw something,” this file is the answer.

# Key Exports / Main Units

## `SceneBoard`

The only export. A React component that receives:
- route/mode information
- initial scene data
- participant identity
- persistence callbacks
- optional room/share configuration

Important internal units:
- `latestSceneRef`: current app-level scene snapshot.
- `applySceneToEditor`: pushes a scene snapshot back into Excalidraw.
- `persistScene`: throttled local persistence.
- `roomSocket`: optional WebSocket connection for room mode.
- `publishScene`: throttled scene broadcast.
- `sendPresence`: throttled presence broadcast.
- `handleChange`: main editor change handler.
- import/export handlers.

# How It Works

## 1. Maintain an app-owned scene snapshot

Observed from code:
- The component stores the latest known snapshot in a ref, not only in React state.

Why that matters:
- Realtime editors often need a current mutable snapshot for callbacks, throttles, and socket handlers without causing rerenders on every edit.

## 2. Convert editor changes into app snapshots

Observed from code:
- `handleChange` receives Excalidraw elements, app state, and files.
- It builds a `SceneSnapshot`.
- It persists locally.
- It sends presence.
- It optionally publishes the scene over WebSocket.

This is the main local edit loop.

## 3. Keep presence separate from scene state

Observed from code:
- Pointer state is stored in `pointerRef`.
- `sendPresence` sends pointer and selected element ids.
- Presence is not written into the durable scene snapshot.

This separation is one of the healthiest design choices in the repo.

## 4. Receive room updates and apply them carefully

Observed from code:
- Room join and room scene messages are merged into `latestSceneRef.current`.
- `suppressBroadcastRef` is used while applying remote state to avoid rebroadcast loops.

This is a classic realtime integration problem:
- local onChange fires
- remote state is applied
- applying remote state can itself trigger change handlers

The suppression flag is a pragmatic solution.

## 5. Layer product features around the editor

Observed from code:
- Import from `.excalidraw` / library files.
- Export to JSON, PNG, SVG, clipboard.
- Read-only share-link creation.
- Presence overlays drawn outside Excalidraw.

This file is therefore not “just a component.” It is the product shell around the editor engine.

# How It Connects To Other Files

Inbound relationships:
- Rendered by `src/App.tsx`.

Outbound relationships:
- Uses `src/lib/api.ts` for read-only share creation.
- Uses `src/lib/browser.ts` for throttling and download helpers.
- Uses `src/lib/collab.ts` to create the room WebSocket connection.
- Uses `src/lib/geometry.ts` to draw presence overlays in viewport coordinates.
- Uses `src/lib/scene.ts` to merge incoming and local scene snapshots.
- Uses shared contracts from `src/lib/types.ts`.

External boundary:
- Depends heavily on Excalidraw’s imperative API and event callbacks.

Most important contract:
- `SceneBoard` must faithfully translate between Excalidraw’s data model and the app’s snapshot/collaboration model.

# Important Design Choices

## Snapshot-level sync instead of operation-level sync

Observed from code:
- WebSocket messages send whole `SceneSnapshot` values, not fine-grained operations.

Likely reason:
- Faster MVP implementation and easier reasoning.

Tradeoff:
- Simpler integration, but less precise convergence behavior than a true CRDT or op-log system.

## Ref-heavy coordination

Observed from code:
- `latestSceneRef`, `pointerRef`, and `suppressBroadcastRef` are central.

Likely reason:
- High-frequency editor changes would be awkward and expensive to coordinate through React state alone.

Tradeoff:
- Better performance and simpler callback freshness.
- More room for subtle bugs because refs bypass React’s declarative guardrails.

## Presence overlay rendered outside the editor

Observed from code:
- The component computes viewport positions and renders selection boxes / pointers in a sibling overlay.

Likely reason:
- Keep app-specific presence visualization separate from the editor’s core rendering.

Tradeoff:
- Flexible customization.
- Requires careful coordinate conversion.

## Manual throttling for persistence and networking

Observed from code:
- Local persistence, presence updates, and scene broadcasts use different throttle windows.

Likely reason:
- Different workloads have different latency and load needs.

Tradeoff:
- Better responsiveness/load balance.
- More ways to introduce stale or dropped behavior accidentally.

# Things A Junior Dev Should Notice

- `applySceneToEditor` adds files before updating scene elements. That is a clue that assets and elements are coupled.
- The suppression flag is there to prevent echo loops. Removing it casually would be risky.
- `readonly` is a behavior flag with product meaning, not just a UI prop.
- Presence and scene updates are two different channels because they have different correctness needs.
- `latestSceneRef` is the source most callbacks rely on, not `appState`.
- Export/import code can look secondary, but it often exposes hidden assumptions about the data model.

# Code Review Lens

Focus on:

- correctness risks:
  - Can remote updates trigger accidental rebroadcast?
  - Does readonly mode truly block mutations?
  - Are imported scenes merged correctly?
- edge cases:
  - reconnect after local edits
  - remote scene arrives during a burst of local edits
  - presence data for elements that no longer exist
- maintainability:
  - Is more logic being piled into one file without clearer seams?
- race conditions:
  - throttled publishes vs incoming remote merges
  - queued socket messages during reconnect
- state consistency:
  - does `latestSceneRef` stay aligned with what the editor shows?
- error handling:
  - what happens on import failure, share-link failure, or socket failure?
- testability:
  - which behaviors could be extracted into helpers for easier testing?

# Common Change Scenarios

## 1. Add a new collaboration message type

Inspect before editing:
- `src/lib/types.ts`
- `src/lib/collab.ts`
- `server/index.ts`

Why:
- Realtime changes require client/server contract updates together.

## 2. Change what gets persisted from Excalidraw app state

Inspect before editing:
- `src/lib/browser.ts`
- `src/lib/scene.ts`
- bootstrap behavior in `src/App.tsx`

Why:
- A small field change can affect export, restore, and collaboration semantics.

## 3. Add a new export or import format

Inspect before editing:
- current import/export handlers here
- app snapshot shape in `src/lib/types.ts`

Why:
- Format work is really contract work.

## 4. Improve presence rendering

Inspect before editing:
- `src/lib/geometry.ts`
- `sendPresence`
- server presence broadcast logic

Why:
- Presence UI bugs are often coordinate bugs, not styling bugs.

## 5. Tighten readonly behavior

Inspect before editing:
- `publishScene`
- share bootstrap in `src/App.tsx`
- join logic in `server/index.ts`

Why:
- Permission safety requires both client and server enforcement.

# Suggested Exercises

1. Trace one freehand stroke from Excalidraw `onChange` to server persistence.
2. Explain why `suppressBroadcastRef` exists and name one bug it prevents.
3. Propose a test idea for “remote update arrives while the user is drawing.”
4. Find one behavior in this file that belongs to product logic and one that belongs to editor integration logic.

# Observed Facts vs Inference

## Observed from code

- This component owns imports, exports, local persistence triggers, and room sync.
- Scene changes are throttled before persistence and network send.
- Presence is sent separately from scene data.
- Read-only share creation is only offered in editable room mode.
- Incoming room scene data is merged before being applied.

## Inference / likely intent

- The author is using Excalidraw as the editing engine and keeping app-specific responsibilities in one wrapper.
- The code favors a single dense integration file over many smaller abstractions, likely to keep the MVP understandable.
- The realtime design prioritizes “works end-to-end” over advanced collaboration algorithms.
