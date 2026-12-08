import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Cloud,
  CloudOff,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
} from 'lucide-react';
import { Button } from '../../design-system/components/Button';
import { Modal } from '../../design-system/components/Modal';
import { SegmentedControl } from '../../design-system/components/SegmentedControl';
import { localRepository } from '../../offline/repositories/localRepository';
import { flushOfflineSyncQueue } from '../../offline/sync/syncEngine';
import { soundService } from '../../services/audio/soundService';
import { socialAuthProvider } from '../../services/auth/socialAuthProvider';
import { backendAdapter } from '../../services/backend/backendAdapter';
import type { PlayerProfile } from '../../shared/types/domain';

interface AuthModalProps {
  isOpen: boolean;
  profile: PlayerProfile;
  pendingSyncCount: number;
  onClose: () => void;
  onAuthUpdated: () => Promise<void>;
}

export function AuthModal({
  isOpen,
  profile,
  pendingSyncCount,
  onClose,
  onAuthUpdated,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [email, setEmail] = useState(profile.email ?? '');
  const [password, setPassword] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetCodeSent, setResetCodeSent] = useState(false);
  const [previewResetCode, setPreviewResetCode] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const sessionUser = backendAdapter.getSessionUser();
  const isCloudSignedIn = Boolean(sessionUser && !sessionUser.isGuest);

  const finishCloudLink = async (userData: {
    email: string | null;
    displayName: string;
    username: string;
    avatarKey: PlayerProfile['avatarKey'];
    countryCode: string;
  }) => {
    await localRepository.linkCloudAccount({
      email: userData.email ?? email,
      displayName: userData.displayName,
      username: userData.username,
      avatarKey: userData.avatarKey,
      countryCode: userData.countryCode,
    });
    const badgeUnlocked = await localRepository.unlockAchievement('general_cloud_pioneer');
    await flushOfflineSyncQueue();
    await onAuthUpdated();
    return badgeUnlocked;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    soundService.playClick();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!email.includes('@') || password.length < 8) {
      setErrorMessage(
        'Enter a valid email address and a password of at least 8 characters.',
      );
      return;
    }

    setSubmitting(true);
    const res =
      mode === 'register'
        ? await backendAdapter.registerAccount({
            email,
            password,
            displayName: profile.displayName,
            username: profile.username,
            avatarKey: profile.avatarKey,
            countryCode: profile.countryCode,
          })
        : await backendAdapter.loginAccount({ email, password });

    if (!res.ok || !res.data) {
      setSubmitting(false);
      setErrorMessage(res.error?.message ?? 'Authentication failed.');
      return;
    }

    const badgeUnlocked = await finishCloudLink(res.data.user);
    setSubmitting(false);
    setPassword('');
    soundService.playChime();
    setSuccessMessage(
      mode === 'register'
        ? 'Cloud account created! 2-Day Ad-Free Trial & Cloud ID Pioneer badge unlocked.'
        : badgeUnlocked
          ? 'Signed in! 2-Day Ad-Free Trial & Cloud ID Pioneer badge unlocked.'
          : 'Signed in and offline events synchronized.',
    );
  };

  const handleRequestResetCode = async (e: FormEvent) => {
    e.preventDefault();
    soundService.playClick();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!email.includes('@')) {
      setErrorMessage('Enter the email address registered with your account.');
      return;
    }

    setSubmitting(true);
    const res = await backendAdapter.requestPasswordReset(email);
    setSubmitting(false);

    if (!res.ok || !res.data) {
      setErrorMessage(res.error?.message ?? 'Unable to generate password reset code.');
      return;
    }

    setResetCodeSent(true);
    setPreviewResetCode(res.data.previewCode ?? null);
    if (res.data.previewCode) {
      setResetCode(res.data.previewCode);
    }
    soundService.playChime();
    setSuccessMessage(
      res.data.deliveryMode === 'local_preview'
        ? '6-digit recovery code generated (expires in 15 min). External email API can be connected later.'
        : `Reset code sent to ${res.data.email}.`,
    );
  };

  const handleConfirmReset = async (e: FormEvent) => {
    e.preventDefault();
    soundService.playClick();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!/^\d{6}$/.test(resetCode.trim())) {
      setErrorMessage('Enter the 6-digit verification code.');
      return;
    }
    if (newPassword.length < 8) {
      setErrorMessage('New password must be at least 8 characters.');
      return;
    }

    setSubmitting(true);
    const res = await backendAdapter.confirmPasswordReset({
      email,
      resetCode: resetCode.trim(),
      newPassword,
    });
    if (!res.ok || !res.data) {
      setSubmitting(false);
      setErrorMessage(res.error?.message ?? 'Password reset failed.');
      return;
    }

    await finishCloudLink(res.data.user);
    setSubmitting(false);
    setNewPassword('');
    setResetCode('');
    setResetCodeSent(false);
    setPreviewResetCode(null);
    setMode('login');
    soundService.playChime();
    setSuccessMessage('Password updated and signed in!');
  };

  const handleManualSync = async () => {
    soundService.playClick();
    setSyncing(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    const result = await flushOfflineSyncQueue();
    await onAuthUpdated();
    setSyncing(false);
    if (result.error) {
      setErrorMessage(result.error);
    } else {
      soundService.playChime();
      setSuccessMessage(
        result.syncedCount > 0
          ? `Synchronized ${result.syncedCount} offline event${result.syncedCount === 1 ? '' : 's'} to server.`
          : 'All local progress is already up to date.',
      );
    }
  };

  const handleGoogleSignIn = async () => {
    soundService.playClick();
    setErrorMessage(null);
    setSuccessMessage(null);
    setSubmitting(true);

    try {
      const socialResult = await socialAuthProvider.signInWithGoogle();
      const res = await backendAdapter.loginWithGoogleToken({
        idToken: socialResult.idToken,
        avatarKey: profile.avatarKey,
        countryCode: profile.countryCode,
      });
      if (!res.ok || !res.data) {
        setSubmitting(false);
        setErrorMessage(res.error?.message ?? 'Google sign-in could not be verified.');
        return;
      }

      const badgeUnlocked = await finishCloudLink(res.data.user);
      setSubmitting(false);
      soundService.playChime();
      setSuccessMessage(
        res.data.isNewAccount || badgeUnlocked
          ? 'Signed in with Google! 2-Day Ad-Free Trial & Cloud ID Pioneer badge unlocked.'
          : 'Signed in with Google and offline progress synchronized.',
      );
    } catch (err) {
      setSubmitting(false);
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user') {
        setErrorMessage('Google sign-in popup was closed before completing.');
      } else {
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to complete Google sign-in.',
        );
      }
    }
  };

  const handleSignOut = async () => {
    soundService.playClick();
    setSubmitting(true);
    await socialAuthProvider.signOut();
    await backendAdapter.logoutAccount();
    await localRepository.unlinkCloudAccount();
    await onAuthUpdated();
    setSubmitting(false);
    setSuccessMessage('Signed out cleanly. Local offline profile remains active.');
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Account & Cloud Sync"
      subtitle="Sign in with Email or recover your password to sync profiles, coins, and badges."
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        {isCloudSignedIn ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-900 dark:text-emerald-200">
              <Cloud size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="font-semibold text-sm">Cloud Account Connected</p>
                <p className="mt-0.5 truncate">
                  Signed in as <strong>{sessionUser?.email ?? sessionUser?.username}</strong>
                </p>
                <p className="mt-1 text-[11px] opacity-80">
                  Pending offline sync events: {pendingSyncCount}
                </p>
              </div>
            </div>

            {errorMessage && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{errorMessage}</p>
            )}
            {successMessage && (
              <p className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 size={14} />
                {successMessage}
              </p>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5">
              <Button
                variant="primary"
                fullWidth
                disabled={syncing}
                onClick={() => void handleManualSync()}
              >
                <RefreshCw size={15} className={syncing ? 'animate-spin' : ''} />
                {syncing ? 'Syncing...' : 'Sync Offline Progress'}
              </Button>
              <Button
                variant="secondary"
                fullWidth
                disabled={submitting}
                onClick={() => void handleSignOut()}
              >
                <LogOut size={15} />
                Sign Out
              </Button>
            </div>
          </div>
        ) : mode === 'forgot' ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  soundService.playClick();
                  setMode('login');
                  setResetCodeSent(false);
                  setPreviewResetCode(null);
                  setErrorMessage(null);
                  setSuccessMessage(null);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                <ArrowLeft size={14} />
                Back to Sign In
              </button>
              <span className="text-[11px] font-semibold text-slate-500">Password Recovery</span>
            </div>

            {!resetCodeSent ? (
              <form onSubmit={(e) => void handleRequestResetCode(e)} className="space-y-3.5">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Enter your registered email address to receive a temporary 6-digit reset verification code.
                </p>
                <div>
                  <label
                    htmlFor="forgot-email"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Registered Email
                  </label>
                  <div className="relative">
                    <Mail
                      size={16}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="forgot-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="player@example.com"
                      className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                {errorMessage && (
                  <p className="text-xs text-rose-600 dark:text-rose-400">{errorMessage}</p>
                )}
                {successMessage && (
                  <p className="text-xs text-emerald-600 dark:text-emerald-400">{successMessage}</p>
                )}

                <Button type="submit" variant="primary" fullWidth disabled={submitting}>
                  {submitting ? 'Preparing Code...' : 'Send Verification Code'}
                </Button>
              </form>
            ) : (
              <form onSubmit={(e) => void handleConfirmReset(e)} className="space-y-3.5">
                {previewResetCode && (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/35 text-xs space-y-1">
                    <p className="font-bold text-amber-800 dark:text-amber-200">
                      Verification Code (Direct Mode):{' '}
                      <span className="font-mono text-sm tracking-widest select-all">
                        {previewResetCode}
                      </span>
                    </p>
                    <p className="text-[11px] text-amber-700/90 dark:text-amber-300/90">
                      Email API key not configured yet — enter this code below to reset immediately.
                    </p>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="reset-code"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    6-Digit Verification Code
                  </label>
                  <div className="relative">
                    <KeyRound
                      size={16}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="reset-code"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      placeholder="123456"
                      className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm font-mono tracking-widest text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reset-new-password"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    New Password
                  </label>
                  <div className="relative">
                    <Lock
                      size={16}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="reset-new-password"
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                {errorMessage && (
                  <p className="text-xs text-rose-600 dark:text-rose-400">{errorMessage}</p>
                )}
                {successMessage && (
                  <p className="text-xs text-emerald-600 dark:text-emerald-400">{successMessage}</p>
                )}

                <Button type="submit" variant="primary" fullWidth disabled={submitting}>
                  {submitting ? 'Updating Password...' : 'Reset Password & Sign In'}
                </Button>
              </form>
            )}
          </div>
        ) : (
          <>
            <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/70 text-xs text-slate-700 dark:text-slate-300">
              <CloudOff size={17} className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Local Guest Session Active
                </p>
                <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                  Continue with Google or Email to unlock 2-day Ad-Free trial, Cloud ID Pioneer badge, and cross-device sync.
                </p>
              </div>
            </div>

            {socialAuthProvider.isConfigured() && (
              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleGoogleSignIn()}
                  className="w-full min-h-[42px] px-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-2.5 shadow-xs transition-all cursor-pointer disabled:opacity-50"
                >
                  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.8C6.2 7.2 8.9 5 12 5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.3 14.8c-.2-.8-.4-1.8-.4-2.8s.2-2 .4-2.8L1.6 6.4C.6 8.1 0 10 0 12s.6 3.9 1.6 5.6l3.7-2.8z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c3.2 0 6-1.1 8-2.9l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.1-6.7-5l-3.7 2.8C3.5 20.4 7.4 23 12 23z"
                    />
                  </svg>
                  <span>{submitting ? 'Connecting...' : 'Continue with Google'}</span>
                </button>

                <div className="relative flex items-center py-0.5">
                  <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
                  <span className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    or use email
                  </span>
                  <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
                </div>
              </div>
            )}

            <SegmentedControl
              ariaLabel="Authentication mode"
              value={mode}
              onChange={(val) => {
                setMode(val);
                setErrorMessage(null);
                setSuccessMessage(null);
              }}
              options={[
                { value: 'login', label: 'Sign In' },
                { value: 'register', label: 'Create Account' },
              ]}
            />

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="player@example.com"
                    className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        soundService.playClick();
                        setMode('forgot');
                        setErrorMessage(null);
                        setSuccessMessage(null);
                      }}
                      className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {errorMessage && (
                <p className="text-xs text-rose-600 dark:text-rose-400 leading-relaxed">
                  {errorMessage}
                </p>
              )}
              {successMessage && (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 leading-relaxed">
                  {successMessage}
                </p>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <Button type="submit" variant="primary" fullWidth disabled={submitting}>
                  {submitting
                    ? 'Connecting...'
                    : mode === 'login'
                      ? 'Sign In & Sync'
                      : 'Create Account'}
                </Button>
                <Button type="button" variant="secondary" fullWidth onClick={onClose}>
                  Continue Offline
                </Button>
              </div>
            </form>
          </>
        )}
      </div>
    </Modal>
  );
}
