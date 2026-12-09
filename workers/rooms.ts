// BoardGames Cloudflare version — room / matchmaking service (STUB).
//
// PLACEHOLDER until the roomManager → Durable Object port lands.
// Every room/matchmaking/invite/WebSocket operation currently answers
// 501 ROOM_SERVICE_PENDING; the rest of the API (auth, wallet, friends,
// leaderboard, sync, support) is fully implemented in workers/index.ts.
//
// The real implementation will be workers/room-do.ts (one Durable Object
// per room, WebSocket hibernation, DO storage) + D1-backed matchmaking
// tickets/invites/presence, ported from server/roomManager.ts (1,477 lines).
// This stub keeps the Worker building and the HTTP surface complete while
// that port is in progress, and keeps non-room routes working by returning
// zero presence instead of throwing.

import type { GameId } from '../src/shared/types/domain';

export class RoomServicePendingError extends Error {
  readonly code = 'ROOM_SERVICE_PENDING';
  readonly status = 501;
  constructor() {
    super(
      'Online rooms and matchmaking are not yet available in the Cloudflare version (room Durable Object port in progress). Offline games, Pass & Play, wallet and account features work normally.',
    );
  }
}

function pending(): never {
  throw new RoomServicePendingError();
}

export interface PresenceCounts {
  onlineUsers: number;
  activeRooms: number;
  waitingPlayers: number;
}

export interface RoomService {
  /** True while the Durable Object port has not landed; room routes answer 501. */
  isPending(): boolean;
  getPresenceCounts(): PresenceCounts;
  getOnlineAvailability(gameId?: GameId): unknown;
  isUserConnected(userId: string): boolean;
  joinMatchmaking(args: Record<string, unknown>): unknown;
  getTicketStatus(ticketId: string, userId: string): unknown;
  leaveMatchmaking(userId: string, ticketId?: string): { cancelled: boolean; reservationKey?: string; gameId?: GameId };
  acceptBotFallback(userId: string, ticketId: string, diff?: unknown): unknown;
  createPrivateRoom(args: Record<string, unknown>): unknown;
  joinPrivateRoomByCode(args: Record<string, unknown>): { error?: { code: string; message: string }; room?: unknown };
  getRoomSnapshot(roomId: string, userId: string): unknown;
  setPlayerReady(roomId: string, userId: string, ready: boolean): { error?: { code: string; message: string }; room?: unknown };
  startPrivateRoom(roomId: string, userId: string): { error?: { code: string; message: string }; room?: unknown };
  leaveRoom(roomId: string, userId: string): { error?: { code: string; message: string }; room?: unknown };
  requestRematch(roomId: string, userId: string): { error?: { code: string; message: string }; room?: unknown };
  performGameAction(roomId: string, userId: string, action: unknown): { error?: { code: string; message: string }; room?: unknown };
  listPendingInvitesForUser(userId: string): unknown[];
  createDirectInvite(args: Record<string, unknown>): { error?: { code: string; message: string }; invite?: unknown };
  respondToDirectInvite(inviteId: string, player: Record<string, unknown>, action: 'accept' | 'decline'): { error?: { code: string; message: string }; room?: unknown; invite?: unknown };
}

export function createRoomServiceStub(): RoomService {
  return {
    isPending(): boolean {
      return true;
    },
    getPresenceCounts(): PresenceCounts {
      return { onlineUsers: 0, activeRooms: 0, waitingPlayers: 0 };
    },
    getOnlineAvailability(_gameId?: GameId): unknown {
      return { onlineUsers: 0, activeRooms: 0, waitingPlayers: 0, gameId: _gameId ?? null };
    },
    isUserConnected(_userId: string): boolean {
      return false;
    },
    joinMatchmaking(_args: Record<string, unknown>): unknown { return pending(); },
    getTicketStatus(_ticketId: string, _userId: string): unknown { return pending(); },
    leaveMatchmaking(_userId: string, _ticketId?: string) { return pending(); },
    acceptBotFallback(_userId: string, _ticketId: string, _diff?: unknown): unknown { return pending(); },
    createPrivateRoom(_args: Record<string, unknown>): unknown { return pending(); },
    joinPrivateRoomByCode(_args: Record<string, unknown>) { return pending(); },
    getRoomSnapshot(_roomId: string, _userId: string): unknown { return pending(); },
    setPlayerReady(_roomId: string, _userId: string, _ready: boolean) { return pending(); },
    startPrivateRoom(_roomId: string, _userId: string) { return pending(); },
    leaveRoom(_roomId: string, _userId: string) { return pending(); },
    requestRematch(_roomId: string, _userId: string) { return pending(); },
    performGameAction(_roomId: string, _userId: string, _action: unknown) { return pending(); },
    listPendingInvitesForUser(_userId: string): unknown[] { return pending(); },
    createDirectInvite(_args: Record<string, unknown>) { return pending(); },
    respondToDirectInvite(_inviteId: string, _player: Record<string, unknown>, _action: 'accept' | 'decline') { return pending(); },
  };
}
