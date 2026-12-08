import { useState } from 'react';
import { motion } from 'motion/react';
import { ChevronDown } from 'lucide-react';
import {
  CONNECT4_COLS,
  CONNECT4_ROWS,
  getDropRowForColumn,
  type Connect4Coord,
  type Connect4Disc,
  type Connect4Move,
} from '../../engines/connect4/connect4Engine';

interface Connect4BoardProps {
  board: readonly (readonly Connect4Disc[])[];
  currentTurn: 1 | 2;
  winningCells: readonly Connect4Coord[];
  lastMove: Connect4Move | null;
  interactive: boolean;
  onDropColumn: (col: number) => void;
}

export function Connect4Board({
  board,
  currentTurn,
  winningCells,
  lastMove,
  interactive,
  onDropColumn,
}: Connect4BoardProps) {
  const [hoveredCol, setHoveredCol] = useState<number | null>(null);

  const isWinningCell = (r: number, c: number) =>
    winningCells.some((cell) => cell.row === r && cell.col === c);

  const previewRow =
    interactive && hoveredCol !== null
      ? getDropRowForColumn(board, hoveredCol)
      : -1;

  return (
    <div className="w-full select-none">
      {/* Top Preview Ghost Disc Rail */}
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5 px-2.5 sm:px-3.5 mb-1.5 h-8 sm:h-10 items-center">
        {Array.from({ length: CONNECT4_COLS }).map((_, col) => {
          const canDrop = interactive && getDropRowForColumn(board, col) !== -1;
          const isHovered = hoveredCol === col && canDrop;

          return (
            <div key={col} className="flex items-center justify-center h-full">
              {isHovered ? (
                <motion.div
                  initial={{ y: -6, opacity: 0.7 }}
                  animate={{ y: 0, opacity: 1 }}
                  className={`w-7 h-7 sm:w-9 sm:h-9 rounded-full shadow-md border-2 border-white/85 flex items-center justify-center ${
                    currentTurn === 1
                      ? 'bg-gradient-to-b from-red-400 via-red-600 to-red-800 text-white'
                      : 'bg-gradient-to-b from-yellow-200 via-yellow-400 to-amber-500 text-amber-950'
                  }`}
                >
                  <ChevronDown size={14} strokeWidth={2.5} />
                </motion.div>
              ) : (
                canDrop && (
                  <button
                    type="button"
                    onClick={() => onDropColumn(col)}
                    aria-label={`Drop disc in column ${col + 1}`}
                    className="w-6 h-6 rounded-full text-[11px] font-mono font-bold text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                  >
                    {col + 1}
                  </button>
                )
              )}
            </div>
          );
        })}
      </div>

      {/* Royal Cobalt Glossy Molded Rack (matching Connect 4 Card Art) */}
      <div className="relative rounded-2xl sm:rounded-3xl p-2.5 sm:p-3.5 bg-gradient-to-b from-[#2066ef] via-[#1347bd] to-[#0a2f8a] shadow-[0_16px_38px_rgba(15,43,128,0.42)] border-2 border-[#60a5fa]/50">
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5">
          {Array.from({ length: CONNECT4_COLS }).map((_, col) => {
            const dropRow = getDropRowForColumn(board, col);
            const colInteractive = interactive && dropRow !== -1;

            return (
              <button
                key={col}
                type="button"
                disabled={!colInteractive}
                onMouseEnter={() => setHoveredCol(col)}
                onMouseLeave={() => setHoveredCol((prev) => (prev === col ? null : prev))}
                onFocus={() => setHoveredCol(col)}
                onBlur={() => setHoveredCol((prev) => (prev === col ? null : prev))}
                onClick={() => colInteractive && onDropColumn(col)}
                aria-label={`Column ${col + 1}${colInteractive ? '' : ' (full or unavailable)'}`}
                className={`group flex flex-col gap-1.5 sm:gap-2.5 rounded-xl p-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                  colInteractive
                    ? 'cursor-pointer hover:bg-white/10 active:bg-white/15'
                    : 'cursor-default'
                }`}
              >
                {Array.from({ length: CONNECT4_ROWS }).map((__, row) => {
                  const cell = board[row][col];
                  const isWinCell = isWinningCell(row, col);
                  const isLastDropped =
                    lastMove?.row === row && lastMove?.col === col;
                  const isPreviewTarget =
                    colInteractive && hoveredCol === col && previewRow === row;
                  const dimNonWinning = winningCells.length > 0 && !isWinCell;

                  return (
                    <div
                      key={row}
                      className="relative aspect-square w-full rounded-full bg-[#e8eef9] dark:bg-[#091224] shadow-[inset_0_4px_7px_rgba(8,22,68,0.55)] border-2 border-[#0e39a1] flex items-center justify-center overflow-visible"
                    >
                      {cell === 0 && isPreviewTarget && (
                        <span
                          className={`w-[86%] h-[86%] rounded-full border-2 border-dashed ${
                            currentTurn === 1
                              ? 'border-red-500/80 bg-red-500/20'
                              : 'border-yellow-400/90 bg-yellow-400/25'
                          }`}
                        />
                      )}

                      {cell !== 0 && (
                        <motion.div
                          key={`${row}-${col}-${cell}`}
                          initial={
                            isLastDropped
                              ? { y: `${-(row + 1.5) * 115}%`, scale: 0.96 }
                              : false
                          }
                          animate={{ y: '0%', scale: isWinCell ? 1.05 : 1 }}
                          transition={{
                            type: 'spring',
                            stiffness: 430,
                            damping: 24,
                            mass: 0.9,
                          }}
                          className={`w-[93%] h-[93%] rounded-full shadow-[inset_0_-3px_5px_rgba(0,0,0,0.34),0_2px_4px_rgba(0,0,0,0.3)] flex items-center justify-center transition-opacity ${
                            cell === 1
                              ? 'bg-gradient-to-b from-red-400 via-red-600 to-red-800 border-2 border-red-200/85'
                              : 'bg-gradient-to-b from-yellow-200 via-yellow-400 to-amber-500 border-2 border-yellow-50/95'
                          } ${
                            isWinCell
                              ? 'ring-4 ring-white shadow-[0_0_16px_rgba(255,255,255,0.9)] z-10'
                              : ''
                          } ${dimNonWinning ? 'opacity-55' : 'opacity-100'}`}
                        >
                          <span
                            className={`w-[64%] h-[64%] rounded-full border-2 shadow-inner ${
                              cell === 1
                                ? 'border-red-300/45 bg-red-700/35'
                                : 'border-amber-600/30 bg-yellow-300/40'
                            }`}
                          />
                        </motion.div>
                      )}
                    </div>
                  );
                })}
              </button>
            );
          })}
        </div>
      </div>

      {/* Signature Yellow Bottom Release Bar + Cobalt Stand Feet */}
      <div className="mx-3 h-2 rounded-b-lg bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500 border-x border-b border-amber-700/40 shadow-sm" />
      <div className="flex justify-between px-4 sm:px-6">
        <div className="w-10 sm:w-14 h-2.5 sm:h-3 rounded-b-xl bg-[#0e39a1] border-x border-b border-blue-400/35 shadow-sm" />
        <div className="w-10 sm:w-14 h-2.5 sm:h-3 rounded-b-xl bg-[#0e39a1] border-x border-b border-blue-400/35 shadow-sm" />
      </div>
    </div>
  );
}
