# BoardGames Official Chess Ruleset (Standard FIDE Rules via `chess.js`)

## 1. Board & Pieces
- Standard 8×8 grid (`a1`–`h8`) with all six piece types: King, Queen, Rook, Bishop, Knight, and Pawn.
- White moves first.

## 2. Complete Legal Rules
- **Legal Move Validation**: Enforces piece movement geometry and prohibits moves leaving the own King in check.
- **Special Moves**:
  - Kingside (`O-O`) and Queenside (`O-O-O`) Castling when King and Rook have not moved, squares between are empty, and King does not start in, pass through, or land in check.
  - En Passant pawn capture immediately following an opponent's two-square pawn advance.
  - Pawn Promotion to Queen, Rook, Bishop, or Knight upon reaching the 8th/1st rank.
- **End & Draw Conditions**:
  - Checkmate (win/loss)
  - Stalemate (draw)
  - Threefold Repetition (draw)
  - Fifty-Move Rule (draw)
  - Insufficient Material (K vs K, K+B vs K, K+N vs K, K+B vs K+B same color) (draw)
  - Optional Chess Clock flag (timeout loss)
