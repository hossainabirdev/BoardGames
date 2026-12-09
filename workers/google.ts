// BoardGames Cloudflare version — Google ID-token verification (WebCrypto JWKS).
//
// WHAT CHANGED, stated plainly (do not skip this when presenting the version):
// The Firebase version verifies Google sign-in with `firebase-admin`
// verifyIdToken — i.e. it verifies a FIREBASE ID token, minted by Firebase
// Auth after the user signs in with Google in the browser. firebase-admin
// does NOT run in Workers, and this version does NOT rebuild Firebase Auth.
// So Google login works differently here, Cloudflare-natively:
//
//   Browser: Google Identity Services (GIS) gives the app a raw GOOGLE ID
//   token (not a Firebase token). The frontend sends that token to
//   POST /api/auth/google (same path, same shape as before).
//   Worker: this file verifies the token directly against Google:
//   fetch Google's JWKS, verify the RS256 signature with WebCrypto, check
//   iss / aud / exp, and use `sub` as the stable Google subject.
//
// Consequences:
//  - The Google OAuth CLIENT ID must be a real Google Cloud OAuth client
//    (GOOGLE_CLIENT_ID env / secret) and the frontend must load GIS with it.
//    There is no Firebase config anywhere in this version.
//  - A Firebase ID token will NOT verify here (wrong issuer/audience) —
//    users must sign in through the new GIS flow. Email/password accounts
//    and guest sessions are unchanged.
//  - `email_verified` IS checked here (the Firebase path relied on Firebase
//    to only mint tokens for Google accounts; with raw Google tokens the
//    check belongs here).

export interface VerifiedSocialIdentity {
  provider: 'google';
  subject: string;
  email: string;
  displayName?: string;
}

interface Jwk {
  kid: string;
  kty: string;
  alg: string;
  use: string;
  n: string;
  e: string;
}

const GOOGLE_JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const GOOGLE_ISSUERS = new Set(['https://accounts.google.com', 'accounts.google.com']);

let cachedKeys: { keys: Jwk[]; fetchedAt: number } | null = null;
const JWKS_TTL_MS = 60 * 60 * 1000;

async function getGoogleKeys(): Promise<Jwk[]> {
  const now = Date.now();
  if (cachedKeys && now - cachedKeys.fetchedAt < JWKS_TTL_MS) return cachedKeys.keys;
  const res = await fetch(GOOGLE_JWKS_URL, { headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error('Unable to fetch Google signing keys.');
  const data = (await res.json()) as { keys?: Jwk[] };
  if (!Array.isArray(data.keys) || data.keys.length === 0) {
    throw new Error('Google signing keys unavailable.');
  }
  cachedKeys = { keys: data.keys, fetchedAt: now };
  return data.keys;
}

function base64UrlToBytes(input: string): Uint8Array {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  const binary = atob(normalized + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export async function verifyGoogleIdToken(
  idToken: string,
  googleClientId: string | undefined,
): Promise<VerifiedSocialIdentity> {
  if (!idToken || typeof idToken !== 'string' || idToken.trim().length < 20) {
    throw new Error('Missing or malformed Google ID token.');
  }
  if (!googleClientId || !googleClientId.trim()) {
    throw new Error(
      'Google sign-in is not configured on this server (GOOGLE_CLIENT_ID is missing).',
    );
  }
  const clientId = googleClientId.trim();
  const token = idToken.trim();
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Malformed Google ID token.');

  let header: { kid?: string; alg?: string };
  let payload: {
    iss?: string;
    aud?: string;
    sub?: string;
    email?: string;
    email_verified?: boolean | string;
    name?: string;
    exp?: number;
  };
  try {
    header = JSON.parse(new TextDecoder().decode(base64UrlToBytes(parts[0] as string))) as {
      kid?: string;
      alg?: string;
    };
    payload = JSON.parse(new TextDecoder().decode(base64UrlToBytes(parts[1] as string))) as typeof payload;
  } catch {
    throw new Error('Malformed Google ID token.');
  }
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported Google ID token signing algorithm.');
  }

  const keys = await getGoogleKeys();
  const jwk = keys.find((k) => k.kid === header.kid && k.alg === 'RS256');
  if (!jwk) throw new Error('Unknown Google signing key.');

  const key = await crypto.subtle.importKey(
    'jwk',
    { kty: 'RSA', alg: 'RS256', n: jwk.n, e: jwk.e, ext: true },
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  const signature = base64UrlToBytes(parts[2] as string);
  const signed = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
  // Copy into a fresh Uint8Array so its buffer is a plain ArrayBuffer
  // (crypto.subtle.verify requires a BufferSource, not ArrayBufferLike).
  const sigCopy = new Uint8Array(signature.length);
  sigCopy.set(signature);
  const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, sigCopy, signed);
  if (!valid) throw new Error('Google ID token signature verification failed.');

  if (!payload.iss || !GOOGLE_ISSUERS.has(payload.iss)) {
    throw new Error('Google ID token issuer is not trusted.');
  }
  if (payload.aud !== clientId) {
    throw new Error('Google ID token audience does not match this app.');
  }
  if (typeof payload.exp !== 'number' || payload.exp * 1000 < Date.now()) {
    throw new Error('Google ID token has expired.');
  }
  if (!payload.sub) throw new Error('Google ID token has no subject.');
  if (!payload.email) {
    throw new Error('Google account did not include a verified email address.');
  }
  if (payload.email_verified !== true && payload.email_verified !== 'true') {
    throw new Error('Google account email is not verified.');
  }

  return {
    provider: 'google',
    subject: payload.sub,
    email: payload.email.toLowerCase(),
    displayName: typeof payload.name === 'string' ? payload.name : undefined,
  };
}
