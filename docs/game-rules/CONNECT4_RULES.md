# Connect 4 — Official BoardVerse Rules Specification

## 1. Board & Discs
- Vertical grid of **7 columns** (`0..6`) and **6 rows** (`0` = top, `5` = bottom), totaling **42 cells**.
- **Player 1** uses **Crimson Red** discs (`1`) and always moves first.
- **Player 2** uses **Solar Gold** discs (`2`).

## 2. Gravity & Turn Flow
- On each turn, the active player chooses any non-full column (`0..6`).
- The disc falls straight down to the lowest unoccupied row in that column (`getDropRowForColumn`).
- Choosing a full column or an out-of-range column is illegal and rejected by the engine.

## 3. Win & Draw Conditions
- **Win**: First player to connect **4 or more** of their own discs consecutively in any straight line:
  - Horizontal (`—`)
  - Vertical (`|`)
  - Ascending Diagonal (`/`)
  - Descending Diagonal (`\`)
- **Draw**: If all 42 cells are filled without either player achieving 4-in-a-row, the match ends in a Draw.

## 4. Modes & Difficulty
- **Offline vs AI**: 4 genuine AI levels (`easy`, `medium`, `hard`, `expert`) powered by center-first Alpha-Beta Minimax with transposition caching.
- **Offline Pass-and-Play**: Local 2-player turn alternation on one device with optional Undo and instant Rematch.
- **Online Quick Match & Private Room**: Supported via authoritative server state in Phase 7.
