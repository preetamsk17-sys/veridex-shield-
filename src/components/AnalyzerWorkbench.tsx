import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Lock,
  PhoneCall,
  ScanSearch,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { SAMPLE_PRESETS, LANGUAGE_LABELS, type SupportedLanguage } from '../data/veridexData';
import { triggerHaptic } from '../utils/haptics';
import { TouchRippleLayer, useTapRipples } from './TouchRipple';
import {
  analyzeThreatDeterministic,
  isAllowlistedHost,
  RESOLUTION_BLUEPRINTS,
  type AnalysisChannel,
  type DeterministicAnalysisResult,
  type HighlightedPhrase,
  type ScamTaxonomyId,
  type ThreatVerdict,
} from '../utils/scamEngine';
import { getLocalizedVerdictSummary } from '../utils/chatSupport';
import {
  buildSubsystemConfidenceMatrix,
  computeCanonicalMediaSha256,
  computeSha256Text,
  formatCaseLedgerId,
  formatIstTimestamp,
  generateForensicPdf,
  sanitizeSubsystemText,
  type SubsystemConfidenceItem,
} from '../utils/forensics';
import {
  extractMediaMetadata,
  inspectApkFile,
  parseUpiPaymentUri,
  type ApkInspectionResult,
  type MediaMetadataSummary,
  type ParsedUpiUri,
} from '../utils/binaryForensics';
import { getCachedVerdictFirestore, saveCachedVerdictFirestore } from '../firebase';
import { trackScanEvent } from '../utils/analytics';
import { sanitizeSafeHref } from '../utils/urlSanitizer';
import { scrubSensitivePII } from '../utils/privacy';
import { useLanguage } from '../contexts/LanguageContext';
import {
  drawWhatsAppWarningCardPng,
  generateQrDataUrl,
  getVerifyUrl,
  signVerdictOnServer,
} from '../utils/verdictVerification';
import { CaseFileForensicSections } from './CaseFileForensicSections';
import { buildCaseFilePdfPayload } from './forensicEvidenceModel';
import { ForensicPrintModal, type ForensicDossierPrintData } from './ForensicPrintModal';
import { HomeShowcaseSection } from './HomeShowcaseSection';
import { LiveThreatPulseWidget } from './LiveThreatPulseWidget';
import { MagneticButton } from './MagneticButton';
import { ScanProgressBench } from './ScanProgressBench';
import {
  BrushedTitaniumShieldSvg,
  ShieldHeroFrame,
  useDesktopWebglEligibility,
} from './ShieldHeroFrame';
import { VerdictCaseFileCard } from './VerdictCaseFileCard';

const LazyExaminationShield = React.lazy(() => import('./ExaminationShield'));

export interface ThreatEngineStatusItem {
  id: string;
  name: string;
  role: string;
  configured: boolean;
}

export interface ExternalDiagnostics {
  scamRadarCacheHit: boolean;
  scamRadarMatches: string[];
  safeBrowsingStatus: string;
  virusTotalStatus: string;
  whoisStatus: string;
  whoisDomain?: string | null;
  whoisDomainAgeDays?: number | null;
  whoisCreatedDate?: string | null;
  whoisRegistrarName?: string | null;
  whoisProvider?: string;
  whoisAbuseEmail?: string | null;
  hiveAiStatus: string;
  realityDefenderStatus: string;
}

export interface AnalyzedScanEntry {
  id: string;
  ledgerId: string;
  channel: AnalysisChannel;
  inputPreview: string;
  verdict: ThreatVerdict;
  riskScore: number;
  scamCategory: string;
  sha256: string;
  rawFileSha256?: string;
  reasons: string[];
  feedbackStatus: 'unreviewed' | 'correct' | 'incorrect';
  groundTruth: ThreatVerdict | '';
  adminNote: string;
  devicePlatform: 'web' | 'android';
  createdAt: string;
  istTimestamp: string;
  fileName?: string;
  fileSizeBytes?: number;
  analysis: DeterministicAnalysisResult;
  aiStatusNote: string;
  safeBrowsingStatus: string;
  aiSummary?: string;
  detectedLanguage?: string;
  diagnostics?: ExternalDiagnostics;
  subsystems: SubsystemConfidenceItem[];
  apkInspection?: ApkInspectionResult | null;
  upiParsed?: ParsedUpiUri | null;
  mediaMetadata?: MediaMetadataSummary | null;
  cacheHit?: boolean;
  scanCount?: number;
  threatFeedMatches?: Array<{
    indicatorHash: string;
    indicatorType: string;
    domainOrUrl: string;
    sourceFeed: string;
    threatTag: string;
    hitCount: number;
    isLiveGlobalFeed: boolean;
  }>;
  scamDnaCount?: number;
  signatureB64u?: string;
  keyFingerprint?: string;
  verifyUrl?: string;
  qrDataUrl?: string;
}

interface AnalyzerWorkbenchProps {
  radarIndicators: string[];
  language: SupportedLanguage;
  onScanComplete: (entry: AnalyzedScanEntry) => void;
  onJumpToSocialShield: () => void;
  onJumpToLinkKiller: () => void;
  onOpenPanicMode: () => void;
  onOpenRecovery?: () => void;
  sampleOpen?: boolean;
  onToggleSample?: (next: boolean) => void;
  sampleSectionRef?: React.RefObject<HTMLElement | null>;
  sharedInitialInput?: string;
  onConsumeSharedInput?: () => void;
  onOpenVerifyLedger?: (ledgerId: string) => void;
  threatEngines?: ThreatEngineStatusItem[];
  technicalDetailsSlot?: React.ReactNode;
}

const MAX_MEDIA_BYTES = 10 * 1024 * 1024;

const HERO_DEMO_CHIPS: Array<{
  id: string;
  key: 'scanner.chipDigitalArrest' | 'scanner.chipKanglish' | 'scanner.chipUpiKyc' | 'scanner.chipLoanApk';
}> = [
  { id: 'digital-arrest', key: 'scanner.chipDigitalArrest' },
  { id: 'kanglish-airtel', key: 'scanner.chipKanglish' },
  { id: 'upi-kyc-phish', key: 'scanner.chipUpiKyc' },
  { id: 'loan-apk', key: 'scanner.chipLoanApk' },
];

const DEEPFAKE_WARNING_TEMPLATE =
  'URGENT SAFETY ALERT: Fraudsters have used AI tools to create fake/morphed images/videos using my identity to blackmail me. Do NOT open, believe, reply to, or forward any suspicious messages or links sent in my name, and please block/report the sender immediately.';

const SampleChipRippleButton: React.FC<{
  label: string;
  disabled: boolean;
  onSelect: () => void;
}> = ({ label, disabled, onSelect }) => {
  const chipRipples = useTapRipples();
  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={(e) => {
        if (!disabled) chipRipples.spawnRipple(e);
      }}
      onClick={onSelect}
      className="relative whitespace-nowrap rounded-full border border-[#141413]/12 bg-[#faf9f6] px-3 py-1 min-h-[32px] text-[11px] font-medium text-[#141413]/75 hover:border-[#1D5FBF] hover:text-[#1D5FBF] disabled:opacity-50 transition-[transform,color,border-color,background-color] duration-150 active:scale-[0.97] cursor-pointer"
    >
      <TouchRippleLayer
        ripples={chipRipples.ripples}
        onDone={chipRipples.clearRipple}
        tone="ink"
      />
      <span className="relative z-10">{label}</span>
    </button>
  );
};

