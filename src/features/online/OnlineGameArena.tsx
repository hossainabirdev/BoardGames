import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Square } from 'chess.js';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Flag,
  Link2,
  Play,
  RotateCcw,
  Users,
  Wifi,
} from 'lucide-react';
import { Avatar } from '../../design-system/components/Avatar';
import { Button } from '../../design-system/components/Button';
import { CountryFlag } from '../../design-system/components/CountryFlag';
import { MatchChatBox } from '../../design-system/components/MatchChatBox';
import { MatchPlayersBar } from '../../design-system/components/MatchPlayersBar';
import { WinCelebration } from '../../design-system/components/WinCelebration';
import type { CarromFrameCoin, CarromShotParams } from '../../engines/carrom/carromPhysics';
import {
  findLegalBaselinePosition,
  getRemainingCoinsCount,
} from '../../engines/carrom/carromRules';
import {
  createChessInstance,
  getLegalTargetsForSquare,
  type ChessLegalTarget,
  type ChessPromotionPiece,
} from '../../engines/chess/chessEngine';
import type { RecordMatchInput, RecordMatchResult } from '../../offline/repositories/localRepository';
import { soundService } from '../../services/audio/soundService';
import { backendAdapter } from '../../services/backend/backendAdapter';
import { realtimeClient } from '../../services/backend/realtimeClient';
import { hapticService } from '../../services/haptics/hapticService';
import { ACHIEVEMENT_CATALOG } from '../../shared/constants/achievements';
import { getGameById } from '../../shared/constants/games';
import { buildShareUrl } from '../../shared/utils/appUrl';
import type { PlayerProfile } from '../../shared/types/domain';
import type {
  MatchChatMessage,
  OnlineGameAction,
  OnlineRoomSnapshot,
} from '../../shared/types/multiplayer';
import { CarromBoardCanvas } from '../carrom/CarromBoardCanvas';
import { ChessBoard } from '../chess/ChessBoard';
import { Connect4Board } from '../connect4/Connect4Board';
import { LudoBoard } from '../ludo/LudoBoard';
import { LudoDice } from '../ludo/LudoDice';

interface OnlineGameArenaProps {
  initialRoom: OnlineRoomSnapshot;
  profile: PlayerProfile;
  onRecordMatch: (input: RecordMatchInput) => Promise<RecordMatchResult>;
  onExit: () => void;
}

