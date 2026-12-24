import React from 'react';
import {
  ArrowLeft,
  Bell,
  CheckCircle2,
  ChevronDown,
  ShieldAlert,
  ShieldCheck,
  WifiOff,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { type SupportedLanguage } from '../data/veridexData';
import { useLanguage } from '../contexts/LanguageContext';
import type { ThreatEngineStatusItem } from './AnalyzerWorkbench';
import { PWAInstallButton } from './PWAInstallButton';
import { VeridexLogo } from './VeridexLogo';
import { getRecoveryLocalePack } from '../v2/recoveryContent';
import { triggerHaptic } from '../utils/haptics';
import { TouchRippleLayer, useTapRipples } from './TouchRipple';

export type PrimaryTab =
  | 'analyzer'
  | 'social'
  | 'matrix'
  | 'pipeline3d'
  | 'history'
  | 'recovery'
  | 'profile'
  | 'privacy'
  | 'verify';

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

interface GlobalHeaderProps {
  activeTab: PrimaryTab;
  navigateTab: (tab: PrimaryTab, options?: { linkStep?: 1 | 2 | 3; ledgerId?: string }) => void;
  isOnline: boolean;
  threatEngines: ThreatEngineStatusItem[];
  enginesOpen: boolean;
  setEnginesOpen: React.Dispatch<React.SetStateAction<boolean>>;
  enginesPopoverRef: React.RefObject<HTMLDivElement | null>;
  firebaseUser: User | null;
  onGoogleSignIn: () => void;
  onOpenPanicMode: () => void;
  onOpenThreatIntel?: () => void;
  hasUnreadThreatIntel?: boolean;
  onBackToOverview?: () => void;
}

export const GlobalHeader: React.FC<GlobalHeaderProps> = ({
  activeTab,
  navigateTab,
  isOnline,
  threatEngines,
  enginesOpen,
  setEnginesOpen,
  enginesPopoverRef,
  firebaseUser,
  onGoogleSignIn,
  onOpenPanicMode,
  onOpenThreatIntel,
  hasUnreadThreatIntel = false,
  onBackToOverview,
}) => {
  const { language, setLanguage, t } = useLanguage();
  const panicRipples = useTapRipples();

  const enginesList = threatEngines.length > 0 ? threatEngines : FALLBACK_ENGINES;
  const totalEnginesCount = enginesList.length;
  const activeLiveCount = enginesList.filter((e) => e.configured).length;

  const recoveryPack = getRecoveryLocalePack(language);

  const navItems = [
    ['analyzer', t('nav.scanner')],
    ['social', t('nav.social')],
    ['matrix', t('nav.matrix')],
    ['pipeline3d', t('nav.pipeline3d')],
    ['history', t('nav.history')],
    ['recovery', recoveryPack.entryLabel],
  ] as const;

  return (
    <header className="no-print sticky top-0 z-40 border-b border-[#141413]/12 bg-[#faf9f6]/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 md:h-16 max-w-7xl items-center justify-between gap-2 px-2 sm:px-3 lg:px-5">
        {/* Left Zone: Geometric Emblem + Wordmark + v0.2 + Primary Tabs (>= 768px) */}
        <div className="flex items-center gap-1 lg:gap-2.5 min-w-0 flex-1 overflow-hidden">
          <button
            type="button"
            title={t('brand.titleTip')}
            aria-current={activeTab === 'profile' ? 'page' : undefined}
            onClick={() => navigateTab('profile')}
            className={`flex items-center gap-1 lg:gap-1.5 text-[#141413] font-semibold text-[13px] md:text-[12px] lg:text-[14px] tracking-tight whitespace-nowrap shrink-0 min-h-[44px] md:min-h-0 rounded-[8px] px-1 lg:px-1.5 py-1 -ml-1 transition-colors duration-150 ${
              activeTab === 'profile'
                ? 'bg-white ring-1 ring-[#1D5FBF]/45 shadow-2xs'
                : 'hover:bg-[#f2f0ea]'
            }`}
          >
            <span className="flex items-center justify-center shrink-0">
              <VeridexLogo variant="mark" size={28} />
            </span>
            <span className="vx-nav-wordmark">{t('brand.name')}</span>
            <span className="hidden 2xl:inline-flex rounded-[4px] border border-[#141413]/12 bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#141413]/65 leading-none">
              v0.2
            </span>
          </button>

          <span
            aria-hidden="true"
            className="hidden sm:block h-4 w-px bg-[#141413]/12 shrink-0"
          />

          {onBackToOverview ? (
            <button
              type="button"
              data-testid="back-to-overview-btn"
              onClick={onBackToOverview}
              className="group inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-[#141413]/65 hover:text-[#141413] hover:bg-[#f2f0ea] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft
                className="w-3.5 h-3.5 transition-transform duration-200 group-hover:-translate-x-0.5"
                aria-hidden="true"
              />
              <span>Back to Overview</span>
            </button>
          ) : (
            <nav
              aria-label="Primary Modules"
              className="hidden md:flex items-center gap-0.5 lg:gap-1 min-w-0 overflow-x-auto no-scrollbar"
            >
              {navItems.map(([tabId, label]) => {
                const isActive = activeTab === tabId;
                return (
                  <button
                    key={tabId}
                    type="button"
                    data-testid={tabId === 'recovery' ? 'menu-recovery-entry' : undefined}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => navigateTab(tabId)}
                    className={`relative px-1.5 lg:px-2 py-1.5 rounded-[8px] text-[10.5px] lg:text-[11.5px] font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-white text-[#141413] border border-[#141413]/15 shadow-2xs'
                        : 'text-[#141413]/65 hover:bg-[#f2f0ea] hover:text-[#141413] border border-transparent'
                    }`}
                  >
                    <span>{label}</span>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-1.5 lg:inset-x-2 bottom-0 h-[2px] rounded-full bg-[#1D5FBF]"
                      />
                    )}
                  </button>
                );
              })}
            </nav>
          )}
        </div>

        {/* Right Zone: Engine Status -> Language -> Install & Auth -> Panic Mode */}
        <div className="flex items-center gap-1 lg:gap-1.5 shrink-0">
          {!isOnline && (
            <span
              title="Offline Deterministic Mode Active"
              className="inline-flex items-center gap-1 rounded-[8px] border border-amber-700/30 bg-amber-50 px-2 py-1 text-[11px] font-medium text-[#8A5A00] whitespace-nowrap shrink-0"
            >
              <WifiOff className="w-3 h-3" aria-hidden="true" />
              <span className="hidden xl:inline">{t('header.offline')}</span>
            </span>
          )}

          {/* 1. Live Engine Status Pill + Subsystems Popover */}
          <div ref={enginesPopoverRef} className="sm:relative">
            <button
              type="button"
              onClick={() => setEnginesOpen((v) => !v)}
              aria-expanded={enginesOpen}
              aria-label={t('header.liveSafetyChecks')}
              className="inline-flex items-center justify-center gap-1 lg:gap-1.5 rounded-full border border-[#141413]/15 bg-white px-1.5 lg:px-2.5 py-1.5 min-h-[44px] md:min-h-0 font-mono text-[10px] lg:text-[11px] font-medium text-[#141413] hover:border-[#1D5FBF]/50 transition-colors duration-150 whitespace-nowrap shrink-0 tabular-nums cursor-pointer"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  isOnline && activeLiveCount > 0 ? 'bg-[#0F6B45]' : 'bg-[#8A5A00]'
                }`}
                aria-hidden="true"
              />
              <span className="hidden xl:inline">
                {isOnline
                  ? t('header.checksLiveShort', {
                      live: activeLiveCount,
                      total: totalEnginesCount,
                    })
                  : t('header.checksReadyShort', { total: totalEnginesCount })}
              </span>
              <span className="xl:hidden">
                {isOnline ? `${activeLiveCount}/${totalEnginesCount}` : `${totalEnginesCount}`}
              </span>
              <ChevronDown className="hidden lg:block w-3 h-3 text-[#141413]/60" aria-hidden="true" />
            </button>

            {enginesOpen && (
              <div className="fixed inset-x-3 top-14 sm:inset-x-auto sm:top-auto sm:absolute sm:right-0 sm:mt-2 sm:w-84 rounded-2xl border border-[#141413]/15 bg-white p-3.5 shadow-xl shadow-[#141413]/10 z-50 space-y-2.5">
                <div className="flex items-center justify-between gap-2 border-b border-[#141413]/10 pb-2">
                  <span className="text-xs font-semibold text-[#141413]">
                    {t('header.liveSafetyChecks')}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] font-mono tabular-nums text-[#1D5FBF] font-semibold">
                      {t('header.checksLiveShort', {
                        live: activeLiveCount,
                        total: totalEnginesCount,
                      })}
                    </span>
                    <button
                      type="button"
                      onClick={() => setEnginesOpen(false)}
                      aria-label="Close safety checks panel"
                      className="rounded-[6px] p-1 text-[#141413]/60 hover:bg-[#f2f0ea] hover:text-[#141413] transition-colors duration-150"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <ul className="space-y-1.5 max-h-[65vh] sm:max-h-[75vh] overflow-y-auto">
                  {enginesList.map((eng) => (
                    <li
                      key={eng.id}
                      className="flex items-center justify-between gap-2 text-xs rounded-[8px] border border-[#141413]/10 bg-[#faf9f6] px-2.5 py-1.5"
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
            )}
          </div>

          {/* 2. Compact 7-Language Switcher */}
          <select
            aria-label={t('header.interfaceLanguage')}
            value={language}
            onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
            className="rounded-[8px] border border-[#141413]/15 bg-white px-1 lg:px-2 py-1.5 min-h-[44px] md:min-h-0 max-w-[48px] lg:max-w-none text-[10.5px] lg:text-xs font-medium text-[#141413] hover:border-[#141413]/35 focus:border-[#1D5FBF] focus:outline-none transition-colors duration-150"
          >
            {COMPACT_LANG_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.label}
              </option>
            ))}
          </select>

          {/* 3. Secondary Utilities: Install App + Sign In / Account Pill */}
          <span className="hidden md:inline-flex [&>button]:rounded-[8px] [&>button]:border-[#141413]/15 [&>button]:bg-white [&>button]:text-[#141413] [&>button]:hover:border-[#1D5FBF]/50 [&>button]:hover:bg-[#f2f0ea] [&>button]:px-1.5 lg:[&>button]:px-2.5 [&>button>span]:hidden lg:[&>button>span]:inline [&>button_svg]:text-[#1D5FBF]">
            <PWAInstallButton variant="header" />
          </span>

          {!firebaseUser ? (
            <button
              type="button"
              onClick={onGoogleSignIn}
              className="inline-flex items-center justify-center gap-1 rounded-[8px] border border-[#1D5FBF]/30 bg-white px-1.5 lg:px-2.5 py-1.5 min-h-[44px] md:min-h-0 text-[10.5px] lg:text-xs font-semibold text-[#1D5FBF] hover:bg-[#1D5FBF]/8 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{t('header.signIn')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigateTab('profile')}
              className="hidden sm:inline-flex items-center justify-center gap-1 rounded-[8px] border border-[#0F6B45]/30 bg-white px-1.5 lg:px-2.5 py-1.5 min-h-[44px] md:min-h-0 text-[10.5px] lg:text-xs font-medium text-[#0F6B45] hover:bg-[#0F6B45]/8 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{firebaseUser.displayName?.split(' ')[0] || t('header.account')}</span>
            </button>
          )}

          {onOpenThreatIntel && (
            <button
              type="button"
              data-testid="header-threat-bell"
              onClick={onOpenThreatIntel}
              aria-label="Open live cyber and scam advisories"
              title="Live Cyber & Scam Advisories"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-[#141413]/14 bg-white text-[#141413]/80 hover:text-[#141413] hover:border-[#141413]/35 transition-[transform,color,background-color,border-color] duration-150 active:scale-[0.97] shrink-0 cursor-pointer shadow-2xs"
            >
              <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
              {hasUnreadThreatIntel && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#B3122F] ring-2 ring-white"
                />
              )}
            </button>
          )}

          {/* 4. High-Contrast Emergency Panic Mode CTA */}
          <button
            type="button"
            onPointerDown={panicRipples.spawnRipple}
            onClick={() => {
              triggerHaptic(12);
              onOpenPanicMode();
            }}
            className="relative inline-flex items-center justify-center gap-1 sm:gap-1.5 rounded-[8px] border border-[#B3122F] bg-[#B3122F] px-1.5 lg:px-3 py-1.5 min-h-[44px] md:min-h-0 text-[10.5px] lg:text-xs font-semibold text-white hover:bg-[#990F28] transition-[transform,color,background-color,border-color] duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer shadow-2xs"
          >
            <TouchRippleLayer
              ripples={panicRipples.ripples}
              onDone={panicRipples.clearRipple}
              tone="crimson"
            />
            <ShieldAlert className="relative z-10 w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="relative z-10 hidden lg:inline">{t('header.panicMode')}</span>
            <span className="relative z-10 hidden min-[430px]:inline lg:hidden">{t('header.panicShort')}</span>
            <span className="relative z-10 min-[430px]:hidden">{t('header.panicShort')}</span>
          </button>
        </div>
      </div>

      {/* Mobile Horizontally Scrollable Navigation Bar (< 768px) */}
      <nav
        aria-label="Primary Modules Mobile"
        className="md:hidden border-t border-[#141413]/10 bg-[#faf9f6]/95 px-3 py-1.5 flex items-center gap-1.5 overflow-x-auto whitespace-nowrap no-scrollbar"
      >
        {navItems.map(([tabId, label]) => {
          const isActive = activeTab === tabId;
          return (
            <button
              key={tabId}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => navigateTab(tabId)}
              className={`relative inline-flex items-center justify-center px-3 py-2 min-h-[44px] rounded-[8px] text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-white text-[#141413] border border-[#141413]/15'
                  : 'text-[#141413]/65 hover:bg-[#f2f0ea] hover:text-[#141413] border border-transparent'
              }`}
            >
              <span>{label}</span>
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-2.5 bottom-0 h-[2px] rounded-full bg-[#1D5FBF]"
                />
              )}
            </button>
          );
        })}
        <span className="shrink-0 ml-auto pl-2">
          <PWAInstallButton variant="header" alwaysShowLabel />
        </span>
      </nav>
    </header>
  );
};
