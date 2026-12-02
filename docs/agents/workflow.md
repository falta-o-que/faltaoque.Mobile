# Agent Workflow

## Project context

Before backend integration or new product flows, read the current memory bank, the relevant sections of `docs/specs/integracao-e-fluxos-2026-10-05.md`, and the latest applicable architecture documents. Record durable decisions and completed state in Portuguese. A model snapshot does not confirm a deployed schema.

## Working directly and using subagents

Work directly in the current chat by default. Use a subagent only when a concrete need justifies it and the active instructions permit delegation. When creating one, inherit the current chat's model and reasoning settings without specifying overrides. Do not assume or claim a specific model or reasoning level for the chat.

When delegation is justified, explain the split, assign bounded tasks and disjoint write scopes, and use at most three concurrent subagents across the tree, subject to runtime capacity. Keep integration and final responsibility in the main chat. Review and verify each result before accepting it.

## Ownership and verification

Inspect the working tree and preserve unrelated changes. Do not modify `src/components/Navbar/` or `src/assets/icons/` unless explicitly assigned. Leave changes uncommitted unless the user requests otherwise.

Run relevant automated tests and report material limitations. Use repository-local harnesses when needed; do not use ADB for tests. Follow the repository skill for build, device, and UI verification.
