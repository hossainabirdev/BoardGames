# BoardVerse — Classic Tabletop & Strategy Arena

BoardVerse is a full-stack multiplayer and offline tabletop gaming platform built with React 19, TypeScript, Tailwind CSS v4, Express, WebSockets (`ws`), IndexedDB, and Firebase Firestore.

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

BoardVerse reserves catalog slots (`05+`) for upcoming games:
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
- **Backend**: Node.js, Express, WebSockets (`ws`)
- **Persistence**: IndexedDB (`localRepository`) + Firebase Auth & Firestore (`firebase-applet-config.json`)
- **Testing & Quality**: Vitest, TypeScript (`tsc --noEmit`), ESLint Security Rules (`@firebase/eslint-plugin-security-rules`)

---

## Local Development & Verification

No extra API keys or secret files are required to run BoardVerse locally—Firebase client settings are bundled in `firebase-applet-config.json` and session signing automatically falls back to a secure runtime key during development.

```bash
# 1. Install dependencies
npm install

# 2. Run unit & integration tests
npx vitest run

# 3. Validate TypeScript types & Firestore security rules
npm run lint
npx eslint firestore.rules

# 4. Start full-stack dev server (Express + Vite + WebSocket on port 3000)
npm run dev

# 5. Build & start for production
npm run build
npm start
```

> **Production Note:** When self-hosting outside AI Studio, you can optionally set `PORT` (defaults to `3000`) and a persistent `SESSION_SECRET` (at least 16 characters) in your hosting environment.

---

## Project Structure

```text
├── server.ts                  # Express + WebSocket server & API routes
├── server/                    # Multiplayer room manager, matchmaking & store
├── src/
│   ├── ai/                    # Game AI heuristics (Ludo, Chess, Carrom, Connect 4)
│   ├── design-system/         # Reusable UI components, Pause Modal, Win Celebration
│   ├── engines/               # Pure deterministic rule engines
│   ├── features/              # Screens & game boards (Home, Ludo, Chess, Carrom, Connect 4, Online, Friends, Wallet, Settings)
│   ├── offline/               # IndexedDB repository & offline queue
│   ├── services/              # Audio, haptics, Firebase sync, WebSocket client
│   └── shared/                # Types, catalog, economy constants, URL helpers
├── tests/                     # Vitest test suites
├── firestore.rules            # Hardened Firestore security rules
└── firebase-blueprint.json    # Firestore schema blueprint
```

---

## Security Notes

- Never commit `.env`, `.data/`, `.data-test/`, or private service-account credentials.
- Client Firebase configuration lives safely in `firebase-applet-config.json`; all sensitive signing secrets belong in runtime environment variables.
