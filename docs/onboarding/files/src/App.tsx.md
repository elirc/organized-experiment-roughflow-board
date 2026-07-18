# What This File Is For

`src/App.tsx` is the browser-side root composition file.

In plain language:
- It decides which product mode the user is in.
- It bootstraps the initial scene.
- It wires local storage, remote fetches, routing, and the main editor component together.

Category:
- Entry point / page-level coordinator.

# Why This File Matters

This file is important because it teaches how the application is assembled, not just how one feature works.

Broader concepts it teaches:
- Root-level mode switching.
- Startup orchestration.
- Combining local-first state with optional server truth.
- Keeping a large editor surface behind a smaller app-specific wrapper.

For a junior developer, this is one of the best files to read early because it answers “what are the main user journeys?” quickly.

# Key Exports / Main Units

## `App`

The single exported React component.

Important internal units:
- `route` state: tracks whether the app is on the landing page, local board, room board, or share view.
- `bootScene` state: holds the initial Excalidraw scene once bootstrap completes.
- `libraryItems` state: stores reusable shape-library items.
- bootstrap effect: loads local state, optionally fetches remote state, and merges them.
- `navigate`: updates the browser URL and the internal route state.
- `onCreateLocal` / `onCreateRoom`: entry actions from the landing page.

# How It Works

The control flow is simpler than it first looks:

## 1. Determine route mode

Observed from code:
- `inferRoute(window.location)` decides which mode the app should render.

That creates four possible branches:
- home
- local board
- room
- share

This is a manual routing approach, not a framework router.

## 2. Bootstrap data whenever the route changes

Observed from code:
- A `useEffect` runs on `route`.
- It loads local library items.
- It loads a local scene based on a storage key derived from the route.
- For room/share routes, it also fetches remote state.
- It merges remote and local scenes.

Important design detail:
- The code always starts from local storage and then tries remote fetch where relevant.
- If the remote fetch fails, it falls back to the local snapshot.

That is the local-first part of the app’s startup behavior.

## 3. Choose what to render

Observed from code:
- Home route renders a landing screen.
- Loading or unresolved bootstrap renders a loading card.
- All active editor routes render `SceneBoard`, but with different props depending on mode.

The file does not implement drawing logic itself. It delegates that to `SceneBoard`.

# How It Connects To Other Files

Inbound relationships:
- `src/main.tsx` renders `App`.

Outbound relationships:
- Uses `src/lib/constants.ts` for route parsing, strings, URL construction, and participant defaults.
- Uses `src/lib/storage.ts` to load and save local scenes/library data.
- Uses `src/lib/api.ts` to create rooms and fetch room/share scenes.
- Uses `src/lib/scene.ts` to create empty scenes, clone scenes, merge scenes, and convert them to Excalidraw initial data.
- Renders `src/components/SceneBoard.tsx` as the main editor surface.

Contract that matters most:
- `App.tsx` is responsible for delivering a coherent initial scene into `SceneBoard`.

# Important Design Choices

## Local-first bootstrap

Observed from code:
- Local scene is loaded before remote fetch is applied.

Likely reason:
- Faster perceived startup and better offline resilience.

Tradeoff:
- Simplicity and resilience improve, but stale local data can complicate consistency.

## Manual route handling

Observed from code:
- The file uses `window.history.pushState` and `popstate`.

Likely reason:
- Keep the MVP simple without a full routing framework.

Tradeoff:
- Fewer dependencies and less indirection.
- More responsibility on the app to keep route state and browser history aligned.

## Thin root, thick editor wrapper

Observed from code:
- `App.tsx` stays mostly about bootstrap and mode selection.
- `SceneBoard` owns the dense editor integration behavior.

This is a healthy split. Root files should usually answer “where am I and what am I loading?” instead of “how does every tool work?”

# Things A Junior Dev Should Notice

- The route-derived `storageKey` is part of the persistence model. If you change it, you can silently break autosave recovery.
- The bootstrap effect uses a `cancelled` flag. That is a simple defense against stale async completion after unmount or route changes.
- The app uses merge semantics even at startup, not only during live collaboration.
- Share mode and room mode look similar from the UI’s perspective, but they imply different permission rules.
- This file is intentionally not concerned with WebSocket details. That separation is a good architectural cue.

# Code Review Lens

If this file were in a pull request, a strong reviewer should focus on:

- correctness risks:
  - Does route mode map to the right bootstrap logic?
  - Can local and remote scenes be merged in the wrong order?
- edge cases:
  - What happens on fetch failure?
  - What happens if a user navigates quickly between routes?
- maintainability:
  - Is the root component staying a coordinator, or is feature logic leaking into it?
- missing validation:
  - Are route tokens assumed present when they may be empty?
- state consistency:
  - Could `bootScene` lag behind `route`?
- error handling:
  - Are failures intentionally silent, or just ignored?
- testability:
  - Would a route/bootstrap regression be easy to catch with tests?

# Common Change Scenarios

## 1. Add a new route mode

Inspect before editing:
- `src/lib/constants.ts`
- the bootstrap effect in this file
- `SceneBoard` props and behavior

Why:
- A new mode usually needs both route parsing and bootstrap semantics.

## 2. Change autosave keys

Inspect before editing:
- `src/lib/storage.ts`
- the `storageKey` derivation here
- any migration or recovery assumptions

Why:
- Key changes can make old work appear “lost.”

## 3. Change bootstrap precedence between local and remote data

Inspect before editing:
- `src/lib/scene.ts`
- room fetch paths in `src/lib/api.ts`
- socket join behavior in `SceneBoard`

Why:
- Startup precedence choices affect collaboration convergence and offline recovery.

## 4. Add startup validation or error UI

Inspect before editing:
- all `try/catch` paths here
- what `SceneBoard` expects from `initialData`

Why:
- Root-level error UX often changes the control flow more than expected.

# Suggested Exercises

1. Trace how a click on “New live room” becomes a browser route with an edit token.
2. Identify exactly where local-first behavior is implemented in this file.
3. Propose a test case for “remote room fetch fails but local autosave exists.”
4. Find one place where changing the order of operations could create a subtle stale-data bug.

# Observed Facts vs Inference

## Observed from code

- The app supports four route modes.
- Startup loads local library data for all modes.
- Startup loads local scene data and may merge remote room/share data into it.
- Room creation happens over HTTP and returns an edit token.
- `SceneBoard` is the main editor surface for local, room, and share flows.

## Inference / likely intent

- The author wants startup to stay resilient even when the backend is unavailable.
- The root component is intentionally kept as a flow coordinator rather than a feature-heavy component.
- The manual routing approach is likely an MVP decision to keep the stack small.
