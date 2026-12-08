import { useState } from 'react';
import { ShieldCheck, WifiOff, Users } from 'lucide-react';
import { Button } from '../../design-system/components/Button';
import { Modal } from '../../design-system/components/Modal';
import { AVATAR_OPTIONS, Avatar } from '../../design-system/components/Avatar';
import { CountryFlag } from '../../design-system/components/CountryFlag';
import { COUNTRY_OPTIONS } from '../../shared/constants/economy';
import type { AvatarKey, PlayerProfile } from '../../shared/types/domain';

interface OnboardingModalProps {
  isOpen: boolean;
  profile: PlayerProfile;
  onComplete: (patch: {
    displayName: string;
    avatarKey: AvatarKey;
    countryCode: string;
    onboardingCompleted: boolean;
  }) => Promise<void>;
  onSkip: () => Promise<void>;
}

export function OnboardingModal({
  isOpen,
  profile,
  onComplete,
  onSkip,
}: OnboardingModalProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [avatarKey, setAvatarKey] = useState<AvatarKey>(profile.avatarKey);
  const [countryCode, setCountryCode] = useState(profile.countryCode ?? 'GLOBAL');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSave = async () => {
    const trimmed = displayName.trim();
    if (trimmed.length < 2) {
      setError('Display name must be at least 2 characters.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onComplete({
        displayName: trimmed,
        avatarKey,
        countryCode,
        onboardingCompleted: true,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => void onSkip()}
      title="Welcome to BoardVerse"
      subtitle="Configure your local tabletop profile or continue directly offline."
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/70">
            <WifiOff size={16} className="text-blue-500 mb-1.5" />
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              Offline Ready
            </p>
            <p className="mt-0.5 text-slate-600 dark:text-slate-400">
              Play AI & pass-and-play locally without login.
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/70">
            <Users size={16} className="text-violet-500 mb-1.5" />
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              Honest Opponents
            </p>
            <p className="mt-0.5 text-slate-600 dark:text-slate-400">
              AI players are always clearly marked as AI.
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/70">
            <ShieldCheck size={16} className="text-amber-500 mb-1.5" />
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              Fair Economy
            </p>
            <p className="mt-0.5 text-slate-600 dark:text-slate-400">
              Private friend rooms remain free with zero entry fees.
            </p>
          </div>
        </div>

        <div>
          <label
            htmlFor="onboarding-display-name"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
          >
            Display Name
          </label>
          <input
            id="onboarding-display-name"
            type="text"
            maxLength={28}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Enter your tabletop name"
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {error && <p className="mt-1.5 text-xs text-red-500">{error}</p>}
        </div>

        <div>
          <label
            htmlFor="onboarding-country"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
          >
            Country Flag
          </label>
          <div className="flex items-center gap-2.5">
            <CountryFlag countryCode={countryCode} size="md" />
            <select
              id="onboarding-country"
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
              className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {COUNTRY_OPTIONS.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
            Select Emblem Avatar
          </p>
          <div className="grid grid-cols-4 gap-2.5">
            {AVATAR_OPTIONS.map((opt) => {
              const selected = opt.key === avatarKey;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setAvatarKey(opt.key)}
                  className={`flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-xl border transition-all cursor-pointer min-h-[78px] ${
                    selected
                      ? 'border-blue-500 bg-blue-500/10 ring-1 ring-blue-500/30'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <Avatar avatarKey={opt.key} size="sm" />
                  <span className="text-[10px] font-semibold text-slate-700 dark:text-slate-300 truncate max-w-full">
                    {opt.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 pt-2">
          <Button
            variant="ghost"
            fullWidth
            className="sm:w-auto"
            onClick={() => void onSkip()}
            disabled={submitting}
          >
            Skip for now
          </Button>
          <Button
            variant="primary"
            fullWidth
            className="sm:w-auto"
            onClick={() => void handleSave()}
            disabled={submitting}
          >
            {submitting ? 'Saving...' : 'Save & Continue'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
