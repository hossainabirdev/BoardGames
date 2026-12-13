# BoardGames — Classic Tabletop & Strategy Arena

BoardGames is a full-stack multiplayer and offline tabletop gaming platform built with React 19, TypeScript, Tailwind CSS v4, Express, WebSockets (`ws`), IndexedDB, and Firebase Firestore.

Play **01. Ludo (2P–6P)**, **02. Chess**, **03. Carrom**, and **04. Connect 4** offline vs adaptive AI, locally via Pass & Play, in free private rooms with friends, or in ranked online quick matches.

---

## Key Features

### Four Complete Game Engines
1. **01. Ludo (`2P`, `3P`, `4P`, `5P`, `6P`)**
   - Classic 15×15 quadrant board (`2P`, `3P`, `4P`) with 52 outer cells and 8 safe squares.
   - Dedicated 6-arm hexagonal **Star Ludo** SVG board (`5P`, `6P`) with 54 outer cells, 12 safe squares, purple & orange seats, and 6-slice center goal palace.
   - Authentic rules: 6-to-deploy, bonus rolls on 6/capture/goal, three-sixes forfeit, exact goal entry.
2. **02. Chess**
   - Full FIDE rules powered by `chess.js` (castling, en passant, pawn promotion modal, stalemate, threefold repetition, insufficient material, fifty-move rule).
   - Optional blitz/rapid clocks, move undo (offline), captured material balance, and SAN move history drawer.
3. **03. Carrom (`Singles 1v1` & `Doubles 2v2`)**
   - Deterministic 2D rigid-body physics engine with friction, pocket rebounds, striker placement validation, optional aiming guide, and Red Queen (+3) cover rules.
4. **04. Connect 4**
   - 7×6 vertical gravity rack with smooth disc-drop animation, winning line highlight, move undo, and Minimax alpha-beta AI.

### Polished Gameplay Experience
- **Adaptive AI (`Easy`, `Medium`, `Hard`, `Expert`)**: All games launch with clean `vs AI` and `Pass & Play` options.
- **In-Game Pause Menu**: Freeze AI turn timers and Chess clocks mid-match, toggle sound effects, view game-specific Quick Rules, restart, or exit cleanly.
- **Win Celebration**: Animated trophy crest and celebratory confetti burst inside match result modals (honoring `prefers-reduced-motion`).
- **Multiplayer & Friends**: Authoritative Express + WebSocket (`ws`) server supporting Quick Match (with optional AI opponent after 8s wait), free 6-character Private Friend Rooms, live friend invites, and corner match chat.
- **Unified Leaderboards & Cloud Sync**: One entry per unique player ID across `All Games` and per-game tabs (`Ludo`, `Chess`, `Carrom`, `Connect 4`), inspectable player cards, IndexedDB offline-first persistence, and Firebase Firestore cross-device sync.
- **Coin Wallet & Achievements**: Daily coin bonus, rewarded ad simulation / Ad-Free VIP passes, 27 unlockable achievements, and an AdMob-ready monetization slot architecture.

---

## Future Game Expansion Slots

BoardGames reserves catalog slots (`05+`) for upcoming games:
- **05. Snakes & Ladders** (`2P–6P`)
- **06. Checkers / Draughts** (`1v1`)
- **07. Color Cards Arena** (`2P–6P`)

### How to Add a New Game
1. Add the new ID to `GameId` in `src/shared/types/domain.ts` and promote its entry from `UPCOMING_GAME_SLOTS` to `GAME_CATALOG` in `src/shared/constants/games.ts`.
2. Add visual theme tokens in `src/shared/constants/gameTheme.ts`.
3. Create deterministic rules under `src/engines/<gameId>/`, AI under `src/ai/<gameId>/`, and responsive UI under `src/features/<gameId>/`.
4. Wire launch config in `src/features/games/GameModeModal.tsx`, `src/App.tsx`, and optional online actions in `server/roomManager.ts`.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, Motion (`motion/react`)
- **Backend**: Cloudflare Worker + D1 + Durable Objects (`workers/`, `boardgames-api` / `boardgames-db`)
- **Persistence**: IndexedDB (`localRepository`) + D1 via the Worker API
- **Testing & Quality**: Vitest, TypeScript (`tsc --noEmit`), ESLint

---

## Local Development & Verification

No extra API keys are required to run the frontend locally. The Worker needs `SESSION_SECRET` (set it in `.dev.vars` for local `wrangler dev`, or via `wrangler secret put SESSION_SECRET` for deploys); without it auth fails closed.

```bash
# 1. Install dependencies
npm install

# 2. Run unit & integration tests
npx vitest run

# 3. Validate TypeScript types
npm run lint

# 4. Start the frontend dev server
npm run dev

# 5. Build for production
npm run build
```

> **Deploy Note:** Manual deploy steps live in [DEPLOY.md](./DEPLOY.md) — Worker + D1 + Pages. The legacy Express server (`server.ts`) is reference-only and is not deployed.

---

## Project Structure

```text
├── server.ts                  # Legacy Express reference (not deployed)
├── server/                    # Legacy room manager, matchmaking & store (reference)
├── src/
│   ├── ai/                    # Game AI heuristics (Ludo, Chess, Carrom, Connect 4)
│   ├── design-system/         # Reusable UI components, Pause Modal, Win Celebration
│   ├── engines/               # Pure deterministic rule engines
│   ├── features/              # Screens & game boards (Home, Ludo, Chess, Carrom, Connect 4, Online, Friends, Wallet, Settings)
│   ├── offline/               # IndexedDB repository & offline queue
│   ├── services/              # Audio, haptics, Cloudflare sync, WebSocket client
│   └── shared/                # Types, catalog, economy constants, URL helpers
├── workers/                   # Cloudflare Worker backend (API, auth, D1, rooms)
├── wrangler.toml              # Worker + D1 + Durable Object config
└── tests/                     # Vitest test suites
```

---

## Security Notes

- Never commit `.env`, `.data/`, `.data-test/`, or private service-account credentials.
- All signing secrets (`SESSION_SECRET`, `GOOGLE_CLIENT_ID`) belong in Worker secrets / runtime environment variables — never in the repo. Firebase is fully off: no Firebase config, SDK, or project remains in this version.

## License

© 2026 Md. Abir Hossain. All Rights Reserved. Ownership fingerprint: `BG-AH-2026-3E9C8D6935BCFAF3`

BoardGames is **proprietary software** — it is not open source. This
repository is public for viewing and personal, non-commercial learning
only; no license or permission is granted by its public availability.

Without prior written permission from Md. Abir Hossain, the following are
strictly prohibited: commercial use, copying, redistribution,
modification or derivative works, rewriting/porting to another language
or platform, hosting or deploying an instance or clone, rebranding or
presenting this work as your own, and selling or sublicensing.

Protected under the Copyright Act, 2023 of Bangladesh (Act No. 34 of 2023) and applicable
international copyright laws. Unauthorized use may result in legal
action. See [LICENSE](./LICENSE) for the full terms. Permission
requests: hossainabirdev@gmail.com

<!-- © Md. Abir Hossain — BoardGames — BG-AH-2026-3E9C8D6935BCFAF3 — do not remove -->
