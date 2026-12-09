# BoardGames — AI Studio upload note

This folder **is** the app now. Firebase is fully off (9 Dec 2026) —
no Firebase config, SDK, or project remains here. The Worker + D1
(`workers/`, `wrangler.toml`) is the backend.

## Uploading to AI Studio

Upload the contents of this folder (the ZIP you received has everything
except `node_modules/` and `dist/` — Studio installs and builds those).
Studio runs it as a Vite + React app (`npm install`, then `npm run build`).

## What works in the Studio preview — and what does not

- **Works:** offline games vs AI (Ludo, Chess, Carrom, Connect 4),
  Pass & Play, guest profile, coins wallet (local). These run fully
  in the browser on IndexedDB. Test these first in the preview.
- **Does NOT work in the preview:** login / register, Google sign-in,
  leaderboard sync, friends invites, online rooms. The preview has no
  Worker backend, so `/api/*` calls have nowhere to go. That is
  expected — it is not a bug in the preview.
- **To make those work:** deploy the Worker + D1 + Pages first, using
  [DEPLOY.md](./DEPLOY.md), then set the frontend env var
  `VITE_BOARDGAMES_API_URL` to your Worker URL and rebuild.

## Env vars (only two matter for the frontend)

- `VITE_BOARDGAMES_API_URL` — Worker URL after deploy (unset = same-origin).
- `VITE_GOOGLE_CLIENT_ID` — Google Cloud OAuth client id (unset = Google
  button hidden; email/password + guest still work).

Do NOT paste secrets, cards, or passwords anywhere in Studio chats.
`SESSION_SECRET` lives only in the Worker (`wrangler secret put`).
