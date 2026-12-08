import fs from 'node:fs';
import path from 'node:path';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

export interface VerifiedSocialIdentity {
  provider: 'google';
  subject: string;
  email: string;
  displayName?: string;
}

interface FirebaseAppletConfig {
  projectId?: string;
}

function loadFirebaseProjectId(): string | null {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as FirebaseAppletConfig;
    const projectId = parsed.projectId?.trim();
    if (!projectId || projectId === 'remixed-project-id') {
      return null;
    }
    return projectId;
  } catch {
    return null;
  }
}

function getVerifierApp(projectId: string) {
  return getApps().length > 0 ? getApp() : initializeApp({ projectId });
}

/**
 * Verifies an external Google ID token issued by Firebase Authentication.
 * Uses firebase-admin verifyIdToken (requires no IAM role, projectId-only init)
 * behind a clean interface so Cloudflare Workers can substitute WebCrypto JWKS verification.
 */
export async function verifyGoogleIdToken(idToken: string): Promise<VerifiedSocialIdentity> {
  if (!idToken || typeof idToken !== 'string' || idToken.trim().length < 20) {
    throw new Error('Missing or malformed Google ID token.');
  }

  const projectId = loadFirebaseProjectId();
  if (!projectId) {
    throw new Error('Firebase project configuration is missing or not provisioned.');
  }

  const app = getVerifierApp(projectId);
  const decoded = await getAuth(app).verifyIdToken(idToken.trim());

  if (!decoded.email) {
    throw new Error('Google account did not include a verified email address.');
  }

  return {
    provider: 'google',
    subject: decoded.uid,
    email: decoded.email.toLowerCase(),
    displayName: typeof decoded.name === 'string' ? decoded.name : undefined,
  };
}
