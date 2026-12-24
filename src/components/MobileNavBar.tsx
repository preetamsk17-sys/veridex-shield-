import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Bell,
  CheckCircle2,
  History,
  Link2Off,
  LogIn,
  Menu,
  ScanSearch,
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  WifiOff,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { type SupportedLanguage } from '../data/veridexData';
import { useLanguage } from '../contexts/LanguageContext';
import type { ThreatEngineStatusItem } from './AnalyzerWorkbench';
import type { PrimaryTab } from './GlobalHeader';
import { PWAInstallButton } from './PWAInstallButton';
import { VeridexLogo } from './VeridexLogo';
import { triggerHaptic } from '../utils/haptics';
import { TouchRippleLayer, useTapRipples } from './TouchRipple';
import { getRecoveryLocalePack } from '../v2/recoveryContent';

const COMPACT_LANG_OPTIONS: Array<{ code: SupportedLanguage; label: string }> = [
  { code: 'en', label: 'EN' },
  { code: 'kn', label: 'ಕನ್ನಡ' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'ta', label: 'தமிழ்' },
  { code: 'te', label: 'తెలుగు' },
  { code: 'mr', label: 'मराठी' },
  { code: 'bn', label: 'বাংলা' },
];

const FALLBACK_ENGINES: ThreatEngineStatusItem[] = [
  {
    id: 'visual_artifact_core',
    name: 'Visual Artifact Core',
    role: 'Deepfake & Synthetic Frame Inspection',
    configured: false,
  },
  {
    id: 'acoustic_frequency_guard',
    name: 'Acoustic Frequency Guard',
    role: 'Voice Clone & Spectral Media Forensics',
    configured: false,
  },
  {
    id: 'web_sandbox_telemetry',
    name: 'Web & Sandbox Telemetry',
    role: 'Live Phishing & Malicious URL Triage',
    configured: false,
  },
  {
    id: 'binary_apk_sandbox',
    name: 'Binary & APK Sandbox Core',
    role: '.APK Payload & Hash Detonation',
    configured: false,
  },
  {
    id: 'domain_intelligence_radar',
    name: 'Domain Intelligence Radar',
    role: 'Domain Age & Abuse Attribution',
    configured: false,
  },
  {
    id: 'registrar_fallback_core',
    name: 'DNS & Registrar Fallback Core',
    role: 'Secondary Domain & RDAP Inspection',
    configured: false,
  },
  {
    id: 'neural_semantic_triage',
    name: 'Neural Semantic Triage',
    role: '7-Language Contextual Intent Engine',
    configured: false,
  },
  {
    id: 'veridex_local_rules',
    name: 'Veridex Local Rules Core',
    role: 'Zero-Latency Offline Heuristics & Radar',
    configured: true,
  },
];

interface MobileNavBarProps {
  activeTab: PrimaryTab;
  navigateTab: (tab: PrimaryTab, options?: { linkStep?: 1 | 2 | 3; ledgerId?: string }) => void;
  isOnline: boolean;
  threatEngines: ThreatEngineStatusItem[];
  firebaseUser: User | null;
  onGoogleSignIn: () => void;
  onOpenPanicMode: () => void;
  onOpenThreatIntel?: () => void;
  hasUnreadThreatIntel?: boolean;
  onBackToOverview?: () => void;
}

