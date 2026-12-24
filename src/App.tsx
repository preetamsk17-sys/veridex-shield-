import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useViewMorph } from './hooks/useViewMorph';
import {
  ArrowRight,
  ExternalLink,
  Landmark,
  MessageCircle,
  PhoneCall,
  Send,
  ShieldAlert,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  deleteScanFirestore,
  deleteUserAccountAndData,
  reportScamRadarFirestore,
  signInWithGoogleOAuth,
  signOutFirebase,
  syncScanToFirestore,
  testConnection,
  updateScanFeedbackFirestore,
  upsertUserProfileAndDevice,
} from './firebase';
import { useLanguage } from './contexts/LanguageContext';
import type { UserScanSummaryRow } from './utils/reviews';
import type { ThreatVerdict } from './utils/scamEngine';
import {
  buildDeterministicChatReply,
  extractChatActionPills,
  type ChatActionPill,
  type LatestScanContext,
} from './utils/chatSupport';
import { initTrafficAnalytics, trackPageView } from './utils/analytics';
import { isPrivacyPath, PRIVACY_ROUTE_PATH } from './utils/privacy';
import { sanitizePlainInput, sanitizeSafeHref } from './utils/urlSanitizer';
import {
  LANGUAGE_LABELS,
  PANIC_MODE_SCRIPTS,
  type SupportedLanguage,
} from './data/veridexData';
import {
  extractVerifyLedgerFromPath,
  isVerifyRoutePath,
  normalizeLedgerId,
} from './utils/verdictVerification';
import {
  AnalyzerWorkbench,
  type AnalyzedScanEntry,
  type ThreatEngineStatusItem,
} from './components/AnalyzerWorkbench';
import { SocialShieldView } from './components/SocialShieldView';
import { LinkKillerAndMatrixView } from './components/LinkKillerAndMatrixView';
import { ThreeShieldScene } from './components/ThreeShieldScene';
import { ThreatBellDrawer } from './components/ThreatBellDrawer';
import {
  ThreatLiquidToastStack,
  type ThreatToastEntry,
} from './components/ThreatLiquidToastStack';
import {
  FALLBACK_THREAT_INTEL,
  type ThreatIntelItem,
  type ThreatIntelRegion,
} from './utils/threatIntel';
import {
  HistoryEvaluationResearchView,
  type HistoryRecordItem,
  type RadarIndicatorItem,
  type ServerAdminStatus,
} from './components/HistoryEvaluationResearchView';
import { ProfileView } from './components/ProfileView';
import { ReviewsSection } from './components/ReviewsSection';
import { GlobalHeader, type PrimaryTab } from './components/GlobalHeader';
import { MobileNavBar } from './components/MobileNavBar';
import { PrivacyPolicyView } from './components/PrivacyPolicyView';
import { DeleteAccountModal } from './components/DeleteAccountModal';
import { ForensicFooter } from './components/ForensicFooter';
import Hero from './components/Hero';
import { VeridexLogo } from './components/VeridexLogo';
import { VerifiableLedgerView } from './components/VerifiableLedgerView';
import { RecoveryV2 } from './v2/RecoveryV2';
import { getRecoveryLocalePack } from './v2/recoveryContent';
import type { GovernanceTopicId } from './data/governanceContent';

interface HelperChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  actionPills?: ChatActionPill[];
}

const HELPER_INITIAL_GREETING: Record<SupportedLanguage, string> = {
  en: 'Hi — I am your Veridex Shield Cyber-Safety Guide. Ask how to use any tool here, or tell me what happened if you need urgent scam recovery steps.',
  kn: 'ನಮಸ್ಕಾರ — ನಾನು Veridex Shield ಸಹಾಯ ಮಾರ್ಗದರ್ಶಿ. ಆ್ಯಪ್ ಬಳಸುವ ವಿಧಾನ ಅಥವಾ ಸೈಬರ್ ವಂಚನೆಯಿಂದ ತಕ್ಷಣದ ರಕ್ಷಣಾ ಕ್ರಮಗಳ ಬಗ್ಗೆ ಕೇಳಿ.',
  hi: 'नमस्ते — मैं Veridex Shield सपोर्ट गाइड हूँ। ऐप का उपयोग कैसे करें या किसी साइबर ठगी से तुरंत बचाव के कदम पूछें।',
  ta: 'வணக்கம் — நான் Veridex Shield உதவி வழிகாட்டி. ஆப் பயன்பாடு அல்லது சைபர் மோசடி மீட்பு படிகளைக் கேளுங்கள்.',
  te: 'నమస్కారం — నేను Veridex Shield సపోర్ట్ గైడ్. యాప్ వాడకం లేదా సైబర్ మోసం రికవరీ దశల గురించి అడగండి.',
  mr: 'नमस्कार — मी Veridex Shield सपोर्ट गाईड आहे. अ‍ॅप कसे वापरावे किंवा सायबर फसवणुकीपासून बचावाचे टप्पे विचारा.',
  bn: 'নমস্কার — আমি Veridex Shield সাপোর্ট গাইড। অ্যাপ ব্যবহার বা সাইবার প্রতারণা থেকে উদ্ধারের ধাপ সম্পর্কে জিজ্ঞাসা করুন।',
};

