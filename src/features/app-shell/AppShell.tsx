import type { ReactNode } from 'react';
import { Cloud, Crown, Moon, Sun } from 'lucide-react';
import { Avatar } from '../../design-system/components/Avatar';
import { CountryFlag } from '../../design-system/components/CountryFlag';
import {
  BrandGameLogo,
  CraftArenaEmblem,
  CraftCoinEmblem,
  CraftFriendsEmblem,
  CraftHomeEmblem,
  CraftSettingsEmblem,
  CraftTrophyEmblem,
} from '../../design-system/components/GameCraftIcons';
import { adService } from '../../services/ads/adService';
import { PWAInstallButton } from '../../pwa/PWAInstallButton';
import type { NavDestination, PlayerProfile, ThemeMode, WalletSnapshot } from '../../shared/types/domain';

interface NavItem {
  id: NavDestination;
  label: string;
  mobileLabel: string;
  subtitle: string;
  group: 'play' | 'progression';
}

export const PRIMARY_NAV_ITEMS: readonly NavItem[] = [
  {
    id: 'home',
    label: 'Home',
    mobileLabel: 'Home',
    subtitle: 'Featured Arena · Daily Bonus · All 7 Games',
    group: 'play',
  },
  {
    id: 'online',
    label: 'Online Arena',
    mobileLabel: 'Online',
    subtitle: 'Live Quick Match & Matchmaking',
    group: 'play',
  },
  {
    id: 'friends',
    label: 'Friends',
    mobileLabel: 'Friends',
    subtitle: 'Private Rooms & Invite Links',
    group: 'play',
  },
  {
    id: 'achievements',
    label: 'Achievements',
    mobileLabel: 'Badges',
    subtitle: 'Trophy Case & Animated Badges',
    group: 'progression',
  },
  {
    id: 'wallet',
    label: 'Coin Wallet',
    mobileLabel: 'Wallet',
    subtitle: 'Daily Bonus · Ads · Ad-Free Pass',
    group: 'progression',
  },
];

const HEADER_META: Record<NavDestination, { label: string; subtitle: string }> = {
  home: {
    label: 'Home',
    subtitle: 'Quick Play · Daily Bonus · All 7 Games',
  },
  online: {
    label: 'Online Arena',
    subtitle: 'Live Quick Match & Matchmaking',
  },
  friends: {
    label: 'Friends',
    subtitle: 'Private Rooms & Invite Links',
  },
  achievements: {
    label: 'Achievements',
    subtitle: 'Trophy Case & Animated Badges',
  },
  wallet: {
    label: 'Coin Wallet',
    subtitle: 'Daily Bonus · Ads · Ad-Free Pass',
  },
  profile: {
    label: 'Player Profile',
    subtitle: 'Avatar Studio · Stats · Match History',
  },
  settings: {
    label: 'Settings',
    subtitle: 'Audio, Theme, Cloud Sync & Privacy',
  },
};

function renderNavCraftIcon(
  id: NavDestination,
  profile: PlayerProfile,
  size = 24,
) {
  switch (id) {
    case 'home':
      return <CraftHomeEmblem size={size} />;
    case 'online':
      return <CraftArenaEmblem size={size} />;
    case 'friends':
      return <CraftFriendsEmblem size={size} />;
    case 'achievements':
      return <CraftTrophyEmblem size={size} />;
    case 'wallet':
      return <CraftCoinEmblem size={size} />;
    case 'profile':
      return <Avatar avatarKey={profile.avatarKey} size="sm" />;
    case 'settings':
      return <CraftSettingsEmblem size={size} />;
  }
}

const MOBILE_BOTTOM_TABS: readonly NavDestination[] = [
  'home',
  'online',
  'friends',
  'achievements',
  'wallet',
];

const DESKTOP_GROUPS: ReadonlyArray<{
  key: NavItem['group'];
  heading: string;
}> = [
  { key: 'play', heading: 'Play' },
  { key: 'progression', heading: 'Trophies & Vault' },
];

interface AppShellProps {
  activeNav: NavDestination;
  onNavigate: (dest: NavDestination) => void;
  profile: PlayerProfile;
  wallet: WalletSnapshot | null;
  themeMode?: ThemeMode;
  onToggleTheme?: () => void;
  onOpenAuth: () => void;
  children: ReactNode;
}

