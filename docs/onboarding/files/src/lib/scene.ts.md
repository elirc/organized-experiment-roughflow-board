# What This File Is For

`src/lib/scene.ts` holds the application’s scene snapshot helpers.

Category:
- Domain helper / merge logic / data-shaping helper.

# Why This File Matters

This file matters because collaboration, startup recovery, and persistence correctness all depend on it.

It teaches:
- How to compare competing versions of scene elements.
- How to merge multiple scene sources.
- How to create a clean empty scene.
- How the app translates its own snapshot model into Excalidraw’s initial-data shape.

For a junior developer, this file is where “programming judgment” matters most. Merge logic is rarely flashy, but it causes some of the most expensive bugs.

# Key Exports / Main Units

## `emptyScene`

Creates a new baseline `SceneSnapshot` with defaults.

## `cloneScene`

Creates a shallow clone of a scene snapshot.

## `mergeScenes`

Combines two scene snapshots into one merged result.

This is the most important export in the file.

## `sceneToInitialData`

Converts the app’s snapshot format into Excalidraw initial data.

Important internal units:
- `compareElements`
- `mergeElements`
- `mergeFiles`

# How It Works

## 1. Compare elements by version-related metadata

Observed from code:
- `compareElements` checks `version`, then `updated`, then `versionNonce`.

That means the file is trying to establish a deterministic “which element is newer?” rule.

This matters because scene merging only works if each element conflict can be resolved consistently.

## 2. Merge element arrays by ID

Observed from code:
- `mergeElements` builds a map keyed by `element.id`.
- If two elements share an ID, the “newer” one wins based on `compareElements`.

This is the core convergence behavior in the app.

## 3. Merge files by object spread

Observed from code:
- `mergeFiles` just spreads both file maps together.

This is simpler than element merge logic, but it also means file conflict semantics are coarse.

## 4. Merge scene-level metadata

Observed from code:
- `mergeScenes` chooses element and file results first.
- For `appState` and `name`, it prefers whichever scene has the higher `updatedAt`.
- For `libraryItems`, it keeps whichever snapshot has at least as many items.

This is a practical, not mathematically perfect, merge strategy.

## 5. Build Excalidraw initial data

Observed from code:
- `sceneToInitialData` returns `{ elements, appState, files, libraryItems }`.

This is the bridge between app-owned snapshot semantics and library-owned editor initialization.

# How It Connects To Other Files

Inbound relationships:
- Used by `src/App.tsx` during bootstrap.
- Used by `src/components/SceneBoard.tsx` when applying remote/imported scenes.
- Used by `server/store.ts` when persisting room updates.
- Tested by `src/lib/scene.test.ts`.

Outbound relationships:
- Depends on the shared scene contracts in `src/lib/types.ts`.
- Depends on Excalidraw element and app-state types.

Why this connection matters:
- Both the client and server trust this file’s merge behavior.
- That makes it a shared domain rule, not just a UI helper.

# Important Design Choices

## Element-wise merge, scene-level heuristics

Observed from code:
- Elements are merged with explicit precedence logic.
- App state and name use higher-level snapshot timestamps.

Likely reason:
- Elements are the most important collaborative unit.
- App-state fields are less central and can tolerate simpler precedence rules.

Tradeoff:
- Reasonable MVP complexity.
- Some app-state conflicts may be resolved more bluntly than ideal.

## Shallow clones instead of deep clones

Observed from code:
- `cloneScene` uses shallow spreads.

Likely reason:
- Simplicity and performance.

Tradeoff:
- Fine if nested structures are treated immutably.
- Risky if future code starts mutating nested objects in place.

## “More library items wins”

Observed from code:
- Library items are chosen by array length comparison.

Likely reason:
- Quick heuristic to avoid dropping libraries unexpectedly.

Tradeoff:
- Easy to implement.
- Not a true semantic merge.

# Things A Junior Dev Should Notice

- Merge logic often looks “obvious” until a real conflict happens. Be skeptical of simplifications.
- `updatedAt` is used at the scene level, but element versioning decides element conflicts. Those are related but not the same thing.
- The sort step after merge is easy to overlook, but render/order stability often depends on ordering.
- A helper can be small and still be architecture-critical. This file is a great example.

# Code Review Lens

Strong review questions:

- correctness risks:
  - Does the precedence rule still converge deterministically?
  - Can a newer element ever be replaced by an older one?
- edge cases:
  - equal versions with different timestamps
  - deleted elements
  - file maps with overlapping keys
- maintainability:
  - Is a new field being merged with an intentional rule or an accidental default?
- state consistency:
  - Does startup merge use the same semantics as room persistence merge?
- testability:
  - Is there a test for the exact conflict rule being changed?

Subtle bugs a junior dev might miss:
- A “cleanup” that changes `<=` to `<` in the map update branch can alter which copy wins.
- Adding a field to `SceneSnapshot` without deciding how merge should behave can create silent inconsistencies.

# Common Change Scenarios

## 1. Add a new persisted scene field

Inspect before editing:
- `src/lib/types.ts`
- `src/components/SceneBoard.tsx`
- `server/store.ts`

## 2. Improve collaboration conflict handling

Inspect before editing:
- `src/components/SceneBoard.tsx`
- `server/index.ts`
- current tests

## 3. Change the default new-board appearance

Inspect before editing:
- `emptyScene`
- any UI assumptions in `SceneBoard`

## 4. Add a more semantic library merge

Inspect before editing:
- import/export flows
- local library persistence

# Suggested Exercises

1. Explain in your own words why `compareElements` checks three fields instead of one.
2. Write down one scenario where `updatedAt` and element `version` could disagree.
3. Propose a test case for library item merge behavior.
4. Identify one place where a deeper clone might be safer and one reason the current shallow clone is probably acceptable here.

# Observed Facts vs Inference

## Observed from code

- Scene merge is element-aware.
- Scene-level metadata uses higher-level timestamp heuristics.
- Empty scenes set editor defaults such as background and roughness.
- The same merge helper is used on both client and server sides.

## Inference / likely intent

- The author wants a single merge policy shared across startup recovery and collaboration persistence.
- The merge strategy is intentionally pragmatic rather than exhaustive, consistent with an MVP.
