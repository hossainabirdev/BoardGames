import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Database,
  FileText,
  Globe,
  Palette,
  RefreshCw,
  Share2,
  ShieldAlert,
  Trash2,
  UploadCloud,
  Volume2,
} from 'lucide-react';
import { Button } from '../../design-system/components/Button';
import {
  CraftCrownCrest,
  CraftFriendsEmblem,
  CraftSettingsEmblem,
} from '../../design-system/components/GameCraftIcons';
import { Modal } from '../../design-system/components/Modal';
import { SegmentedControl } from '../../design-system/components/SegmentedControl';
import { ToggleSwitch } from '../../design-system/components/ToggleSwitch';
import { flushOfflineSyncQueue, type SyncStatusSummary } from '../../offline/sync/syncEngine';
import { PWAInstallButton } from '../../pwa/PWAInstallButton';
import { soundService } from '../../services/audio/soundService';
import { backendAdapter } from '../../services/backend/backendAdapter';
import { isFirestoreAuthenticated } from '../../services/firebase/firestoreService';
import { hapticService } from '../../services/haptics/hapticService';
import { COIN_ECONOMY } from '../../shared/constants/economy';
import {
  buildShareUrl,
  getShareableBaseUrl,
  isOwnerOnlyDevPreview,
} from '../../shared/utils/appUrl';
import type {
  AnimationIntensity,
  PlayerProfile,
  ThemeMode,
  UserSettings,
  WalletSnapshot,
} from '../../shared/types/domain';

interface SettingsScreenProps {
  profile: PlayerProfile;
  settings: UserSettings;
  wallet: WalletSnapshot | null;
  syncStatus: SyncStatusSummary;
  onUpdateSettings: (patch: Partial<UserSettings>) => Promise<void>;
  onRefreshSync: () => Promise<void>;
  onResetLocalData: () => Promise<void>;
  onDeleteCloudAccount: () => Promise<{ ok: boolean; errorMessage?: string }>;
  onOpenAuth: () => void;
}

type SettingsCategory = 'all' | 'experience' | 'cloud' | 'sharing';

