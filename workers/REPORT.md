# BoardGames Worker backend — Snakes & Ladders + UNO online engine

Date: 10 December 2026. Base: repo head `945f29b` (the fix commit for the
Phase 1 test). Frontend for both games was already done by Hydrogen
(commit `0cc2d0a`); this pack adds only the missing Cloudflare Worker
backend so online play works for the 2 new games.

## Files in this folder (drop-in replacements, except the migration)

| File | Put it at (in your local repo folder) |
| --- | --- |
| `room-do.ts` | `workers/room-do.ts` (replace) |
| `index.ts` | `workers/index.ts` (replace) |
| `store.ts` | `workers/store.ts` (replace) |
| `multiplayer.ts` | `src/shared/types/multiplayer.ts` (replace) |
| `0005_snakes_ladders_uno.sql` | `workers/migrations/0005_snakes_ladders_uno.sql` (new file) |
| `REPORT.md` | this file — do not copy into the repo |

## What changed per file

### `workers/room-do.ts` (+211 lines, nothing else removed or altered)
The Durable Object room hub. New server engine for both games, mirroring the
existing games' patterns exactly:
- **Imports** — `chooseSnakesLaddersBotRoll` + `chooseUnoBotMove` (AI),
  `createSnakesLaddersGame` / `applySnakesLaddersRoll`,
  `createUnoGame` / `playUnoCard` / `drawUnoCard` / `keepDrawnUnoCard` /
  `shoutUno` / `catchUno` / `getPlayableCardIds` (engines). Same
  `../src/...` import paths the other games already use.
- **Room state** — new `snakesLaddersState` / `unoState` fields on
  `PersistedRoom`, initialised to `null` in both `createActiveRoom`
  (quick match) and `createPrivateRoom` (private rooms).
- **`initializeEngineForRoom`** — new branches. Snakes validates the format
  (`2p`/`3p`/`4p`, default `2p`, same pattern as Ludo); UNO uses `4p` or
  `2p`. Players come from the room seats in order, so player index ==
  seat index, exactly like the other games.
- **`buildEnvelope`** — new branches returning `{ gameId, state }`, the same
  envelope shape as Connect 4 / Checkers / Tic-Tac-Toe. This is what the
  frontend `OnlineGameArena` already renders for both games.
- **`getActiveTurnSeatIndex`** — new branches (`currentTurnIndex` while no
  winner). This drives bot scheduling and the turn indicator.
- **`computeNaturalThinkingDelayMs`** — Snakes 800–1600 ms, UNO 900–1800 ms,
  inside the same range as the other games.
- **`executeSeatAction`** — the action dispatch. Snakes: `snakes_ladders:roll`
  with turn check; the dice is always rolled server-side. UNO: `uno:play`
  (validated against `getPlayableCardIds`, so illegal cards are rejected
  with `ILLEGAL_ACTION`), `uno:draw`, `uno:keep_drawn`, `uno:shout`,
  `uno:catch`. Shout/catch are deliberately **not** turn-bound (any seated
  player may shout with 1–2 cards or catch a vulnerable player) — that is
  how the engine defines them. Wins set `status='finished'`,
  `winnerSeatIndices=[winnerIndex]` and flow into the **same**
  `settleFinishedMatch` path as every other game (D1 record + online
  quick-match coin payout).
- **`runSingleBotStep`** — bot turns via the existing alarm loop. Snakes:
  `chooseSnakesLaddersBotRoll` picks the dice, applied through the same
  `executeSeatAction` path. UNO: `chooseUnoBotMove` decides play / draw /
  keep-drawn; after playing down to 1 card the bot calls UNO (easy bots
  sometimes forget, by design of the AI module — that is the natural miss
  rate, not mercy). A bot that draws a playable card gets another bot step
  from the normal scheduling loop, exactly like Ludo's roll-then-move
  two-phase turn.

### `workers/index.ts` (1 line)
`VALID_GAMES` now includes `'snakes_ladders'` and `'uno'`. Before this,
the HTTP layer rejected the new games with 400 `INVALID_GAME` at
matchmaking join, private-room create, and the offline AI-win coin claim,
and the availability/leaderboard endpoints silently fell back to global
numbers. One set feeds all five call sites; no other line changed.

### `workers/store.ts` (2 lines)
`refreshDailyLeaderboardSnapshots` now pre-warms per-game boards for
`snakes_ladders` and `uno` too (the noon cron). The leaderboard computation
itself is already game-agnostic; without this the two boards would only be
built lazily on first request instead of pre-warmed like the other games.

### `src/shared/types/multiplayer.ts` (1 line + comment)
`snakes_ladders:roll` gains an optional `roll?: number`. This is
**server-internal only**: the bot's AI-chosen dice value, constructed
inside `runSingleBotStep`. Clients never send it — the frontend still
sends exactly `{ type: 'snakes_ladders:roll' }` — and in
`executeSeatAction` a client-supplied roll is honoured only for a bot
seat (`actingSeat?.isBot`), so a human cannot choose their own dice.
No frontend code changes; the frontend still type-checks unchanged.

