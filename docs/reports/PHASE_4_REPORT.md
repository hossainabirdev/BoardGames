# BoardVerse — Phase 4 Report (Carrom Physics, Rules, AI & Canvas UI)

## Summary
Phase 4 delivers the complete, deterministic Carrom game engine, 2D physics simulation, Red Queen cover state machine, Singles & Doubles modes, 4-difficulty physics-rollout AI, and a responsive fullscreen HTML5 Canvas arena.

## Implemented Components
- **Rules Specification**: `docs/game-rules/CARROM_RULES.md`
- **Deterministic Physics (`src/engines/carrom/carromPhysics.ts`)**:
  - Fixed `1/120s` simulation step with `2` substeps, exponential surface damping, cushion wall restitution (`0.78`), coin-coin elastic impulse (`0.87`) with mass-weighted overlap separation, and deduplicated corner pocket capture.
  - Pure `simulateCarromShot()` output ready for authoritative Cloudflare Durable Object verification in Phase 7.
- **Rules & Queen State Machine (`src/engines/carrom/carromRules.ts`)**:
  - Singles (`1v1`) and Doubles (`2v2` rotating 4-seat baselines: bottom, right, top, left).
  - Full Queen lifecycle (`on_board` → `pending_cover` → `covered`) including same-shot cover, next-shot cover, Queen return on miss/foul, striker foul penalty coin return, and final-coin protection while Queen remains uncovered.
- **4-Level Carrom AI (`src/ai/carrom/carromAi.ts`)**:
  - Legal baseline sampling + ghost-ball cut generation + deterministic physics rollouts (`simulateCarromShot(..., false)`) scaled across `easy`, `medium`, `hard`, and `expert`.
- **Fullscreen Responsive Canvas UI (`src/features/carrom/CarromBoardCanvas.tsx`, `src/features/carrom/CarromGameScreen.tsx`)**:
  - High-DPI rosewood/birchwood canvas auto-fitted to `100dvh`, touch slingshot pull-back aiming, toggleable trajectory guide, baseline striker slider + direct baseline tap placement, Web Audio physics SFX, and local stats/achievement persistence (`carrom_beginner`, `carrom_champion`, `carrom_queen_hunter`, `carrom_perfect_shot`, `carrom_winning_streak`).

## Verification
- Unit tests: `tests/unit/phase4-carrom.test.ts` along with Phase 1–3 suites verified via `npx vitest run`.
- Build & lint verified via Vite production build and TypeScript/ESLint checks.
