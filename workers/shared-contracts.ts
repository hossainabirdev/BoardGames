import type { AiDifficulty, AvatarKey, GameId, GameMode } from '../src/shared/types/domain';

export type AuthProviderKind = 'email_password' | 'firebase_google' | 'cloudflare_oidc';

export interface ApiResponse<T> {
  ok: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    retryAfterSeconds?: number;
    remainingAttempts?: number;
  };
}

export interface SocialAuthExchangeRequest {
  idToken: string;
  avatarKey?: AvatarKey;
  countryCode?: string;
}

export interface LeaderboardQuery {
  gameId?: GameId | 'all';
}

export interface JoinMatchmakingRequest {
  gameId: GameId;
  matchFormat: string;
  allowBotFallback: boolean;
  preferredBotDifficulty?: AiDifficulty;
}

export interface CreatePrivateRoomRequest {
  gameId: GameId;
  matchFormat: string;
  turnstileToken?: string;
}

export interface PrivateRoomSummary {
  roomId: string;
  roomCode: string;
  gameId: GameId;
  matchFormat: string;
  hostUserId: string;
  status: 'waiting' | 'active' | 'closed' | 'expired';
  maxPlayers: number;
  expiresAt: number;
}

export interface MatchCompletionQueueMessage {
  eventId: string;
  matchId: string;
  gameId: GameId;
  mode: GameMode;
  matchFormat: string;
  isBotMatch: boolean;
  aiDifficulty?: AiDifficulty;
  durationSeconds: number;
  endedAt: number;
  players: Array<{
    userId: string | null;
    botId: string | null;
    seatIndex: number;
    outcome: 'win' | 'loss' | 'draw' | 'abandoned';
    score: number;
  }>;
}
