# BoardGames Official Carrom Ruleset (Standard Tournament Profile)

## 1. Board & Equipment
- Square playing surface (`1000 × 1000` normalized units, inner cushion bounds `[60, 940]`).
- 4 corner pockets (`radius = 30`) at `(94, 94)`, `(906, 94)`, `(94, 906)`, `(906, 906)`.
- 19 coins + 1 striker:
  - **9 White coins** (Team 0: Seat 0 in Singles; Seats 0 & 2 in Doubles)
  - **9 Black coins** (Team 1: Seat 1 in Singles; Seats 1 & 3 in Doubles)
  - **1 Red Queen** (`queen`)
  - **1 Striker** (`striker`)

## 2. Standard Rules & Queen State Machine
1. **Legal Striker Placement**: The active player places the striker on their own baseline (`[220, 780]`) such that it does not overlap any coin currently on the board.
2. **Turn Continuation**:
   - Pocketing one or more **own coins** without committing a striker foul continues the player's turn.
   - Pocketing only opponent coins (or no own coins) ends the turn.
3. **Queen Rules (`on_board` → `pending_cover` → `covered`)**:
   - Pocketing the **Queen** sets `queenState = 'pending_cover'` for the active team.
   - If the player also pockets an **own coin in the same shot**, the Queen is immediately **covered** (`covered`).
   - Otherwise, the player receives a **cover shot** (bonus turn). If they pocket an own coin cleanly on the cover shot, the Queen becomes **covered**.
   - If the cover shot fails to pocket an own coin, or commits a foul, the Queen is **returned to the center** (`on_board`).
   - A team cannot win by pocketing their final own coin while the Queen remains `on_board` (uncovered); if they sink their last coin with the Queen uncovered on the board, that final coin is returned to the center and the turn passes.
4. **Striker Pocket Foul**:
   - Pocketing the striker ends the turn immediately, returns any `pending_cover` Queen to the center, and returns **one already-pocketed own coin** (if any) to the center as a penalty.
5. **Winning & Scoring**:
   - First team to clear all **9 own coins** with no pending uncovered Queen wins the match.
   - Match score equals remaining opponent coins on the board, plus **+3 bonus points** if the winning team covered the Queen.
