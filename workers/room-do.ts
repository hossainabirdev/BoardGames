// BoardGames Cloudflare version — Room Durable Object (PLACEHOLDER).
//
// This class exists so wrangler.toml's `durable_objects` binding resolves
// and `wrangler deploy` accepts the config while the room port is in
// progress. Every request currently answers 501 ROOM_SERVICE_PENDING.
//
// The real implementation ports server/roomManager.ts (1,477 lines) here:
// one Durable Object instance per room, WebSocket hibernation via
// `state.acceptWebSocket` / `webSocketMessage`, room state in DO storage,
// matchmaking tickets + invites + presence metadata in D1, and the same
// game-engine/AI imports (pure TS, already Worker-compatible). It will
// replace this file wholesale; workers/index.ts already routes /ws and all
// /api/rooms/* + /api/matchmaking/* + /api/invites/* calls to it through
// workers/rooms.ts.

import type { DurableObjectState, Env } from './cf-types';

export class RoomDurableObject {
  private state: DurableObjectState;
  private env: Env;

  constructor(state: DurableObjectState, env: Env) {
    this.state = state;
    this.env = env;
  }

  async fetch(_request: Request): Promise<Response> {
    return new Response(
      JSON.stringify({
        ok: false,
        error: {
          code: 'ROOM_SERVICE_PENDING',
          message:
            'Online rooms are not yet available in the Cloudflare version (room Durable Object port in progress).',
        },
      }),
      { status: 501, headers: { 'content-type': 'application/json' } },
    );
  }
}