export const MobileNavBar: React.FC<MobileNavBarProps> = ({
  activeTab,
  navigateTab,
  isOnline,
  threatEngines,
  firebaseUser,
  onGoogleSignIn,
  onOpenPanicMode,
  onOpenThreatIntel,
  hasUnreadThreatIntel = false,
  onBackToOverview,
}) => {
  const { language, setLanguage, t } = useLanguage();
  const panicRipples = useTapRipples();
  const recoveryPack = getRecoveryLocalePack(language);
  const [menuOpen, setMenuOpen] = useState(false);

  const enginesList = threatEngines.length > 0 ? threatEngines : FALLBACK_ENGINES;
  const totalEnginesCount = enginesList.length;
  const activeLiveCount = enginesList.filter((e) => e.configured).length;

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const bottomItems = [
    { tabId: 'analyzer' as const, label: 'Media Scan', Icon: ScanSearch },
    { tabId: 'matrix' as const, label: 'Link Killer', Icon: Link2Off },
    { tabId: 'social' as const, label: 'Social Shield', Icon: Shield },
    { tabId: 'history' as const, label: 'Case Dossiers', Icon: History },
  ];

  const moreSheet =
    menuOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Mobile menu and safety checks"
            onClick={() => setMenuOpen(false)}
            className="fixed inset-0 z-50 md:hidden flex items-end bg-[#141413]/45 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full rounded-t-2xl border-t border-[#141413]/15 bg-[#faf9f6] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl max-h-[85vh] flex flex-col gap-3.5 text-[#141413]"
            >
              <div
                aria-hidden="true"
                className="w-10 h-1 rounded-full bg-[#141413]/20 mx-auto shrink-0"
              />

              <div className="flex items-center justify-between gap-2 border-b border-[#141413]/12 pb-2.5 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm font-semibold text-[#141413] truncate">
                    {t('brand.name')}
                  </span>
                  <span className="rounded-[4px] border border-[#141413]/12 bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#141413]/65 leading-none">
                    v0.2
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close mobile menu"
                  className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] -mr-2 rounded-[8px] text-[#141413]/65 hover:bg-[#f2f0ea] hover:text-[#141413]"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {/* Account + PWA Install Controls */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!firebaseUser ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onGoogleSignIn();
                    }}
                    className="flex-1 min-w-[130px] inline-flex items-center justify-center gap-1.5 rounded-[8px] border border-[#1D5FBF]/35 bg-white px-3 min-h-[44px] text-xs font-semibold text-[#1D5FBF] hover:bg-[#1D5FBF]/8 transition-colors duration-150"
                  >
                    <LogIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{t('header.signIn')}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      navigateTab('profile');
                    }}
                    className="flex-1 min-w-[130px] inline-flex items-center justify-center gap-1.5 rounded-[8px] border border-[#0F6B45]/35 bg-white px-3 min-h-[44px] text-xs font-medium text-[#0F6B45] hover:bg-[#0F6B45]/8 transition-colors duration-150"
                  >
                    <UserCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {firebaseUser.displayName?.split(' ')[0] || t('header.account')}
                    </span>
                  </button>
                )}

                <span className="flex-1 min-w-[130px] [&>button]:w-full [&>button]:justify-center [&>button]:min-h-[44px] [&>button]:rounded-[8px] [&>button]:border-[#141413]/15 [&>button]:bg-white [&>button]:text-[#141413]">
                  <PWAInstallButton variant="header" alwaysShowLabel />
                </span>
              </div>

              {/* Recovery Playbook Entry ("I already lost money") */}
              <button
                type="button"
                data-testid="mobile-menu-recovery-entry"
                onClick={() => {
                  setMenuOpen(false);
                  navigateTab('recovery');
                }}
                className="w-full inline-flex items-center justify-between gap-2 rounded-[8px] border border-[#1D5FBF]/30 bg-white px-3.5 min-h-[44px] text-xs font-semibold text-[#141413] hover:border-[#1D5FBF] hover:text-[#1D5FBF] transition-colors shrink-0"
              >
                <span>{recoveryPack.entryLabel}</span>
                <span className="font-mono text-[10px] text-[#1D5FBF]">10 STEPS →</span>
              </button>

              {!isOnline && (
                <div className="flex items-center gap-2 rounded-[8px] border border-amber-700/30 bg-amber-50 px-3 py-2 text-xs text-[#8A5A00] shrink-0">
                  <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('header.offline')}</span>
                </div>
              )}

              {/* Live Safety Checks (8/8 Engine Status) */}
              <div className="flex flex-col min-h-0 gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#141413]">
                    {t('header.liveSafetyChecks')}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] tabular-nums text-[#1D5FBF] font-semibold">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isOnline && activeLiveCount > 0 ? 'bg-[#0F6B45]' : 'bg-[#8A5A00]'
                      }`}
                      aria-hidden="true"
                    />
                    {t('header.checksLiveShort', {
                      live: activeLiveCount,
                      total: totalEnginesCount,
                    })}
                  </span>
                </div>

                <ul className="space-y-1.5 overflow-y-auto pr-0.5 max-h-[38vh]">
                  {enginesList.map((eng) => (
                    <li
                      key={eng.id}
                      className="flex items-center justify-between gap-2 text-xs rounded-[8px] border border-[#141413]/12 bg-white px-2.5 py-2"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-[#141413] truncate">{eng.name}</div>
                        <div className="text-[11px] text-[#141413]/65 truncate">{eng.role}</div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-medium shrink-0 ${
                          eng.configured ? 'text-[#0F6B45]' : 'text-[#1D5FBF]'
                        }`}
                      >
                        {eng.configured ? (
                          <>
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            {t('header.online')}
                          </>
                        ) : (
                          <>
                            <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                            {t('header.offlineReady')}
                          </>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      {/* Compact Mobile Top Bar (< 768px): 3 crisp items on 1 row */}
      <header className="no-print md:hidden sticky top-0 z-40 h-14 border-b border-[#141413]/12 bg-[#faf9f6]/95 backdrop-blur-md">
        <div className="mx-auto flex h-full items-center justify-between gap-1.5 px-2.5">
          {/* Item 1 (Left): Back to Overview or Emblem + Compact Brand Name */}
          {onBackToOverview ? (
            <button
              type="button"
              onClick={onBackToOverview}
              className="flex items-center gap-1 min-h-[44px] min-w-0 rounded-[8px] px-1.5 -ml-1 text-xs font-medium text-[#141413]/75 hover:text-[#141413] hover:bg-[#f2f0ea] transition-colors"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap">Overview</span>
            </button>
          ) : (
            <button
              type="button"
              title={t('brand.titleTip')}
              onClick={() => navigateTab('analyzer')}
              className="flex items-center gap-1.5 min-h-[44px] min-w-0 rounded-[8px] px-1 -ml-1 text-[#141413] hover:bg-[#f2f0ea] transition-colors duration-150"
            >
              <span className="flex items-center justify-center shrink-0">
                <VeridexLogo variant="mark" size={28} />
              </span>
              <span className="text-[13px] font-semibold tracking-tight whitespace-nowrap">
                Veridex<span className="hidden min-[390px]:inline"> Shield</span>
              </span>
            </button>
          )}

          {/* Items 2 & 3 + More Drawer Trigger (Right) */}
          <div className="flex items-center gap-1 shrink-0">
            <select
              aria-label={t('header.interfaceLanguage')}
              value={language}
              onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
              className="rounded-[8px] border border-[#141413]/15 bg-white px-1.5 py-1.5 min-h-[44px] max-w-[66px] text-[11px] font-medium text-[#141413] focus:border-[#1D5FBF] focus:outline-none transition-colors duration-150"
            >
              {COMPACT_LANG_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-expanded={menuOpen}
              aria-label="More options & safety checks"
              className="relative inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-[8px] border border-[#141413]/15 bg-white text-[#141413] hover:border-[#1D5FBF]/50 transition-colors duration-150 shrink-0"
            >
              <Menu className="w-4 h-4 text-[#141413]/75" aria-hidden="true" />
              {!isOnline && (
                <span
                  aria-hidden="true"
                  className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-[#8A5A00]"
                />
              )}
            </button>

            {onOpenThreatIntel && (
              <button
                type="button"
                data-testid="mobile-threat-bell"
                onClick={onOpenThreatIntel}
                aria-label="Open live cyber and scam advisories"
                className="relative inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-[8px] border border-[#141413]/15 bg-white text-[#141413]/80 hover:border-[#141413]/35 transition-[transform,color,background-color,border-color] duration-150 active:scale-[0.97] shrink-0"
              >
                <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
                {hasUnreadThreatIntel && (
                  <span
                    aria-hidden="true"
                    className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-[#B3122F] ring-2 ring-white"
                  />
                )}
              </button>
            )}

            <button
              type="button"
              onPointerDown={panicRipples.spawnRipple}
              onClick={() => {
                triggerHaptic(12);
                onOpenPanicMode();
              }}
              className="relative inline-flex items-center justify-center gap-1 rounded-[8px] border border-[#B3122F] bg-[#B3122F] px-2 min-[390px]:px-2.5 min-h-[44px] text-[11px] font-semibold text-white hover:bg-[#990F28] transition-[transform,color,background-color,border-color] duration-150 active:scale-[0.97] whitespace-nowrap shrink-0"
            >
              <TouchRippleLayer
                ripples={panicRipples.ripples}
                onDone={panicRipples.clearRipple}
                tone="crimson"
              />
              <ShieldAlert className="relative z-10 w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="relative z-10">{t('header.panicShort')}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Fixed Thumb-Zone 5-Tab Bottom Navigation Bar (< 768px) */}
      <nav
        aria-label="Primary Modules Mobile"
        className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[#141413]/12 bg-[#faf9f6]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4 items-stretch min-h-[56px] px-0.5">
          {bottomItems.map(({ tabId, label, Icon }) => {
            const isActive = activeTab === tabId;
            return (
              <button
                key={tabId}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                aria-label={label}
                title={label}
                onClick={() => navigateTab(tabId)}
                className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] min-w-0 px-0.5 py-1 rounded-[8px] transition-colors duration-150 ${
                  isActive ? 'text-[#1D5FBF] font-semibold' : 'text-[#141413]/65 active:text-[#141413]'
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 inset-x-2.5 h-[2px] rounded-full bg-[#1D5FBF]"
                  />
                )}
                <Icon className="w-[17px] h-[17px] shrink-0" aria-hidden="true" />
                <span className="w-full line-clamp-2 text-center text-[9.5px] font-medium !leading-[1.2] break-words">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {moreSheet}
    </>
  );
};
