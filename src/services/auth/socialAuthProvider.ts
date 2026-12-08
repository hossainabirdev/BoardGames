import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import firebaseConfig from '../../../firebase-applet-config.json';

export interface SocialAuthResult {
  provider: 'google';
  idToken: string;
  email: string | null;
  displayName: string | null;
}

/**
 * Abstract external identity provider interface.
 * Swapping Firebase Auth for Cloudflare OIDC / Access in the future
 * only requires replacing this provider implementation.
 */
export interface ISocialAuthProvider {
  readonly providerName: string;
  isConfigured(): boolean;
  signInWithGoogle(): Promise<SocialAuthResult>;
  getActiveGoogleIdToken(): Promise<string | null>;
  signOut(): Promise<void>;
}

function hasValidFirebaseConfig(): boolean {
  const cfg = firebaseConfig as Record<string, unknown>;
  return (
    typeof cfg?.projectId === 'string' &&
    cfg.projectId.length > 0 &&
    cfg.projectId !== 'remixed-project-id' &&
    typeof cfg?.apiKey === 'string' &&
    cfg.apiKey.length > 0
  );
}

function getFirebaseAuthInstance() {
  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  return getAuth(app);
}

class FirebaseSocialAuthProvider implements ISocialAuthProvider {
  readonly providerName = 'firebase_google';

  isConfigured(): boolean {
    return hasValidFirebaseConfig();
  }

  async signInWithGoogle(): Promise<SocialAuthResult> {
    if (!this.isConfigured()) {
      throw new Error('Google Sign-In is not configured for this environment.');
    }

    const auth = getFirebaseAuthInstance();
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    const credential = await signInWithPopup(auth, provider);
    const idToken = await credential.user.getIdToken();

    return {
      provider: 'google',
      idToken,
      email: credential.user.email,
      displayName: credential.user.displayName,
    };
  }

  async getActiveGoogleIdToken(): Promise<string | null> {
    if (!this.isConfigured() || typeof window === 'undefined') return null;
    try {
      const auth = getFirebaseAuthInstance();
      if (typeof auth.authStateReady === 'function') {
        await auth.authStateReady();
      }
      if (!auth.currentUser) return null;
      return await auth.currentUser.getIdToken();
    } catch {
      return null;
    }
  }

  async signOut(): Promise<void> {
    if (!this.isConfigured()) return;
    try {
      const auth = getFirebaseAuthInstance();
      await firebaseSignOut(auth);
    } catch {
      // Non-fatal if user was signed in via email/password only
    }
  }
}

export const socialAuthProvider: ISocialAuthProvider = new FirebaseSocialAuthProvider();
