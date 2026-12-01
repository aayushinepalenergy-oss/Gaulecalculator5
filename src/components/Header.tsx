import React, { useEffect, useRef, useState } from 'react';
import { Menu, ArrowLeft, Sun, Moon, LogIn, Mountain } from 'lucide-react';
import { Language, UserProfile, AppBrandingConfig } from '../types';
import { translations } from '../data/translations';
import { playTapSound } from '../utils/audio';
import { pick5 } from '../utils/i18nHelper';
import { getStoredTheme, resolveTheme, setStoredTheme, subscribeTheme } from '../utils/theme';
import { appConfigManager, DEFAULT_APP_LOGO } from '../utils/appConfigManager';
import { SyncStatusBadge } from './SyncStatusBadge';

interface HeaderProps {
  currentView: string;
  activeToolTitle?: string;
  activeToolSubtitle?: string;
  onBack?: () => void;
  language: Language;
  onLanguageChange?: (lang: Language) => void;
  onOpenApkModal?: () => void;
  onOpenHamroPasal?: () => void;
  onOpenDrawer: () => void;
  user?: UserProfile | null;
  onOpenProfileModal?: () => void;
  onOpenLoginModal?: () => void;
  onOpenSyncModal?: () => void;
  onSecretSuperAdminTrigger?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentView,
  activeToolTitle,
  activeToolSubtitle,
  onBack,
  language,
  onOpenDrawer,
  user,
  onOpenProfileModal,
  onOpenLoginModal,
  onOpenSyncModal,
  onSecretSuperAdminTrigger,
}) => {
  const t = translations[language];
  const isHome = currentView === 'home';

  const [isDark, setIsDark] = useState<boolean>(() => resolveTheme(getStoredTheme()) === 'dark');
  const [branding, setBranding] = useState<AppBrandingConfig>(() => appConfigManager.getBranding());

  // Silent 7-tap Super Admin portal detector on application logo (zero visible cue)
  const tapCountRef = useRef<number>(0);
  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const unsubTheme = subscribeTheme((_, resolved) => {
      setIsDark(resolved === 'dark');
    });
    const unsubConfig = appConfigManager.subscribe((cfg) => {
      setBranding(cfg.branding);
    });
    return () => {
      unsubTheme();
      unsubConfig();
      if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
    };
  }, []);

  const handleLogoTap = () => {
    if (!onSecretSuperAdminTrigger) return;
    tapCountRef.current += 1;
    if (tapTimerRef.current) clearTimeout(tapTimerRef.current);

    if (tapCountRef.current >= 7) {
      tapCountRef.current = 0;
      onSecretSuperAdminTrigger();
      return;
    }

    tapTimerRef.current = setTimeout(() => {
      tapCountRef.current = 0;
    }, 3500);
  };

  const handleToggleTheme = () => {
    playTapSound();
    setStoredTheme(isDark ? 'light' : 'dark');
  };

  const displayTitle = branding.appTitle || t.appTitle;
  const displaySubtitle = branding.appSubtitle || t.appSubtitle;
  const displayLogo = branding.logoUrl || DEFAULT_APP_LOGO;

  return (
    <header className="sticky top-0 w-full z-30 select-none px-3 pt-2.5 pb-1 bg-[#EAF0F8]/90 dark:bg-[#151E2E]/90 backdrop-blur-md">
      <div className="neu-blue-panel rounded-2xl px-3 h-14 flex items-center justify-between gap-2 relative overflow-hidden">
        {/* Subtle Nepal Himalayan Crest Watermark Accent */}
        <Mountain className="w-16 h-16 text-white/[0.06] absolute -bottom-3 right-20 pointer-events-none" />

        {/* Left Side: Back or Hamburger + Title */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1 relative z-10">
          {!isHome ? (
            <button
              type="button"
              onClick={() => {
                playTapSound();
                if (onBack) onBack();
              }}
              className="w-10 h-10 flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 active:scale-95 border border-white/20 text-white shadow-xs transition-all shrink-0 cursor-pointer"
              aria-label="Go Back"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.3]" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                playTapSound();
                onOpenDrawer();
              }}
              className="w-10 h-10 flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 active:scale-95 border border-white/20 text-white shadow-xs transition-all shrink-0 cursor-pointer"
              aria-label="Open Menu"
            >
              <Menu className="w-5 h-5 stroke-[2.3]" />
            </button>
          )}

          {isHome ? (
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                onClick={handleLogoTap}
                className="w-9 h-9 rounded-xl bg-white/20 border border-white/30 overflow-hidden shrink-0 shadow-inner"
              >
                <img
                  src={displayLogo}
                  alt={displayTitle}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-extrabold tracking-tight text-white leading-tight truncate">
                  {displayTitle}
                </span>
                <span className="text-[11px] font-medium text-[#DCE7FF] leading-tight truncate flex items-center gap-1">
                  <span>🇳🇵</span>
                  <span className="truncate">{displaySubtitle}</span>
                </span>
              </div>
            </div>
          ) : (
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-extrabold text-white leading-tight truncate">
                {activeToolTitle || t[currentView as keyof typeof t] || currentView}
              </span>
              <span className="text-[11px] font-medium text-[#DCE7FF] leading-tight truncate">
                {activeToolSubtitle || displaySubtitle}
              </span>
            </div>
          )}
        </div>

        {/* Right Actions: Sync Status + Theme Switch + Profile / Login */}
        <div className="flex items-center gap-1.5 shrink-0 relative z-10">
          {user && !user.isGuest && (
            <SyncStatusBadge
              language={language}
              user={user}
              onClick={onOpenSyncModal}
            />
          )}
          <button
            type="button"
            onClick={handleToggleTheme}
            className="w-9 h-9 flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 active:scale-95 border border-white/20 text-white transition-all cursor-pointer"
            aria-label={
              isDark
                ? pick5(language, {
                    en: 'Switch to Light Mode',
                    hi: 'लाइट मोड चालू करें',
                    bho: 'लाइट मोड चालू करीं',
                    mai: 'लाइट मोड चालू करू',
                    ne: 'लाइट मोड खोल्नुहोस्',
                  })
                : pick5(language, {
                    en: 'Switch to Dark Mode',
                    hi: 'डार्क मोड चालू करें',
                    bho: 'डार्क मोड चालू करीं',
                    mai: 'डार्क मोड चालू करू',
                    ne: 'डार्क मोड खोल्नुहोस्',
                  })
            }
            title={isDark ? 'Light Mode' : 'Dark Mode'}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {user ? (
            <button
              type="button"
              onClick={() => {
                playTapSound();
                if (onOpenProfileModal) onOpenProfileModal();
              }}
              className="relative flex items-center justify-center w-9 h-9 rounded-full bg-white/20 hover:bg-white/30 active:scale-95 border-2 border-white/40 transition-all overflow-hidden cursor-pointer shadow-xs"
              title={user.name}
              aria-label="User Profile"
            >
              {user.photoURL ? (
                <img src={user.photoURL} alt={user.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <span className="font-extrabold text-xs text-white">
                  {user.name.charAt(0).toUpperCase()}
                </span>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                playTapSound();
                if (onOpenLoginModal) onOpenLoginModal();
              }}
              className="flex items-center gap-1.5 bg-white text-[#2455C5] hover:bg-[#EAF0F8] active:scale-95 text-xs font-extrabold px-3 min-h-[36px] rounded-xl shadow-sm transition-all cursor-pointer"
              aria-label="Login or Guest"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>
                {pick5(language, {
                  en: 'Login',
                  hi: 'लॉगिन',
                  bho: 'लॉगिन',
                  mai: 'लॉगिन',
                  ne: 'लगइन',
                })}
              </span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
