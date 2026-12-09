// BoardGames Cloudflare version — legacy Express reference server only.
// Firebase is OFF (user decision, 9 Dec 2026). This file used to verify
// Google ID tokens with firebase-admin; firebase-admin is no longer
// installed and the Firebase project/config files are deleted.
// Google sign-in now lives in the Worker (workers/google.ts: GIS + JWKS).
// The legacy /api/auth/google route in server.ts calls this and will
// throw this clear error instead of silently using Firebase.

export interface VerifiedSocialIdentity {
  provider: 'google';
  subject: string;
  email: string;
  displayName?: string;
}

export async function verifyGoogleIdToken(_idToken: string): Promise<VerifiedSocialIdentity> {
  throw new Error(
    'Google sign-in moved to the Cloudflare Worker (GIS + JWKS). ' +
      'The legacy Express server no longer verifies tokens — Firebase is off.',
  );
}