export function AppShell({
  activeNav,
  onNavigate,
  profile,
  wallet,
  themeMode,
  onToggleTheme,
  onOpenAuth,
  children,
}: AppShellProps) {
  const adStatus = adService.getStatus();
  const activeMeta = HEADER_META[activeNav];
  const coinBalance = wallet?.authoritativeBalance;
  const isAdFree = Boolean(wallet?.adFreeUntil && wallet.adFreeUntil > Date.now());
  const isCloudUser = profile.accountType !== 'local_guest';

  return (
    <div className="min-h-screen flex text-slate-900 dark:text-slate-100">
      {/* Desktop Left Sidebar — Single Clear Home for Navigation + Docked Profile & Settings */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200/90 dark:border-cyan-400/15 bg-white/95 dark:bg-[#080d1c]/95 backdrop-blur-md">
        <div className="h-16 flex items-center gap-3 px-5 border-b border-slate-200/80 dark:border-cyan-400/15">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-3 cursor-pointer text-left group"
          >
            <BrandGameLogo
              size={40}
              className="transition-transform group-hover:scale-105 shrink-0"
            />
            <div>
              <span className="block text-lg font-bold tracking-tight font-display leading-none">
                BoardGames
              </span>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Tabletop Arena
              </span>
            </div>
          </button>
        </div>

        <nav
          aria-label="Main navigation"
          className="flex-1 px-3 py-5 space-y-6 overflow-y-auto"
        >
          {DESKTOP_GROUPS.map((group) => {
            const items = PRIMARY_NAV_ITEMS.filter((i) => i.group === group.key);
            return (
              <div key={group.key} className="space-y-1.5">
                <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {group.heading}
                </p>
                {items.map((item) => {
                  const isActive = item.id === activeNav;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onNavigate(item.id)}
                      className={`w-full min-h-[46px] flex items-center gap-3 px-2.5 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-cyan-500 dark:via-blue-600 dark:to-indigo-600 text-white shadow-[0_1px_0_rgba(255,255,255,0.2)_inset,0_4px_14px_-4px_rgba(37,99,235,0.35)] dark:shadow-[0_1px_0_rgba(255,255,255,0.18)_inset,0_0_22px_-4px_rgba(34,211,238,0.45)] border border-blue-700 border-b-[3px] border-b-blue-800 dark:border-cyan-300/50 dark:border-b-blue-900'
                          : 'text-slate-700 hover:bg-slate-100/90 dark:text-slate-300 dark:hover:bg-cyan-500/10 dark:hover:text-cyan-100'
                      }`}
                    >
                      <span className="w-7 h-7 flex items-center justify-center shrink-0">
                        {renderNavCraftIcon(item.id, profile, 25)}
                      </span>
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* Single Docked Profile + Settings Footer (No Duplicates Elsewhere on Desktop) */}
        <div className="p-3.5 border-t border-slate-200/80 dark:border-cyan-400/15 bg-slate-50/80 dark:bg-[#060a16]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              aria-label="Open Profile & Avatar Studio"
              className={`flex-1 min-w-0 flex items-center gap-2.5 p-2 rounded-xl transition-all text-left cursor-pointer ${
                activeNav === 'profile'
                  ? 'bg-blue-600/12 dark:bg-cyan-500/15 ring-1 ring-blue-500/45 dark:ring-cyan-400/50'
                  : 'hover:bg-white dark:hover:bg-cyan-500/10'
              }`}
            >
              <Avatar avatarKey={profile.avatarKey} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold truncate flex items-center gap-1.5 text-slate-900 dark:text-slate-100">
                  <CountryFlag countryCode={profile.countryCode} size="xs" />
                  <span className="truncate">{profile.displayName}</span>
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {isCloudUser ? `@${profile.username}` : 'Profile · Avatar'}
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              aria-label="Open Settings"
              title="Settings"
              className={`min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center border border-b-[3px] transition-all cursor-pointer shrink-0 active:translate-y-[1px] active:border-b ${
                activeNav === 'settings'
                  ? 'bg-blue-600 dark:bg-cyan-600 border-blue-700 border-b-blue-800 dark:border-cyan-400/60 dark:border-b-blue-900 dark:shadow-[0_0_16px_-4px_rgba(34,211,238,0.5)]'
                  : 'bg-white dark:bg-[#101a30] border-slate-200 border-b-slate-300 dark:border-cyan-400/20 dark:border-b-slate-950 hover:bg-slate-50 dark:hover:bg-[#14223d]'
              }`}
            >
              <CraftSettingsEmblem size={22} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Desktop Top Bar — Clean 3-Zone Header (Title | Status | Coin Vault + Sync) */}
        <header className="hidden lg:flex h-16 items-center justify-between gap-6 px-8 border-b border-slate-200/80 dark:border-cyan-400/15 bg-white/85 dark:bg-[#080d1c]/90 backdrop-blur-md sticky top-0 z-30">
          <div className="min-w-0 flex items-center gap-3">
            <span className="shrink-0">{renderNavCraftIcon(activeNav, profile, 28)}</span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap leading-tight">
                {activeMeta.label}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {activeMeta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
            {isAdFree ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25 font-semibold text-emerald-700 dark:text-emerald-300">
                <Crown size={14} className="text-emerald-500" />
                Ad-Free Pass Active
              </span>
            ) : (
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Ludo · Chess · Carrom · Connect 4 · Checkers · Tic-Tac-Toe · Memory
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton />
            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={themeMode === 'dark' ? 'Switch to Light Mode' : 'Switch to Neon Dark Mode'}
                title={themeMode === 'dark' ? 'Switch to Light Mode' : 'Switch to Neon Dark Mode'}
                className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl bg-white hover:bg-slate-50 dark:bg-[#101a30] dark:hover:bg-[#14223d] border border-slate-200 border-b-[3px] border-b-slate-300 dark:border-cyan-400/25 dark:border-b-slate-950 text-slate-700 dark:text-cyan-300 dark:shadow-[0_0_16px_-6px_rgba(34,211,238,0.45)] cursor-pointer active:translate-y-[1px] active:border-b transition-all"
              >
                {themeMode === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('wallet')}
              aria-label="Open coin wallet"
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/45 dark:hover:bg-amber-900/55 border border-amber-300/80 border-b-[3px] border-b-amber-400/90 dark:border-amber-400/40 dark:border-b-amber-900/90 dark:shadow-[0_0_16px_-4px_rgba(251,191,36,0.3)] text-amber-900 dark:text-amber-300 text-xs font-extrabold tabular-nums whitespace-nowrap shrink-0 cursor-pointer active:translate-y-[1px] active:border-b transition-all"
            >
              <CraftCoinEmblem size={18} />
              <span>{coinBalance !== null && coinBalance !== undefined ? coinBalance : '—'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenAuth}
              className="min-h-[38px] inline-flex items-center gap-2 px-3.5 rounded-xl bg-white hover:bg-slate-50 dark:bg-[#101a30] dark:hover:bg-[#14223d] border border-slate-200 border-b-[3px] border-b-slate-300 dark:border-cyan-400/20 dark:border-b-slate-950 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer active:translate-y-[1px] active:border-b transition-all"
            >
              <CountryFlag countryCode={profile.countryCode} size="xs" />
              <span>{isCloudUser ? 'Cloud Synced' : 'Sign In / Sync'}</span>
            </button>
          </div>
        </header>

        {/* Mobile Sticky Top App Bar (56px — Single Profile + Single Settings + Coin Vault) */}
        <header className="lg:hidden sticky top-0 z-30 h-[56px] pt-safe flex items-center justify-between gap-2 px-3 border-b border-slate-200/85 dark:border-cyan-400/15 bg-white/95 dark:bg-[#080d1c]/92 backdrop-blur-md">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-2 text-sm font-bold font-display whitespace-nowrap shrink-0 cursor-pointer min-w-0"
          >
            <BrandGameLogo size={28} className="shrink-0" />
            <span className="truncate">BoardGames</span>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <PWAInstallButton compact />
            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={themeMode === 'dark' ? 'Switch to Light Mode' : 'Switch to Neon Dark Mode'}
                title={themeMode === 'dark' ? 'Switch to Light Mode' : 'Switch to Neon Dark Mode'}
                className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-xl bg-white dark:bg-[#101a30] border border-slate-200 border-b-2 border-b-slate-300 dark:border-cyan-400/25 dark:border-b-slate-950 text-slate-700 dark:text-cyan-300 cursor-pointer active:translate-y-[1px] transition-all"
              >
                {themeMode === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenAuth}
              aria-label={isCloudUser ? 'Cloud Account Synced' : 'Sign In or Sync Account'}
              className={`min-h-[34px] inline-flex items-center gap-1 px-2 rounded-xl border border-b-2 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer active:translate-y-[1px] transition-all ${
                isCloudUser
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300/80 border-b-emerald-400/80 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                  : 'bg-white dark:bg-[#101a30] border-slate-200 border-b-slate-300 dark:border-cyan-400/20 dark:border-b-slate-950 text-slate-700 dark:text-slate-200'
              }`}
            >
              <Cloud size={12} />
              <span>{isCloudUser ? 'Synced' : 'Sign In'}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('wallet')}
              aria-label="Open coin wallet"
              className="min-h-[34px] inline-flex items-center gap-1 px-2 rounded-xl bg-amber-50 dark:bg-amber-950/45 border border-amber-300/80 border-b-2 border-b-amber-400/90 dark:border-amber-400/40 dark:shadow-[0_0_12px_-3px_rgba(251,191,36,0.3)] text-amber-900 dark:text-amber-300 text-xs font-extrabold tabular-nums whitespace-nowrap shrink-0 cursor-pointer active:translate-y-[1px] transition-all"
            >
              <CraftCoinEmblem size={14} />
              <span>{coinBalance !== null && coinBalance !== undefined ? coinBalance : '—'}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('profile')}
              aria-label="Open Profile"
              className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-full transition-all cursor-pointer shrink-0 ${
                activeNav === 'profile' ? 'ring-2 ring-blue-500 dark:ring-cyan-400' : ''
              }`}
            >
              <Avatar avatarKey={profile.avatarKey} size="sm" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('settings')}
              aria-label="Open Settings"
              className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-xl border border-b-2 transition-all cursor-pointer shrink-0 active:translate-y-[1px] ${
                activeNav === 'settings'
                  ? 'bg-blue-600 dark:bg-cyan-600 border-blue-700 dark:border-cyan-400/60'
                  : 'bg-white dark:bg-[#101a30] border-slate-200 border-b-slate-300 dark:border-cyan-400/20 dark:border-b-slate-950'
              }`}
            >
              <CraftSettingsEmblem size={18} />
            </button>
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 lg:pb-8">
          {children}

          {!isAdFree && (
            <footer
              aria-label="Advertisement slot and platform footer"
              className="mt-10 pt-4 border-t border-slate-200/80 dark:border-cyan-400/15"
            >
              <div className="game-card flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-white/90 dark:bg-[#0c1324]/90 border border-slate-200/80 dark:border-cyan-400/15 text-xs text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-2">
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px] font-bold text-slate-600 dark:text-slate-300">
                    AD SLOT
                  </span>
                  <span>
                    {adStatus.isBannerSupported
                      ? 'Adaptive Banner Active'
                      : 'Go Ad-Free in Wallet to remove all ad placements'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('wallet')}
                  className="text-blue-600 dark:text-cyan-400 font-bold hover:underline cursor-pointer"
                >
                  Remove Ads
                </button>
              </div>
            </footer>
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar (64px) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[64px] pb-safe bg-white/95 dark:bg-[#080d1c]/95 backdrop-blur-md border-t border-slate-200 dark:border-cyan-400/15 grid grid-cols-5 items-center shadow-[0_-4px_20px_-6px_rgba(15,23,42,0.08)] dark:shadow-[0_-4px_24px_-6px_rgba(2,6,23,0.85)]"
      >
        {MOBILE_BOTTOM_TABS.map((tabId) => {
          const item = PRIMARY_NAV_ITEMS.find((n) => n.id === tabId)!;
          const isActive = activeNav === tabId;
          return (
            <button
              key={tabId}
              type="button"
              onClick={() => onNavigate(tabId)}
              className={`h-full flex flex-col items-center justify-center gap-1 cursor-pointer transition-all ${
                isActive ? 'scale-[1.03]' : 'opacity-75 hover:opacity-100'
              }`}
            >
              <span
                className={`w-11 h-7 rounded-xl flex items-center justify-center transition-colors ${
                  isActive
                    ? 'bg-blue-600/12 dark:bg-cyan-500/15 ring-1 ring-blue-500/30 dark:ring-cyan-400/45 dark:shadow-[0_0_12px_-3px_rgba(34,211,238,0.4)]'
                    : ''
                }`}
              >
                {renderNavCraftIcon(tabId, profile, 22)}
              </span>
              <span
                className={`text-[10px] font-bold leading-none tracking-tight ${
                  isActive
                    ? 'text-blue-600 dark:text-cyan-300'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {item.mobileLabel}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
