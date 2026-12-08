# BoardVerse Cloudflare Workers & Durable Objects (Phase 7)

This directory holds shared contract types (`shared-contracts.ts`) and will house the Cloudflare Workers API gateway (`workers/api`), Durable Objects multiplayer coordinator (`workers/multiplayer`), and Cloudflare Queue consumers (`workers/queues`) scheduled for Phase 7.

In Phase 1, the frontend communicates strictly through the `BackendAdapter` interface in `src/services/backend/backendAdapter.ts`, which explicitly reports `isConnected: false` until Workers deployment.
