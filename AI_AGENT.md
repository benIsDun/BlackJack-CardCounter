# Development notes

Read [README.md](README.md) for setup, rules, API requests and test commands. Run npm scripts from the root. The root and both apps keep separate lockfiles.

## Project layout

- `packages/shared/src/game.ts` owns rounds and settlement. Each `BlackjackGame` owns one table. Its public snapshots exclude the private hole card until reveal.
- `packages/shared/src/shoe.ts` owns card values, shuffling, the cut card and Hi-Lo. `strategy.ts` supplies both simulated players and the hint button. `types.ts` defines the response contract.
- `apps/frontend/src/lib/api.ts` selects local play or the optional remote API. The Vite alias `@shared` points to the shared source.
- `useBlackjackGame` serializes actions and advances playback. `utils/playback.ts` produces frames from exposed-card events. Show payouts, the final score and available actions only on the last frame.
- `apps/backend` is a NestJS adapter with bounded in-memory sessions. Relative imports compile with the shared code under `dist/`. The backend test command builds first.
- `packages/shared/test` and `apps/frontend/test` use the Node test runner through tsx. The backend uses Node against compiled code. Browser tests live in `tests/ui`.

## Conventions

Keep game rules and count arithmetic in the shared engine. Keep state transitions in hooks or pure helpers and UI components small. Prefer Tailwind utilities for simple layout. Use component CSS for fluid card spacing, the felt and responsive layouts. Add deterministic regression cases for new rules, including intermediate event counts and final settlement. Check the phone and desktop screenshots after changing the table.
