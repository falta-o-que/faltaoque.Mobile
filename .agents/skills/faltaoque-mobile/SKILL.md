---
name: faltaoque-mobile
description: Implement or review the FaltaOquê React Native mobile app according to its SDD, memory bank, approved Figma, and Expo SDK 57 constraints. Use only for work inside the FaltaOquê mobile repository; do not use for unrelated Expo or frontend projects.
---

# FaltaOquê Mobile

Use the repository documents as maintained sources of truth instead of copying their current contents into the skill.

## Establish context

Before planning project work, read these files in order:

1. `docs/project/overview.md`
2. `docs/project/decisions.md`
3. `docs/project/current-state.md`
4. `docs/agents/workflow.md`

Then read only the specification and architecture documents relevant to the requested slice. Use
`docs/specs/milestone-2026-09-14.md` for the original local MVP and `docs/specs/integracao-e-fluxos-2026-10-05.md` for
the later backend and front-end decisions. For fiscal work, also read `docs/specs/nfce-sp-spike.md` and
`docs/architecture/mobile.md`. For hosted data work, inspect the latest dated model snapshot (currently
`docs/architecture/hosted-database-model-2026-10-08.json`) and compare it with the relevant SQL; a model snapshot does
not prove a deployed migration.

When a task changes a durable decision or completed project state, update the appropriate memory-bank file in
Portuguese.

When the user requests a handoff to another computer, record the current implementation, verification result, and the
next concrete device or integration check in `docs/project/current-state.md`; update the applicable SDD and decisions as
needed. Only commit or push when the user explicitly requests synchronization. Never include `.env.local`, API keys, or
other local secrets in that handoff.

## Resolve conflicts

For visual decisions, follow the precedence recorded in `docs/project/overview.md`. Preserve the approved Figma
direction; do not introduce a new aesthetic or reinterpret the product branding.

For functional behavior, the relevant SDD and confirmed entries in `docs/project/decisions.md` prevail over incomplete
UI behavior. Surface unresolved conflicts instead of silently choosing a new requirement.

Later dated decisions override conflicting descriptions of earlier flows. The 2026-10-06 correction makes grocery lists
hosted through `grocery_lists` and related tables. For NFC-e identity, extract the code between `p=` and the first `|`
in the QR URL; the backend field and API contract remain unconfirmed. Do not implement the older local-only list or QR
fingerprint proposals as the target hosted behavior.

## Personal test API and cross-machine handoff

The sibling `../faltaoque.API` checkout is Miguel's personal local test API. Changes there are authorized for experimentation and mobile integration; they do not establish the contract or deployment state of the team's official hosted API. The user confirmed that this test environment contains only test data. Do not assume the hosted API has received these changes, switch the mobile environment automatically, or delete/convert test records without authorization.

The latest resumption explicitly targets that personal API for fixes identified in the team-backend review. Current contracts are documented in that API's `docs/purchases-and-stock.md` and the latest mobile memory entries. Inspect actual Git state before claiming a branch, synchronization, or an implemented contract; the older handoff's missing Git metadata no longer describes the current machine. Do not overwrite this copy to recreate an earlier checkout. Aggregate stock operations prioritize purchase date and may choose any occurrence when dates tie; the user explicitly waived special same-day handling. Do not require insertion order or treat ties as an integration blocker.

The user requested incorporating the redesigned categories and colors from `origin/feature/Category`. Use `src/domain/categories.js` and the current theme as the maintained catalog, and resolve API category IDs by name. The user authorized discarding local test inventory when activating remote purchases/products. Replace the scoped inventory projection only after a complete validated read; preserve other accounts, unrelated pantries, and cached data on failures or invalid responses. Grocery lists and checkout history remain local during this transition. Never describe remote purchase creation plus local list completion as one atomic transaction, or retry a purchase automatically after an uncertain result.

For cross-machine handoffs, inspect and record the branch, observed commit, and uncommitted changes in both repositories. The mobile repository alone does not carry changes made in the sibling API checkout. Record the next real HTTP/device check and the difference between automated in-memory tests and target-environment validation. Do not commit, push, copy secrets, or claim synchronization unless explicitly requested and completed.

## Existing database constraint

Use only the existing database schema for backend and mobile integration work. Do not add or alter tables, columns, indexes, constraints, or migrations. Preserve pre-existing human edits. Do not repurpose fiscal fields to deduplicate manual purchases or promise retry safety without an existing durable mechanism. Surface incompatible requirements instead of changing the schema.

The user handles compilation and builds: do not run standalone compilation/build checks. Continue running relevant automated behavioral tests.

## Implement mobile code

- Target React Native with Expo SDK 57 and JavaScript. Before writing Expo-dependent code, consult the exact versioned
  documentation at `https://docs.expo.dev/versions/v57.0.0/`.
- Use `styled-components/native` and the shared theme. Keep every `styled.*` declaration in the sibling `styles.js`;
  keep logic and JSX in `index.js`.
- Keep screens independent from persistence technology. Route behavior through application services and repository
  contracts so local adapters can later be replaced by backend adapters.
- Isolate persisted data by `accountId` and version local schemas. The user authorized discarding known older local
  database versions in favor of the current schema; preserve data on read errors, invalid current schemas, unknown
  versions, and future versions. Never store passwords in plaintext.
- Install Expo-compatible native packages with `npx expo install` only when the requested slice needs them.
- Do not add a global state, form, or database library without a demonstrated need and an explicit architectural
  decision.

When translating approved Figma nodes into repository code, also use `figma-implement-design`. Convert Figma output to
the project's React Native conventions; never copy web/Tailwind output literally. Use `figma-use` only when the user
asks to modify or programmatically inspect the Figma file itself.

## Validate responsive mobile lists

- Check list screens with empty, one-card, multi-card, overflow, small-screen, and long-label states.
- Keep scroll extent independent from floating-action placement. Do not use page padding to position an overlay when
  that padding would shorten the scroll viewport; give the floating action its own offset.
- Reserve internal scroll space around card shadows so clipping does not affect the first card or horizontal edges,
  while keeping the viewport clipped below section headings and above fixed navigation.
- On Android, do not assume iOS shadow properties or `boxShadow` render in the active build. Prefer a stable `elevation`
  plus a subtle outline when the approved uniform shadow cannot be reproduced, and verify the result on the target
  runtime before adding compensating layers.
- Constrain card titles and similar dynamic labels with flex shrink, one line, and tail ellipsis instead of allowing
  them to expand the card.

## Protect ownership and verify

Inspect the working tree before editing and preserve unrelated human changes. Treat the protected paths listed in
`docs/project/current-state.md` and `AGENTS.md` as read-only unless the user explicitly assigns them.

Always run the relevant automated tests after implementation; when no test script is provided, discover and run the
repository's local test harnesses. Do not use ADB to run tests. Persistence and domain work should exercise failure
paths and account isolation. The user handles Expo build verification; do not run Expo to verify builds unless the user
asks. Check UI slices against the Figma reference when applicable and report when a bundle was not verified by the agent.
Camera, NFC-e, and lifecycle behavior require an Android physical-device validation note; explicitly report when iOS was
not physically tested.

Leave changes uncommitted unless the user explicitly requests a commit, push, merge, or pull request.