export function OnlineGameArena({
  initialRoom,
  profile,
  onRecordMatch,
  onExit,
}: OnlineGameArenaProps) {
  const [room, setRoom] = useState<OnlineRoomSnapshot>(initialRoom);
  const [actionError, setActionError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);
  const [newlyUnlockedIds, setNewlyUnlockedIds] = useState<string[]>([]);
  const [latestChatMsg, setLatestChatMsg] = useState<MatchChatMessage | null>(null);

  // Chess interactive state
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [legalTargets, setLegalTargets] = useState<ChessLegalTarget[]>([]);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: Square;
    to: Square;
  } | null>(null);

  // Carrom baseline & shot animation playback
  const [strikerOffset, setStrikerOffset] = useState(0);
  const [animCoins, setAnimCoins] = useState<CarromFrameCoin[] | null>(null);
  const [isAnimatingShot, setIsAnimatingShot] = useState(false);
  const lastPlaybackSeqRef = useRef<number>(initialRoom.seq);
  const recordedMatchKeyRef = useRef<string | null>(null);

  const sessionUser = backendAdapter.getSessionUser();
  const myUserId = sessionUser?.userId ?? profile.playerId;

  const mySeat = useMemo(
    () => room.seats.find((s) => !s.isBot && s.userId === myUserId) ?? room.seats[0],
    [room.seats, myUserId],
  );
  const isHost = room.hostUserId === myUserId;
  const gameMeta = getGameById(room.gameId);

  // Subscribe to WebSocket room updates + fallback sync polling
  useEffect(() => {
    realtimeClient.subscribeRoom(room.roomId);

    const unsubRoom = realtimeClient.onRoomState((nextRoom) => {
      if (nextRoom.roomId !== room.roomId) return;
      setRoom((prev) => (nextRoom.seq >= prev.seq ? nextRoom : prev));
      setActionError(null);
    });

    const unsubChat = realtimeClient.onRoomChat((roomId, chatMsg) => {
      if (roomId !== room.roomId) return;
      setLatestChatMsg(chatMsg);
    });

    const unsubErr = realtimeClient.onError((err) => {
      if (!err.roomId || err.roomId === room.roomId) {
        setActionError(err.message);
      }
    });

    return () => {
      unsubRoom();
      unsubChat();
      unsubErr();
      realtimeClient.unsubscribeRoom(room.roomId);
    };
  }, [room.roomId]);

  // Reset Chess selection when FEN changes
  const chessFen =
    room.gameEnvelope?.gameId === 'chess' ? room.gameEnvelope.state.snapshot.fen : null;
  useEffect(() => {
    setSelectedSquare(null);
    setLegalTargets([]);
    setPendingPromotion(null);
  }, [chessFen]);

  // Animate Carrom shot frames whenever server sends new frames
  useEffect(() => {
    if (room.gameEnvelope?.gameId !== 'carrom') return;
    const frames = room.gameEnvelope.lastShotFrames;
    if (!frames || frames.length === 0 || room.seq === lastPlaybackSeqRef.current) {
      return;
    }
    lastPlaybackSeqRef.current = room.seq;
    setIsAnimatingShot(true);
    let idx = 0;
    let rafId = 0;
    const step = () => {
      if (idx < frames.length) {
        setAnimCoins(frames[idx]);
        idx += 1;
        rafId = window.requestAnimationFrame(step);
      } else {
        setAnimCoins(null);
        setIsAnimatingShot(false);
      }
    };
    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [room.gameEnvelope, room.seq]);

  // Record finished match once per match start timestamp
  useEffect(() => {
    if (room.status !== 'finished') return;
    const matchKey = `${room.roomId}:${room.startedAt ?? room.createdAt}`;
    if (recordedMatchKeyRef.current === matchKey) return;
    recordedMatchKeyRef.current = matchKey;

    const mySeatIndex = mySeat?.seatIndex ?? 0;
    const isDraw = room.winnerSeatIndices.length === 0;
    const didWin = room.winnerSeatIndices.includes(mySeatIndex);
    const opponentSeat =
      room.seats.find((s) => s.seatIndex !== mySeatIndex) ?? room.seats[1] ?? room.seats[0];

    const durationSeconds =
      room.startedAt && room.endedAt
        ? Math.max(1, Math.round((room.endedAt - room.startedAt) / 1000))
        : 1;

    if (didWin) {
      soundService.playVictory();
      hapticService.success();
    }

    void onRecordMatch({
      gameId: room.gameId,
      mode: room.mode,
      matchFormat: room.matchFormat,
      opponentName: opponentSeat?.displayName ?? 'Online Opponent',
      opponentIsBot: room.isBotMatch,
      aiDifficulty: room.aiDifficulty,
      outcome: isDraw ? 'draw' : didWin ? 'win' : 'loss',
      durationSeconds,
      endedAt: room.endedAt ?? Date.now(),
    }).then((res) => {
      if (res.newlyUnlockedAchievementIds.length > 0) {
        setNewlyUnlockedIds(res.newlyUnlockedAchievementIds);
      }
    });
  }, [room, mySeat, onRecordMatch]);

  const dispatchAction = useCallback(
    async (action: OnlineGameAction) => {
      setActionError(null);
      setSubmitting(true);
      const res = await backendAdapter.performRoomAction(room.roomId, action);
      setSubmitting(false);
      if (!res.ok) {
        setActionError(res.error?.message ?? 'Action rejected by server.');
      } else if (res.data) {
        setRoom((prev) => (res.data!.seq >= prev.seq ? res.data! : prev));
      }
    },
    [room.roomId],
  );

  const handleLeave = async () => {
    soundService.playClick();
    await backendAdapter.leaveRoom(room.roomId);
    onExit();
  };

  const handleCopy = async (type: 'code' | 'link') => {
    soundService.playClick();
    const text =
      type === 'code'
        ? room.roomCode ?? ''
        : buildShareUrl({ room: room.roomCode ?? '' });
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      window.setTimeout(() => setCopiedType(null), 1800);
    } catch {
      setActionError(`Share ${type === 'code' ? 'Code' : 'Link'}: ${text}`);
    }
  };

  // WAITING LOBBY (Online Private Room)
  if (room.status === 'waiting') {
    const allJoined = room.seats.length >= room.maxPlayers;
    const allReady = room.seats.every((s) => s.ready);

    return (
      <div className="min-h-[100dvh] bg-[#f5f7fb] dark:bg-[#080e1a] text-slate-900 dark:text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#11192a] border border-slate-200 dark:border-slate-800 shadow-xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <Button variant="ghost" size="sm" onClick={() => void handleLeave()}>
              <ArrowLeft size={16} />
              Leave Lobby
            </Button>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-blue-500/10 text-blue-700 dark:text-blue-300">
              0{gameMeta?.order ?? 1}. {gameMeta?.name ?? room.gameId} · {room.matchFormat}
            </span>
          </div>

          {room.roomCode && (
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-center space-y-2.5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Private Room Invite Code (Free Entry)
              </p>
              <p className="text-3xl font-mono font-extrabold tracking-[0.22em] text-slate-900 dark:text-slate-100">
                {room.roomCode}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void handleCopy('code')}
                >
                  {copiedType === 'code' ? <Check size={14} /> : <Copy size={14} />}
                  {copiedType === 'code' ? 'Code Copied' : 'Copy Code'}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void handleCopy('link')}
                >
                  {copiedType === 'link' ? <Check size={14} /> : <Link2 size={14} />}
                  {copiedType === 'link' ? 'Link Copied' : 'Copy Invite Link'}
                </Button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Users size={14} />
                Players ({room.seats.length} / {room.maxPlayers})
              </span>
              <span>{allJoined ? 'Lobby Full' : 'Waiting for friends...'}</span>
            </div>

            <div className="space-y-2">
              {Array.from({ length: room.maxPlayers }).map((_, idx) => {
                const seat = room.seats[idx];
                if (!seat) {
                  return (
                    <div
                      key={idx}
                      className="p-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-400 flex items-center justify-between"
                    >
                      <span>Seat {idx + 1} · Open slot</span>
                      <span>Share room code</span>
                    </div>
                  );
                }

                return (
                  <div
                    key={seat.userId}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar avatarKey={seat.avatarKey} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate flex items-center gap-1.5">
                          <CountryFlag
                            countryCode={seat.countryCode ?? (seat.userId === myUserId ? profile.countryCode : 'GLOBAL')}
                            size="xs"
                          />
                          <span className="truncate">{seat.displayName}</span>
                          {seat.userId === room.hostUserId && (
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-700 dark:text-blue-300">
                              HOST
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Seat {seat.seatIndex + 1}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${
                        seat.ready
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {seat.ready ? 'Ready' : 'Not Ready'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {actionError && (
            <p className="text-xs text-rose-600 dark:text-rose-400">{actionError}</p>
          )}

          <div className="flex flex-col sm:flex-row gap-2.5">
            {!isHost && mySeat && (
              <Button
                variant={mySeat.ready ? 'secondary' : 'primary'}
                fullWidth
                onClick={() => void backendAdapter.setRoomReady(room.roomId, !mySeat.ready)}
              >
                {mySeat.ready ? 'Unmark Ready' : 'Mark Ready'}
              </Button>
            )}
            {isHost && (
              <Button
                variant="primary"
                fullWidth
                disabled={!allJoined || !allReady}
                onClick={() =>
                  void backendAdapter.startPrivateRoom(room.roomId).then((res) => {
                    if (!res.ok) setActionError(res.error?.message ?? 'Cannot start match.');
                  })
                }
              >
                <Play size={16} />
                {allJoined && allReady
                  ? 'Start Match'
                  : !allJoined
                    ? `Waiting (${room.seats.length}/${room.maxPlayers})`
                    : 'Waiting for Ready'}
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const envelope = room.gameEnvelope;
  const mySeatIdx = mySeat?.seatIndex ?? 0;
  const isFinished = room.status === 'finished';

  return (
    <div className="h-[100dvh] w-full overflow-hidden bg-[#f5f7fb] dark:bg-[#080e1a] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Compact Top Bar */}
      <header className="shrink-0 h-12 px-3 sm:px-5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d1424] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => void handleLeave()}
          className="min-h-[38px] px-2.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft size={15} />
          <span>Leave</span>
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs sm:text-sm font-bold truncate">
            0{gameMeta?.order ?? 1}. {gameMeta?.name ?? room.gameId}
          </span>
          <span className="text-[11px] px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-700 dark:text-blue-300 font-semibold whitespace-nowrap shrink-0">
            {room.mode === 'online_private' ? 'Private' : 'Online'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 shrink-0">
          <Wifi size={14} className="text-emerald-500" />
          <span className="hidden sm:inline tabular-nums">Sync #{room.seq}</span>
        </div>
      </header>

      {/* Stable Symmetric Online VS Matchup Bar */}
      <div className="shrink-0 py-2 bg-white/80 dark:bg-[#0d1424]/80 border-b border-slate-200/70 dark:border-slate-800/70">
        <MatchPlayersBar
          players={room.seats.map((seat) => {
            let isActive = false;
            let accentHex: string | undefined;
            if (envelope?.gameId === 'ludo') {
              isActive = !isFinished && envelope.state.currentTurnIndex === seat.seatIndex;
              const pColor = envelope.state.players[seat.seatIndex]?.color;
              accentHex =
                pColor === 'red'
                  ? '#e11d48'
                  : pColor === 'green'
                    ? '#16a34a'
                    : pColor === 'yellow'
                      ? '#eab308'
                      : pColor === 'purple'
                        ? '#9333ea'
                        : pColor === 'orange'
                          ? '#ea580c'
                          : '#2563eb';
            } else if (envelope?.gameId === 'chess') {
              const seatColor = seat.seatIndex === 0 ? 'w' : 'b';
              isActive = !isFinished && envelope.state.snapshot.turn === seatColor;
              accentHex = seat.seatIndex === 0 ? '#f8fafc' : '#0f172a';
            } else if (envelope?.gameId === 'carrom') {
              isActive = !isFinished && envelope.state.currentTurnIndex === seat.seatIndex;
              accentHex = seat.seatIndex % 2 === 0 ? '#f5e6c8' : '#1e293b';
            } else if (envelope?.gameId === 'connect4') {
              isActive = !isFinished && envelope.state.currentTurn - 1 === seat.seatIndex;
              accentHex = seat.seatIndex === 0 ? '#e11d48' : '#f59e0b';
            }

            const isSelf = seat.userId === myUserId;
            return {
              id: seat.userId,
              name: seat.displayName,
              avatarKey: seat.avatarKey,
              countryCode: seat.isBot
                ? undefined
                : seat.countryCode ?? (isSelf ? profile.countryCode : 'GLOBAL'),
              isBot: seat.isBot,
              isSelf,
              isActiveTurn: isActive,
              connected: seat.connected,
              accentHex,
              subtitle: isActive
                ? isSelf
                  ? 'Your Turn'
                  : 'Playing Turn'
                : isSelf
                  ? 'You'
                  : 'Opponent',
            };
          })}
        />
      </div>

      {actionError && (
        <div className="shrink-0 mx-auto mt-2 px-3 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-medium text-rose-700 dark:text-rose-300">
          {actionError}
        </div>
      )}

      {/* Main Board Canvas */}
      <main className="flex-1 min-h-0 flex flex-col items-center justify-center p-3 sm:p-5 overflow-hidden">
        {envelope?.gameId === 'ludo' && (
          <div className="w-full max-w-[min(92vw,520px)] flex flex-col items-center gap-3">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300 text-center">
              {envelope.state.lastActionSummary}
            </p>
            <div className="w-full aspect-square max-h-[62dvh]">
              <LudoBoard
                state={envelope.state}
                isHumanTurn={
                  !isFinished &&
                  envelope.state.currentTurnIndex === mySeatIdx &&
                  envelope.state.phase === 'awaiting_move' &&
                  !submitting
                }
                onSelectPiece={(pieceIndex) => {
                  soundService.playClick();
                  void dispatchAction({ type: 'ludo:move', pieceIndex });
                }}
              />
            </div>
            <div className="flex items-center gap-3">
              <LudoDice
                value={envelope.state.diceValue}
                rolling={submitting}
                canRoll={
                  !isFinished &&
                  envelope.state.currentTurnIndex === mySeatIdx &&
                  envelope.state.phase === 'awaiting_roll'
                }
                activeColor={envelope.state.players[envelope.state.currentTurnIndex].color}
                onRoll={() => {
                  soundService.playDiceRoll();
                  void dispatchAction({ type: 'ludo:roll' });
                }}
              />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {envelope.state.currentTurnIndex === mySeatIdx
                  ? envelope.state.phase === 'awaiting_roll'
                    ? 'Your Roll'
                    : 'Pick a Highlighted Pawn'
                  : `${envelope.state.players[envelope.state.currentTurnIndex].name}'s Turn`}
              </span>
            </div>
          </div>
        )}

        {envelope?.gameId === 'chess' && (() => {
          const snap = envelope.state.snapshot;
          const myColor = mySeatIdx === 0 ? 'w' : 'b';
          const isMyTurn = !isFinished && snap.turn === myColor && !submitting;
          const chessHelper = createChessInstance(snap.fen);

          const handleSquareClick = (square: Square) => {
            if (!isMyTurn) return;
            const target = legalTargets.find((t) => t.to === square);
            if (selectedSquare && target) {
              if (target.isPromotion) {
                setPendingPromotion({ from: selectedSquare, to: square });
                return;
              }
              soundService.playChessMove(target.isCapture);
              void dispatchAction({
                type: 'chess:move',
                from: selectedSquare,
                to: square,
              });
              return;
            }
            const piece = chessHelper.get(square);
            if (piece && piece.color === myColor) {
              soundService.playClick();
              setSelectedSquare(square);
              setLegalTargets(getLegalTargetsForSquare(chessHelper, square));
            } else {
              setSelectedSquare(null);
              setLegalTargets([]);
            }
          };

          return (
            <div className="w-full max-w-[min(92vw,520px)] flex flex-col items-center gap-2.5">
              <div className="w-full flex items-center justify-between text-xs">
                <span className="font-semibold">
                  {isFinished
                    ? 'Match Completed'
                    : isMyTurn
                      ? `Your Turn (${myColor === 'w' ? 'White' : 'Black'})`
                      : `Opponent's Turn`}
                </span>
                {!isFinished && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void dispatchAction({ type: 'chess:resign' })}
                  >
                    <Flag size={13} />
                    Resign
                  </Button>
                )}
              </div>

              <div className="w-full aspect-square max-h-[66dvh]">
                <ChessBoard
                  snapshot={snap}
                  selectedSquare={selectedSquare}
                  legalTargets={legalTargets}
                  interactive={isMyTurn}
                  onSquareClick={handleSquareClick}
                />
              </div>

              {pendingPromotion && (
                <div className="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg">
                  <span className="text-xs font-semibold">Promote to:</span>
                  {(['q', 'r', 'b', 'n'] as ChessPromotionPiece[]).map((p) => (
                    <Button
                      key={p}
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        const promo = pendingPromotion;
                        setPendingPromotion(null);
                        void dispatchAction({
                          type: 'chess:move',
                          from: promo.from,
                          to: promo.to,
                          promotion: p,
                        });
                      }}
                    >
                      {p.toUpperCase()}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          );
        })()}

        {envelope?.gameId === 'carrom' && (() => {
          const st = envelope.state;
          const activePlayer = st.players[st.currentTurnIndex];
          const isMyTurn =
            !isFinished &&
            st.currentTurnIndex === mySeatIdx &&
            !isAnimatingShot &&
            !submitting;
          const displayCoins = animCoins ?? st.coins;
          const strikerSpot = findLegalBaselinePosition(
            st.coins,
            activePlayer.baselineSide,
            strikerOffset,
          );
          const whiteLeft = getRemainingCoinsCount(st.coins, 'white');
          const blackLeft = getRemainingCoinsCount(st.coins, 'black');

          return (
            <div className="w-full max-w-[min(92vw,520px)] flex flex-col items-center gap-2.5">
              <div className="w-full flex items-center justify-between text-xs font-semibold tabular-nums">
                <span>White Left: {whiteLeft}</span>
                <span className="truncate max-w-[50%] text-center text-slate-600 dark:text-slate-300">
                  {st.lastActionSummary}
                </span>
                <span>Black Left: {blackLeft}</span>
              </div>

              <div className="w-full aspect-square max-h-[60dvh]">
                <CarromBoardCanvas
                  coins={displayCoins}
                  strikerPos={{ x: strikerSpot.x, y: strikerSpot.y }}
                  activeSide={activePlayer.baselineSide}
                  interactive={isMyTurn}
                  showAimGuide
                  onTapBaseline={(offset) => setStrikerOffset(offset)}
                  onShoot={(shot: CarromShotParams) => {
                    soundService.playCarromStrike();
                    void dispatchAction({ type: 'carrom:shot', shot });
                  }}
                />
              </div>

              {isMyTurn && (
                <div className="w-full flex items-center gap-2 px-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setStrikerOffset((v) => Math.max(-1, v - 0.15))}
                  >
                    <ChevronLeft size={14} />
                  </Button>
                  <input
                    type="range"
                    min={-1}
                    max={1}
                    step={0.05}
                    value={strikerOffset}
                    aria-label="Position striker along baseline"
                    onChange={(e) => setStrikerOffset(Number(e.target.value))}
                    className="flex-1 accent-blue-600"
                  />
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setStrikerOffset((v) => Math.min(1, v + 0.15))}
                  >
                    <ChevronRight size={14} />
                  </Button>
                </div>
              )}
            </div>
          );
        })()}

        {envelope?.gameId === 'connect4' && (() => {
          const st = envelope.state;
          const isMyTurn =
            !isFinished && st.currentTurn - 1 === mySeatIdx && !submitting;
          const lastMove =
            st.moveHistory.length > 0
              ? st.moveHistory[st.moveHistory.length - 1]
              : null;

          return (
            <div className="w-full max-w-[min(94vw,520px)] flex flex-col items-center gap-3">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 text-center">
                {st.lastActionSummary}
              </p>
              <Connect4Board
                board={st.board}
                currentTurn={st.currentTurn}
                winningCells={st.winningCells}
                lastMove={lastMove}
                interactive={isMyTurn}
                onDropColumn={(col) => {
                  soundService.playDiscDrop();
                  void dispatchAction({ type: 'connect4:drop', col });
                }}
              />
            </div>
          );
        })()}
      </main>

      {/* Match Completion & Rematch Overlay */}
      {isFinished && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#11192a] border border-slate-200 dark:border-slate-800 shadow-2xl game-card p-6 text-center space-y-4">
            {(() => {
              const isDraw = room.winnerSeatIndices.length === 0;
              const didWin = room.winnerSeatIndices.includes(mySeatIdx);
              const winnerSeat =
                room.winnerSeatIndices.length > 0
                  ? room.seats[room.winnerSeatIndices[0]]
                  : null;
              return (
                <>
                  <WinCelebration
                    isVictory={!isDraw && didWin}
                    subtitleBadge={!isDraw && didWin ? 'Arena Champion' : undefined}
                  />
                  <h2 className="text-xl font-bold">
                    {isDraw
                      ? 'Match Drawn'
                      : didWin
                        ? 'Victory!'
                        : `${(winnerSeat?.displayName ?? 'Opponent').replace(/\s+Bot$/i, '')} Wins`}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {room.isBotMatch
                      ? 'Match result recorded to your standing.'
                      : 'Verified online match recorded to your profile.'}
                  </p>
                </>
              );
            })()}

            {newlyUnlockedIds.length > 0 && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 space-y-1">
                <p className="font-bold">Achievements Unlocked!</p>
                {newlyUnlockedIds.map((id) => {
                  const def = ACHIEVEMENT_CATALOG.find((a) => a.id === id);
                  return <p key={id}>· {def?.title ?? id}</p>;
                })}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <Button
                variant="primary"
                fullWidth
                disabled={room.rematchVotes.includes(myUserId)}
                onClick={() => {
                  soundService.playClick();
                  void backendAdapter.requestRematch(room.roomId).then((res) => {
                    if (res.ok && res.data) {
                      setRoom(res.data);
                      setNewlyUnlockedIds([]);
                    }
                  });
                }}
              >
                <RotateCcw size={15} />
                {room.rematchVotes.includes(myUserId)
                  ? `Waiting Rematch (${room.rematchVotes.length}/${room.seats.filter((s) => !s.isBot).length})`
                  : 'Play Rematch'}
              </Button>
              <Button variant="secondary" fullWidth onClick={() => void handleLeave()}>
                Exit Room
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Ephemeral Corner Match Chat (vanishes on rematch or exit) */}
      {!isFinished && (
        <MatchChatBox
          resetKey={`${room.roomId}:${room.startedAt ?? room.createdAt}`}
          currentUserId={myUserId}
          currentUserName={mySeat?.displayName ?? profile.displayName}
          currentAvatarKey={mySeat?.avatarKey ?? profile.avatarKey}
          incomingMessage={latestChatMsg}
          onSendMessage={(text) => {
            realtimeClient.sendRoomChat(room.roomId, text);
          }}
          positionClass={
            room.gameId === 'ludo' || room.gameId === 'carrom'
              ? 'bottom-[90px] right-3 sm:bottom-5 sm:right-5'
              : 'bottom-4 right-3 sm:bottom-5 sm:right-5'
          }
        />
      )}
    </div>
  );
}
