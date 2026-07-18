# Review Checklists

These checklists are tailored to this repository’s style: small files, explicit orchestration, optimistic client behavior, simple persistence, and a split between durable scene state and ephemeral presence.

They should also transfer well to similar modern TypeScript apps.

## Business Logic / Services

What to look for:
- Does the code preserve the core domain invariants?
- Does it clearly separate durable state from transient state?
- Are merge rules deterministic and stable?

Common failure modes:
- Replacing merge logic with naive overwrite behavior.
- Persisting fields that should remain transient.
- Accidentally changing the meaning of timestamps or version precedence.

Good review questions:
- What must always be true before and after this function runs?
- If two sources disagree, which one wins and why?
- Would this still behave correctly after refresh or reconnect?

Subtle bugs a junior dev might miss:
- A new field is added to `SceneSnapshot` but not merged consistently.
- A helper copies arrays or objects shallowly when a deeper boundary assumption exists.

## API Routes / Controllers

What to look for:
- Clear permission checks.
- Predictable status codes.
- Input shape assumptions that should be validated.
- Separation between route concerns and persistence concerns.

Common failure modes:
- Route trusts request body fields too much.
- A token is verified, but not checked against the path parameter.
- Read-only and edit behavior drift apart.

Good review questions:
- What exactly authorizes this request?
- Can a malformed or oversized payload reach persistence?
- Is the response revealing more than the caller should learn?

Subtle bugs a junior dev might miss:
- A route validates “token exists” but not “token belongs to this room.”
- A fallback route accidentally shadows a more specific route.

## Database Schema And Persistence Logic

In this repo, “database” means the file-backed JSON store in `server/store.ts`.

What to look for:
- Read-modify-write safety.
- Stable data shape.
- Clear error behavior for missing records.

Common failure modes:
- Lost updates from concurrent writes.
- Persistence helper silently creates inconsistent records.
- Storage path assumptions break in different environments.

Good review questions:
- What happens if two requests update the same room nearly simultaneously?
- Is the persisted structure append-only, overwrite-heavy, or merge-based?
- If persistence fails halfway through, what state is left behind?

Subtle bugs a junior dev might miss:
- A helper updates room scene data but forgets to update `updatedAt`.
- An asset write succeeds but metadata isn’t linked anywhere usable.

## Frontend State And UI Behavior

What to look for:
- Whether the UI mode matches the permission mode.
- Whether local state and remote state can drift.
- Whether throttling introduces stale or out-of-order behavior.

Common failure modes:
- The UI looks readonly but still sends mutation messages.
- A component uses stale props inside a callback.
- Bootstrapping overwrites fresher state with older state.

Good review questions:
- What are the sources of truth here?
- What should happen if local autosave and remote fetch disagree?
- Is this state persistent, shared, or purely visual?

Subtle bugs a junior dev might miss:
- A throttle helper drops the “last meaningful update” during fast edits.
- Imported scene data updates the editor view but not the stored snapshot.

## Async Code / Concurrency / Race Conditions

What to look for:
- Out-of-order async results.
- Cleanup on unmount or disconnect.
- Retry behavior that can duplicate work.

Common failure modes:
- A stale bootstrap request wins after the route changed.
- Reconnect logic replays outdated queued messages.
- Local write and remote merge interleave in a surprising order.

Good review questions:
- If this promise resolves late, is the result still valid?
- If the network disconnects briefly, what is retried and what is dropped?
- Is this operation idempotent?

Subtle bugs a junior dev might miss:
- A component suppresses rebroadcast only briefly, but another async effect re-enables it too early.
- Reconnect queues contain messages that are no longer valid after a room switch.

## Auth / Permissions / Security-Sensitive Paths

What to look for:
- Explicit distinction between edit and readonly capability.
- Token/path consistency checks.
- Size limits and input sanitization.

Common failure modes:
- Readonly links accidentally reuse edit code paths.
- Permission checks happen in the UI but not at the server boundary.
- Upload endpoints accept content without enough limits.

Good review questions:
- What prevents a viewer from mutating room state?
- What happens if a client lies about `roomId`?
- Which data is trusted because it came from the server, and which because it came from the client?

Subtle bugs a junior dev might miss:
- A JWT is valid but for the wrong room.
- A catch block treats “invalid token” and “readonly share token” too similarly and opens an unintended path.

## Realtime Or Event-Driven Code

What to look for:
- Whether event handling mixes durable and ephemeral concerns.
- Whether broadcasts are scoped correctly.
- Whether the server uses authoritative state before rebroadcasting.

Common failure modes:
- Broadcasting presence as if it were durable scene state.
- Sending scene updates to the wrong room.
- Rebroadcasting unsaved client state instead of persisted merged state.

Good review questions:
- Which events should survive reconnect? Which should not?
- Is the broadcast payload derived from server truth or client wish?
- What guarantees convergence here?

Subtle bugs a junior dev might miss:
- Presence updates continue after a socket should be considered closed.
- A room member map leaks disconnected sockets.

## Error Handling And Observability

What to look for:
- Whether failures are surfaced meaningfully.
- Whether catch blocks preserve enough context.
- Whether silent fallbacks are intentional.

Common failure modes:
- Swallowing an error that should be visible.
- Returning generic success while persistence failed.
- Using fallbacks that mask serious consistency problems.

Good review questions:
- If this fails in production, how would we know?
- Is silent fallback the right choice here?
- Does the user get a useful recovery path?

Subtle bugs a junior dev might miss:
- “Fallback to local state” is great for availability, but can hide repeated server failures and stale-room problems.

## Types, Contracts, And Validation

What to look for:
- Shared types that actually match runtime behavior.
- Contract changes propagated across client and server.
- Places where TypeScript types imply validation that does not exist at runtime.

Common failure modes:
- Changing a shared type without updating merge, persistence, and transport code.
- Assuming a TypeScript union is enforced on incoming JSON.
- Forgetting to version or default new persisted fields.

Good review questions:
- Is this type only a compile-time convenience, or is it a real contract?
- What runtime data can violate this shape?
- If I add a field here, what else must change?

Subtle bugs a junior dev might miss:
- A new `SceneSnapshot` property is added and saved locally but never sent over WebSocket.

## Tests And Missing Test Coverage

What to look for:
- Whether tests cover invariants instead of only happy paths.
- Whether collaboration and permission edges are exercised.
- Whether tests reflect real entry points.

Common failure modes:
- Tests only cover route success, not permission failure.
- Merge tests miss ordering and tie-break edge cases.
- UI tests are absent for state/bootstrap interactions.

Good review questions:
- What is the highest-risk branch in this change?
- If this broke in production, what test would have caught it?
- Does the test assert behavior or implementation detail?

Subtle bugs a junior dev might miss:
- A scene merge change looks harmless, but no test covers equal-version / different-timestamp ordering.

## Review Habits That Matter In This Repo

- Trace boundaries. Most important bugs live where browser, HTTP, socket, and persistence layers meet.
- Ask what is durable. If a field should not survive reconnect, it probably should not be persisted.
- Ask who is authoritative. In collaboration code, this question matters more than code style.
- Prefer “what invariant could this break?” over “does this look clean?”