### `workers/migrations/0005_snakes_ladders_uno.sql` (new)
Adds `'snakes_ladders'` and `'uno'` to the `game_id` CHECK constraints of
all six tables (`online_matches`, `ai_matches`, `game_stats`,
`match_history`, `achievements`, `private_rooms`), following migration
0004's rebuild pattern exactly (rename to `_v4`, recreate, copy, drop,
re-create indexes). **Without this migration, online wins for the new
games would not settle**: the `online_matches` insert fails, and because
the coin payout sits in the same `try` block in `settleFinishedMatch`,
the winner would get no coins; the offline AI-win reward claim would
also fail on the `ai_matches` insert. The deploy workflow applies
migrations automatically (`wrangler d1 migrations apply --remote`), so no
manual step is needed beyond pushing the file.

## What was deliberately NOT changed, and why
- **Existing 6 games** — the diff against head `945f29b` proves it: the
  only removed lines in `room-do.ts` are 3 header-comment lines (reworded);
  every other change is a pure addition. No existing branch, no auth, no
  payments, no ads code was touched.
- **Frontend** — zero frontend files changed. The arena already sends
  exactly the action shapes implemented here (`snakes_ladders:roll`,
  `uno:play` with `cardId`/`wildColor`, `uno:draw`, `uno:keep_drawn`,
  `uno:shout`, `uno:catch` with `targetSeatIndex`) and already renders
  both envelopes; the action types and envelope variants were already in
  `multiplayer.ts`.
- **Memory Match** — it has an envelope variant but no Worker engine, and
  that is correct: it is solo-only, so the server never needs its state.
  Same precedent applies; nothing was added for it.
- **No new dependencies.** Only the engines/AI modules Hydrogen already
  shipped in `src/` are used.

## Push steps (your PC, repo folder `boardgames-cloudflare-v1-2026-12-09`)
1. Copy the 4 replacement files into place and add the migration file:
   `workers/room-do.ts`, `workers/index.ts`, `workers/store.ts`,
   `src/shared/types/multiplayer.ts`,
   `workers/migrations/0005_snakes_ladders_uno.sql`.
2. `git add workers/room-do.ts workers/index.ts workers/store.ts src/shared/types/multiplayer.ts workers/migrations/0005_snakes_ladders_uno.sql`
3. `git commit -m "feat: add Worker server engine for Snakes & Ladders and UNO online play"`
4. `git push`
5. Watch the Actions run "Deploy Worker": it must run this time — the
   push touches `workers/**` and `src/**`, which the workflow's `paths`
   filter watches (unlike the test-only fix commit, which correctly did
   not trigger it).

## What the CI run should show
- `npm ci`, `npx tsc --noEmit`, `npx vitest run`, `npm run build` — all
  green. The vitest gate also finally proves the Phase 1 test fix from
  commit `945f29b` (it never ran in CI because that commit was test-only).
- `Apply D1 migrations (remote)` — applies `0005` (and nothing else new).
- `Deploy Worker` — deploys the new Worker. Pages deploys the frontend
  separately as usual.

## How to live-test after deploy
1. Quick match, Snakes & Ladders 2P, allow bot fallback → bot must roll,
   move, climb/slide, and the game must finish with a winner.
2. Same for UNO 2P vs bot → bot plays/draws, calls UNO at 1 card, game
   finishes; winner gets the online quick-match coin payout.
3. Private room with a friend (room code) for each game → both see the
   same board/state and turns alternate.
4. Rematch from the finished screen → fresh board, same players.
5. Leave mid-match → room finishes with the surviving player as winner
   (same rule as the other games).

## Honest verification limits (read carefully)
- **This was verified by careful reading only — no code was executed.**
  I read `room-do.ts` (2,319 lines) in full, both new engines, both AI
  modules, `multiplayer.ts`, `domain.ts`, `games.ts`, `rooms.ts`,
  `shared-contracts.ts`, the migration history, the frontend arena's
  action sends, and the store/index game allowlists. I verified by
  `diff` that the only changes are the ones listed above, that braces /
  parentheses / brackets balance in all four edited files, that every
  imported name is actually exported by its module, and that the new
  branches return the same envelope shape as the existing games.
- **CI is the final proof.** `tsc + vitest + build` on the push is what
  proves the code compiles and the tests pass. If CI fails, the failure
  text will say exactly which line — send it back and it will be fixed
  the same way as the Phase 1 test.
- **Not verified without running:** actual bot-vs-human games, UNO
  edge cases that only appear in live play (e.g. deck-recycle timing,
  a `+4` chain across 4 players), and the D1 migration against the live
  database (the workflow applies it; if it errors, the run log will
  show it and no deploy happens — the database is not touched until the
  migration step succeeds).

## Known transient (no action needed)
Rooms for the two new games created *before* this deploy (after commit
`0cc2d0a` went live) never had a server engine, so they were never
playable online. They expire on their own (private rooms 30 min,
finished rooms 2 h retention). Nothing needs to be cleaned up.

## Open items (not blockers, no frontend change invented)
- None found. Every action shape the frontend sends is accepted by the
  Worker as implemented here. If live testing shows a behaviour gap
  (e.g. a bot stall in a specific UNO sequence), report the exact
  room/action and it will be traced in `room-do.ts`.