export const AnalyzerWorkbench: React.FC<AnalyzerWorkbenchProps> = ({
  radarIndicators,
  language,
  onScanComplete,
  onJumpToSocialShield,
  onJumpToLinkKiller,
  onOpenPanicMode,
  onOpenRecovery,
  sampleOpen,
  onToggleSample,
  sampleSectionRef,
  sharedInitialInput,
  onConsumeSharedInput,
  onOpenVerifyLedger,
  threatEngines = [],
  technicalDetailsSlot,
}) => {
  const { t, tVerdict } = useLanguage();
  const analyzeRipples = useTapRipples();
  const canMountWebglShield = useDesktopWebglEligibility();
  const [channel, setChannel] = useState<AnalysisChannel>('Auto');
  const [inputText, setInputText] = useState<string>('');
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [uploadedFileSize, setUploadedFileSize] = useState<number | undefined>(undefined);
  const [uploadedMediaBase64, setUploadedMediaBase64] = useState<string>('');
  const [uploadedMediaMime, setUploadedMediaMime] = useState<string>('');
  const [fileSha256, setFileSha256] = useState<string>('');
  const [rawFileSha256, setRawFileSha256] = useState<string>('');
  const [apkInspection, setApkInspection] = useState<ApkInspectionResult | null>(null);
  const [mediaMetadata, setMediaMetadata] = useState<MediaMetadataSummary | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [scanPhase, setScanPhase] = useState<'idle' | 'hashing' | 'triage' | 'complete'>('idle');
  const [scanStage, setScanStage] = useState<1 | 2 | 3 | 4>(1);
  const [scanDurationMs, setScanDurationMs] = useState<number | null>(null);
  const [scanElapsedMs, setScanElapsedMs] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [activeResult, setActiveResult] = useState<AnalyzedScanEntry | null>(null);
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [copiedDeepfakeAlert, setCopiedDeepfakeAlert] = useState(false);
  const [copiedChainBreaker, setCopiedChainBreaker] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [sharedNotice, setSharedNotice] = useState(false);
  const [pulseRefreshTick, setPulseRefreshTick] = useState(0);
  const [piiScrubEnabled, setPiiScrubEnabled] = useState<boolean>(true);
  const [lastPiiScrubSummary, setLastPiiScrubSummary] = useState<{
    maskedCount: number;
    types: string[];
  } | null>(null);
  const [autoScanPendingLabel, setAutoScanPendingLabel] = useState<string | null>(null);
  const [quickBarCopied, setQuickBarCopied] = useState<string | null>(null);
  const [techDetailsOpen, setTechDetailsOpen] = useState<boolean>(false);

  const livePiiPreview = React.useMemo(
    () => (piiScrubEnabled && inputText ? scrubSensitivePII(inputText) : null),
    [piiScrubEnabled, inputText]
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);
  const analyzingRef = useRef<boolean>(false);
  const autoScanTimerRef = useRef<number | null>(null);
  const justPastedRef = useRef<boolean>(false);
  const handleAnalyzeRef = useRef<
    (overrideText?: string, overrideChannel?: AnalysisChannel, overrideFileName?: string) => Promise<void>
  >(async () => {});

  const cancelAutoScan = () => {
    if (autoScanTimerRef.current !== null) {
      window.clearTimeout(autoScanTimerRef.current);
      autoScanTimerRef.current = null;
    }
    setAutoScanPendingLabel(null);
  };

  const scheduleAutoScan = (
    label: string,
    overrideText?: string,
    overrideChannel?: AnalysisChannel,
    overrideFileName?: string
  ) => {
    if (analyzingRef.current) return;
    cancelAutoScan();
    setAutoScanPendingLabel(label);
    autoScanTimerRef.current = window.setTimeout(() => {
      autoScanTimerRef.current = null;
      setAutoScanPendingLabel(null);
      void handleAnalyzeRef.current(overrideText, overrideChannel, overrideFileName);
    }, 600);
  };

  useEffect(() => {
    return () => {
      if (autoScanTimerRef.current !== null) {
        window.clearTimeout(autoScanTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (sharedInitialInput && sharedInitialInput.trim()) {
      setInputText(sharedInitialInput.trim());
      setSharedNotice(true);
      onConsumeSharedInput?.();
    }
  }, [sharedInitialInput, onConsumeSharedInput]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  }, [language, activeResult?.id]);

  useEffect(() => {
    if (!isAnalyzing) {
      setScanElapsedMs(0);
      return;
    }
    const start = performance.now();
    setScanElapsedMs(100);
    const id = window.setInterval(() => {
      setScanElapsedMs(Math.round(performance.now() - start));
    }, 100);
    return () => window.clearInterval(id);
  }, [isAnalyzing]);

  const attachCryptographicSignatureAndQr = (entrySnapshot: AnalyzedScanEntry, fetchDna = false) => {
    const targetVerifyUrl = getVerifyUrl(entrySnapshot.ledgerId);
    const dnaPromise = fetchDna
      ? fetch('/api/scam-dna', { signal: AbortSignal.timeout(3500) })
          .then((r) => (r.ok ? r.json() : null))
          .then((d: { counts?: Record<string, number> } | null) =>
            d?.counts?.[entrySnapshot.scamCategory] ?? undefined
          )
          .catch(() => undefined)
      : Promise.resolve(entrySnapshot.scamDnaCount);

    void Promise.all([
      signVerdictOnServer({
        ledgerId: entrySnapshot.ledgerId,
        sha256: entrySnapshot.sha256,
        verdict: entrySnapshot.verdict,
        riskScore: entrySnapshot.riskScore,
        scamCategory: entrySnapshot.scamCategory,
        scamLabel: entrySnapshot.analysis.scamLabel,
        channel: entrySnapshot.channel,
        issuedAtIso: entrySnapshot.createdAt,
      }),
      generateQrDataUrl(targetVerifyUrl),
      dnaPromise,
    ]).then(([signed, qr, fetchedDnaCount]) => {
      setActiveResult((prev) => {
        if (!prev || prev.id !== entrySnapshot.id) return prev;
        return {
          ...prev,
          signatureB64u: signed?.signatureB64u || prev.signatureB64u,
          keyFingerprint: signed?.keyFingerprint || prev.keyFingerprint,
          verifyUrl: targetVerifyUrl,
          qrDataUrl: qr || prev.qrDataUrl,
          scamDnaCount: fetchedDnaCount ?? prev.scamDnaCount,
        };
      });
    });
  };

  const processSelectedFile = async (file: File) => {
    setErrorMsg('');
    setUploadedFileName(file.name);
    setUploadedFileSize(file.size);
    const { canonicalSha256, rawFileSha256: rawHash } = await computeCanonicalMediaSha256(file);
    setFileSha256(canonicalSha256);
    setRawFileSha256(rawHash);

    if (file.name.toLowerCase().endsWith('.apk')) {
      const apkRes = await inspectApkFile(file);
      setApkInspection(apkRes);
      setMediaMetadata(null);
      setUploadedMediaBase64('');
      setUploadedMediaMime('');
      setChannel('Media / APK');
    } else if (
      file.type.startsWith('image/') ||
      file.type.startsWith('audio/') ||
      file.type.startsWith('video/')
    ) {
      setApkInspection(null);
      const metaRes = await extractMediaMetadata(file);
      setMediaMetadata(metaRes);
      if (file.size > MAX_MEDIA_BYTES) {
        setUploadedMediaBase64('');
        setUploadedMediaMime('');
        setErrorMsg(t('scanner.errTooLarge'));
      } else {
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
          reader.onerror = () => resolve('');
          reader.readAsDataURL(file);
        });
        if (dataUrl) {
          setUploadedMediaBase64(dataUrl);
          setUploadedMediaMime(file.type);
        }
      }
      setChannel('Media / APK');
    } else {
      setApkInspection(null);
      setMediaMetadata(null);
      setUploadedMediaBase64('');
      setUploadedMediaMime('');
    }
    const nextText = inputText.trim()
      ? inputText
      : `Inspecting uploaded file: ${file.name} (${Math.round(file.size / 1024)} KB)`;
    if (!inputText.trim()) {
      setInputText(nextText);
    }

    const isApkOrScreenshot =
      file.name.toLowerCase().endsWith('.apk') || file.type.startsWith('image/');
    if (isApkOrScreenshot && file.size <= MAX_MEDIA_BYTES) {
      scheduleAutoScan(
        `Auto-scanning ${file.name}…`,
        nextText,
        'Media / APK',
        file.name
      );
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await processSelectedFile(file);
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processSelectedFile(file);
    }
  };

  const handleAnalyze = async (
    overrideText?: string,
    overrideChannel?: AnalysisChannel,
    overrideFileName?: string
  ) => {
    cancelAutoScan();
    if (analyzingRef.current) return;
    const rawTextToAnalyze = (overrideText ?? inputText).trim();
    const chosenChannel = overrideChannel ?? channel;
    const activeFileName = overrideFileName !== undefined ? overrideFileName : uploadedFileName;

    if (!rawTextToAnalyze && !uploadedMediaBase64 && !fileSha256) {
      setErrorMsg(t('scanner.errEmpty'));
      return;
    }

    const scrubOutcome =
      piiScrubEnabled && rawTextToAnalyze
        ? scrubSensitivePII(rawTextToAnalyze)
        : { scrubbedText: rawTextToAnalyze, maskedCount: 0, types: [] };
    const textToAnalyze = scrubOutcome.scrubbedText;
    setLastPiiScrubSummary(
      scrubOutcome.maskedCount > 0
        ? { maskedCount: scrubOutcome.maskedCount, types: scrubOutcome.types }
        : null
    );

    analyzingRef.current = true;
    setErrorMsg('');
    setIsAnalyzing(true);
    setScanPhase('hashing');
    setScanStage(1);
    setScanDurationMs(null);
    const startedAt = performance.now();

    try {
      const activeApkInspection = overrideFileName !== undefined ? null : apkInspection;
      const activeMediaMeta = overrideFileName !== undefined ? null : mediaMetadata;
      const activeRawFileSha = overrideFileName !== undefined ? '' : rawFileSha256;
      const activeFileSize = overrideFileName !== undefined ? undefined : uploadedFileSize;

      const deterministic = analyzeThreatDeterministic(textToAnalyze, chosenChannel, {
        fileName: activeFileName,
        radarIndicators,
        apkInspection: activeApkInspection,
        mediaMetadata: activeMediaMeta,
      });
      const upiParsed = parseUpiPaymentUri(textToAnalyze);

      const isFilePlaceholder = !textToAnalyze || textToAnalyze.startsWith('Inspecting uploaded file:');
      const computedHash = fileSha256
        ? isFilePlaceholder
          ? fileSha256
          : await computeSha256Text(`${fileSha256}:${textToAnalyze}`)
        : await computeSha256Text(textToAnalyze);
      setScanPhase('triage');
      setScanStage(2);
      const urls = deterministic.urlIndicators.map((u) => u.url);
      const scanId = `scan_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const createdAt = new Date().toISOString();
      const istTimestamp = formatIstTimestamp(createdAt);
      const ledgerId = formatCaseLedgerId(scanId, computedHash, createdAt);

      const isCleanAllowlisted =
        deterministic.urlIndicators.length > 0 &&
        deterministic.urlIndicators.every(
          (u) =>
            isAllowlistedHost(u.domain) &&
            !u.hasCredentialSpoofing &&
            !u.hasOpenRedirect &&
            !u.hasPunycodeOrHomoglyph &&
            !u.isCriticalSpoof &&
            !u.isIpHost &&
            !u.isShortener &&
            !u.brandImpersonation
        ) &&
        deterministic.breakdown.textScore === 0 &&
        deterministic.reasonsDetected.length === 0;

      // Server /api/scan handles 12h Turso SHA-256 cache (<50ms) + scanCount + live global feeds.
      // Firestore cache remains available seamlessly if offline.
      let aiStatusNote = 'Neural Semantic Triage active · Verifying domain & sandbox telemetry...';
      let safeBrowsingStatus = 'Inspecting web links & redirects...';
      let aiSummary: string | undefined;
      let detectedLanguage: string | undefined;
      let cacheHitFlag = false;
      let scanCountFlag: number | undefined;
      let threatFeedMatchesList: AnalyzedScanEntry['threatFeedMatches'] = undefined;
      let scamDnaCount: number | undefined;
      let finalResult = deterministic;
      let diagnostics: ExternalDiagnostics = {
        scamRadarCacheHit: false,
        scamRadarMatches: deterministic.radarMatches,
        safeBrowsingStatus: 'Checking link safety...',
        virusTotalStatus: 'Inspecting payload & binary signatures...',
        whoisStatus: 'Evaluating domain age & registrar records...',
        hiveAiStatus: uploadedMediaBase64
          ? 'Visual Artifact Core: sweeping frame signatures...'
          : 'Ready when screenshot/video is attached',
        realityDefenderStatus: uploadedMediaBase64
          ? 'Acoustic Frequency Guard: inspecting voice harmonics...'
          : 'Ready when audio clip is attached',
      };

      const initialSubsystems = buildSubsystemConfidenceMatrix({
        analysis: deterministic,
        hasMediaAttached: Boolean(uploadedMediaBase64 || activeFileName),
        mediaMime: uploadedMediaMime,
        diagnostics,
        aiStatusNote,
      });

      const instantEntry: AnalyzedScanEntry = {
        id: scanId,
        ledgerId,
        channel: deterministic.channelDetected,
        inputPreview: textToAnalyze.slice(0, 1200) || `File: ${activeFileName}`,
        verdict: deterministic.verdict,
        riskScore: deterministic.breakdown.totalScore,
        scamCategory: deterministic.scamId,
        sha256: computedHash,
        rawFileSha256: activeRawFileSha || undefined,
        reasons: deterministic.reasonsDetected.map(sanitizeSubsystemText),
        feedbackStatus: 'unreviewed',
        groundTruth: '',
        adminNote: '',
        devicePlatform: 'web',
        createdAt,
        istTimestamp,
        fileName: activeFileName || undefined,
        fileSizeBytes: activeFileSize,
        analysis: deterministic,
        aiStatusNote,
        safeBrowsingStatus,
        diagnostics,
        subsystems: initialSubsystems,
        apkInspection: activeApkInspection,
        upiParsed,
        mediaMetadata: activeMediaMeta,
      };
      setActiveResult(instantEntry);

      aiStatusNote = 'Neural Semantic Triage & local rules completed.';
      safeBrowsingStatus = 'Web & Sandbox Telemetry check complete.';
      setScanStage(3);

      try {
        const resp = await fetch('/api/scan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(13500),
          body: JSON.stringify({
            content: textToAnalyze,
            channel: chosenChannel,
            urls,
            mediaBase64: uploadedMediaBase64 || undefined,
            mediaMimeType: uploadedMediaMime || undefined,
            fileName: activeFileName || undefined,
            fileSha256: activeRawFileSha || fileSha256 || undefined,
            cacheSha256: computedHash,
            apkPackageName:
              (activeApkInspection?.summary?.match(/\bcom\.[a-z0-9_]+(?:\.[a-z0-9_]+)+\b/i)?.[0] ||
                textToAnalyze.match(/\bcom\.[a-z0-9_]+(?:\.[a-z0-9_]+)+\b/i)?.[0]) ||
              undefined,
            apkCertSha256: undefined,
            language,
            uiLanguage: language,
          }),
        });
        if (resp.ok) {
          const data = (await resp.json()) as {
            scamRadarCacheHit?: boolean;
            cacheHit?: boolean;
            scanCount?: number;
            scamRadarMatches?: string[];
            threatFeedMatches?: AnalyzedScanEntry['threatFeedMatches'];
            aiStatus: string;
            aiStatusNote: string;
            safeBrowsing?: { flaggedUrls?: string[]; status?: string };
            virusTotal?: {
              checked: boolean;
              maliciousCount: number;
              suspiciousCount: number;
              totalEngines: number;
              flaggedUrls: string[];
              fileFlagged: boolean;
              status: string;
            };
            whois?: {
              checked: boolean;
              provider: string;
              domain: string | null;
              domainAgeDays: number | null;
              isFreshDomain: boolean;
              createdDate?: string | null;
              registrarName: string | null;
              abuseEmail: string | null;
              status: string;
            };
            hiveAi?: {
              checked: boolean;
              deepfakeScore: number | null;
              flagged: boolean;
              matchedClasses: string[];
              status: string;
            };
            realityDefender?: {
              checked: boolean;
              deepfakeScore: number | null;
              verdictStatus: string | null;
              flagged: boolean;
              status: string;
            };
            aiAssessment?: {
              verdict?: ThreatVerdict;
              scamId?: string;
              detectedLanguage?: string;
              aiRiskScore?: number;
              deepfakeProbability?: number;
              summary?: string;
              highlightedRiskyPhrases?: string[];
              detectedSignals?: string[];
              recommendedFirstAction?: string;
            } | null;
            scamDna?: {
              scamId?: string;
              count?: number;
            };
          };

          cacheHitFlag = Boolean(data.cacheHit || data.scamRadarCacheHit);
          if (typeof data.scanCount === 'number' && data.scanCount >= 1) {
            scanCountFlag = data.scanCount;
          }
          if (Array.isArray(data.threatFeedMatches) && data.threatFeedMatches.length > 0) {
            threatFeedMatchesList = data.threatFeedMatches;
          }
          if (typeof data.scamDna?.count === 'number') {
            scamDnaCount = data.scamDna.count;
          }
          aiStatusNote = sanitizeSubsystemText(data.aiStatusNote || aiStatusNote);
          safeBrowsingStatus = sanitizeSubsystemText(data.safeBrowsing?.status || safeBrowsingStatus);

          diagnostics = {
            scamRadarCacheHit: Boolean(data.scamRadarCacheHit || data.cacheHit),
            scamRadarMatches: data.scamRadarMatches || deterministic.radarMatches,
            safeBrowsingStatus: sanitizeSubsystemText(data.safeBrowsing?.status || 'Heuristic URL parser active'),
            virusTotalStatus: sanitizeSubsystemText(data.virusTotal?.status || 'Binary & APK heuristic rules active'),
            whoisStatus: sanitizeSubsystemText(data.whois?.status || 'Domain Intelligence Radar heuristic active'),
            whoisDomain: data.whois?.domain ?? null,
            whoisDomainAgeDays: data.whois?.domainAgeDays,
            whoisCreatedDate: data.whois?.createdDate ?? null,
            whoisRegistrarName: data.whois?.registrarName ?? null,
            whoisProvider: data.whois?.provider ? sanitizeSubsystemText(data.whois.provider) : undefined,
            whoisAbuseEmail: data.whois?.abuseEmail,
            hiveAiStatus: sanitizeSubsystemText(data.hiveAi?.status || 'Visual Artifact Core ready'),
            realityDefenderStatus: sanitizeSubsystemText(
              data.realityDefender?.status || 'Acoustic Frequency Guard ready'
            ),
          };

          const extraReasons: string[] = [];
          let boostedTextScore = finalResult.breakdown.textScore;
          let boostedUrlScore = finalResult.breakdown.urlScore;
          let boostedBehaviorScore = finalResult.breakdown.behaviorScore;
          let boostedTotal = finalResult.breakdown.totalScore;
          let nextVerdict: ThreatVerdict = finalResult.verdict;
          let nextScamId: ScamTaxonomyId = finalResult.scamId;

          if (data.scamRadarMatches?.length) {
            boostedBehaviorScore = Math.max(boostedBehaviorScore, 22);
            boostedTotal = Math.max(boostedTotal, 84);
            nextVerdict = 'Potentially Fraudulent';
            const msg = `Scam Radar verified match: ${data.scamRadarMatches.join(', ')}`;
            if (!finalResult.reasonsDetected.some((r) => r.includes(data.scamRadarMatches![0]))) {
              extraReasons.push(msg);
            }
          }

          const liveFeedMatches = (data.threatFeedMatches || []).filter((m) => m.isLiveGlobalFeed);
          if (liveFeedMatches.length > 0 && !isCleanAllowlisted) {
            boostedUrlScore = 35;
            boostedBehaviorScore = 25;
            boostedTotal = Math.max(boostedTotal, 92);
            nextVerdict = 'Potentially Fraudulent';
            const sources = Array.from(new Set(liveFeedMatches.map((m) => m.sourceFeed))).join(', ');
            const sampleArtifacts = liveFeedMatches
              .map((m) => m.domainOrUrl)
              .slice(0, 2)
              .join(', ');
            extraReasons.push(
              `Matched active malware/phishing indicator in live global threat feed (${sources}): ${sampleArtifacts}.`
            );
          }

          if (data.safeBrowsing?.flaggedUrls?.length) {
            boostedUrlScore = 35;
            boostedTotal = Math.max(boostedTotal, 88);
            nextVerdict = 'Potentially Fraudulent';
            extraReasons.push(
              `Web & Sandbox Telemetry flagged malicious URL(s): ${data.safeBrowsing.flaggedUrls.join(', ')}`
            );
          }

          if (
            data.virusTotal &&
            (data.virusTotal.fileFlagged ||
              data.virusTotal.maliciousCount > 0 ||
              data.virusTotal.flaggedUrls.length > 0)
          ) {
            boostedBehaviorScore = 25;
            boostedUrlScore = Math.max(boostedUrlScore, 30);
            boostedTotal = Math.max(boostedTotal, 92);
            nextVerdict = 'Potentially Fraudulent';
            if (data.virusTotal.fileFlagged && nextScamId === 'benign_communication') {
              nextScamId = 'fake_loan_apk';
            }
            extraReasons.push(
              `Web & Sandbox Telemetry flagged ${data.virusTotal.maliciousCount} malicious / ${data.virusTotal.suspiciousCount} suspicious detection(s).`
            );
          }

          const hasCriticalUrlSpoof = finalResult.urlIndicators.some((u) => u.isCriticalSpoof);
          if (hasCriticalUrlSpoof && !isCleanAllowlisted) {
            boostedUrlScore = Math.max(boostedUrlScore, 35);
            boostedTotal = Math.max(boostedTotal, 85);
            nextVerdict = 'Potentially Fraudulent';
          }

          const hasShortener = finalResult.urlIndicators.some((u) => u.isShortener);
          if (hasShortener && !isCleanAllowlisted) {
            boostedUrlScore = Math.max(boostedUrlScore, 30);
            boostedBehaviorScore = Math.max(boostedBehaviorScore, 15);
            boostedTotal = Math.max(boostedTotal, 65);
            if (nextVerdict === 'Safe') nextVerdict = 'Suspicious';
          }

          // Hard Veto: freshly registered domain (<30 days, non-allowlisted) => minimum 65/100 (Suspicious)
          if (data.whois?.isFreshDomain && !isCleanAllowlisted) {
            boostedUrlScore = Math.max(boostedUrlScore, Math.min(35, boostedUrlScore + 25));
            boostedBehaviorScore = Math.max(boostedBehaviorScore, 15);
            boostedTotal = Math.max(boostedTotal, 65);
            if (boostedTotal >= 75) {
              nextVerdict = 'Potentially Fraudulent';
            } else if (nextVerdict === 'Safe') {
              nextVerdict = 'Suspicious';
            }
            extraReasons.push(
              `Domain Intelligence Radar Hard Veto: freshly registered domain (${data.whois.domainAgeDays} days old${data.whois.createdDate ? `, created ${data.whois.createdDate.slice(0, 10)}` : ''}${data.whois.registrarName ? `, registrar ${data.whois.registrarName}` : ''}${data.whois.abuseEmail ? `; abuse contact ${data.whois.abuseEmail}` : ''}).`
            );
          }

          if (data.hiveAi?.flagged) {
            boostedBehaviorScore = 25;
            boostedTotal = Math.max(boostedTotal, 90);
            nextVerdict = 'Potentially Fraudulent';
            if (nextScamId !== 'voice_clone_digital_arrest') {
              nextScamId = 'deepfake_sextortion';
            }
            extraReasons.push(
              `Visual Artifact Core synthetic/deepfake score ${data.hiveAi.deepfakeScore}% (${data.hiveAi.matchedClasses.join(', ') || 'AI manipulated'}).`
            );
          }

          if (data.realityDefender?.flagged) {
            boostedBehaviorScore = 25;
            boostedTotal = Math.max(boostedTotal, 90);
            nextVerdict = 'Potentially Fraudulent';
            if (nextScamId !== 'voice_clone_digital_arrest') {
              nextScamId = 'deepfake_sextortion';
            }
            extraReasons.push(
              `Acoustic Frequency Guard flagged media as ${data.realityDefender.verdictStatus || 'MANIPULATED'}${data.realityDefender.deepfakeScore !== null ? ` (${data.realityDefender.deepfakeScore}%)` : ''}.`
            );
          }

          let nextBlueprint = RESOLUTION_BLUEPRINTS[nextScamId] || finalResult.resolutionBlueprint;
          const mergedHighlights: HighlightedPhrase[] = [...finalResult.highlightedPhrases];
          const mergedReasons = [...extraReasons, ...finalResult.reasonsDetected].map(sanitizeSubsystemText);

          if (data.aiAssessment) {
            const ai = data.aiAssessment;
            if (ai.detectedLanguage) {
              detectedLanguage = ai.detectedLanguage;
            }

            if (ai.summary) {
              aiSummary = sanitizeSubsystemText(ai.summary);
              if (
                typeof ai.deepfakeProbability === 'number' &&
                ai.deepfakeProbability >= 75 &&
                uploadedMediaBase64
              ) {
                aiSummary = `${aiSummary} (Synthetic media probability: ${ai.deepfakeProbability}%)`;
              }
            }

            if (!isCleanAllowlisted) {
              if (Array.isArray(ai.highlightedRiskyPhrases) && textToAnalyze) {
                const lowerPreview = textToAnalyze.toLowerCase();
                for (const rawPhrase of ai.highlightedRiskyPhrases) {
                  if (typeof rawPhrase !== 'string') continue;
                  const cleanPhrase = rawPhrase.trim();
                  if (cleanPhrase.length < 2) continue;
                  const start = lowerPreview.indexOf(cleanPhrase.toLowerCase());
                  if (start < 0) continue;
                  const end = start + cleanPhrase.length;
                  const overlaps = mergedHighlights.some((h) => !(end <= h.start || start >= h.end));
                  if (!overlaps) {
                    mergedHighlights.push({
                      phrase: textToAnalyze.slice(start, end),
                      category: 'Neural Semantic Risk Phrase',
                      weight: 25,
                      start,
                      end,
                    });
                  }
                }
              }

              if (Array.isArray(ai.detectedSignals)) {
                for (const sig of ai.detectedSignals) {
                  const cleanSig = typeof sig === 'string' ? sanitizeSubsystemText(sig.trim()) : '';
                  if (cleanSig && !mergedReasons.includes(cleanSig)) {
                    mergedReasons.push(cleanSig);
                  }
                }
              }

              const aiScore =
                typeof ai.aiRiskScore === 'number'
                  ? Math.max(0, Math.min(100, Math.round(ai.aiRiskScore)))
                  : 0;
              boostedTotal = Math.max(boostedTotal, aiScore);
              if (aiScore > finalResult.breakdown.totalScore) {
                boostedTextScore = Math.max(boostedTextScore, Math.min(60, Math.round(aiScore * 0.6)));
              }

              if (boostedTotal >= 75 || ai.verdict === 'Potentially Fraudulent') {
                boostedTotal = Math.max(boostedTotal, 75);
                nextVerdict = 'Potentially Fraudulent';
              } else if ((boostedTotal >= 28 || ai.verdict === 'Suspicious') && nextVerdict === 'Safe') {
                nextVerdict = 'Suspicious';
              }

              if (
                ai.scamId &&
                ai.scamId !== 'benign_communication' &&
                ai.scamId in RESOLUTION_BLUEPRINTS &&
                (nextScamId === 'benign_communication' || aiScore > finalResult.breakdown.totalScore)
              ) {
                nextScamId = ai.scamId as ScamTaxonomyId;
                nextBlueprint = { ...RESOLUTION_BLUEPRINTS[nextScamId] };
              }
            }
          }

          if (isCleanAllowlisted) {
            nextVerdict = 'Safe';
            nextScamId = 'benign_communication';
            nextBlueprint = { ...RESOLUTION_BLUEPRINTS.benign_communication };
            boostedTextScore = 0;
            boostedUrlScore = 0;
            boostedBehaviorScore = 0;
            boostedTotal = Math.min(8, boostedTotal);
          }

          const nextUrgency =
            nextVerdict === 'Safe'
              ? 'LOW'
              : nextBlueprint.urgency_level === 'CRITICAL' || boostedTotal >= 85
                ? 'CRITICAL'
                : boostedTotal >= 65
                  ? 'HIGH'
                  : nextBlueprint.urgency_level;

          finalResult = {
            ...finalResult,
            verdict: nextVerdict,
            scamId: nextScamId,
            scamLabel: nextBlueprint.title,
            breakdown: {
              textScore: boostedTextScore,
              urlScore: boostedUrlScore,
              behaviorScore: boostedBehaviorScore,
              totalScore: Math.min(100, boostedTotal),
            },
            highlightedPhrases: mergedHighlights.sort((a, b) => a.start - b.start),
            reasonsDetected: mergedReasons,
            resolutionBlueprint: {
              ...nextBlueprint,
              urgency_level: nextUrgency,
            },
          };
        } else {
          aiStatusNote = `Live sandbox returned HTTP ${resp.status}; deterministic rules completed triage.`;
        }
      } catch {
        const offlineCached = await getCachedVerdictFirestore(computedHash).catch(() => null);
        if (offlineCached) {
          cacheHitFlag = true;
          aiStatusNote = offlineCached.aiStatusNote || 'Matched offline shared deterministic verdict ledger.';
          const offScamId =
            offlineCached.scamCategory in RESOLUTION_BLUEPRINTS
              ? (offlineCached.scamCategory as ScamTaxonomyId)
              : finalResult.scamId;
          finalResult = {
            ...finalResult,
            verdict: offlineCached.verdict,
            scamId: offScamId,
            scamLabel: offlineCached.scamLabel || finalResult.scamLabel,
            breakdown: {
              textScore: offlineCached.textScore,
              urlScore: offlineCached.urlScore,
              behaviorScore: offlineCached.behaviorScore,
              totalScore: offlineCached.riskScore,
            },
            reasonsDetected: offlineCached.reasons.length > 0 ? offlineCached.reasons : finalResult.reasonsDetected,
          };
          if (offlineCached.language === language && offlineCached.aiSummary) {
            aiSummary = offlineCached.aiSummary;
          }
        } else {
          aiStatusNote = 'Offline deterministic rules engine completed triage.';
        }
      }

      setScanStage(4);
      const subsystems = buildSubsystemConfidenceMatrix({
        analysis: finalResult,
        hasMediaAttached: Boolean(uploadedMediaBase64 || activeFileName),
        mediaMime: uploadedMediaMime,
        diagnostics,
        aiStatusNote,
      });

      const entry: AnalyzedScanEntry = {
        id: scanId,
        ledgerId,
        channel: finalResult.channelDetected,
        inputPreview: textToAnalyze.slice(0, 1200) || `File: ${activeFileName}`,
        verdict: finalResult.verdict,
        riskScore: finalResult.breakdown.totalScore,
        scamCategory: finalResult.scamId,
        sha256: computedHash,
        rawFileSha256: activeRawFileSha || undefined,
        reasons: finalResult.reasonsDetected.map(sanitizeSubsystemText),
        feedbackStatus: 'unreviewed',
        groundTruth: '',
        adminNote: '',
        devicePlatform: 'web',
        createdAt,
        istTimestamp,
        fileName: activeFileName || undefined,
        fileSizeBytes: activeFileSize,
        analysis: finalResult,
        aiStatusNote,
        safeBrowsingStatus,
        aiSummary,
        detectedLanguage,
        diagnostics,
        subsystems,
        apkInspection: activeApkInspection,
        upiParsed,
        mediaMetadata: activeMediaMeta,
        cacheHit: cacheHitFlag,
        scanCount: scanCountFlag,
        threatFeedMatches: threatFeedMatchesList,
        scamDnaCount,
      };

      void saveCachedVerdictFirestore({
        sha256: computedHash,
        ledgerId,
        verdict: entry.verdict,
        riskScore: entry.riskScore,
        textScore: entry.analysis.breakdown.textScore,
        urlScore: entry.analysis.breakdown.urlScore,
        behaviorScore: entry.analysis.breakdown.behaviorScore,
        scamCategory: entry.scamCategory,
        scamLabel: entry.analysis.scamLabel,
        channelDetected: entry.channel,
        reasons: entry.reasons,
        aiSummary: entry.aiSummary,
        aiStatusNote: entry.aiStatusNote,
        language,
      });

      trackScanEvent({
        verdict: entry.verdict,
        channel: entry.channel,
        cached: cacheHitFlag,
      });

      setActiveResult(entry);
      attachCryptographicSignatureAndQr(entry, typeof scamDnaCount !== 'number');
      onScanComplete(entry);
      setPulseRefreshTick((v) => v + 1);
      setScanDurationMs(Math.max(15, Math.round(performance.now() - startedAt)));
      setScanPhase('complete');
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } finally {
      analyzingRef.current = false;
      setIsAnalyzing(false);
    }
  };

  const handleReadVerdictAloud = () => {
    if (!activeResult || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const localizedSummary = getLocalizedVerdictSummary(
      activeResult.analysis,
      language,
      activeResult.aiSummary
    );
    const firstAction = activeResult.analysis.resolutionBlueprint.self_solve_actions[0]?.action_name || '';
    const msg = `${tVerdict(activeResult.verdict)}. ${activeResult.riskScore} / 100. ${localizedSummary} ${firstAction}.`;
    const utter = new SpeechSynthesisUtterance(msg);
    utter.lang = LANGUAGE_LABELS[language].speechLang;
    utter.rate = 0.95;
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const handleDownloadWhatsAppCard = async () => {
    if (!activeResult) return;
    const summaryText = getLocalizedVerdictSummary(
      activeResult.analysis,
      language,
      activeResult.aiSummary
    );
    const verifyHref = activeResult.verifyUrl || getVerifyUrl(activeResult.ledgerId);
    const pngData = await drawWhatsAppWarningCardPng({
      ledgerId: activeResult.ledgerId,
      verdictLabel: tVerdict(activeResult.verdict),
      scamLabel: activeResult.analysis.scamLabel,
      riskScore: activeResult.riskScore,
      summary: summaryText,
      verifyUrl: verifyHref,
      qrDataUrl: activeResult.qrDataUrl,
    });
    if (!pngData) return;
    const link = document.createElement('a');
    link.href = pngData;
    link.download = `Veridex-Alert-${activeResult.ledgerId}.png`;
    link.click();
  };

  const handleDownloadActivePdf = () => {
    if (!activeResult) return;
    generateForensicPdf(buildCaseFilePdfPayload(activeResult, localizedSummary, uploadedFileName));
  };

  const handleNewCheck = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setActiveResult(null);
    setInputText('');
    setUploadedFileName('');
    setUploadedFileSize(undefined);
    setUploadedMediaBase64('');
    setUploadedMediaMime('');
    setFileSha256('');
    setRawFileSha256('');
    setApkInspection(null);
    setMediaMetadata(null);
    setErrorMsg('');
    setLastPiiScrubSummary(null);
    setScanPhase('idle');
    setScanStage(1);
    setScanDurationMs(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    const inputEl = document.getElementById('veridex-input');
    if (inputEl) {
      inputEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      inputEl.focus();
    }
  };

  const buildTapActionCards = (entry: AnalyzedScanEntry) => {
    const scamId = entry.analysis.scamId;
    const blueprintActions = entry.analysis.resolutionBlueprint.self_solve_actions.slice(0, 2);

    type ActionCard = {
      id: string;
      title: string;
      instruction: string;
      ctaLabel: string;
      kind: 'tel' | 'url' | 'fn' | 'copy';
      href?: string;
      onClick?: () => void;
      accent: 'crimson' | 'cyan' | 'neutral';
    };

    const cards: ActionCard[] = [];

    if (entry.verdict !== 'Safe') {
      if (scamId === 'upi_phishing_bank_fraud' || scamId === 'fake_ecommerce_crypto_task' || entry.riskScore >= 75) {
        cards.push({
          id: 'call-1930',
          title: t('scanner.cardCall1930Title'),
          instruction: t('scanner.cardCall1930Desc'),
          ctaLabel: t('scanner.cardCall1930Cta'),
          kind: 'tel',
          href: 'tel:1930',
          accent: 'crimson',
        });
      }

      if (scamId === 'voice_clone_digital_arrest') {
        cards.push({
          id: 'report-chakshu',
          title: t('scanner.cardChakshuTitle'),
          instruction: t('scanner.cardChakshuDesc'),
          ctaLabel: t('scanner.cardChakshuCta'),
          kind: 'url',
          href: 'https://sancharsaathi.gov.in/sfc/',
          accent: 'cyan',
        });
        cards.push({
          id: 'panic-guide',
          title: t('scanner.cardPanicTitle'),
          instruction: t('scanner.cardPanicDesc'),
          ctaLabel: t('scanner.cardPanicCta'),
          kind: 'fn',
          onClick: onOpenPanicMode,
          accent: 'crimson',
        });
      } else if (scamId === 'upi_phishing_bank_fraud') {
        cards.push({
          id: 'bank-freeze',
          title: t('scanner.cardBankFreezeTitle'),
          instruction: t('scanner.cardBankFreezeDesc'),
          ctaLabel: t('scanner.cardBankFreezeCta'),
          kind: 'fn',
          onClick: onJumpToLinkKiller,
          accent: 'cyan',
        });
      } else if (scamId === 'viral_whatsapp_referral') {
        cards.push({
          id: 'report-chakshu',
          title: t('scanner.cardChakshuTitle'),
          instruction: t('scanner.cardChakshuDesc'),
          ctaLabel: t('scanner.cardChakshuCta'),
          kind: 'url',
          href: 'https://sancharsaathi.gov.in/sfc/',
          accent: 'cyan',
        });
        cards.push({
          id: 'chain-breaker',
          title: t('scanner.cardChainBreakerTitle'),
          instruction: copiedChainBreaker
            ? t('scanner.cardChainBreakerCopied')
            : t('scanner.cardChainBreakerDesc'),
          ctaLabel: copiedChainBreaker ? t('scanner.cardCopiedWarning') : t('scanner.cardCopyWarning'),
          kind: 'copy',
          onClick: () => {
            navigator.clipboard.writeText(
              'WARNING: Do NOT click or forward this link. It is a viral phishing scam. Official offers never ask you to forward to 10 groups.\nಎಚ್ಚರಿಕೆ: ಈ ಲಿಂಕ್ ಅನ್ನು ಕ್ಲಿಕ್ ಅಥವಾ ಫಾರ್ವರ್ಡ್ ಮಾಡಬೇಡಿ. ಇದು ನಕಲಿ ಫಿಶಿಂಗ್ ಲಿಂಕ್ ಆಗಿದೆ.'
            );
            setCopiedChainBreaker(true);
            setTimeout(() => setCopiedChainBreaker(false), 1800);
          },
          accent: 'neutral',
        });
      } else if (scamId === 'social_impersonation_clone' || scamId === 'account_takeover_ghostpairing') {
        cards.push({
          id: 'official-recovery',
          title: t('scanner.cardSocialTitle'),
          instruction: t('scanner.cardSocialDesc'),
          ctaLabel: t('scanner.cardSocialCta'),
          kind: 'fn',
          onClick: onJumpToSocialShield,
          accent: 'cyan',
        });
      } else if (scamId === 'deepfake_sextortion') {
        cards.push({
          id: 'stopncii',
          title: t('scanner.cardStopNciiTitle'),
          instruction: t('scanner.cardStopNciiDesc'),
          ctaLabel: t('scanner.cardStopNciiCta'),
          kind: 'url',
          href: 'https://stopncii.org/',
          accent: 'cyan',
        });
      }
    }

    for (const act of blueprintActions) {
      if (cards.length >= 3) break;
      if (cards.some((c) => c.href === act.tool_url || c.title === act.action_name)) continue;
      cards.push({
        id: `bp-${act.step}`,
        title: act.action_name,
        instruction: act.description,
        ctaLabel: t('scanner.openTool'),
        kind: 'url',
        href: act.tool_url,
        accent: 'neutral',
      });
    }

    if (cards.length === 0) {
      cards.push({
        id: 'safe-check',
        title: t('scanner.cardSafeTitle'),
        instruction: t('scanner.cardSafeDesc'),
        ctaLabel: t('scanner.cardSafeCta'),
        kind: 'fn',
        onClick: () => setPrintModalOpen(true),
        accent: 'cyan',
      });
    }

    return cards.slice(0, 3);
  };

  const buildIncidentSummaryText = (entry: AnalyzedScanEntry) =>
    [
      `VERIDEX SHIELD INCIDENT REPORT (${entry.id})`,
      `Timestamp (UTC): ${entry.createdAt}`,
      `Verdict: ${entry.verdict} (${entry.riskScore}/100 · Urgency: ${entry.analysis.resolutionBlueprint.urgency_level})`,
      `Threat Category: ${entry.analysis.scamLabel}`,
      `Channel: ${entry.channel}`,
      `Evidence SHA-256: ${entry.sha256}`,
      `Reasons: ${entry.reasons.join(' | ')}`,
      `Recommended Portal: ${entry.analysis.resolutionBlueprint.govt_escalation.portal_name} (${entry.analysis.resolutionBlueprint.govt_escalation.portal_url})`,
      `Submitted Snippet: ${entry.inputPreview.slice(0, 320)}`,
    ].join('\n');

  const localizedSummary = activeResult
    ? getLocalizedVerdictSummary(activeResult.analysis, language, activeResult.aiSummary)
    : '';

  handleAnalyzeRef.current = handleAnalyze;

  const copyQuickBarText = async (tag: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setQuickBarCopied(tag);
    window.setTimeout(() => {
      setQuickBarCopied((prev) => (prev === tag ? null : prev));
    }, 2200);
  };

  const resolveQuickActionContext = (
    entry: AnalyzedScanEntry
  ): 'apk' | 'phishing' | 'financial' => {
    const scamId = entry.analysis.scamId;
    const cat = `${scamId} ${entry.scamCategory}`.toLowerCase();
    const isApk =
      scamId === 'fake_loan_apk' ||
      Boolean(entry.apkInspection) ||
      Boolean(entry.fileName && entry.fileName.toLowerCase().endsWith('.apk')) ||
      /\bapk\b|malware|trojan|spyware|remote[\s_-]?access/.test(cat);
    if (isApk) return 'apk';

    const isDigitalArrestOrExtortion =
      scamId === 'voice_clone_digital_arrest' ||
      scamId === 'deepfake_sextortion' ||
      /digital[\s_-]?arrest|voice[\s_-]?clone|extortion|sextortion/.test(cat);
    if (isDigitalArrestOrExtortion) return 'financial';

    const hasHttpUrl = Boolean(
      entry.diagnostics?.whoisDomain ||
        entry.analysis.urlIndicators.length > 0 ||
        /https?:\/\/[^\s]+/i.test(entry.inputPreview)
    );
    const isUpiCollect = /upi:\/\/pay/i.test(entry.inputPreview);
    if (isUpiCollect) return 'financial';

    const isPhishingUrl =
      entry.channel === 'URL' ||
      scamId === 'viral_whatsapp_referral' ||
      (hasHttpUrl &&
        /phish|url|domain|kyc|typosquat|impersonation|spoof|referral|link/.test(cat));
    if (isPhishingUrl) return 'phishing';

    return 'financial';
  };

  const buildTwoLineCallScript = (entry: AnalyzedScanEntry): string =>
    [
      `I am reporting a suspected ${entry.analysis.scamLabel} incident (Case ${entry.ledgerId}, risk ${entry.riskScore}/100) and need an urgent fraud hold / complaint ID.`,
      `Primary evidence hash: ${entry.sha256.slice(0, 16)}…; please log this immediately and share my reference number.`,
    ].join('\n');

  const buildRegistrarAbuseReport = (entry: AnalyzedScanEntry): string => {
    const urlMatch = entry.inputPreview.match(/https?:\/\/[^\s]+/i);
    const targetUrl =
      urlMatch?.[0] || entry.diagnostics?.whoisDomain || entry.inputPreview.slice(0, 160);
    const abuseTo = entry.diagnostics?.whoisAbuseEmail
      ? `To: ${entry.diagnostics.whoisAbuseEmail} (${entry.diagnostics?.whoisRegistrarName || 'Registrar Abuse Desk'})`
      : 'To: Registrar Abuse Desk';
    return [
      abuseTo,
      `Subject: Urgent Phishing Takedown Request — ${targetUrl}`,
      `Case ID: ${entry.ledgerId} | Verdict: ${entry.verdict} (${entry.riskScore}/100) | Category: ${entry.analysis.scamLabel}`,
      `Suspicious URL / Domain: ${targetUrl}`,
      `Key Findings: ${entry.reasons.slice(0, 3).join('; ')}`,
      `Evidence SHA-256: ${entry.sha256}`,
      `Please suspend this malicious domain / phishing endpoint immediately.`,
    ].join('\n');
  };

  const renderVerdictQuickActionBar = (entry: AnalyzedScanEntry): React.ReactNode => {
    if (entry.verdict === 'Safe') return null;
    const context = resolveQuickActionContext(entry);
    const wrapFlexCls = 'flex-1 sm:flex-none [&>*]:w-full';
    const primaryBtnCls =
      'vx-glass-pill inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-sm bg-[#B3122F] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#991028] transition-colors whitespace-nowrap';
    const secondaryBtnCls =
      'vx-glass-pill inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-sm border border-[#1D5FBF] bg-[#1D5FBF] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#174E9E] transition-colors whitespace-nowrap';
    const outlineBtnCls =
      'vx-glass-pill-light inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-sm border border-[rgba(16,24,40,0.28)] bg-white/90 px-3.5 py-2 text-xs font-bold text-[#101828] hover:border-[#1D5FBF] hover:text-[#1D5FBF] transition-colors whitespace-nowrap';

    return (
      <div
        data-testid="verdict-quick-action-bar"
        data-context={context}
        aria-label="Immediate 1-tap response actions"
        className="flex flex-wrap items-center gap-2 pt-1"
      >
        {context === 'financial' && (
          <>
            <MagneticButton className={wrapFlexCls}>
              <a href="tel:1930" data-testid="quick-action-call-1930" className={primaryBtnCls}>
                <PhoneCall className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Call 1930</span>
              </a>
            </MagneticButton>
            <MagneticButton className={wrapFlexCls}>
              <button
                type="button"
                data-testid="quick-action-copy-script"
                onClick={() => copyQuickBarText('script', buildTwoLineCallScript(entry))}
                className={secondaryBtnCls}
              >
                {quickBarCopied === 'script' ? (
                  <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {quickBarCopied === 'script' ? 'Copied Script' : 'Copy 2-Line Call Script'}
                </span>
              </button>
            </MagneticButton>
            <MagneticButton className={wrapFlexCls}>
              <button
                type="button"
                data-testid="quick-action-save-pdf"
                onClick={handleDownloadActivePdf}
                className={outlineBtnCls}
              >
                <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Save Proof PDF</span>
              </button>
            </MagneticButton>
          </>
        )}

        {context === 'phishing' && (
          <>
            <MagneticButton className={wrapFlexCls}>
              <button
                type="button"
                data-testid="quick-action-copy-abuse"
                onClick={() => copyQuickBarText('abuse', buildRegistrarAbuseReport(entry))}
                className={secondaryBtnCls}
              >
                {quickBarCopied === 'abuse' ? (
                  <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {quickBarCopied === 'abuse' ? 'Copied Abuse Notice' : 'Copy Registrar Abuse'}
                </span>
              </button>
            </MagneticButton>
            <MagneticButton className={wrapFlexCls}>
              <button
                type="button"
                data-testid="quick-action-share-card"
                onClick={handleDownloadWhatsAppCard}
                className={outlineBtnCls}
              >
                <Share2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Share Alert Card</span>
              </button>
            </MagneticButton>
            <MagneticButton className={wrapFlexCls}>
              <button
                type="button"
                data-testid="quick-action-save-pdf"
                onClick={handleDownloadActivePdf}
                className={outlineBtnCls}
              >
                <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Save Proof PDF</span>
              </button>
            </MagneticButton>
          </>
        )}

        {context === 'apk' && (
          <>
            <MagneticButton className={wrapFlexCls}>
              <a href="tel:1930" data-testid="quick-action-call-1930" className={primaryBtnCls}>
                <PhoneCall className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Call 1930</span>
              </a>
            </MagneticButton>
            <MagneticButton className={wrapFlexCls}>
              <button
                type="button"
                data-testid="quick-action-copy-summary"
                onClick={() => copyQuickBarText('summary', buildIncidentSummaryText(entry))}
                className={secondaryBtnCls}
              >
                {quickBarCopied === 'summary' ? (
                  <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{quickBarCopied === 'summary' ? 'Copied Summary' : 'Copy Summary'}</span>
              </button>
            </MagneticButton>
            <MagneticButton className={wrapFlexCls}>
              <button
                type="button"
                data-testid="quick-action-save-pdf"
                onClick={handleDownloadActivePdf}
                className={outlineBtnCls}
              >
                <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Save Proof PDF</span>
              </button>
            </MagneticButton>
          </>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Single Centered White Workspace Card */}
      <section className="max-w-2xl mx-auto w-full">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`rounded-3xl bg-white border p-6 sm:p-8 shadow-sm space-y-5 transition-colors duration-200 ${
            isDragging
              ? 'border-[#1D5FBF] bg-[#f2f0ea]/60 ring-2 ring-[#1D5FBF]/20'
              : 'border-[#141413]/10'
          }`}
        >
          {/* Clear 1-Line Plain-English Instruction */}
          <div className="text-center space-y-1.5">
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#141413]">
              Media &amp; Deepfake Scan
            </h1>
            <p className="text-sm text-[#141413]/68 leading-relaxed">
              Step 1: Drop an image, video, or audio clip below — or paste any message or link — to check if it is AI-generated or a scam.
            </p>
          </div>

          {sharedNotice && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#1D5FBF]/30 bg-[#1D5FBF]/8 px-3.5 py-2 text-xs text-[#1D5FBF]">
              <span>{t('scanner.waShareReady')}</span>
              <button
                type="button"
                onClick={() => setSharedNotice(false)}
                aria-label="Dismiss shared text notice"
                className="rounded p-0.5 hover:bg-[#1D5FBF]/10"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Large Unmistakable Interactive Dropzone */}
          <div
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            data-testid="media-dropzone"
            className={`group rounded-2xl border-2 border-dashed px-5 py-7 flex flex-col items-center justify-center text-center gap-2.5 cursor-pointer transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D5FBF] ${
              uploadedFileName
                ? 'border-[#0F6B45]/45 bg-[#0F6B45]/5'
                : isDragging
                  ? 'border-[#1D5FBF] bg-[#1D5FBF]/6'
                  : 'border-[#141413]/18 bg-[#faf9f6] hover:border-[#1D5FBF]/60 hover:bg-[#f2f0ea]/60'
            }`}
          >
            <div
              className={`w-11 h-11 rounded-2xl border flex items-center justify-center transition-colors ${
                uploadedFileName
                  ? 'border-[#0F6B45]/35 bg-white text-[#0F6B45]'
                  : 'border-[#141413]/12 bg-white text-[#141413] group-hover:text-[#1D5FBF] group-hover:border-[#1D5FBF]/35'
              }`}
            >
              <Upload className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-[#141413]">
                {uploadedFileName
                  ? t('scanner.attachedFile', { name: uploadedFileName })
                  : 'Drop a screenshot, video, audio clip, or .APK'}
              </p>
              <p className="text-xs text-[#141413]/55">
                {uploadedFileName
                  ? 'Ready to analyze — click to replace or press Analyze Now'
                  : 'or click to browse from your device (up to 10 MB)'}
              </p>
            </div>
            {uploadedFileName && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setUploadedFileName('');
                  setUploadedFileSize(undefined);
                  setUploadedMediaBase64('');
                  setUploadedMediaMime('');
                  setFileSha256('');
                  setRawFileSha256('');
                  setApkInspection(null);
                  setMediaMetadata(null);
                  setChannel('Auto');
                }}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[#141413]/15 bg-white px-3 py-1 text-xs font-medium text-[#141413]/75 hover:text-[#B3122F] hover:border-[#B3122F]/40 transition-colors"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('scanner.remove')}</span>
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,audio/*,video/*,.apk"
              onChange={handleFileUpload}
              className="sr-only"
            />
          </div>

          {/* Or Paste Text / Suspicious Link */}
          <div className="space-y-2">
            <label htmlFor="veridex-input" className="sr-only">
              Paste suspicious text, SMS, WhatsApp forward, or link
            </label>
            <textarea
              id="veridex-input"
              rows={3}
              value={inputText}
              onChange={(e) => {
                setInputText(e.target.value);
                if (justPastedRef.current) {
                  justPastedRef.current = false;
                } else if (autoScanPendingLabel) {
                  cancelAutoScan();
                }
              }}
              onPaste={(e) => {
                const pasted = e.clipboardData?.getData('text') || '';
                const trimmedPaste = pasted.trim();
                const hasUrl =
                  /(https?:\/\/|www\.|[a-z0-9-]+\.(?:com|in|org|net|co|xyz|top|app|site|info|link|live|apk)\b)/i.test(
                    trimmedPaste
                  );
                if ((hasUrl || trimmedPaste.length >= 25) && !analyzingRef.current) {
                  const target = e.currentTarget;
                  const start = target.selectionStart ?? inputText.length;
                  const end = target.selectionEnd ?? inputText.length;
                  const nextText =
                    inputText.slice(0, start) + pasted + inputText.slice(end);
                  justPastedRef.current = true;
                  scheduleAutoScan('Auto-scanning pasted content…', nextText);
                }
              }}
              placeholder="Or paste any suspicious SMS, WhatsApp forward, UPI message, or URL here…"
              className="w-full min-h-[88px] rounded-2xl border border-[#141413]/14 bg-[#faf9f6] px-4 py-3 text-sm text-[#141413] placeholder:text-[#141413]/42 focus:border-[#1D5FBF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1D5FBF]/18 transition-colors resize-none"
            />
          </div>

          {autoScanPendingLabel && !isAnalyzing && (
            <div
              role="status"
              aria-live="polite"
              data-testid="auto-scan-banner"
              className="flex items-center justify-between gap-2 rounded-xl border border-[#1D5FBF]/30 bg-[#1D5FBF]/8 px-3.5 py-2 text-xs text-[#141413]"
            >
              <span className="inline-flex items-center gap-2 font-mono text-[11px] text-[#1D5FBF] min-w-0 truncate">
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                <span className="truncate">{autoScanPendingLabel}</span>
              </span>
              <button
                type="button"
                data-testid="auto-scan-cancel"
                onClick={cancelAutoScan}
                className="inline-flex min-h-[34px] items-center justify-center rounded-lg border border-[#141413]/20 bg-white px-3 py-1 text-xs font-semibold text-[#141413] hover:border-[#1D5FBF] hover:text-[#1D5FBF] transition-colors shrink-0"
              >
                Cancel
              </button>
            </div>
          )}

          {errorMsg && (
            <p role="alert" className="text-xs font-medium text-[#B3122F] text-center">
              {errorMsg}
            </p>
          )}

          {/* Obvious Primary Action Button */}
          <button
            type="button"
            data-testid="hero-check-now-desktop"
            disabled={isAnalyzing}
            onPointerDown={(e) => {
              if (!isAnalyzing) analyzeRipples.spawnRipple(e);
            }}
            onClick={() => {
              triggerHaptic(12);
              handleAnalyze();
            }}
            className={`relative w-full min-h-[50px] inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3 text-sm font-semibold transition-[transform,background-color,box-shadow] duration-150 cursor-pointer ${
              isAnalyzing
                ? 'bg-[#141413]/80 text-[#faf9f6] cursor-wait'
                : 'bg-[#141413] text-[#faf9f6] hover:bg-[#1D5FBF] shadow-xs hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.97]'
            }`}
          >
            <TouchRippleLayer
              ripples={analyzeRipples.ripples}
              onDone={analyzeRipples.clearRipple}
              tone="gold"
            />
            {isAnalyzing ? (
              <Loader2 className="relative z-10 w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <ScanSearch className="relative z-10 w-4 h-4" aria-hidden="true" />
            )}
            <span className="relative z-10">{isAnalyzing ? t('scanner.checking') : 'Analyze Now'}</span>
          </button>

          {/* Compact Progress Indicator (Visible Only While Scanning) */}
          {(isAnalyzing || scanPhase === 'hashing' || scanPhase === 'triage') && (
            <ScanProgressBench
              language={language}
              isAnalyzing={isAnalyzing}
              scanPhase={scanPhase}
              scanStage={scanStage}
              scanElapsedMs={scanElapsedMs}
              scanDurationMs={scanDurationMs}
              activeVerdict={activeResult?.verdict}
              activeLedgerId={activeResult?.ledgerId}
            />
          )}

          {/* Subtle Quick Example Pills & On-Device PII Toggle */}
          <div className="pt-2 border-t border-[#141413]/8 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <span className="text-[11px] font-medium text-[#141413]/50 mr-1">
                Try sample:
              </span>
              {HERO_DEMO_CHIPS.map(({ id, key }) => {
                const preset = SAMPLE_PRESETS.find((p) => p.id === id);
                if (!preset) return null;
                return (
                  <SampleChipRippleButton
                    key={id}
                    label={t(key)}
                    disabled={isAnalyzing}
                    onSelect={() => {
                      const demoFile = preset.channel === 'Media / APK' ? 'Airtel_Gift.apk' : '';
                      setChannel(preset.channel);
                      setInputText(preset.content);
                      setUploadedFileName(demoFile);
                      setUploadedFileSize(undefined);
                      setUploadedMediaBase64('');
                      setUploadedMediaMime('');
                      setFileSha256('');
                      setRawFileSha256('');
                      setApkInspection(null);
                      setMediaMetadata(null);
                      triggerHaptic(12);
                      handleAnalyze(preset.content, preset.channel, demoFile);
                    }}
                  />
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#141413]/55">
              <button
                type="button"
                role="switch"
                aria-checked={piiScrubEnabled}
                data-testid="pii-scrub-toggle"
                onClick={() => {
                  setPiiScrubEnabled((prev) => !prev);
                  setLastPiiScrubSummary(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 hover:bg-[#f2f0ea] transition-colors cursor-pointer"
              >
                <Lock className="w-3 h-3 text-[#1D5FBF]" aria-hidden="true" />
                <span className={piiScrubEnabled ? 'text-[#141413]/80 font-medium' : 'text-[#141413]/50'}>
                  {piiScrubEnabled ? 'Local PII Scrub: ON' : 'Local PII Scrub: OFF'}
                </span>
              </button>
              <span className="font-mono text-[10.5px]">Zero-Retention · Ed25519 Signed</span>
            </div>

            {piiScrubEnabled &&
              (lastPiiScrubSummary && lastPiiScrubSummary.maskedCount > 0 ? (
                <div
                  role="status"
                  aria-live="polite"
                  data-testid="pii-scrub-badge"
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-[#1D5FBF]/8 px-3 py-1.5 font-mono text-[11px] text-[#1D5FBF]"
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {lastPiiScrubSummary.maskedCount}{' '}
                    {lastPiiScrubSummary.maskedCount === 1 ? 'token' : 'tokens'} masked locally (
                    {lastPiiScrubSummary.types.join(', ')})
                  </span>
                </div>
              ) : livePiiPreview && livePiiPreview.maskedCount > 0 ? (
                <div
                  role="status"
                  aria-live="polite"
                  data-testid="pii-scrub-preview"
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-[#1D5FBF]/8 px-3 py-1.5 font-mono text-[11px] text-[#1D5FBF]"
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {livePiiPreview.maskedCount}{' '}
                    {livePiiPreview.maskedCount === 1 ? 'token' : 'tokens'} will be masked locally (
                    {livePiiPreview.types.join(', ')})
                  </span>
                </div>
              ) : null)}
          </div>
        </div>
      </section>

      {/* Calm Verdict Card + Actionable Next Steps (Shown After Scanning) */}
      {activeResult && (
        <div
          ref={resultsRef}
          className={`max-w-2xl mx-auto w-full space-y-4 scroll-mt-24 animate-fadeIn transition-opacity duration-200 ${
            isAnalyzing ? 'opacity-60 pointer-events-none' : 'opacity-100'
          }`}
        >
          {!isAnalyzing && scanPhase === 'complete' && (
            <div
              role="status"
              aria-live="polite"
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#0F6B45]/25 bg-[#0F6B45]/8 px-4 py-2.5 text-xs"
            >
              <div className="flex items-center gap-2 font-semibold text-[#0F6B45]">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {t('scanner.allChecksFinished')}
                  {scanDurationMs ? ` ${t('scanner.inSeconds', { sec: (scanDurationMs / 1000).toFixed(1) })}` : ''}
                </span>
              </div>
              <span className="font-mono text-[11px] text-[#0F6B45] font-semibold">
                {activeResult.verdict === 'Safe' && language === 'en'
                  ? 'NO THREAT FOUND'
                  : tVerdict(activeResult.verdict).toUpperCase()}
              </span>
            </div>
          )}

          {/* Primary Verdict Sheet (Forensic Appendix Tucked Inside Technical Details Drawer) */}
          <VerdictCaseFileCard
            entry={activeResult}
            language={language}
            localizedVerdictLabel={tVerdict(activeResult.verdict)}
            localizedSummary={localizedSummary}
            outOf100Label={t('scanner.outOf100')}
            isSpeaking={isSpeaking}
            speakHint={t('speak.elderHint')}
            speakLabel={t('speak.tapToListen', { lang: LANGUAGE_LABELS[language].name })}
            stopSpeakLabel={t('speak.stopSpeaking')}
            warnWhatsappLabel={t('scanner.warnWhatsapp')}
            downloadWarningCardLabel={t('scanner.downloadWarningCard')}
            savePdfLabel={t('scanner.savePdf')}
            reportCybercrimeLabel={t('scanner.reportCybercrime')}
            dnaLabel={t('dna.label')}
            dnaMatchLabel={t('dna.matchesCampaign', { campaign: activeResult.analysis.scamLabel })}
            dnaReportsLabel={
              typeof activeResult.scamDnaCount === 'number' && activeResult.scamDnaCount > 0
                ? t('dna.reportsLogged', { count: activeResult.scamDnaCount })
                : undefined
            }
            onReadAloud={handleReadVerdictAloud}
            onDownloadWhatsAppCard={handleDownloadWhatsAppCard}
            onDownloadPdf={handleDownloadActivePdf}
            onNewCheck={handleNewCheck}
            onOpenVerifyLedger={onOpenVerifyLedger}
            onOpenRecovery={onOpenRecovery}
            quickActionBar={renderVerdictQuickActionBar(activeResult)}
          />

          {/* Compact Next-Step Actions */}
          <section aria-label="Immediate Self-Solve Actions" className="rounded-3xl border border-[#141413]/10 bg-white p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#141413] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#1D5FBF]" aria-hidden="true" />
                <span>{t('scanner.doNowTitle')}</span>
              </h2>
              <span className="text-[11px] font-mono text-[#141413]/55">
                {t('scanner.priority')} {activeResult.analysis.resolutionBlueprint.urgency_level}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              {buildTapActionCards(activeResult).map((card) => {
                const borderStyle =
                  card.accent === 'crimson'
                    ? 'border-[#B3122F]/25 bg-[#B3122F]/4'
                    : card.accent === 'cyan'
                      ? 'border-[#1D5FBF]/20 bg-[#1D5FBF]/4'
                      : 'border-[#141413]/10 bg-[#faf9f6]';

                const buttonStyle =
                  card.accent === 'crimson'
                    ? 'bg-[#B3122F] text-white hover:bg-[#960F27]'
                    : card.accent === 'cyan'
                      ? 'bg-[#1D5FBF] text-white hover:bg-[#174E9E]'
                      : 'bg-[#141413] text-[#faf9f6] hover:bg-[#2a2a28]';

                return (
                  <div
                    key={card.id}
                    className={`rounded-2xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${borderStyle}`}
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-sm font-semibold text-[#141413]">{card.title}</div>
                      <p className="text-xs text-[#141413]/70 leading-relaxed">{card.instruction}</p>
                    </div>
                    {card.kind === 'tel' || card.kind === 'url' ? (
                      <a
                        href={sanitizeSafeHref(card.href)}
                        target={card.kind === 'url' ? '_blank' : undefined}
                        rel={card.kind === 'url' ? 'noopener noreferrer' : undefined}
                        className={`inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${buttonStyle}`}
                      >
                        {card.kind === 'tel' && <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />}
                        <span>{card.ctaLabel}</span>
                        {card.kind === 'url' && <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />}
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={card.onClick}
                        className={`inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${buttonStyle}`}
                      >
                        <span>{card.ctaLabel}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="pt-2 border-t border-[#141413]/8 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(buildIncidentSummaryText(activeResult));
                  setCopiedSummary(true);
                  setTimeout(() => setCopiedSummary(false), 1800);
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#141413]/14 bg-[#faf9f6] px-3 py-1.5 text-xs font-medium text-[#141413] hover:border-[#1D5FBF] hover:text-[#1D5FBF] transition-colors cursor-pointer"
              >
                {copiedSummary ? (
                  <Check className="w-3.5 h-3.5 text-[#0F6B45]" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{copiedSummary ? t('scanner.copiedSummary') : t('scanner.copySummary')}</span>
              </button>

              <a
                href="https://cybercrime.gov.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#B3122F] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#960F27] transition-colors"
              >
                <span>{t('scanner.reportCybercrime')}</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </section>

          {/* Expandable "Technical Details" Drawer (Collapsed by Default) */}
          <div className="rounded-3xl border border-[#141413]/10 bg-white overflow-hidden shadow-xs">
            <button
              type="button"
              data-testid="technical-details-toggle"
              aria-expanded={techDetailsOpen}
              onClick={() => setTechDetailsOpen((prev) => !prev)}
              className="w-full min-h-[52px] px-5 sm:px-6 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#faf9f6] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-sm font-semibold text-[#141413]">Technical Details</span>
                <span className="text-[11px] font-mono text-[#141413]/50 truncate">
                  Telemetry, 3D pipeline &amp; raw hashes
                </span>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-[#141413]/60 shrink-0 transition-transform duration-200 ${
                  techDetailsOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {techDetailsOpen && (
              <div
                data-testid="technical-details-drawer"
                className="border-t border-[#141413]/10 p-5 sm:p-6 space-y-6 bg-[#faf9f6]/60 animate-fadeIn"
              >
                <CaseFileForensicSections
                  entry={activeResult}
                  language={language}
                  dnaLabel={t('dna.label')}
                  dnaMatchLabel={t('dna.matchesCampaign', {
                    campaign: activeResult.analysis.scamLabel,
                  })}
                  dnaReportsLabel={
                    typeof activeResult.scamDnaCount === 'number' &&
                    activeResult.scamDnaCount > 0
                      ? t('dna.reportsLogged', { count: activeResult.scamDnaCount })
                      : undefined
                  }
                  onDownloadPdf={handleDownloadActivePdf}
                  onOpenPrintModal={() => setPrintModalOpen(true)}
                  onOpenVerifyLedger={onOpenVerifyLedger}
                />

                {technicalDetailsSlot}

                <LiveThreatPulseWidget refreshTrigger={pulseRefreshTick} />

                <HomeShowcaseSection
                  sampleOpen={sampleOpen}
                  onToggleSample={onToggleSample}
                  sampleSectionRef={sampleSectionRef}
                  onRunLiveSample={(payload, demoFile) => {
                    setChannel('Media / APK');
                    setInputText(payload);
                    setUploadedFileName(demoFile);
                    setUploadedFileSize(undefined);
                    setUploadedMediaBase64('');
                    setUploadedMediaMime('');
                    setFileSha256('');
                    setRawFileSha256('');
                    setApkInspection(null);
                    setMediaMetadata(null);
                    void handleAnalyze(payload, 'Media / APK', demoFile);
                  }}
                />
              </div>
            )}
          </div>
        </div>
      )}

      <ForensicPrintModal
        open={printModalOpen}
        onClose={() => setPrintModalOpen(false)}
        data={
          activeResult
            ? ({
                reportId: activeResult.id,
                ledgerId: activeResult.ledgerId,
                timestampIso: activeResult.createdAt,
                istTimestamp: activeResult.istTimestamp,
                sha256: activeResult.sha256,
                rawFileSha256: activeResult.rawFileSha256,
                inputPreview: activeResult.inputPreview,
                fileName: activeResult.fileName || uploadedFileName || undefined,
                fileSizeBytes: activeResult.fileSizeBytes,
                channel: activeResult.channel,
                analysis: activeResult.analysis,
                aiSummary: localizedSummary || activeResult.aiSummary,
                subsystems: activeResult.subsystems,
                reasons: activeResult.reasons,
                diagnostics: activeResult.diagnostics
                  ? {
                      whoisDomain: activeResult.diagnostics.whoisDomain,
                      whoisDomainAgeDays: activeResult.diagnostics.whoisDomainAgeDays,
                      whoisCreatedDate: activeResult.diagnostics.whoisCreatedDate,
                      whoisRegistrarName: activeResult.diagnostics.whoisRegistrarName,
                      whoisAbuseEmail: activeResult.diagnostics.whoisAbuseEmail,
                      safeBrowsingStatus: activeResult.diagnostics.safeBrowsingStatus,
                      virusTotalStatus: activeResult.diagnostics.virusTotalStatus,
                    }
                  : undefined,
                apkInspection: activeResult.apkInspection,
                upiParsed: activeResult.upiParsed,
                mediaMetadata: activeResult.mediaMetadata,
                signatureB64u: activeResult.signatureB64u,
                keyFingerprint: activeResult.keyFingerprint,
                verifyUrl: activeResult.verifyUrl,
                qrDataUrl: activeResult.qrDataUrl,
              } satisfies ForensicDossierPrintData)
            : null
        }
      />
    </div>
  );
};