export default function App() {
  const { language, setLanguage, t, tVerdict } = useLanguage();
  const [activeTab, setActiveTab] = useState<PrimaryTab>(() => {
    if (typeof window === 'undefined') return 'analyzer';
    if (isPrivacyPath(window.location.pathname)) return 'privacy';
    if (isVerifyRoutePath(window.location.pathname)) return 'verify';
    return 'analyzer';
  });
  const [verifyLedgerId, setVerifyLedgerId] = useState<string | null>(() =>
    typeof window !== 'undefined' ? extractVerifyLedgerFromPath(window.location.pathname) : null
  );
  const [sharedInitialInput, setSharedInitialInput] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    const sp = new URLSearchParams(window.location.search);
    const parts = [
      sp.get('share_title') || sp.get('title'),
      sp.get('share_text') || sp.get('text'),
      sp.get('share_url') || sp.get('url'),
    ]
      .map((s) => (s ? s.trim() : ''))
      .filter(Boolean);
    return Array.from(new Set(parts)).join('\n');
  });
  const [linkKillerStep, setLinkKillerStep] = useState<1 | 2 | 3>(1);
  const [panicOpen, setPanicOpen] = useState(false);
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false);
  const [threatDrawerOpen, setThreatDrawerOpen] = useState(false);
  const [threatIntelItems, setThreatIntelItems] = useState<ThreatIntelItem[]>([]);
  const [threatIntelLoading, setThreatIntelLoading] = useState(false);
  const [threatIntelMode, setThreatIntelMode] = useState<'live' | 'mixed' | 'fallback'>('live');
  const [threatIntelUpdatedAt, setThreatIntelUpdatedAt] = useState<string | null>(null);
  const [threatIntelSeenId, setThreatIntelSeenId] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      return window.localStorage.getItem('veridex_threat_intel_seen_v1') || '';
    } catch {
      return '';
    }
  });
  const [threatToasts, setThreatToasts] = useState<ThreatToastEntry[]>([]);
  const [drawerInitialRegion, setDrawerInitialRegion] = useState<ThreatIntelRegion | undefined>(undefined);
  const [drawerRegionSyncKey, setDrawerRegionSyncKey] = useState(0);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushNote, setPushNote] = useState<string | null>(null);
  const seenToastIdsRef = useRef<Set<string> | null>(null);
  const pushSupported =
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window;
  const landingStageRef = useRef<HTMLElement | null>(null);
  const skipNextHeadingFocusRef = useRef(false);
  const forceWorkspaceOnInit =
    typeof window !== 'undefined' &&
    (isPrivacyPath(window.location.pathname) ||
      isVerifyRoutePath(window.location.pathname));

  const handleReturnLandingReset = useCallback(() => {
    setActiveTab('analyzer');
  }, []);

  const {
    workspaceOpen,
    revealKey,
    prefersReducedMotion,
    openWorkspace,
    returnToLanding,
  } = useViewMorph({
    forceWorkspaceOnInit,
    disabled: panicOpen || deleteAccountOpen || threatDrawerOpen,
    landingRef: landingStageRef,
    onReturnLanding: handleReturnLandingReset,
  });

  const [accountDeletedNotice, setAccountDeletedNotice] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Header Engines Popover State
  const [enginesOpen, setEnginesOpen] = useState(false);
  const [threatEngines, setThreatEngines] = useState<ThreatEngineStatusItem[]>([]);
  const enginesPopoverRef = useRef<HTMLDivElement | null>(null);

  // Firebase Auth & Personal Sync State
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [firestoreScans, setFirestoreScans] = useState<HistoryRecordItem[]>([]);
  const [tursoUserScans, setTursoUserScans] = useState<HistoryRecordItem[]>([]);
  const [firestoreRadar, setFirestoreRadar] = useState<RadarIndicatorItem[]>([]);
  const [pairedDevices, setPairedDevices] = useState<
    Array<{ id: string; platform: string; deviceName: string; appVersion: string }>
  >([]);

  // Server Admin Auth (Bearer token kept in React memory only) & Local Session History
  const [serverAdminToken, setServerAdminToken] = useState<string | null>(null);
  const [serverAdminStatus, setServerAdminStatus] = useState<ServerAdminStatus>({
    configured: false,
    needsBootstrap: true,
    envOverrideActive: false,
    authenticated: false,
    adminUserId: null,
  });
  const [publicRadar, setPublicRadar] = useState<RadarIndicatorItem[]>([]);
  const [sessionScans, setSessionScans] = useState<HistoryRecordItem[]>([]);

  // 3D Pipeline, Governance Modals & Chat Context State
  const [latestPosture, setLatestPosture] = useState<ThreatVerdict>('Potentially Fraudulent');
  const [pipelineStage, setPipelineStage] = useState<number>(0);
  const [latestScanContext, setLatestScanContext] = useState<LatestScanContext | null>(null);
  const [governanceTopic, setGovernanceTopic] = useState<GovernanceTopicId | null>(null);
  const [sampleAuditOpen, setSampleAuditOpen] = useState(false);
  const sampleSectionRef = useRef<HTMLElement | null>(null);

  const isGoogleAdmin = Boolean(
    firebaseUser?.emailVerified && firebaseUser.email === BOOTSTRAP_ADMIN_EMAIL
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onPopState = () => {
      if (isPrivacyPath(window.location.pathname)) {
        setActiveTab('privacy');
      } else if (isVerifyRoutePath(window.location.pathname)) {
        setVerifyLedgerId(extractVerifyLedgerFromPath(window.location.pathname));
        setActiveTab('verify');
      } else {
        setActiveTab((prev) => (prev === 'privacy' || prev === 'verify' ? 'analyzer' : prev));
      }
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  useEffect(() => {
    if (sharedInitialInput && typeof window !== 'undefined' && window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [sharedInitialInput]);

  useEffect(() => {
    initTrafficAnalytics();
    trackPageView(
      typeof window !== 'undefined' && isPrivacyPath(window.location.pathname)
        ? 'privacy'
        : typeof window !== 'undefined' && isVerifyRoutePath(window.location.pathname)
          ? 'verify'
          : 'analyzer'
    );
  }, []);

  const navigateTab = useCallback((tab: PrimaryTab, options?: { linkStep?: 1 | 2 | 3; ledgerId?: string }) => {
    if (options?.linkStep) {
      setLinkKillerStep(options.linkStep);
    } else if (tab === 'matrix') {
      setLinkKillerStep(1);
    }
    if (tab === 'verify' && options?.ledgerId) {
      setVerifyLedgerId(normalizeLedgerId(options.ledgerId));
    }
    openWorkspace({ source: 'handoff' });
    setActiveTab(tab);
    if (tab !== 'recovery') {
      trackPageView(tab);
    }
    if (typeof window !== 'undefined') {
      if (tab === 'privacy') {
        if (!isPrivacyPath(window.location.pathname)) {
          window.history.pushState({ tab: 'privacy' }, '', PRIVACY_ROUTE_PATH);
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (tab === 'verify') {
        const cleanId = options?.ledgerId ? normalizeLedgerId(options.ledgerId) : verifyLedgerId;
        const targetPath = cleanId ? `/verify/${cleanId}` : '/verify';
        if (window.location.pathname !== targetPath) {
          window.history.pushState({ tab: 'verify', ledgerId: cleanId }, '', targetPath);
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (tab === 'recovery') {
        if (isPrivacyPath(window.location.pathname) || isVerifyRoutePath(window.location.pathname)) {
          window.history.pushState({ tab }, '', '/');
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (isPrivacyPath(window.location.pathname) || isVerifyRoutePath(window.location.pathname)) {
        window.history.pushState({ tab }, '', '/');
      }
    }
  }, [verifyLedgerId, openWorkspace]);

  const scrollToWorkspace = useCallback((targetId = 'tool-workspace') => {
    setTimeout(() => {
      const target = document.getElementById(targetId);
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }, []);

  const handleOpenSampleAudit = useCallback(() => {
    navigateTab('analyzer');
    setSampleAuditOpen(true);
    setTimeout(() => {
      sampleSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  }, [navigateTab]);

  const focusWorkspaceHeading = useCallback(() => {
    if (typeof document === 'undefined') return;
    window.requestAnimationFrame(() => {
      const heading = document.querySelector<HTMLElement>(
        '#tool-workspace h1, #tool-workspace [data-testid="workspace-heading"]'
      );
      if (heading) {
        if (!heading.hasAttribute('tabindex')) {
          heading.setAttribute('tabindex', '-1');
        }
        heading.focus({ preventScroll: true });
      }
    });
  }, []);

  const enterWorkspace = useCallback(() => {
    openWorkspace({
      source: 'button',
      onAfterSwitch: focusWorkspaceHeading,
    });
  }, [openWorkspace, focusWorkspaceHeading]);

  const returnToOverview = useCallback(() => {
    returnToLanding({
      source: 'button',
      onAfterSwitch: () => {
        window.requestAnimationFrame(() => {
          landingStageRef.current?.focus({ preventScroll: true });
        });
      },
    });
  }, [returnToLanding]);

  const handoffTextToExistingPasteHandler = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      skipNextHeadingFocusRef.current = true;
      setActiveTab('analyzer');
      openWorkspace({
        source: 'handoff',
        onAfterSwitch: () => {
          window.requestAnimationFrame(() => {
            const textarea = document.getElementById('veridex-input');
            if (!(textarea instanceof HTMLTextAreaElement)) {
              setSharedInitialInput(trimmed);
              return;
            }
            textarea.focus({ preventScroll: true });
            textarea.setSelectionRange(0, textarea.value.length);
            let dispatched = false;
            try {
              if (typeof DataTransfer !== 'undefined' && typeof ClipboardEvent !== 'undefined') {
                const dt = new DataTransfer();
                dt.setData('text/plain', trimmed);
                const pasteEvent = new ClipboardEvent('paste', {
                  bubbles: true,
                  cancelable: true,
                  clipboardData: dt,
                });
                textarea.dispatchEvent(pasteEvent);
                dispatched = true;
              }
            } catch {
              dispatched = false;
            }
            if (!dispatched) {
              setSharedInitialInput(trimmed);
              return;
            }
            const nativeSetter = Object.getOwnPropertyDescriptor(
              window.HTMLTextAreaElement.prototype,
              'value'
            )?.set;
            if (nativeSetter) {
              nativeSetter.call(textarea, trimmed);
              textarea.dispatchEvent(new Event('input', { bubbles: true }));
            } else {
              setSharedInitialInput(trimmed);
            }
          });
        },
      });
    },
    [openWorkspace]
  );

  const handoffFileToExistingDropHandler = useCallback(
    (file: File) => {
      skipNextHeadingFocusRef.current = true;
      setActiveTab('analyzer');
      openWorkspace({
        source: 'handoff',
        onAfterSwitch: () => {
          window.requestAnimationFrame(() => {
            const dropzone = document.querySelector<HTMLElement>(
              '[data-testid="media-dropzone"]'
            );
            if (!dropzone) return;
            try {
              const dt = new DataTransfer();
              dt.items.add(file);
              const dropEvent = new DragEvent('drop', {
                bubbles: true,
                cancelable: true,
                dataTransfer: dt,
              });
              dropzone.dispatchEvent(dropEvent);
            } catch {
              focusWorkspaceHeading();
            }
          });
        },
      });
    },
    [openWorkspace, focusWorkspaceHeading]
  );

  const handlePasteOnLanding = useCallback(
    (payload: { text?: string; file?: File }) => {
      if (payload.file) {
        handoffFileToExistingDropHandler(payload.file);
      } else if (payload.text) {
        handoffTextToExistingPasteHandler(payload.text);
      }
    },
    [handoffFileToExistingDropHandler, handoffTextToExistingPasteHandler]
  );

  const enqueueThreatToasts = useCallback(
    (incoming: ThreatIntelItem[], label?: string) => {
      if (incoming.length === 0) return;
      const now = Date.now();
      const entries: ThreatToastEntry[] = incoming.slice(0, 3).map((item, idx) => ({
        toastId: `${item.id}-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        item,
        createdAt: now,
        label,
      }));
      setThreatToasts((prev) => [...entries, ...prev].slice(0, 3));
    },
    []
  );

  const dismissThreatToast = useCallback((toastId: string) => {
    setThreatToasts((prev) => prev.filter((t) => t.toastId !== toastId));
  }, []);

  const loadThreatIntel = useCallback(
    async (forceRefresh = false) => {
      setThreatIntelLoading(true);
      try {
        const res = await fetch(
          forceRefresh ? '/api/threat-intel?refresh=1' : '/api/threat-intel'
        );
        if (!res.ok) throw new Error('feed unavailable');
        const data = (await res.json()) as {
          items?: ThreatIntelItem[];
          sourceMode?: 'live' | 'mixed' | 'fallback';
          updatedAt?: string;
        };
        if (Array.isArray(data.items) && data.items.length > 0) {
          const freshItems = data.items;
          setThreatIntelItems(freshItems);
          setThreatIntelMode(data.sourceMode || 'live');
          setThreatIntelUpdatedAt(data.updatedAt || new Date().toISOString());

          const nextIds = new Set(freshItems.map((item) => item.id));
          if (seenToastIdsRef.current === null) {
            seenToastIdsRef.current = nextIds;
          } else {
            const newlySeen = freshItems.filter(
              (item) => !seenToastIdsRef.current!.has(item.id)
            );
            for (const id of nextIds) seenToastIdsRef.current.add(id);
            while (seenToastIdsRef.current.size > 200) {
              const oldest = seenToastIdsRef.current.values().next().value;
              if (!oldest) break;
              seenToastIdsRef.current.delete(oldest);
            }
            if (newlySeen.length > 0 && !document.hidden) {
              enqueueThreatToasts(newlySeen.slice(0, 3), 'Just now');
            }
          }
        } else {
          setThreatIntelItems(FALLBACK_THREAT_INTEL);
          setThreatIntelMode('fallback');
          setThreatIntelUpdatedAt(new Date().toISOString());
        }
      } catch {
        setThreatIntelItems((prev) => (prev.length > 0 ? prev : FALLBACK_THREAT_INTEL));
        setThreatIntelMode('fallback');
        setThreatIntelUpdatedAt(new Date().toISOString());
      } finally {
        setThreatIntelLoading(false);
      }
    },
    [enqueueThreatToasts]
  );

  useEffect(() => {
    void loadThreatIntel(false);
    const POLL_MS = 3 * 60 * 1000;
    const intervalId = window.setInterval(() => {
      if (!document.hidden) {
        void loadThreatIntel(false);
      }
    }, POLL_MS);
    return () => {
      window.clearInterval(intervalId);
    };
  }, [loadThreatIntel]);

  // Open Threat Intel drawer when launched from OS notification (?alerts=open) or SW postMessage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('alerts') === 'open') {
      setThreatDrawerOpen(true);
      params.delete('alerts');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }

    if ('serviceWorker' in navigator) {
      const onSwMessage = (event: MessageEvent) => {
        if (event.data?.type === 'VERIDEX_OPEN_ALERTS') {
          setThreatDrawerOpen(true);
        }
      };
      navigator.serviceWorker.addEventListener('message', onSwMessage);
      return () => {
        navigator.serviceWorker.removeEventListener('message', onSwMessage);
      };
    }
    return undefined;
  }, []);

  // Sync existing Web Push subscription state if a Service Worker is active
  useEffect(() => {
    if (!pushSupported) return;
    let cancelled = false;
    navigator.serviceWorker
      .getRegistration()
      .then((reg) => reg?.pushManager.getSubscription())
      .then((sub) => {
        if (!cancelled && sub) {
          setPushEnabled(true);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pushSupported]);

  const latestThreatIntelSignature = useMemo(() => {
    const first = threatIntelItems[0];
    return first ? `${first.id}:${first.publishedAt}` : '';
  }, [threatIntelItems]);

  const hasUnreadThreatIntel = Boolean(
    latestThreatIntelSignature && latestThreatIntelSignature !== threatIntelSeenId
  );

  const handleOpenThreatIntel = useCallback(
    (region?: ThreatIntelRegion) => {
      if (region === 'INDIA' || region === 'GLOBAL') {
        setDrawerInitialRegion(region);
        setDrawerRegionSyncKey((k) => k + 1);
      }
      setThreatDrawerOpen(true);
      if (latestThreatIntelSignature) {
        setThreatIntelSeenId(latestThreatIntelSignature);
        try {
          window.localStorage.setItem(
            'veridex_threat_intel_seen_v1',
            latestThreatIntelSignature
          );
        } catch {
          // Ignore storage errors
        }
      }
      if (threatIntelItems.length === 0) {
        void loadThreatIntel(false);
      }
    },
    [latestThreatIntelSignature, threatIntelItems.length, loadThreatIntel]
  );

  const handleSelectThreatToast = useCallback(
    (item: ThreatIntelItem, toastId: string) => {
      dismissThreatToast(toastId);
      handleOpenThreatIntel(item.region);
    },
    [dismissThreatToast, handleOpenThreatIntel]
  );

  const handleTestPopup = useCallback(() => {
    const pool = threatIntelItems.length > 0 ? threatIntelItems : FALLBACK_THREAT_INTEL;
    const sample =
      pool.find((i) => i.region === 'INDIA') || pool[0] || FALLBACK_THREAT_INTEL[0];
    enqueueThreatToasts([sample], 'Preview');
  }, [threatIntelItems, enqueueThreatToasts]);

  const urlBase64ToUint8Array = (base64String: string): Uint8Array => {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const output = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; i++) {
      output[i] = rawData.charCodeAt(i);
    }
    return output;
  };

  const handleToggleDevicePush = useCallback(async () => {
    if (!pushSupported) {
      setPushNote('Device notifications are not supported in this browser.');
      return;
    }
    setPushBusy(true);
    setPushNote(null);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg) {
        setPushNote(
          'Install the app or open the built version to enable lock-screen alerts. In-page pop-ups stay active automatically.'
        );
        setPushEnabled(false);
        return;
      }

      if (pushEnabled) {
        const existing = await reg.pushManager.getSubscription();
        if (existing) {
          await fetch('/api/push/unsubscribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ endpoint: existing.endpoint }),
          }).catch(() => {});
          await existing.unsubscribe().catch(() => {});
        }
        setPushEnabled(false);
        setPushNote('Device screen alerts paused.');
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setPushNote('Notification permission was declined. In-page alerts still work.');
        setPushEnabled(false);
        return;
      }

      const keyResp = await fetch('/api/push/public-key');
      if (!keyResp.ok) throw new Error('Unable to fetch alert key');
      const { publicKey } = (await keyResp.json()) as { publicKey?: string };
      if (!publicKey) throw new Error('Alert key unavailable');

      const appServerKey = urlBase64ToUint8Array(publicKey);
      const subscription =
        (await reg.pushManager.getSubscription()) ||
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: appServerKey.buffer as ArrayBuffer,
        }));

      const saveResp = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription: subscription.toJSON() }),
      });
      if (!saveResp.ok) throw new Error('Could not register device alerts');

      setPushEnabled(true);
      setPushNote('Device screen alerts active for new cyber advisories.');
    } catch {
      setPushNote('Could not turn on device alerts right now. In-page pop-ups stay active.');
    } finally {
      setPushBusy(false);
    }
  }, [pushEnabled, pushSupported]);

  const handleTestSimilarAdvisory = useCallback(
    (_item: ThreatIntelItem) => {
      setThreatDrawerOpen(false);
      skipNextHeadingFocusRef.current = true;
      setActiveTab('analyzer');
      openWorkspace({
        source: 'handoff',
        onAfterSwitch: () => {
          window.requestAnimationFrame(() => {
            const inputEl = document.getElementById('veridex-input');
            if (inputEl instanceof HTMLTextAreaElement) {
              inputEl.focus({ preventScroll: true });
              inputEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
          });
        },
      });
    },
    [openWorkspace]
  );

  const handleSkipToScanner = useCallback(() => {
    setActiveTab('analyzer');
    openWorkspace({
      source: 'button',
      onAfterSwitch: () => {
        focusWorkspaceHeading();
      },
    });
  }, [openWorkspace, focusWorkspaceHeading]);

  // Move focus to workspace heading whenever a gesture switches landing -> workspace
  const prevWorkspaceOpenRef = useRef(workspaceOpen);
  useEffect(() => {
    if (workspaceOpen && !prevWorkspaceOpenRef.current) {
      if (skipNextHeadingFocusRef.current) {
        skipNextHeadingFocusRef.current = false;
      } else {
        focusWorkspaceHeading();
      }
    } else if (!workspaceOpen && prevWorkspaceOpenRef.current) {
      window.requestAnimationFrame(() => {
        landingStageRef.current?.focus({ preventScroll: true });
      });
    }
    prevWorkspaceOpenRef.current = workspaceOpen;
  }, [workspaceOpen, focusWorkspaceHeading]);

  const handleHeroLaunchScanner = useCallback(
    (initialInput?: string) => {
      navigateTab('analyzer');
      if (initialInput && initialInput.trim()) {
        setSharedInitialInput(initialInput.trim());
      }
      setTimeout(() => {
        const inputEl = document.getElementById('veridex-input');
        if (inputEl instanceof HTMLTextAreaElement) {
          inputEl.focus({ preventScroll: true });
        }
      }, 120);
    },
    [navigateTab]
  );

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (enginesPopoverRef.current && !enginesPopoverRef.current.contains(e.target as Node)) {
        setEnginesOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/threat-status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { engines?: ThreatEngineStatusItem[] } | null) => {
        if (active && data?.engines) {
          setThreatEngines(data.engines);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const refreshServerPublicAndStatus = useCallback(
    async (tokenOverride?: string | null) => {
      const activeToken = tokenOverride !== undefined ? tokenOverride : serverAdminToken;
      try {
        const [radarRes, statusRes] = await Promise.all([
          fetch('/api/radar'),
          fetch('/api/admin/status', {
            headers: activeToken ? { Authorization: `Bearer ${activeToken}` } : {},
          }),
        ]);
        if (radarRes.ok) {
          const data = (await radarRes.json()) as { items?: RadarIndicatorItem[] };
          setPublicRadar(data.items || []);
        }
        if (statusRes.ok) {
          const statusData = (await statusRes.json()) as ServerAdminStatus;
          setServerAdminStatus(statusData);
        }
        if (activeToken) {
          const storeRes = await fetch('/api/admin/store', {
            headers: { Authorization: `Bearer ${activeToken}` },
          });
          if (storeRes.ok) {
            const store = (await storeRes.json()) as {
              radar?: RadarIndicatorItem[];
            };
            if (store.radar) setPublicRadar(store.radar);
          }
        }
      } catch {
        // Offline fallback gracefully keeps session data active
      }
    },
    [serverAdminToken]
  );

  useEffect(() => {
    void testConnection();
  }, []);

  useEffect(() => {
    refreshServerPublicAndStatus(null);
  }, [refreshServerPublicAndStatus]);

  const languageRef = useRef(language);
  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  const loadTursoUserScans = useCallback(async (user: User) => {
    try {
      const idToken = await user.getIdToken();
      const resp = await fetch('/api/user-scans', {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!resp.ok) return;
      const data = (await resp.json()) as { scans?: UserScanSummaryRow[] };
      const mapped: HistoryRecordItem[] = (data.scans || []).map((row) => ({
        id: row.id,
        channel: row.scanType || 'Auto',
        inputPreview: row.querySummary || '',
        verdict: (row.verdict as ThreatVerdict) || 'Suspicious',
        riskScore: Number(row.riskScore || 0),
        scamCategory: 'user_scan_summary',
        sha256: '—',
        feedbackStatus: 'unreviewed',
        groundTruth: '',
        adminNote: '',
        devicePlatform: 'web',
        createdAt: row.createdAt || new Date().toISOString(),
        source: 'turso_user',
      }));
      setTursoUserScans(mapped);
    } catch {
      // Offline / transient network error safely ignored
    }
  }, []);

  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      setFirebaseUser(user);
      setAuthReady(true);
      if (user && user.emailVerified) {
        loadTursoUserScans(user);
        try {
          await upsertUserProfileAndDevice(user, languageRef.current);
        } catch (err) {
          console.warn('Profile sync skipped:', err instanceof Error ? err.message : err);
        }
      } else {
        setFirestoreScans([]);
        setTursoUserScans([]);
        setFirestoreRadar([]);
        setPairedDevices([]);
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, [loadTursoUserScans]);

  useEffect(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified) return;

    const scansQuery = query(
      collection(db, 'scans'),
      where('ownerId', '==', firebaseUser.uid),
      limit(100)
    );

    const unsubScans = onSnapshot(
      scansQuery,
      (snap) => {
        const list: HistoryRecordItem[] = snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: String(data.id || d.id),
            channel: String(data.channel || 'Auto'),
            inputPreview: String(data.inputPreview || ''),
            verdict: (data.verdict as ThreatVerdict) || 'Suspicious',
            riskScore: Number(data.riskScore || 0),
            scamCategory: String(data.scamCategory || 'benign_communication'),
            sha256: String(data.sha256 || ''),
            feedbackStatus: (data.feedbackStatus as HistoryRecordItem['feedbackStatus']) || 'unreviewed',
            groundTruth: (data.groundTruth as ThreatVerdict | '') || '',
            adminNote: String(data.adminNote || ''),
            devicePlatform: data.devicePlatform === 'android' ? 'android' : 'web',
            createdAt:
              typeof data.createdAt === 'object' &&
              data.createdAt !== null &&
              'toDate' in data.createdAt &&
              typeof (data.createdAt as { toDate: () => Date }).toDate === 'function'
                ? (data.createdAt as { toDate: () => Date }).toDate().toISOString()
                : new Date().toISOString(),
            source: 'firestore',
          };
        });
        setFirestoreScans(list);
      },
      (err) => {
        console.error('Firestore scans listener warning:', err.message);
      }
    );

    const radarQuery = isGoogleAdmin
      ? query(collection(db, 'scam_radar'), limit(100))
      : query(collection(db, 'scam_radar'), where('verified', '==', true), limit(100));

    const unsubRadar = onSnapshot(
      radarQuery,
      (snap) => {
        const items: RadarIndicatorItem[] = snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: String(data.id || d.id),
            indicator: String(data.indicator || ''),
            indicatorType: (data.indicatorType as RadarIndicatorItem['indicatorType']) || 'url',
            threatLevel: (data.threatLevel as ThreatVerdict) || 'Potentially Fraudulent',
            category: String(data.category || 'Threat Indicator'),
            reportCount: Number(data.reportCount || 1),
            verified: Boolean(data.verified),
            createdAt: new Date().toISOString(),
          };
        });
        setFirestoreRadar(items);
      },
      (err) => {
        console.error('Firestore radar listener warning:', err.message);
      }
    );

    const devicesQuery = query(collection(db, 'users', firebaseUser.uid, 'devices'), limit(25));
    const unsubDevices = onSnapshot(
      devicesQuery,
      (snap) => {
        setPairedDevices(
          snap.docs.map((d) => {
            const data = d.data() as Record<string, unknown>;
            return {
              id: d.id,
              platform: String(data.platform || 'web'),
              deviceName: String(data.deviceName || 'Device'),
              appVersion: String(data.appVersion || '2.0.0'),
            };
          })
        );
      },
      (err) => {
        console.error('Firestore devices listener warning:', err.message);
      }
    );

    return () => {
      unsubScans();
      unsubRadar();
      unsubDevices();
    };
  }, [authReady, firebaseUser, isGoogleAdmin]);

  const personalRecords = useMemo(() => {
    const map = new Map<string, HistoryRecordItem>();
    for (const r of tursoUserScans) map.set(r.id, r);
    for (const r of firestoreScans) map.set(r.id, r);
    for (const r of sessionScans) {
      if (!map.has(r.id)) map.set(r.id, r);
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [tursoUserScans, firestoreScans, sessionScans]);

  const mergedRadar = useMemo(() => {
    const map = new Map<string, RadarIndicatorItem>();
    for (const r of publicRadar) map.set(r.indicator.toLowerCase(), r);
    for (const r of firestoreRadar) map.set(r.indicator.toLowerCase(), r);
    return Array.from(map.values());
  }, [publicRadar, firestoreRadar]);

  const radarStrings = useMemo(() => mergedRadar.map((r) => r.indicator), [mergedRadar]);

  const handleScanComplete = async (entry: AnalyzedScanEntry) => {
    setLatestPosture(entry.verdict);
    setPipelineStage(entry.verdict === 'Safe' ? 1 : 3);
    setLatestScanContext({
      verdict: entry.verdict,
      riskScore: entry.riskScore,
      scamCategory: entry.scamCategory,
      scamLabel: entry.analysis.scamLabel,
      reasons: entry.reasons.slice(0, 4),
      inputPreview: entry.inputPreview.slice(0, 220),
    });

    const item: HistoryRecordItem = {
      id: entry.id,
      channel: entry.channel,
      inputPreview: entry.inputPreview,
      verdict: entry.verdict,
      riskScore: entry.riskScore,
      scamCategory: entry.scamCategory,
      sha256: entry.sha256,
      feedbackStatus: 'unreviewed',
      groundTruth: '',
      adminNote: '',
      devicePlatform: 'web',
      createdAt: entry.createdAt,
      source: 'session',
    };
    setSessionScans((prev) => [item, ...prev]);

    if (firebaseUser && firebaseUser.emailVerified) {
      try {
        await syncScanToFirestore({
          id: entry.id,
          ownerId: firebaseUser.uid,
          channel: entry.channel,
          inputPreview: entry.inputPreview,
          verdict: entry.verdict,
          riskScore: entry.riskScore,
          scamCategory: entry.scamCategory,
          sha256: entry.sha256,
          reasons: entry.reasons,
        });
      } catch (err) {
        console.error('Firestore scan sync skipped:', err);
      }

      try {
        const idToken = await firebaseUser.getIdToken();
        const resp = await fetch('/api/user-scans', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            id: entry.id,
            scanType: entry.channel,
            querySummary: entry.inputPreview,
            verdict: entry.verdict,
            riskScore: entry.riskScore,
            createdAt: entry.createdAt,
          }),
        });
        if (resp.ok) {
          const data = (await resp.json()) as { scan?: UserScanSummaryRow };
          if (data.scan) {
            const savedRow = data.scan;
            setTursoUserScans((prev) => [
              {
                id: savedRow.id,
                channel: savedRow.scanType,
                inputPreview: savedRow.querySummary,
                verdict: (savedRow.verdict as ThreatVerdict) || entry.verdict,
                riskScore: Number(savedRow.riskScore || entry.riskScore),
                scamCategory: entry.scamCategory,
                sha256: entry.sha256,
                feedbackStatus: 'unreviewed',
                groundTruth: '',
                adminNote: '',
                devicePlatform: 'web',
                createdAt: savedRow.createdAt,
                source: 'turso_user',
              },
              ...prev.filter((p) => p.id !== savedRow.id),
            ]);
          }
        }
      } catch {
        // Non-blocking fallback
      }
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      await signInWithGoogleOAuth();
    } catch {
      // Popup closed or blocked by browser
    }
  };

  const handleGoogleSignOut = async () => {
    setSessionScans([]);
    setTursoUserScans([]);
    setFirestoreScans([]);
    setLatestScanContext(null);
    await signOutFirebase();
  };

  const handleAdminBootstrap = async (userId: string, password: string) => {
    try {
      const resp = await fetch('/api/admin/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, password }),
      });
      const data = (await resp.json()) as { token?: string; error?: string };
      if (!resp.ok || !data.token) {
        return { ok: false, error: data.error || 'Could not claim admin access.' };
      }
      setServerAdminToken(data.token);
      await refreshServerPublicAndStatus(data.token);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error contacting admin authentication service.' };
    }
  };

  const handleAdminLogin = async (userId: string, password: string) => {
    try {
      const resp = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, password }),
      });
      const data = (await resp.json()) as { token?: string; error?: string };
      if (!resp.ok || !data.token) {
        return { ok: false, error: data.error || 'Invalid Admin User ID or password.' };
      }
      setServerAdminToken(data.token);
      await refreshServerPublicAndStatus(data.token);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error contacting admin authentication service.' };
    }
  };

  const handleAdminGoogleLogin = async () => {
    if (!firebaseUser) {
      return { ok: false, error: 'Sign in with Google first.' };
    }
    try {
      const idToken = await firebaseUser.getIdToken(true);
      const resp = await fetch('/api/admin/google-login', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = (await resp.json()) as { token?: string; error?: string };
      if (!resp.ok || !data.token) {
        return { ok: false, error: data.error || 'Verified Google Admin unlock failed.' };
      }
      setServerAdminToken(data.token);
      await refreshServerPublicAndStatus(data.token);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error contacting admin authentication service.' };
    }
  };

  const handleAdminLogout = () => {
    setServerAdminToken(null);
    setServerAdminStatus((prev) => ({ ...prev, authenticated: false, adminUserId: null }));
  };

  const handleUpdateFeedback = async ({
    record,
    feedbackStatus,
    groundTruth,
    adminNote,
  }: {
    record: HistoryRecordItem;
    feedbackStatus: 'correct' | 'incorrect';
    groundTruth: ThreatVerdict;
    adminNote: string;
  }) => {
    setSessionScans((prev) =>
      prev.map((r) =>
        r.id === record.id ? { ...r, feedbackStatus, groundTruth, adminNote } : r
      )
    );
    setTursoUserScans((prev) =>
      prev.map((r) =>
        r.id === record.id ? { ...r, feedbackStatus, groundTruth, adminNote } : r
      )
    );

    if (record.source === 'firestore' && firebaseUser?.emailVerified) {
      await updateScanFeedbackFirestore({
        scanId: record.id,
        feedbackStatus,
        groundTruth,
        adminNote,
      }).catch(() => {});
    }
  };

  const handleDeleteRecord = async (record: HistoryRecordItem) => {
    setSessionScans((prev) => prev.filter((r) => r.id !== record.id));
    setTursoUserScans((prev) => prev.filter((r) => r.id !== record.id));

    if (firebaseUser?.emailVerified) {
      if (record.source === 'firestore' || firestoreScans.some((r) => r.id === record.id)) {
        await deleteScanFirestore(record.id).catch(() => {});
      }
      try {
        const idToken = await firebaseUser.getIdToken();
        await fetch(`/api/user-scans/${encodeURIComponent(record.id)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${idToken}` },
        });
      } catch {
        // Non-blocking fallback
      }
    }
  };

  const handleConfirmDeleteAccountAndData = async () => {
    if (!firebaseUser) {
      setDeleteAccountOpen(false);
      return;
    }
    try {
      const idToken = await firebaseUser.getIdToken(true);
      const tursoResp = await fetch('/api/user/account', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!tursoResp.ok) {
        const data = (await tursoResp.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'Could not remove synced account records.');
      }
    } catch (err) {
      throw err instanceof Error
        ? err
        : new Error('Could not remove synced account records.');
    }

    await deleteUserAccountAndData(firebaseUser);
    setFirestoreScans([]);
    setTursoUserScans([]);
    setFirestoreRadar([]);
    setPairedDevices([]);
    setSessionScans([]);
    setLatestScanContext(null);
    setDeleteAccountOpen(false);
    setAccountDeletedNotice(true);
    navigateTab('analyzer');
  };

  const handleAddRadarIndicator = async (params: {
    indicator: string;
    indicatorType: 'url' | 'upi' | 'phone' | 'apk_hash';
    threatLevel: ThreatVerdict;
    category: string;
  }) => {
    if (serverAdminToken) {
      await fetch('/api/admin/radar', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${serverAdminToken}`,
        },
        body: JSON.stringify({ ...params, verified: true }),
      }).catch(() => {});
      await refreshServerPublicAndStatus();
    }

    if (firebaseUser?.emailVerified) {
      await reportScamRadarFirestore({
        id: `radar_${Date.now().toString(36)}`,
        indicator: params.indicator,
        indicatorType: params.indicatorType,
        threatLevel: params.threatLevel,
        category: params.category,
        reportedByUid: firebaseUser.uid,
        verified: isGoogleAdmin,
      }).catch(() => {});
    }
  };

  const handleDeleteRadarIndicator = async (id: string) => {
    if (serverAdminToken) {
      await fetch(`/api/admin/radar/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${serverAdminToken}` },
      }).catch(() => {});
      await refreshServerPublicAndStatus();
    }
  };

  const workspaceSegments: Array<{
    id: 'analyzer' | 'matrix' | 'social' | 'history';
    label: string;
    testId: string;
  }> = [
    { id: 'analyzer', label: 'Media & Deepfake Scan', testId: 'segment-media-scan' },
    { id: 'matrix', label: 'Link Killer', testId: 'segment-link-killer' },
    { id: 'social', label: 'Social Shield', testId: 'segment-social-shield' },
    { id: 'history', label: 'Case Dossiers', testId: 'segment-case-dossiers' },
  ];

  const isSegmentedTab =
    activeTab === 'analyzer' ||
    activeTab === 'matrix' ||
    activeTab === 'social' ||
    activeTab === 'history';

  return (
    <div
      data-morph-view={workspaceOpen ? 'workspace' : 'landing'}
      className={`min-h-screen bg-[#faf9f6] text-[#141413] flex flex-col overflow-x-clip ${
        !workspaceOpen ? 'h-screen overflow-hidden' : ''
      }`}
    >
      {/* Opening VERIDEX Launch Screen (crossfades & scales out seamlessly on launch/scroll) */}
      <Hero
        active={!workspaceOpen}
        revealKey={revealKey}
        prefersReducedMotion={prefersReducedMotion}
        stageRef={landingStageRef}
        onLaunchWorkspace={enterWorkspace}
        onSkipToScanner={handleSkipToScanner}
        onOpenPanicMode={() => setPanicOpen(true)}
        onOpenThreatIntel={() => handleOpenThreatIntel()}
        hasUnreadThreatIntel={hasUnreadThreatIntel}
        onPasteOnLanding={handlePasteOnLanding}
        onDropFileOnLanding={handoffFileToExistingDropHandler}
      />

      {/* Active Single-Screen Forensic Workspace */}
      <div
        aria-hidden={!workspaceOpen}
        className={`vx-morph-stage flex min-h-screen flex-col transition-all duration-[650ms] ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform ${
          workspaceOpen
            ? 'opacity-100 scale-100 pointer-events-auto'
            : 'opacity-0 scale-[0.96] pointer-events-none'
        }`}
      >
        <div className="hidden md:contents">
          <GlobalHeader
            activeTab={activeTab}
            navigateTab={navigateTab}
            isOnline={isOnline}
            threatEngines={threatEngines}
            enginesOpen={enginesOpen}
            setEnginesOpen={setEnginesOpen}
            enginesPopoverRef={enginesPopoverRef}
            firebaseUser={firebaseUser}
            onGoogleSignIn={handleGoogleSignIn}
            onOpenPanicMode={() => setPanicOpen(true)}
            onOpenThreatIntel={() => handleOpenThreatIntel()}
            hasUnreadThreatIntel={hasUnreadThreatIntel}
            onBackToOverview={returnToOverview}
          />
        </div>

        <MobileNavBar
          activeTab={activeTab}
          navigateTab={navigateTab}
          isOnline={isOnline}
          threatEngines={threatEngines}
          firebaseUser={firebaseUser}
          onGoogleSignIn={handleGoogleSignIn}
          onOpenPanicMode={() => setPanicOpen(true)}
          onOpenThreatIntel={() => handleOpenThreatIntel()}
          hasUnreadThreatIntel={hasUnreadThreatIntel}
          onBackToOverview={returnToOverview}
        />

        <main
          id="tool-workspace"
          className="mx-auto w-full max-w-5xl flex-1 px-4 sm:px-6 pt-6 sm:pt-8 pb-24 md:pb-12 flex flex-col gap-6"
        >
          {/* Single Clean Segmented Pill Mode Switcher */}
          {isSegmentedTab && (
            <div className="flex justify-center">
              <div
                role="tablist"
                aria-label="Forensic Workspace Modes"
                data-testid="workspace-mode-switcher"
                className="inline-flex max-w-full items-center gap-1 overflow-x-auto no-scrollbar rounded-full border border-[#141413]/12 bg-[#f2f0ea] p-1 shadow-2xs"
              >
                {workspaceSegments.map((seg) => {
                  const isActive = activeTab === seg.id;
                  return (
                    <button
                      key={seg.id}
                      type="button"
                      role="tab"
                      data-testid={seg.testId}
                      aria-selected={isActive}
                      onClick={() => navigateTab(seg.id)}
                      className={`min-h-[38px] whitespace-nowrap rounded-full px-3.5 sm:px-4 py-1.5 text-xs font-semibold transition-all duration-200 cursor-pointer shrink-0 ${
                        isActive
                          ? 'bg-white text-[#141413] shadow-xs ring-1 ring-[#141413]/8'
                          : 'text-[#141413]/62 hover:text-[#141413]'
                      }`}
                    >
                      {seg.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {accountDeletedNotice && (
            <div
              role="status"
              className="mx-auto w-full max-w-2xl rounded-2xl border border-[#0F6B45]/30 bg-emerald-50 px-4 py-3 flex items-center justify-between gap-3 text-xs text-[#0F6B45]"
            >
              <span>{t('notice.accountDeleted')}</span>
              <button
                type="button"
                onClick={() => setAccountDeletedNotice(false)}
                aria-label="Dismiss deletion confirmation"
                className="rounded-lg p-1 text-[#0F6B45] hover:bg-emerald-100"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Crossfading Active Tool Panel */}
          <div key={activeTab} className="animate-fadeIn flex-1">
            {activeTab === 'analyzer' && (
              <div id="scanner-section">
                <AnalyzerWorkbench
                  radarIndicators={radarStrings}
                  language={language}
                  threatEngines={threatEngines}
                  onScanComplete={handleScanComplete}
                  onJumpToSocialShield={() => navigateTab('social')}
                  onJumpToLinkKiller={() => navigateTab('matrix', { linkStep: 2 })}
                  onOpenPanicMode={() => setPanicOpen(true)}
                  onOpenRecovery={() => navigateTab('recovery')}
                  sampleOpen={sampleAuditOpen}
                  onToggleSample={setSampleAuditOpen}
                  sampleSectionRef={sampleSectionRef}
                  sharedInitialInput={sharedInitialInput}
                  onConsumeSharedInput={() => setSharedInitialInput('')}
                  onOpenVerifyLedger={(id) => navigateTab('verify', { ledgerId: id })}
                  technicalDetailsSlot={
                    <div className="rounded-2xl border border-[#141413]/10 bg-white p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#141413]">
                          3D Inspection Pipeline Preview
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          {(['Safe', 'Suspicious', 'Potentially Fraudulent'] as ThreatVerdict[]).map((p) => (
                            <button
                              key={p}
                              type="button"
                              onClick={() => setLatestPosture(p)}
                              className={`rounded-full border px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                                latestPosture === p
                                  ? 'border-[#141413] bg-[#141413] text-[#faf9f6]'
                                  : 'border-[#141413]/15 bg-[#faf9f6] text-[#141413]/75 hover:border-[#1D5FBF]'
                              }`}
                            >
                              {tVerdict(p)}
                            </button>
                          ))}
                        </div>
                      </div>
                      <ThreeShieldScene
                        posture={latestPosture}
                        activeStage={pipelineStage}
                        onSelectStage={setPipelineStage}
                      />
                    </div>
                  }
                />
              </div>
            )}

            {activeTab === 'social' && (
              <div className="max-w-4xl mx-auto rounded-3xl bg-white border border-[#141413]/10 shadow-sm p-6 sm:p-8 space-y-4">
                <div className="text-center space-y-1 border-b border-[#141413]/8 pb-4">
                  <h2 className="font-display text-2xl font-semibold tracking-tight text-[#141413]">
                    Social Shield
                  </h2>
                  <p className="text-sm text-[#141413]/68">
                    Step 1: Choose whether an account was cloned or hacked to generate takedown alerts and recovery links.
                  </p>
                </div>
                <SocialShieldView
                  onGoToAnalyzer={() => navigateTab('analyzer')}
                  onGoToBankFreeze={() => navigateTab('matrix', { linkStep: 2 })}
                />
              </div>
            )}

            {activeTab === 'matrix' && (
              <div className="max-w-4xl mx-auto rounded-3xl bg-white border border-[#141413]/10 shadow-sm p-6 sm:p-8 space-y-4">
                <div className="text-center space-y-1 border-b border-[#141413]/8 pb-4">
                  <h2 className="font-display text-2xl font-semibold tracking-tight text-[#141413]">
                    Link Killer
                  </h2>
                  <p className="text-sm text-[#141413]/68">
                    Step 1: Paste a suspicious link or upload a payment screenshot to trace domains and draft bank freeze notices.
                  </p>
                </div>
                <LinkKillerAndMatrixView initialStep={linkKillerStep} />
              </div>
            )}

            {activeTab === 'pipeline3d' && (
              <div className="max-w-3xl mx-auto rounded-3xl bg-white border border-[#141413]/10 shadow-sm p-6 sm:p-8 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h1 className="font-display text-2xl font-semibold text-[#141413]">
                      {t('p3d.title')}
                    </h1>
                    <p className="text-xs text-[#141413]/65 mt-0.5">{t('p3d.subtitle')}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateTab('analyzer')}
                    className="rounded-full border border-[#141413]/15 bg-[#faf9f6] px-3.5 py-1.5 text-xs font-semibold text-[#141413] hover:border-[#1D5FBF] cursor-pointer"
                  >
                    Back to Scanner
                  </button>
                </div>
                <ThreeShieldScene
                  posture={latestPosture}
                  activeStage={pipelineStage}
                  onSelectStage={setPipelineStage}
                />
              </div>
            )}

            {activeTab === 'history' && (
              <div className="max-w-4xl mx-auto space-y-6">
                <div className="rounded-3xl bg-white border border-[#141413]/10 shadow-sm p-5 sm:p-8 space-y-4">
                  <div className="text-center space-y-1 border-b border-[#141413]/8 pb-4">
                    <h2 className="font-display text-2xl font-semibold tracking-tight text-[#141413]">
                      Case Dossiers
                    </h2>
                    <p className="text-sm text-[#141413]/68">
                      Review your saved scans, verified threat radar, and downloadable evidence reports.
                    </p>
                  </div>
                  <HistoryEvaluationResearchView
                    records={personalRecords}
                    radarItems={mergedRadar}
                    isGoogleSignedIn={Boolean(firebaseUser)}
                    isGoogleAdmin={isGoogleAdmin}
                    googleEmail={firebaseUser?.email || null}
                    pairedDevices={pairedDevices}
                    onGoogleSignIn={handleGoogleSignIn}
                    onGoogleSignOut={handleGoogleSignOut}
                    onUpdateFeedback={handleUpdateFeedback}
                    onDeleteRecord={handleDeleteRecord}
                    onAddRadarIndicator={handleAddRadarIndicator}
                    onDeleteRadarIndicator={handleDeleteRadarIndicator}
                    onRequestDeleteAccount={() => setDeleteAccountOpen(true)}
                    onOpenPrivacyPolicy={() => navigateTab('privacy')}
                    serverAdminToken={serverAdminToken}
                    serverAdminStatus={serverAdminStatus}
                    onAdminBootstrap={handleAdminBootstrap}
                    onAdminLogin={handleAdminLogin}
                    onAdminGoogleLogin={handleAdminGoogleLogin}
                    onAdminLogout={handleAdminLogout}
                  />
                </div>
                <div className="rounded-3xl bg-white border border-[#141413]/10 shadow-sm p-5 sm:p-8">
                  <ReviewsSection defaultAuthorName={firebaseUser?.displayName} />
                </div>
                <ForensicFooter
                  enginesOnline={isOnline}
                  externalTopic={governanceTopic}
                  onCloseExternalTopic={() => setGovernanceTopic(null)}
                  onNavigateTab={(tab) => navigateTab(tab)}
                  onOpenSampleAudit={handleOpenSampleAudit}
                />
              </div>
            )}

            {activeTab === 'profile' && (
              <div className="max-w-3xl mx-auto rounded-3xl bg-white border border-[#141413]/10 shadow-sm p-6 sm:p-8">
                <ProfileView
                  isGoogleSignedIn={Boolean(firebaseUser)}
                  isGoogleAdmin={isGoogleAdmin}
                  displayName={firebaseUser?.displayName || null}
                  googleEmail={firebaseUser?.email || null}
                  photoUrl={firebaseUser?.photoURL || null}
                  pairedDevices={pairedDevices}
                  userRecords={personalRecords}
                  onOpenSignIn={handleGoogleSignIn}
                  onGoogleSignOut={handleGoogleSignOut}
                  onDeleteRecord={handleDeleteRecord}
                  onRequestDeleteAccount={() => setDeleteAccountOpen(true)}
                  onOpenPrivacyPolicy={() => navigateTab('privacy')}
                  onBackToScanner={() => navigateTab('analyzer')}
                />
              </div>
            )}

            {activeTab === 'privacy' && (
              <div className="max-w-3xl mx-auto rounded-3xl bg-white border border-[#141413]/10 shadow-sm p-6 sm:p-8">
                <PrivacyPolicyView
                  isSignedIn={Boolean(firebaseUser)}
                  userEmail={firebaseUser?.email || null}
                  onBackToScanner={() => navigateTab('analyzer')}
                  onOpenProfile={() => navigateTab('profile')}
                  onRequestDeleteAccount={() => setDeleteAccountOpen(true)}
                />
              </div>
            )}

            {activeTab === 'verify' && (
              <div className="max-w-3xl mx-auto rounded-3xl bg-white border border-[#141413]/10 shadow-sm p-6 sm:p-8">
                <VerifiableLedgerView
                  initialLedgerId={verifyLedgerId}
                  onNavigateLedger={(id) => navigateTab('verify', { ledgerId: id })}
                  onBackToScanner={() => navigateTab('analyzer')}
                />
              </div>
            )}

            {activeTab === 'recovery' && (
              <div className="max-w-3xl mx-auto rounded-3xl bg-white border border-[#141413]/10 shadow-sm p-6 sm:p-8">
                <RecoveryV2 onBackToScanner={() => navigateTab('analyzer')} />
              </div>
            )}
          </div>
        </main>

        {/* Minimal Single-Line Footer Strip */}
        <footer className="no-print border-t border-[#141413]/8 bg-[#faf9f6] px-4 py-3 text-center text-[11px] text-[#141413]/50">
          <span>
            Zero-Retention RAM Scan · 1930 National Cybercrime Helpline ·{' '}
            <button
              type="button"
              onClick={() => navigateTab('privacy')}
              className="underline hover:text-[#141413] cursor-pointer"
            >
              Privacy
            </button>{' '}
            ·{' '}
            <button
              type="button"
              onClick={() => navigateTab('recovery')}
              className="underline hover:text-[#B3122F] cursor-pointer"
            >
              I already lost money
            </button>
          </span>
        </footer>
      </div>

      {/* Examination Bench Emergency Panic Mode Modal */}
      <BenchPanicModeModal
        open={panicOpen}
        onClose={() => setPanicOpen(false)}
        language={language}
        onChangeLanguage={setLanguage}
        onJumpToBankFreeze={() => {
          setPanicOpen(false);
          navigateTab('matrix', { linkStep: 2 });
        }}
        onOpenRecovery={() => {
          setPanicOpen(false);
          navigateTab('recovery');
        }}
      />

      <DeleteAccountModal
        open={deleteAccountOpen}
        userEmail={firebaseUser?.email || null}
        syncedScansCount={Math.max(firestoreScans.length, tursoUserScans.length)}
        onClose={() => setDeleteAccountOpen(false)}
        onConfirmDelete={handleConfirmDeleteAccountAndData}
        onOpenPrivacyPolicy={() => navigateTab('privacy')}
      />

      {/* Examination Bench Multilingual AI Helper Drawer */}
      <BenchAiHelperDrawer
        uiLanguage={language}
        onChangeLanguage={setLanguage}
        enginesOnline={isOnline}
        activeTab={
          activeTab === 'privacy' || activeTab === 'verify' || activeTab === 'recovery'
            ? 'analyzer'
            : activeTab
        }
        latestScan={latestScanContext}
        onNavigateTab={(tab) => navigateTab(tab, tab === 'matrix' ? { linkStep: 2 } : undefined)}
      />

      {/* Quiet Live Cyber & Scam Advisories Slide-Over Drawer */}
      <ThreatBellDrawer
        open={threatDrawerOpen}
        onClose={() => setThreatDrawerOpen(false)}
        items={threatIntelItems}
        loading={threatIntelLoading}
        sourceMode={threatIntelMode}
        updatedAt={threatIntelUpdatedAt}
        onRefresh={() => void loadThreatIntel(true)}
        onTestSimilar={handleTestSimilarAdvisory}
        onTestPopup={handleTestPopup}
        pushSupported={pushSupported}
        pushEnabled={pushEnabled}
        pushBusy={pushBusy}
        pushNote={pushNote}
        onTogglePush={() => void handleToggleDevicePush()}
        initialRegion={drawerInitialRegion}
        regionSyncKey={drawerRegionSyncKey}
      />

      {/* Apple-Style Liquid Glass Stacked Cyber Threat Notification Pills */}
      <ThreatLiquidToastStack
        toasts={threatToasts}
        onDismiss={dismissThreatToast}
        onSelect={handleSelectThreatToast}
      />
    </div>
  );
}

interface BenchPanicModeModalProps {
  open: boolean;
  onClose: () => void;
  language: SupportedLanguage;
  onChangeLanguage: (lang: SupportedLanguage) => void;
  onJumpToBankFreeze: () => void;
  onOpenRecovery: () => void;
}

const BenchPanicModeModal: React.FC<BenchPanicModeModalProps> = ({
  open,
  onClose,
  language,
  onChangeLanguage,
  onJumpToBankFreeze,
  onOpenRecovery,
}) => {
  const { t } = useLanguage();
  const recoveryPack = getRecoveryLocalePack(language);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    if (!open && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const script = PANIC_MODE_SCRIPTS[language];

  const handleToggleSpeech = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(script.readAloudText);
    utterance.lang = LANGUAGE_LABELS[language].speechLang;
    utterance.rate = 0.92;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="panic-mode-heading"
      data-testid="panic-mode-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[70] flex items-start sm:items-center justify-center bg-[#141413]/45 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-[#141413]/15 bg-[#faf9f6] p-5 sm:p-6 space-y-5 my-2 sm:my-6 max-h-[94vh] overflow-y-auto shadow-2xl text-[#141413]">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#141413]/12 pb-4">
          <div className="space-y-1 min-w-0">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#B3122F]">
              <ShieldAlert className="w-4 h-4 text-[#B3122F] shrink-0" aria-hidden="true" />
              <span>{t('panic.badge')}</span>
            </div>
            <h2 id="panic-mode-heading" className="text-lg sm:text-xl font-bold text-[#141413]">
              {script.headline}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Panic Mode"
            data-testid="panic-mode-close"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#141413]/15 bg-white text-[#141413] hover:border-[#1D5FBF] hover:text-[#1D5FBF] shrink-0 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Language & Speak Mode TTS Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#141413]/12 bg-white p-3">
          <label className="flex items-center gap-2 text-xs font-medium text-[#141413]/75">
            <span>{t('panic.languageLabel')}</span>
            <select
              value={language}
              onChange={(e) => {
                if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                  window.speechSynthesis.cancel();
                }
                setSpeaking(false);
                onChangeLanguage(e.target.value as SupportedLanguage);
              }}
              className="min-h-[44px] rounded-lg border border-[#141413]/15 bg-[#faf9f6] px-3 py-1.5 text-xs text-[#141413] focus:border-[#1D5FBF] focus:outline-none"
            >
              {(Object.keys(LANGUAGE_LABELS) as SupportedLanguage[]).map((code) => (
                <option key={code} value={code}>
                  {LANGUAGE_LABELS[code].name}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={handleToggleSpeech}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#141413] px-4 py-2 text-xs font-bold text-[#faf9f6] hover:bg-[#2a2a28] whitespace-nowrap transition-colors"
          >
            {speaking ? (
              <VolumeX className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Volume2 className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{speaking ? t('panic.stopVoice') : t('panic.readCalmly')}</span>
          </button>
        </div>

        {/* Calm Reassurance Notice */}
        <div className="rounded-xl border border-amber-700/30 bg-amber-50 p-3.5 text-xs sm:text-sm text-[#7A4B00] leading-relaxed">
          {script.calmNote}
        </div>

        {/* Recovery Playbook Entry ("I already lost money") */}
        <div className="rounded-xl border border-[#1D5FBF]/30 bg-white p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#1D5FBF]">
              {recoveryPack.pageBadge}
            </div>
            <p className="text-xs text-[#141413]/80 leading-relaxed">
              {recoveryPack.topBanner}
            </p>
          </div>
          <button
            type="button"
            data-testid="panic-recovery-entry"
            onClick={onOpenRecovery}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#1D5FBF] bg-[#faf9f6] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#1D5FBF] hover:bg-[#1D5FBF] hover:text-white transition-colors shrink-0 whitespace-nowrap"
          >
            <span>{recoveryPack.entryLabel}</span>
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
        </div>

        {/* 3-Step Immediate Fraud Response Protocol (>= 48px Primary CTAs) */}
        <div className="space-y-2.5" aria-label="3-Step Immediate Fraud Response Protocol">
          <div className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#1D5FBF]">
            3-STEP IMMEDIATE FRAUD RESPONSE PROTOCOL
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            {/* Step 1: Call 1930 */}
            <div className="rounded-xl border border-[#B3122F]/35 bg-white p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="font-mono text-[11px] font-bold text-[#B3122F]">
                  STEP 01 · GOLDEN HOUR FREEZE
                </div>
                <div className="text-sm font-bold text-[#141413]">
                  Call 1930 National Cybercrime Helpline
                </div>
                <p className="text-xs text-[#141413]/70">
                  Report unauthorized UPI, IMPS, or card debits immediately to trigger inter-bank lien marking.
                </p>
              </div>
              <a
                href="tel:1930"
                data-testid="panic-cta-1930"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#B3122F] px-4 py-3 text-xs sm:text-sm font-bold text-white hover:bg-[#961028] transition-colors shrink-0"
              >
                <PhoneCall className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t('panic.call1930')}</span>
              </a>
            </div>

            {/* Step 2: Freeze Bank / UPI via Nodal Officer */}
            <div className="rounded-xl border border-[#1D5FBF]/30 bg-white p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="font-mono text-[11px] font-bold text-[#1D5FBF]">
                  STEP 02 · RBI ZERO-LIABILITY NOTICE
                </div>
                <div className="text-sm font-bold text-[#141413]">
                  Freeze Bank / UPI via Nodal Officer
                </div>
                <p className="text-xs text-[#141413]/70">
                  Generate an instant RBI Principal Nodal Officer freeze notice and revoke unknown UPI mandates.
                </p>
              </div>
              <button
                type="button"
                data-testid="panic-cta-bank-freeze"
                onClick={onJumpToBankFreeze}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#1D5FBF] px-4 py-3 text-xs sm:text-sm font-bold text-white hover:bg-[#174d9c] transition-colors shrink-0"
              >
                <Landmark className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Open Bank Freeze</span>
              </button>
            </div>

            {/* Step 3: Preserve Evidence & File on cybercrime.gov.in */}
            <div className="rounded-xl border border-[#141413]/15 bg-white p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="font-mono text-[11px] font-bold text-[#141413]/65">
                  STEP 03 · OFFICIAL NCRP FILING
                </div>
                <div className="text-sm font-bold text-[#141413]">
                  Preserve Evidence &amp; File on cybercrime.gov.in
                </div>
                <p className="text-xs text-[#141413]/70">
                  Keep unedited screenshots, call logs, and Veridex SHA-256 hashes intact for BSA Section 63 submission.
                </p>
              </div>
              <a
                href="https://cybercrime.gov.in/"
                target="_blank"
                rel="noopener noreferrer"
                data-testid="panic-cta-portal"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#141413]/20 bg-[#faf9f6] px-4 py-3 text-xs sm:text-sm font-bold text-[#141413] hover:border-[#1D5FBF] hover:text-[#1D5FBF] transition-colors shrink-0"
              >
                <span>{t('panic.openPortal')}</span>
                <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>

        {/* Localized Calm Checklist */}
        <ol className="space-y-2">
          {script.checklist.map((step, idx) => (
            <li
              key={idx}
              className="flex items-start gap-3 rounded-xl border border-[#141413]/12 bg-white p-3 text-xs sm:text-sm text-[#141413]"
            >
              <span className="font-mono text-xs font-bold text-[#1D5FBF] pt-0.5 tabular-nums">
                0{idx + 1}
              </span>
              <span className="leading-relaxed">{step}</span>
            </li>
          ))}
        </ol>

        {/* Secondary Rapid Channels: Chakshu & Tele-MANAS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[#141413]/12">
          <a
            href="https://sancharsaathi.gov.in/sfc/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#141413]/15 bg-white px-4 py-2.5 text-xs font-semibold text-[#141413] hover:border-[#1D5FBF] hover:text-[#1D5FBF] transition-colors"
          >
            <span>{t('panic.reportChakshu')}</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </a>
          <a
            href="tel:14416"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#141413]/15 bg-white px-4 py-2.5 text-xs font-semibold text-[#141413] hover:border-[#1D5FBF] hover:text-[#1D5FBF] transition-colors"
          >
            <PhoneCall className="w-3.5 h-3.5 text-[#1D5FBF] shrink-0" aria-hidden="true" />
            <span>{t('panic.teleManas')}</span>
          </a>
        </div>
      </div>
    </div>
  );
};

interface BenchAiHelperDrawerProps {
  uiLanguage: SupportedLanguage;
  onChangeLanguage: (lang: SupportedLanguage) => void;
  enginesOnline: boolean;
  activeTab: string;
  latestScan: LatestScanContext | null;
  onNavigateTab: (tab: 'social' | 'matrix') => void;
}

const BenchAiHelperDrawer: React.FC<BenchAiHelperDrawerProps> = ({
  uiLanguage,
  onChangeLanguage,
  enginesOnline,
  activeTab,
  latestScan,
  onNavigateTab,
}) => {
  const { t, tVerdict } = useLanguage();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<HelperChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: HELPER_INITIAL_GREETING[uiLanguage] || HELPER_INITIAL_GREETING.en,
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === 'welcome') {
        return [
          {
            id: 'welcome',
            role: 'assistant',
            text: HELPER_INITIAL_GREETING[uiLanguage] || HELPER_INITIAL_GREETING.en,
          },
        ];
      }
      return prev;
    });
  }, [uiLanguage]);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, loading]);

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || loading) return;

    const userMsg: HelperChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const resp = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          language: uiLanguage,
          uiLanguage,
          activeTab,
          latestScan,
          history: nextHistory.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      if (resp.ok) {
        const data = (await resp.json()) as {
          reply?: string;
          actionPills?: ChatActionPill[];
        };
        const replyText =
          data.reply?.trim() ||
          buildDeterministicChatReply({ message: trimmed, uiLanguage, latestScan });
        const pills = Array.isArray(data.actionPills)
          ? data.actionPills
          : extractChatActionPills(replyText);

        setMessages((prev) => [
          ...prev,
          {
            id: `a_${Date.now()}`,
            role: 'assistant',
            text: replyText,
            actionPills: pills,
          },
        ]);
      } else {
        throw new Error(`HTTP ${resp.status}`);
      }
    } catch {
      const fallbackText = buildDeterministicChatReply({
        message: trimmed,
        uiLanguage,
        latestScan,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: fallbackText,
          actionPills: extractChatActionPills(fallbackText),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const renderPill = (pill: ChatActionPill) => {
    if (pill.kind === 'tel') {
      return (
        <a
          key={pill.id}
          href={sanitizeSafeHref(pill.target)}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#B3122F] bg-[#B3122F] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#961028] transition-colors"
        >
          <PhoneCall className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>{pill.label}</span>
        </a>
      );
    }
    if (pill.kind === 'tab') {
      return (
        <button
          key={pill.id}
          type="button"
          onClick={() => {
            onNavigateTab(pill.target as 'social' | 'matrix');
          }}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#1D5FBF]/30 bg-white px-3 py-1.5 text-[11px] font-semibold text-[#1D5FBF] hover:bg-[#1D5FBF]/8 transition-colors"
        >
          <span>{pill.label}</span>
          <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
        </button>
      );
    }
    return (
      <a
        key={pill.id}
        href={sanitizeSafeHref(pill.target)}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#141413]/15 bg-white px-3 py-1.5 text-[11px] font-medium text-[#141413] hover:border-[#1D5FBF] hover:text-[#1D5FBF] transition-colors"
      >
        <span>{pill.label}</span>
        <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
      </a>
    );
  };

  return (
    <div className="fixed bottom-[calc(76px+env(safe-area-inset-bottom,0px))] md:bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] right-3 sm:right-4 z-50 flex flex-col items-end">
      {open && (
        <section
          aria-label="Veridex Multilingual Cyber-Defense Assistant"
          data-testid="ai-helper-drawer"
          className="mb-3 w-[min(400px,calc(100vw-1.5rem))] h-[min(560px,74vh)] rounded-2xl border border-[#141413]/15 bg-[#faf9f6] shadow-2xl flex flex-col overflow-hidden text-[#141413]"
        >
          {/* Drawer Header */}
          <div className="flex items-center justify-between gap-2 px-3.5 py-3 border-b border-[#141413]/12 bg-white">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#faf9f6] border border-[#141413]/15 flex items-center justify-center shrink-0">
                <VeridexLogo variant="mark" size={24} />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#141413] truncate">{t('chat.title')}</div>
                <div
                  data-testid="ai-helper-status"
                  className="font-mono text-[10px] tracking-wider text-[#1D5FBF] truncate"
                >
                  {enginesOnline ? 'ONLINE · 7-LANG CYBER GUIDE' : 'LOCAL MODE · 7-LANG GUIDE'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <select
                aria-label="Chat Language"
                value={uiLanguage}
                onChange={(e) => onChangeLanguage(e.target.value as SupportedLanguage)}
                className="min-h-[44px] rounded-lg border border-[#141413]/15 bg-white px-2 py-1 font-mono text-[11px] text-[#141413] focus:border-[#1D5FBF] focus:outline-none"
              >
                {(Object.keys(LANGUAGE_LABELS) as SupportedLanguage[]).map((code) => (
                  <option key={code} value={code}>
                    {code.toUpperCase()}
                  </option>
                ))}
              </select>
              <button
                type="button"
                data-testid="ai-helper-close"
                onClick={() => setOpen(false)}
                aria-label="Close AI Helper"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#141413]/15 bg-white text-[#141413] hover:border-[#1D5FBF] hover:text-[#1D5FBF] transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Scan-Aware Context Indicator */}
          {latestScan && (
            <div className="px-4 py-2 border-b border-[#141413]/10 bg-[#f2f0ea] flex items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-mono text-[#1D5FBF] truncate">
                <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {latestScan.scamLabel} ({latestScan.riskScore}/100)
                </span>
              </span>
              <span
                className={`font-semibold shrink-0 ${
                  latestScan.verdict === 'Potentially Fraudulent'
                    ? 'text-[#B3122F]'
                    : latestScan.verdict === 'Suspicious'
                      ? 'text-[#8A5A00]'
                      : 'text-[#0F6B45]'
                }`}
              >
                {tVerdict(latestScan.verdict)}
              </span>
            </div>
          )}

          {/* Message Feed */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#faf9f6]">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line break-words ${
                    msg.role === 'user'
                      ? 'bg-[#141413] border border-[#141413] text-[#faf9f6]'
                      : 'bg-white border border-[#141413]/12 text-[#141413]'
                  }`}
                >
                  {msg.text.split(/(\*\*[^*]+\*\*)/g).map((part, idx) =>
                    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
                      <strong key={idx} className="font-semibold">
                        {part.slice(2, -2)}
                      </strong>
                    ) : (
                      <React.Fragment key={idx}>{part}</React.Fragment>
                    )
                  )}
                </div>
                {msg.role === 'assistant' && msg.actionPills && msg.actionPills.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5 max-w-[92%]">
                    {msg.actionPills.map(renderPill)}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex items-start">
                <div className="rounded-xl bg-white border border-[#141413]/12 px-3.5 py-2.5 font-mono text-[11px] text-[#141413]/65">
                  {t('chat.thinking')}
                </div>
              </div>
            )}
          </div>

          {/* Localized Quick-Prompt Chips */}
          <div className="px-3 py-2 flex flex-wrap gap-1.5 border-t border-[#141413]/10 bg-[#f2f0ea]">
            {[t('chat.starter1'), t('chat.starter2'), t('chat.starter3')].map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => sendMessage(q)}
                className="rounded-lg border border-[#141413]/14 bg-white px-2.5 py-1.5 text-[11px] text-[#141413] hover:border-[#1D5FBF] hover:text-[#1D5FBF] transition-colors text-left"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Input Composer (>= 44px send button) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="p-3 border-t border-[#141413]/12 bg-white flex items-center gap-2"
          >
            <input
              type="text"
              data-testid="ai-helper-input"
              value={input}
              onChange={(e) => setInput(sanitizePlainInput(e.target.value, 600))}
              placeholder={t('chat.placeholder')}
              className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-[#141413]/15 bg-[#faf9f6] px-3 py-2 text-xs text-[#141413] placeholder:text-[#141413]/40 focus:border-[#1D5FBF] focus:outline-none"
            />
            <button
              type="submit"
              data-testid="ai-helper-send"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#141413] text-[#faf9f6] hover:bg-[#2a2a28] disabled:opacity-40 transition-colors shrink-0"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </section>
      )}

      {/* Floating AI Helper Launcher Button */}
      <button
        type="button"
        data-testid="ai-helper-launcher"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#141413]/18 bg-white px-3.5 sm:px-4 py-2 text-xs font-bold text-[#141413] shadow-lg shadow-[#141413]/12 hover:border-[#1D5FBF] hover:text-[#1D5FBF] transition-colors cursor-pointer"
      >
        <MessageCircle className="w-4 h-4 text-[#1D5FBF]" aria-hidden="true" />
        <span>{t('chat.launcher')}</span>
        {latestScan && latestScan.riskScore >= 75 && (
          <span className="w-2 h-2 rounded-full bg-[#B3122F]" aria-hidden="true" />
        )}
      </button>
    </div>
  );
};