export function SettingsScreen({
  profile,
  settings,
  wallet,
  syncStatus,
  onUpdateSettings,
  onRefreshSync,
  onResetLocalData,
  onDeleteCloudAccount,
  onOpenAuth,
}: SettingsScreenProps) {
  const [category, setCategory] = useState<SettingsCategory>('all');
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);
  const [confirmMode, setConfirmMode] = useState<'local' | 'cloud' | null>(null);
  const [resetting, setResetting] = useState(false);
  const [syncingNow, setSyncingNow] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedAppUrl, setCopiedAppUrl] = useState(false);

  const sessionUser = backendAdapter.getSessionUser();
  const isCloudSignedIn = Boolean(
    profile.accountType !== 'local_guest' || (sessionUser && !sessionUser.isGuest),
  );
  const isFirestoreActive = isFirestoreAuthenticated();

  const isDevOnlyPreview = isOwnerOnlyDevPreview();
  const liveAppUrl = getShareableBaseUrl();

  const shareUrl =
    liveAppUrl && wallet?.referralCode
      ? buildShareUrl({ ref: wallet.referralCode })
      : '';

  const handleCopyAppUrl = async () => {
    soundService.playClick();
    if (!liveAppUrl) return;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'BoardVerse — Tabletop Arena',
          text: 'Play Ludo, Chess, Carrom & Connect 4 right in your browser!',
          url: liveAppUrl,
        });
        return;
      } catch {
        // Fall through to copy
      }
    }
    try {
      await navigator.clipboard.writeText(liveAppUrl);
      setCopiedAppUrl(true);
      window.setTimeout(() => setCopiedAppUrl(false), 2000);
    } catch {
      setCopiedAppUrl(false);
    }
  };

  const handleShareOrCopy = async () => {
    soundService.playClick();
    if (!shareUrl) return;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'BoardVerse',
          text: 'Play Ludo, Chess, Carrom & Connect 4 on BoardVerse!',
          url: shareUrl,
        });
        return;
      } catch {
        // Fall through to copy
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleSyncNow = async () => {
    soundService.playClick();
    setSyncingNow(true);
    setSyncFeedback(null);
    const result = await flushOfflineSyncQueue();
    await onRefreshSync();
    setSyncingNow(false);
    if (result.error) {
      setSyncFeedback({ type: 'err', text: result.error });
    } else {
      soundService.playChime();
      setSyncFeedback({
        type: 'ok',
        text:
          result.syncedCount > 0
            ? `Synced ${result.syncedCount} offline event${result.syncedCount === 1 ? '' : 's'} to cloud.`
            : 'All offline progress is already synced.',
      });
    }
  };

  const handleConfirmDestructive = async () => {
    setResetting(true);
    setSyncFeedback(null);
    if (confirmMode === 'cloud') {
      const res = await onDeleteCloudAccount();
      setResetting(false);
      if (!res.ok) {
        setSyncFeedback({
          type: 'err',
          text: res.errorMessage ?? 'Unable to delete cloud account right now.',
        });
        setConfirmMode(null);
        return;
      }
      setConfirmMode(null);
      return;
    }

    await onResetLocalData();
    setResetting(false);
    setConfirmMode(null);
  };

  const showExperience = category === 'all' || category === 'experience';
  const showCloud = category === 'all' || category === 'cloud';
  const showSharing = category === 'all' || category === 'sharing';

  return (
    <div className="space-y-4">
      {/* Executive Settings Header & Category Switcher */}
      <section className="p-4 rounded-2xl bg-white dark:bg-[#11192a] border border-slate-200/90 dark:border-slate-800 game-card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3">
            <CraftSettingsEmblem size={34} className="shrink-0" />
            <div>
              <h1 className="text-base sm:text-lg font-bold tracking-tight">Settings & Preferences</h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Audio, visual polish, Cloud & Firestore sync, browser sharing, and privacy
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-mono font-semibold text-slate-600 dark:text-slate-300">
            v1.0.0
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-200/70 dark:border-slate-800/80">
          {(
            [
              { id: 'all', label: 'All Settings' },
              { id: 'experience', label: 'Audio & Display' },
              { id: 'cloud', label: 'Cloud & Sync' },
              { id: 'sharing', label: 'Share & Data' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                soundService.playClick();
                setCategory(tab.id);
              }}
              className={`min-h-[34px] px-3 rounded-xl text-xs font-semibold border cursor-pointer transition-all whitespace-nowrap ${
                category === tab.id
                  ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                  : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* Organized Category Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Column: Experience (Audio + Display) */}
        {showExperience && (
          <div className={`${category === 'all' ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-4`}>
            {/* Audio & Haptics */}
            <section className="p-4 rounded-2xl bg-white dark:bg-[#11192a] border border-slate-200 dark:border-slate-800 game-card divide-y divide-slate-200/70 dark:divide-slate-800/80">
              <div className="pb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-lg bg-blue-500/12 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <Volume2 size={17} />
                  </span>
                  <div>
                    <h2 className="text-sm font-bold">Audio & Tactile Feedback</h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Dice rolls, chess moves, carrom strikes & device haptics
                    </p>
                  </div>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    soundService.playChime();
                    hapticService.tap();
                  }}
                >
                  Test Audio
                </Button>
              </div>

            <ToggleSwitch
              id="setting-sound"
              label="Sound Effects"
              description="Dice rolls, chess moves, carrom strikes, and match fanfare."
              checked={settings.soundEnabled}
              onChange={(val) => void onUpdateSettings({ soundEnabled: val })}
            />

            <ToggleSwitch
              id="setting-music"
              label="Ambient Tone"
              description="Low-volume harmonic tabletop ambience."
              checked={settings.musicEnabled}
              onChange={(val) => void onUpdateSettings({ musicEnabled: val })}
            />

            <ToggleSwitch
              id="setting-vibration"
              label="Haptics & Vibration"
              description="Tactile feedback on mobile devices."
              checked={settings.vibrationEnabled}
              onChange={(val) => {
                void onUpdateSettings({ vibrationEnabled: val });
                if (val) hapticService.tap();
              }}
            />
          </section>

          {/* Appearance & Accessibility */}
          <section className="p-4 rounded-2xl bg-white dark:bg-[#11192a] border border-slate-200 dark:border-slate-800 game-card space-y-3">
            <div className="flex items-center gap-2.5 pb-1">
              <span className="w-8 h-8 rounded-lg bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <Palette size={17} />
              </span>
              <div>
                <h2 className="text-sm font-bold">Display & Motion</h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Theme surface, animations & language
                </p>
              </div>
            </div>

            <div className="pt-2.5 border-t border-slate-200/70 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold">Theme Mode</p>
              <SegmentedControl<ThemeMode>
                ariaLabel="Theme appearance"
                value={settings.themeMode}
                onChange={(val) => {
                  soundService.playClick();
                  void onUpdateSettings({ themeMode: val });
                }}
                options={[
                  { value: 'light', label: 'Light' },
                  { value: 'dark', label: 'Dark' },
                ]}
              />
            </div>

            <div className="pt-2.5 border-t border-slate-200/70 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold">Animation Speed</p>
              <SegmentedControl<AnimationIntensity>
                ariaLabel="Animation intensity"
                value={settings.animationIntensity}
                onChange={(val) => {
                  soundService.playClick();
                  void onUpdateSettings({ animationIntensity: val });
                }}
                options={[
                  { value: 'minimal', label: 'Minimal' },
                  { value: 'standard', label: 'Standard' },
                  { value: 'rich', label: 'Rich' },
                ]}
              />
            </div>

            <div className="pt-1 border-t border-slate-200/70 dark:border-slate-800/80">
              <ToggleSwitch
                id="setting-reduced-motion"
                label="Reduced Motion"
                description="Minimizes screen and board transitions."
                checked={settings.reducedMotion}
                onChange={(val) => void onUpdateSettings({ reducedMotion: val })}
              />
            </div>

            <div className="pt-2.5 border-t border-slate-200/70 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="setting-language" className="text-xs font-semibold">
                Language
              </label>
              <select
                id="setting-language"
                value={settings.languageCode}
                onChange={(e) =>
                  void onUpdateSettings({
                    languageCode: e.target.value as UserSettings['languageCode'],
                  })
                }
                className="min-h-[36px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="en">English (Default)</option>
                <option value="hi">Hindi (Planned)</option>
                <option value="es">Spanish (Planned)</option>
                <option value="fr">French (Planned)</option>
              </select>
            </div>
          </section>
          </div>
        )}

        {/* Right Column: Cloud Sync + Share + Data */}
        {(showCloud || showSharing) && (
          <div className={`${category === 'all' ? 'lg:col-span-5' : 'lg:col-span-12'} space-y-4`}>
            {showCloud && (
              <section className="p-4 rounded-2xl bg-white dark:bg-[#11192a] border border-slate-200 dark:border-slate-800 game-card space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <CraftCrownCrest size={28} className="shrink-0" />
                    <div>
                      <h2 className="text-sm font-bold">Cloud Account & Firestore</h2>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {syncStatus.statusLabel}
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono font-semibold tabular-nums text-slate-500 shrink-0">
                    Queue: {syncStatus.pendingCount}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                      <Cloud size={13} className="text-blue-500" />
                      Active Profile
                    </span>
                    <span className="font-mono font-semibold text-slate-600 dark:text-slate-300 truncate">
                      {isCloudSignedIn ? `@${profile.username} (Cloud)` : 'Local Guest'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                      <Database size={13} className="text-amber-500" />
                      Firestore Cloud Backup
                    </span>
                    <span
                      className={`font-semibold ${
                        isFirestoreActive
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {isFirestoreActive ? 'Connected & Syncing' : 'Sign in with Google'}
                    </span>
                  </div>
                </div>

                {syncFeedback && (
                  <div
                    role="status"
                    className={`p-2.5 rounded-xl border text-[11px] font-medium flex items-center gap-2 ${
                      syncFeedback.type === 'ok'
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                        : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    <CheckCircle2 size={13} className="shrink-0" />
                    <span>{syncFeedback.text}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 lg:grid-cols-1 gap-2">
                  <Button variant="primary" size="sm" fullWidth onClick={onOpenAuth}>
                    <RefreshCw size={14} />
                    {isCloudSignedIn ? 'Manage Cloud Account' : 'Sign In / Cloud ID'}
                  </Button>

                  {isCloudSignedIn && (
                    <Button
                      variant="secondary"
                      size="sm"
                      fullWidth
                      disabled={syncingNow}
                      onClick={() => void handleSyncNow()}
                    >
                      <UploadCloud size={14} />
                      {syncingNow ? 'Syncing...' : `Sync Offline Queue (${syncStatus.pendingCount})`}
                    </Button>
                  )}
                </div>
              </section>
            )}

            {showSharing && (
              <>
                {/* Share Live Browser Link & Friend Invite */}
                <section className="p-4 rounded-2xl bg-white dark:bg-[#11192a] border border-slate-200 dark:border-slate-800 game-card space-y-3.5">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <Globe size={17} />
                    </span>
                    <div>
                      <h2 className="text-sm font-bold">Play Anywhere & Invite</h2>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Share direct browser link or invite friends for +{COIN_ECONOMY.REFERRAL_SHARE_REWARD} coins
                      </p>
                    </div>
                  </div>

                  {liveAppUrl && (
                    <div className="space-y-1.5">
                      <label htmlFor="live-app-url" className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        {isDevOnlyPreview ? 'Public Share App URL (ais-pre)' : 'Current Browser App URL'}
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id="live-app-url"
                          type="text"
                          readOnly
                          value={liveAppUrl}
                          className="flex-1 min-w-0 min-h-[36px] px-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-mono text-slate-700 dark:text-slate-200"
                        />
                        <Button variant="secondary" size="sm" onClick={() => void handleCopyAppUrl()}>
                          {copiedAppUrl ? <Check size={14} /> : <Share2 size={14} />}
                          {copiedAppUrl ? 'Copied' : 'Share'}
                        </Button>
                      </div>
                      {isDevOnlyPreview && (
                        <p className="text-[10px] leading-relaxed text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-lg px-2.5 py-1.5">
                          <span className="font-semibold">Public Link Tip:</span> <span className="font-mono">ais-dev-</span> links only open in your owner Google profile. Share this <span className="font-mono">ais-pre-.../boardverse</span> link after clicking <span className="font-semibold">Share</span> / <span className="font-semibold">Publish</span> in the top-right bar.
                        </p>
                      )}
                      <div className="pt-1 flex items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 px-2.5 py-2">
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                            Install BoardVerse App (PWA)
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">
                            Play offline on mobile or desktop; profile & AI coins auto-sync online.
                          </p>
                        </div>
                        <PWAInstallButton compact />
                      </div>
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800/80 space-y-1">
                    <div className="flex items-center gap-2">
                      <CraftFriendsEmblem size={18} className="shrink-0" />
                      <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                        Referral Bonus Link (+{COIN_ECONOMY.REFERRAL_SHARE_REWARD} Coins)
                      </span>
                    </div>
                    {shareUrl ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          readOnly
                          value={shareUrl}
                          aria-label="Referral link"
                          className="flex-1 min-w-0 min-h-[36px] px-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-mono text-slate-700 dark:text-slate-200"
                        />
                        <Button variant="gold" size="sm" onClick={() => void handleShareOrCopy()}>
                          {copiedLink ? <Check size={14} /> : <Copy size={14} />}
                          {copiedLink ? 'Copied' : 'Invite'}
                        </Button>
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Open Wallet or connect once to generate your personal referral link.
                      </p>
                    )}
                  </div>
                </section>

                {/* Data Management & Legal */}
                <section className="p-4 rounded-2xl bg-white dark:bg-[#11192a] border border-slate-200 dark:border-slate-800 game-card space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-800 dark:text-slate-200">Data & Legal</span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setLegalModal('privacy')}
                        className="inline-flex items-center gap-1 font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        <FileText size={13} />
                        Privacy Policy
                      </button>
                      <button
                        type="button"
                        onClick={() => setLegalModal('terms')}
                        className="inline-flex items-center gap-1 font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        <FileText size={13} />
                        Terms
                      </button>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-slate-200/70 dark:border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      fullWidth
                      onClick={() => setConfirmMode('local')}
                    >
                      <Trash2 size={14} className="text-rose-500" />
                      Reset Local Device Data
                    </Button>
                    {isCloudSignedIn && (
                      <Button
                        variant="danger"
                        size="sm"
                        fullWidth
                        onClick={() => setConfirmMode('cloud')}
                      >
                        <ShieldAlert size={14} />
                        Delete Cloud Account
                      </Button>
                    )}
                  </div>
                </section>
              </>
            )}
          </div>
        )}
      </div>

      {/* Legal Modal */}
      <Modal
        isOpen={legalModal !== null}
        onClose={() => setLegalModal(null)}
        title={legalModal === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}
      >
        <div className="space-y-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {legalModal === 'privacy' ? (
            <>
              <p>
                BoardVerse operates offline-first using IndexedDB on web and local storage on Android. Your local profile, preferences, and offline match history remain on your device unless you sign in to Cloud Sync.
              </p>
              <p>
                You can permanently delete your Cloud account at any time using "Delete Cloud ID" in Settings, which purges server-stored profile, wallet, and sync records immediately alongside local device data.
              </p>
            </>
          ) : (
            <>
              <p>
                BoardVerse provides classic strategy board games (1. Ludo, 2. Chess, 3. Carrom, 4. Connect 4) following international rules. Virtual coins carry zero real-world monetary value.
              </p>
              <p>
                Online quick matches and private friend rooms use server-authoritative rules validation to guarantee fair play.
              </p>
            </>
          )}
        </div>
      </Modal>

      {/* Confirm Local Reset / Cloud Account Deletion Modal */}
      <Modal
        isOpen={confirmMode !== null}
        onClose={() => setConfirmMode(null)}
        title={
          confirmMode === 'cloud'
            ? 'Permanently Delete Cloud Account?'
            : 'Reset Local Device Data?'
        }
        subtitle={
          confirmMode === 'cloud'
            ? 'Deletes your server account, cloud wallet, and local workspace.'
            : 'Clears local IndexedDB profile, settings, and pending sync queue.'
        }
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            {confirmMode === 'cloud'
              ? 'Your Cloud credentials, coin balance, referral link, and saved server state will be permanently erased and cannot be recovered.'
              : 'This resets only your local device storage and initializes a fresh local guest profile. Your Cloud account (if any) remains untouched.'}
          </p>
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5">
            <Button
              variant="ghost"
              onClick={() => setConfirmMode(null)}
              disabled={resetting}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => void handleConfirmDestructive()}
              disabled={resetting}
            >
              {resetting
                ? 'Deleting...'
                : confirmMode === 'cloud'
                  ? 'Delete Cloud Account'
                  : 'Reset Local Data'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
