# 0013 · Safe automatic PWA updates

Accepted · 2026-12-31

## Context

The waiting worker in ADR 0001 avoids interrupting a draft but can require multiple installed-app relaunches. The app should apply an available revision without a reload prompt when input and local operations are safe.

## Decision

Supersede ADR 0001's close-all-windows update procedure (not its offline or privacy guarantees). Check the scoped worker on open, foreground, reconnect and periodically while visible. A new worker still installs its complete precache before activation. A quiet foreground client requests safe activation only after workspace initialization, no open editor/dialog, no pending local transaction/backup operation or undo opportunity, and no active interaction. The waiting worker checks all same-origin window clients, including uncontrolled windows, and accepts only its sole exact-environment requester. A different environment never counts as that requester or blocks it. Do not send Workbox's unconditional skip-waiting request.

Observe activation/controller change and recheck all local guards before reloading only the current page; never send reload instructions to other clients. Natural worker activation remains possible after all previous windows close. If another window opens during activation, it is not force-reloaded and must independently reach a safe state. First installation does not reload merely because it becomes ready. An older client without the new behavior may still need to close and reopen once.

## Alternatives and consequences

Automatically claiming all clients or reloading on registration risks losing input. Requiring confirmation for every update preserves the inconvenience. A conservative idle guard intentionally defers even a clean open dialog and a live undo opportunity; another same-environment window can defer activation until it closes. There is no runtime data dependency and no change to workspace schema, scope or caching separation. The app cannot guarantee background updates while iOS suspends it. Verify the actual installed iPhone transition between two regular TEST revisions; Linux WebKit alone cannot establish that behavior.

If a brand-new window begins loading the previous cached HTML in the narrow interval between the worker's client snapshot and activation, the old hashed entry could be pruned before that new window loads it. That window has not initialized an editor; reopen it normally if its old shell cannot initialize. Already initialized clients independently check their own safety before reload, including on an unsolicited controller change. If a browser interrupts a requested reload and the old document survives, restore interactions after five seconds, allow one backed-off retry, then wait for a new foreground/online event rather than retrying indefinitely.
