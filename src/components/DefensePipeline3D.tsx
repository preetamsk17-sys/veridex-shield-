import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Clock, Cpu, Database, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

export type ShieldPosture = 'Safe' | 'Suspicious' | 'Potentially Fraudulent';

export interface DefensePipeline3DProps {
  posture: ShieldPosture;
  activeStage: number; // 0=All, 1=Detect, 2=Certify, 3=Contain, 4=Escalate
  onSelectStage?: (stage: number) => void;
}

export interface PipelineEngineSpec {
  index: number; // 1..8
  code: string;
  id: string;
  name: string;
  shortLabel: string;
  stageGroup: 1 | 2 | 3 | 4;
  stageGroupLabel: string;
  inputs: string;
  latencyBudget: string;
  zeroRetentionRule: string;
  summary: string;
}

export const PIPELINE_ENGINES: PipelineEngineSpec[] = [
  {
    index: 1,
    code: '01',
    id: 'deterministic_prefilter',
    name: 'Deterministic Pre-Filter',
    shortLabel: 'Pre-Filter',
    stageGroup: 1,
    stageGroupLabel: '01 · Detect',
    inputs: 'Raw SMS, WhatsApp forwards (7 Indic languages + Kanglish/Hinglish), UPI URIs, .APK manifest strings',
    latencyBudget: '< 8 ms (in-memory)',
    zeroRetentionRule: 'Evaluated strictly in volatile RAM; raw user messages are never persisted to disk or database.',
    summary:
      'Screens regional coercion scripts, Digital Arrest threats, KYC phishing lures, and dangerous Android .APK permission clusters before any remote call.',
  },
  {
    index: 2,
    code: '02',
    id: 'homoglyph_punycode',
    name: 'Homoglyph & Punycode',
    shortLabel: 'Homoglyph',
    stageGroup: 1,
    stageGroupLabel: '01 · Detect',
    inputs: 'Extracted URLs, IDN xn-- labels, mixed-script hostnames, @ credential spoofing & open-redirect parameters',
    latencyBudget: '< 5 ms (local parser)',
    zeroRetentionRule: 'Dissects protocol, subdomain, registrable root, and path locally without transmitting query parameters or session tokens.',
    summary:
      'Enforces strict dot-boundary verification on Indian .gov.in/.nic.in suffixes, detects Levenshtein brand clones, and decodes Punycode homographs.',
  },
  {
    index: 3,
    code: '03',
    id: 'rdap_whois',
    name: 'RDAP / WHOIS Registry',
    shortLabel: 'RDAP/WHOIS',
    stageGroup: 1,
    stageGroupLabel: '01 · Detect',
    inputs: 'Registrable root domain only (all user paths, phone numbers, and query parameters stripped)',
    latencyBudget: '<= 450 ms (cached + fallback)',
    zeroRetentionRule: 'Only the bare root domain leaves the host; registry age metadata is cached transiently with zero user attribution.',
    summary:
      'Queries ICANN RDAP and registrar fallback cores to identify freshly registered (< 30 day) phishing domains and pre-fill Registrar Abuse takedown desks.',
  },
  {
    index: 4,
    code: '04',
    id: 'safe_browsing_intel',
    name: 'Safe Browsing & Threat Intel',
    shortLabel: 'Threat Intel',
    stageGroup: 1,
    stageGroupLabel: '01 · Detect',
    inputs: 'Normalized domain/URL hashes, .APK package IDs, canonical file SHA-256 digests',
    latencyBudget: '<= 380 ms (feed + sandbox)',
    zeroRetentionRule: 'Community radar stores only anonymized, PII-stripped indicators and cryptographic hashes.',
    summary:
      'Cross-checks OpenPhish, URLhaus, Phishing.Database, Google Safe Browsing, and VirusTotal binary sandbox signals in parallel.',
  },
  {
    index: 5,
    code: '05',
    id: 'local_pii_redaction',
    name: 'Local PII Redaction',
    shortLabel: 'PII Redact',
    stageGroup: 2,
    stageGroupLabel: '02 · Certify',
    inputs: 'Unstructured message payloads, phone numbers, Aadhaar patterns, emails, account digits, media files',
    latencyBudget: '< 4 ms (Web Crypto + scrubber)',
    zeroRetentionRule: 'Personal identifiers are masked before external semantic triage; SHA-256 file hashing executes locally on your device.',
    summary:
      'Computes immutable SHA-256 evidence digests via Web Crypto API while scrubbing sensitive personal identifiers prior to telemetry enrichment.',
  },
  {
    index: 6,
    code: '06',
    id: 'multimodal_gemini',
    name: 'Multi-Modal Gemini Forensics',
    shortLabel: 'Gemini AI',
    stageGroup: 2,
    stageGroupLabel: '02 · Certify',
    inputs: 'Redacted text context, optional payment screenshots, voice clips, or video frames (<= 10 MB)',
    latencyBudget: '<= 1,800 ms (server proxy)',
    zeroRetentionRule: 'Ephemeral single-request inference via server-side proxy; media buffers are purged immediately after verdict assembly.',
    summary:
      'Performs 7-language semantic persuasion analysis, visual/audio manipulation cues, and plain-language victim triage guidance.',
  },
  {
    index: 7,
    code: '07',
    id: 'heuristic_scoring',
    name: 'Heuristic Risk Scoring',
    shortLabel: 'Risk Score',
    stageGroup: 3,
    stageGroupLabel: '03 · Contain',
    inputs: 'Weighted text, URL, domain-age, threat-feed, binary permission, and semantic confidence vectors',
    latencyBudget: '< 3 ms (deterministic veto)',
    zeroRetentionRule: 'Stateless scoring engine in RAM; outputs calibrated 0–100 risk score and immediate containment actions without storing payloads.',
    summary:
      'Combines deterministic Hard-Veto overrides (fresh domains, shorteners, brand spoofs) with official bank/gov allowlists to keep false positives near zero.',
  },
  {
    index: 8,
    code: '08',
    id: 'ed25519_seal',
    name: 'Ed25519 Cryptographic Seal',
    shortLabel: 'Ed25519 Seal',
    stageGroup: 4,
    stageGroupLabel: '04 · Escalate',
    inputs: 'Canonical VRX-YYYY-XXXXXX Case Ledger record, SHA-256 digest, verdict score, IST/UTC timestamp',
    latencyBudget: '< 6 ms (Ed25519 sign)',
    zeroRetentionRule: 'Signs only the compact verdict attestation and digest; original unedited evidence files remain solely on the user device.',
    summary:
      'Issues a tamper-evident Ed25519 cryptographic signature verifiable on /verify/:ledgerId and exportable into Section 63 BSA / 1930 PDF dossiers.',
  },
];

function detectLowEndOrReducedMotion(): { fallback: boolean; reason: string } {
  if (typeof window === 'undefined') {
    return { fallback: true, reason: 'SSR Static Mode' };
  }
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    return { fallback: true, reason: 'Reduced Motion Preference' };
  }
  if (window.innerWidth < 640) {
    return { fallback: true, reason: 'Compact Mobile Viewport (< 640px)' };
  }
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.hardwareConcurrency === 'number' &&
    navigator.hardwareConcurrency > 0 &&
    navigator.hardwareConcurrency <= 4
  ) {
    return { fallback: true, reason: 'Low-Power CPU Guard (<= 4 cores)' };
  }
  return { fallback: false, reason: '' };
}

function createBrushedTitaniumTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#d4d0c7';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y++) {
      const shade = 198 + Math.floor(Math.sin(y * 0.65) * 14 + (y % 4) * 4);
      ctx.fillStyle = `rgb(${shade},${shade - 2},${shade - 6})`;
      ctx.fillRect(0, y, 256, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 122);
    grad.addColorStop(0, 'rgba(20, 20, 19, 0.24)');
    grad.addColorStop(0.55, 'rgba(20, 20, 19, 0.08)');
    grad.addColorStop(1, 'rgba(20, 20, 19, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNodeLabelTexture(code: string, label: string, selected: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 80);
    ctx.fillStyle = selected ? 'rgba(29, 95, 191, 0.14)' : 'rgba(255, 255, 255, 0.94)';
    ctx.strokeStyle = selected ? '#1D5FBF' : 'rgba(20, 20, 19, 0.22)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(8, 10, 240, 60, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = selected ? '#1D5FBF' : 'rgba(20, 20, 19, 0.55)';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`ENG ${code}`, 128, 34);

    ctx.fillStyle = '#141413';
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.fillText(label, 128, 58);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getPostureHex(posture: ShieldPosture): { base: number; emissive: number; css: string } {
  if (posture === 'Safe') {
    return { base: 0x0f6b45, emissive: 0x064e3b, css: '#0F6B45' };
  }
  if (posture === 'Suspicious') {
    return { base: 0xd97706, emissive: 0x8a5a00, css: '#B45309' };
  }
  return { base: 0xb3122f, emissive: 0x881337, css: '#B3122F' };
}

export const DefensePipeline3D: React.FC<DefensePipeline3DProps> = ({
  posture,
  activeStage,
  onSelectStage,
}) => {
  const { t, tVerdict } = useLanguage();
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [selectedEngineIdx, setSelectedEngineIdx] = useState<number>(1);
  const [explodeAmount, setExplodeAmount] = useState<number>(0.22);
  const [cameraPreset, setCameraPreset] = useState<'front' | 'orbit' | 'top'>('front');
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [webglFailed, setWebglFailed] = useState<boolean>(false);
  const [manualViewMode, setManualViewMode] = useState<'auto' | '3d' | '2d'>('auto');
  const [envFallback, setEnvFallback] = useState<{ fallback: boolean; reason: string }>(() =>
    detectLowEndOrReducedMotion()
  );

  // Sync selected engine when parent activeStage (1..4) is clicked externally
  useEffect(() => {
    if (activeStage >= 1 && activeStage <= 4) {
      const current = PIPELINE_ENGINES.find((e) => e.index === selectedEngineIdx);
      if (!current || current.stageGroup !== activeStage) {
        const firstInGroup = PIPELINE_ENGINES.find((e) => e.stageGroup === activeStage);
        if (firstInGroup) setSelectedEngineIdx(firstInGroup.index);
      }
    }
  }, [activeStage, selectedEngineIdx]);

  // Monitor viewport resize (<640px) and prefers-reduced-motion changes
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const updateEnv = () => setEnvFallback(detectLowEndOrReducedMotion());
    window.addEventListener('resize', updateEnv);
    mq?.addEventListener?.('change', updateEnv);
    return () => {
      window.removeEventListener('resize', updateEnv);
      mq?.removeEventListener?.('change', updateEnv);
    };
  }, []);

  const isCompactViewport = typeof window !== 'undefined' && window.innerWidth < 640;
  const use2DFallback =
    webglFailed ||
    isCompactViewport ||
    (manualViewMode === '2d' ? true : manualViewMode === '3d' ? false : envFallback.fallback);
  const fallbackReason = webglFailed
    ? 'WebGL Context Unavailable'
    : manualViewMode === '2d'
      ? '2D Telemetry Mode'
      : envFallback.reason;

  const selectedEngine = useMemo(
    () => PIPELINE_ENGINES.find((e) => e.index === selectedEngineIdx) || PIPELINE_ENGINES[0],
    [selectedEngineIdx]
  );

  const handleSelectEngine = (engineIndex: number) => {
    setSelectedEngineIdx(engineIndex);
    const spec = PIPELINE_ENGINES.find((e) => e.index === engineIndex);
    if (spec && onSelectStage) {
      onSelectStage(spec.stageGroup);
    }
  };

  // Refs for stable WebGL lifecycle
  const postureRef = useRef<ShieldPosture>(posture);
  const selectedEngineRef = useRef<number>(selectedEngineIdx);
  const activeStageRef = useRef<number>(activeStage);
  const explodeRef = useRef<number>(explodeAmount);
  const presetRef = useRef<'front' | 'orbit' | 'top'>(cameraPreset);
  const selectEngineCbRef = useRef(handleSelectEngine);
  const requestRenderFnRef = useRef<(() => void) | null>(null);
  const transitionCamRef = useRef<boolean>(false);

  selectEngineCbRef.current = handleSelectEngine;

  useEffect(() => {
    postureRef.current = posture;
    requestRenderFnRef.current?.();
  }, [posture]);

  useEffect(() => {
    selectedEngineRef.current = selectedEngineIdx;
    requestRenderFnRef.current?.();
  }, [selectedEngineIdx]);

  useEffect(() => {
    activeStageRef.current = activeStage;
    requestRenderFnRef.current?.();
  }, [activeStage]);

  useEffect(() => {
    explodeRef.current = explodeAmount;
    requestRenderFnRef.current?.();
  }, [explodeAmount]);

  useEffect(() => {
    presetRef.current = cameraPreset;
    transitionCamRef.current = true;
    requestRenderFnRef.current?.();
  }, [cameraPreset]);

  // Mount Three.js WebGL Stage ONLY when 2D fallback is NOT active
  useEffect(() => {
    if (use2DFallback) return;
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 520;
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const creamHex = 0xfaf9f6;
    scene.background = new THREE.Color(creamHex);
    scene.fog = new THREE.FogExp2(creamHex, 0.022);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 3.65, 7.6);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.2;
    controls.maxDistance = 13;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.target.set(0, 1.35, 0);

    // Balanced Examination Bench 3-point studio lighting for cream porcelain
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xe7e4dc, 1.0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.75);
    keyLight.position.set(4.8, 7.8, 5.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.left = -5;
    keyLight.shadow.camera.right = 5;
    keyLight.shadow.camera.top = 5;
    keyLight.shadow.camera.bottom = -5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x1d5fbf, 0.45);
    rimLight.position.set(-5.0, 3.8, -4.8);
    scene.add(rimLight);

    const brushedMap = createBrushedTitaniumTexture();
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    brushedMap.anisotropy = maxAniso;

    const disposables: Array<{ dispose: () => void }> = [brushedMap];

    // Grounded precision bench deck
    const deckGeo = new THREE.CylinderGeometry(8.2, 8.5, 0.18, 64);
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0xf2f0ea,
      roughness: 0.85,
      metalness: 0.06,
    });
    const deckMesh = new THREE.Mesh(deckGeo, deckMat);
    deckMesh.position.y = -0.09;
    deckMesh.receiveShadow = true;
    scene.add(deckMesh);
    disposables.push(deckGeo, deckMat);

    const calibrationRingGeo = new THREE.RingGeometry(2.65, 2.71, 72);
    calibrationRingGeo.rotateX(-Math.PI / 2);
    const calibrationRingMat = new THREE.MeshStandardMaterial({
      color: 0x1d5fbf,
      roughness: 0.35,
      metalness: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const calibrationRing = new THREE.Mesh(calibrationRingGeo, calibrationRingMat);
    calibrationRing.position.y = 0.02;
    scene.add(calibrationRing);
    disposables.push(calibrationRingGeo, calibrationRingMat);

    const shadowTex = createContactShadowTexture();
    const shadowGeo = new THREE.CircleGeometry(2.35, 48);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    });
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.015;
    scene.add(shadowPlane);
    disposables.push(shadowTex, shadowGeo, shadowMat);

    // Composite Assembly Group pivoted at bottom-center y=0
    const chamberGroup = new THREE.Group();
    scene.add(chamberGroup);

    // Brushed Silver / Stone PBR materials
    const titaniumMat = new THREE.MeshPhysicalMaterial({
      color: 0xc2beb3,
      roughness: 0.28,
      metalness: 0.68,
      anisotropy: 0.5,
      roughnessMap: brushedMap,
    });
    const slateMat = new THREE.MeshStandardMaterial({
      color: 0xdcd8ce,
      roughness: 0.62,
      metalness: 0.16,
    });
    disposables.push(titaniumMat, slateMat);

    // 1. Machined Pedestal Plinth (LatheGeometry)
    const plinthPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(1.42, 0),
      new THREE.Vector2(1.34, 0.14),
      new THREE.Vector2(1.06, 0.22),
      new THREE.Vector2(1.02, 0.34),
      new THREE.Vector2(0, 0.34),
    ];
    const plinthGeo = new THREE.LatheGeometry(plinthPts, 48);
    const plinthMesh = new THREE.Mesh(plinthGeo, slateMat);
    plinthMesh.castShadow = true;
    plinthMesh.receiveShadow = true;
    chamberGroup.add(plinthMesh);
    disposables.push(plinthGeo);

    const collarGeo = new THREE.TorusGeometry(1.04, 0.035, 16, 64);
    collarGeo.rotateX(Math.PI / 2);
    const collarMesh = new THREE.Mesh(collarGeo, titaniumMat);
    collarMesh.position.y = 0.34;
    chamberGroup.add(collarMesh);
    disposables.push(collarGeo);

    // Central Optical Core Assembly
    const coreGroup = new THREE.Group();
    coreGroup.position.set(0, 1.5, 0);
    chamberGroup.add(coreGroup);

    // Armored Octagonal Housing
    const backRingGeo = new THREE.CylinderGeometry(0.95, 1.02, 0.16, 8);
    backRingGeo.rotateX(Math.PI / 2);
    const backPlate = new THREE.Mesh(backRingGeo, slateMat);
    backPlate.castShadow = true;
    coreGroup.add(backPlate);
    disposables.push(backRingGeo);

    // Beveled Titanium Aperture Ring
    const apertureGeo = new THREE.TorusGeometry(0.76, 0.075, 16, 48);
    const apertureMesh = new THREE.Mesh(apertureGeo, titaniumMat);
    apertureMesh.castShadow = true;
    coreGroup.add(apertureMesh);
    disposables.push(apertureGeo);

    // Optical Glass Lens
    const lensGeo = new THREE.CylinderGeometry(0.68, 0.68, 0.08, 36);
    lensGeo.rotateX(Math.PI / 2);
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: 0x7db2ff,
      roughness: 0.1,
      metalness: 0.06,
      clearcoat: 1.0,
      transmission: isSoftwareGl ? 0 : 0.82,
      transparent: true,
      opacity: isSoftwareGl ? 0.36 : 1.0,
      ior: 1.52,
      thickness: 0.5,
      depthWrite: false,
    });
    const lensMesh = new THREE.Mesh(lensGeo, lensMat);
    lensMesh.renderOrder = 2;
    coreGroup.add(lensMesh);
    disposables.push(lensGeo, lensMat);

    // Central Posture Core Crystal
    const crystalGeo = new THREE.OctahedronGeometry(0.24, 0);
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x0f6b45,
      emissiveIntensity: 0.6,
      roughness: 0.2,
      metalness: 0.82,
    });
    const coreCrystal = new THREE.Mesh(crystalGeo, crystalMat);
    coreGroup.add(coreCrystal);
    disposables.push(crystalGeo, crystalMat);

    // Outer Gyroscopic Telemetry Bus Ring
    const busRingGeo = new THREE.TorusGeometry(2.38, 0.022, 12, 80);
    const busRingMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.36,
      metalness: 0.58,
    });
    const busRing = new THREE.Mesh(busRingGeo, busRingMat);
    busRing.rotation.x = Math.PI * 0.5;
    coreGroup.add(busRing);
    disposables.push(busRingGeo, busRingMat);

    // 8 Interactive Pipeline Engine Nodes arranged radially around the chamber
    const baseRadius = 2.38;
    const nodeBasePositions: [number, number, number][] = [];
    const nodeGroups: THREE.Group[] = [];
    const nodeCoreMats: THREE.MeshStandardMaterial[] = [];
    const nodeRingMats: THREE.MeshStandardMaterial[] = [];
    const nodeSprites: THREE.Sprite[] = [];
    const nodeLabelTextures: { normal: THREE.CanvasTexture; active: THREE.CanvasTexture }[] = [];
    const nodeClickTargets: THREE.Object3D[] = [];

    const podHousingGeo = new THREE.CylinderGeometry(0.24, 0.26, 0.14, 24);
    const podRimGeo = new THREE.TorusGeometry(0.25, 0.022, 12, 32);
    podRimGeo.rotateX(Math.PI / 2);
    const podCoreGeo = new THREE.SphereGeometry(0.11, 20, 20);
    disposables.push(podHousingGeo, podRimGeo, podCoreGeo);

    PIPELINE_ENGINES.forEach((engine, idx) => {
      const angle = (idx / PIPELINE_ENGINES.length) * Math.PI * 2 - Math.PI / 2 + Math.PI / 8;
      const x = Math.cos(angle) * baseRadius;
      const z = Math.sin(angle) * baseRadius;
      const y = idx % 2 === 0 ? 0.14 : -0.1;
      nodeBasePositions.push([x, y, z]);

      const g = new THREE.Group();
      g.position.set(x, y, z);

      const housingMat = new THREE.MeshStandardMaterial({
        color: 0xe6e3da,
        roughness: 0.54,
        metalness: 0.2,
      });
      const housing = new THREE.Mesh(podHousingGeo, housingMat);
      housing.castShadow = true;
      housing.layers.enable(1);
      housing.userData.engineIndex = engine.index;
      disposables.push(housingMat);

      const rimMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.28,
        metalness: 0.65,
      });
      const rim = new THREE.Mesh(podRimGeo, rimMat);
      rim.position.y = 0.06;
      rim.layers.enable(1);
      rim.userData.engineIndex = engine.index;
      disposables.push(rimMat);

      const coreMat = new THREE.MeshStandardMaterial({
        color: 0x1d5fbf,
        emissive: 0x1d5fbf,
        emissiveIntensity: 0.2,
        roughness: 0.2,
        metalness: 0.52,
      });
      const coreMesh = new THREE.Mesh(podCoreGeo, coreMat);
      coreMesh.position.y = 0.12;
      coreMesh.layers.enable(1);
      coreMesh.userData.engineIndex = engine.index;
      disposables.push(coreMat);

      // Radial Strut toward optical core
      const strutCurve = new THREE.LineCurve3(
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(-x * 0.56, -y * 0.56, -z * 0.56)
      );
      const strutGeo = new THREE.TubeGeometry(strutCurve, 4, 0.018, 8, false);
      const strut = new THREE.Mesh(strutGeo, titaniumMat);
      disposables.push(strutGeo);

      // Crisp JetBrains Mono label sprite above each engine pod
      const normalTex = createNodeLabelTexture(engine.code, engine.shortLabel, false);
      const activeTex = createNodeLabelTexture(engine.code, engine.shortLabel, true);
      normalTex.anisotropy = maxAniso;
      activeTex.anisotropy = maxAniso;
      disposables.push(normalTex, activeTex);

      const spriteMat = new THREE.SpriteMaterial({
        map: normalTex,
        transparent: true,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(spriteMat);
      sprite.position.set(0, 0.44, 0);
      sprite.scale.set(1.18, 0.37, 1);
      sprite.layers.enable(1);
      sprite.userData.engineIndex = engine.index;
      disposables.push(spriteMat);

      g.add(housing, rim, coreMesh, strut, sprite);
      coreGroup.add(g);

      nodeGroups.push(g);
      nodeCoreMats.push(coreMat);
      nodeRingMats.push(rimMat);
      nodeSprites.push(sprite);
      nodeLabelTextures.push({ normal: normalTex, active: activeTex });
      nodeClickTargets.push(housing, rim, coreMesh, sprite);
    });

    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    const targetCamPos = new THREE.Vector3();
    const targetLook = new THREE.Vector3(0, 1.4, 0);

    let currentExplode = explodeRef.current;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();

    function applyVisualState(dt: number): boolean {
      let needsAnotherFrame = false;

      // Posture styling
      const pc = getPostureHex(postureRef.current);
      crystalMat.color.setHex(pc.base);
      crystalMat.emissive.setHex(pc.emissive);
      calibrationRingMat.color.setHex(pc.base);

      // Smooth exploded-view damping
      const targetExplode = explodeRef.current;
      if (Math.abs(currentExplode - targetExplode) > 0.002) {
        currentExplode = THREE.MathUtils.damp(currentExplode, targetExplode, 7, dt);
        needsAnotherFrame = true;
      } else {
        currentExplode = targetExplode;
      }

      backPlate.position.z = -0.14 - currentExplode * 0.55;
      apertureMesh.position.z = 0.02;
      lensMesh.position.z = 0.14 + currentExplode * 0.48;
      coreCrystal.position.z = 0.24 + currentExplode * 0.85;

      const selIdx = selectedEngineRef.current;
      const stageFilter = activeStageRef.current;

      nodeGroups.forEach((g, idx) => {
        const engine = PIPELINE_ENGINES[idx];
        const [bx, by, bz] = nodeBasePositions[idx];
        const radialScale = 1 + currentExplode * 0.28;
        const isSelected = engine.index === selIdx;
        const inStage = stageFilter === 0 || engine.stageGroup === stageFilter;
        const liftY = isSelected ? 0.14 : 0;

        g.position.set(bx * radialScale, by * (1 + currentExplode * 0.65) + liftY, bz * radialScale);

        nodeCoreMats[idx].color.setHex(isSelected ? 0x1d5fbf : inStage ? 0x64748b : 0x94a3b8);
        nodeCoreMats[idx].emissive.setHex(0x1d5fbf);
        nodeCoreMats[idx].emissiveIntensity = isSelected ? 0.45 : inStage ? 0.14 : 0.04;

        nodeRingMats[idx].color.setHex(isSelected ? 0x1d5fbf : 0x94a3b8);

        const spriteMat = nodeSprites[idx].material as THREE.SpriteMaterial;
        const desiredTex = isSelected
          ? nodeLabelTextures[idx].active
          : nodeLabelTextures[idx].normal;
        if (spriteMat.map !== desiredTex) {
          spriteMat.map = desiredTex;
          spriteMat.needsUpdate = true;
        }
        spriteMat.opacity = isSelected ? 1 : inStage ? 0.88 : 0.42;
      });

      // Smooth camera preset transitions
      if (transitionCamRef.current) {
        if (presetRef.current === 'front') {
          targetCamPos.set(0, 3.65, 7.6);
          targetLook.set(0, 1.35, 0);
        } else if (presetRef.current === 'orbit') {
          targetCamPos.set(5.4, 3.4, 5.2);
          targetLook.set(0, 1.4, 0);
        } else {
          targetCamPos.set(0.01, 7.8, 2.2);
          targetLook.set(0, 1.35, 0);
        }
        const alpha = 1 - Math.exp(-6 * dt);
        camera.position.lerp(targetCamPos, alpha);
        controls.target.lerp(targetLook, alpha);
        if (camera.position.distanceTo(targetCamPos) < 0.03) {
          camera.position.copy(targetCamPos);
          controls.target.copy(targetLook);
          transitionCamRef.current = false;
        } else {
          needsAnotherFrame = true;
        }
      }

      return needsAnotherFrame;
    }

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        const stillAnimating = applyVisualState(dt);
        controls.update();
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty || stillAnimating) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    requestRenderFnRef.current = requestRender;
    controls.addEventListener('change', requestRender);
    controls.addEventListener('start', () => {
      transitionCamRef.current = false;
    });

    const handleCanvasClick = (event: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(nodeClickTargets, false);
      if (hits.length > 0) {
        const engineIdx = hits[0].object.userData.engineIndex as number | undefined;
        if (engineIdx) {
          selectEngineCbRef.current(engineIdx);
        }
      }
    };
    renderer.domElement.addEventListener('click', handleCanvasClick);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', handleResize);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    requestRender();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('click', handleCanvasClick);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      controls.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      requestRenderFnRef.current = null;
    };
  }, [use2DFallback]);

  const postureMeta = getPostureHex(posture);

  return (
    <div className="space-y-5">
      {/* Optical Inspection Chamber (WebGL on Desktop / Interactive SVG Gyroscopic Diagram on Mobile & Low-End) */}
      <div className="relative w-full rounded-[14px] overflow-hidden border border-[#141413]/15 bg-[#faf9f6] shadow-sm">
        {!use2DFallback ? (
          <div className="relative w-full h-[460px] md:h-[540px]">
            <div ref={mountRef} data-testid="three-shield-canvas" className="w-full h-full" />

            {/* Top-Left Minimal Spec Header */}
            <div className="pointer-events-none absolute top-3.5 left-3.5 right-3.5 flex flex-wrap items-start justify-between gap-2">
              <div className="pointer-events-auto rounded-lg border border-[#141413]/15 bg-white/95 px-3.5 py-2 text-[#141413] shadow-sm">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px]">
                  <span className="uppercase tracking-wider font-semibold text-[#1D5FBF]">
                    8-Engine Optical Chamber
                  </span>
                  <span className="text-[#141413]/35" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[#141413]/65">
                    {t('p3d.overviewPrefix')}{' '}
                    <strong className="text-[#141413]">{tVerdict(posture)}</strong>
                  </span>
                </div>
                <p className="text-xs text-[#141413]/65 mt-0.5">
                  Click any 3D engine pod or stage card below to inspect inputs, latency budget, and zero-retention rules.
                </p>
              </div>
            </div>

            {/* Unified Collapsible Bottom Control Dock */}
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-[min(860px,94%)] flex flex-col items-center">
              <button
                type="button"
                onClick={() => setDockCollapsed((v) => !v)}
                className="min-h-[44px] mb-1 rounded-t-lg border border-b-0 border-[#141413]/15 bg-white/95 px-3.5 py-2 font-mono text-[11px] font-medium text-[#141413]/75 hover:text-[#1D5FBF] transition-colors whitespace-nowrap shadow-sm"
              >
                {dockCollapsed ? t('p3d.showControls') : t('p3d.hideControls')}
              </button>

              {!dockCollapsed && (
                <div className="w-full rounded-xl border border-[#141413]/15 bg-white/95 px-3.5 py-2.5 text-[#141413] shadow-md flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {[0, 1, 2, 3, 4].map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => onSelectStage?.(st)}
                        className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          activeStage === st
                            ? 'bg-[#1D5FBF] text-white'
                            : 'bg-[#faf9f6] border border-[#141413]/15 text-[#141413]/80 hover:border-[#1D5FBF] hover:text-[#1D5FBF]'
                        }`}
                      >
                        {st === 0
                          ? t('p3d.allStages')
                          : `0${st}. ${['Detect', 'Certify', 'Contain', 'Escalate'][st - 1]}`}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-3 flex-wrap">
                    <label className="flex items-center gap-2 text-xs text-[#141413]/80 whitespace-nowrap">
                      <span>{t('p3d.explodedView')}</span>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={explodeAmount}
                        onChange={(e) => setExplodeAmount(Number(e.target.value))}
                        className="w-24 accent-[#1D5FBF]"
                      />
                    </label>

                    <div className="flex items-center gap-1 bg-[#f2f0ea] border border-[#141413]/15 p-1 rounded-lg">
                      {(['front', 'orbit', 'top'] as const).map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setCameraPreset(preset)}
                          className={`min-h-[44px] px-2.5 py-1.5 rounded-md text-xs font-semibold capitalize whitespace-nowrap transition-colors ${
                            cameraPreset === preset
                              ? 'bg-[#1D5FBF] text-white'
                              : 'text-[#141413]/70 hover:text-[#141413]'
                          }`}
                        >
                          {preset === 'front'
                            ? t('p3d.camFront')
                            : preset === 'orbit'
                              ? t('p3d.camOrbit')
                              : t('p3d.camTop')}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setManualViewMode('2d')}
                      className="min-h-[44px] px-3 py-1.5 rounded-lg border border-[#141413]/15 bg-[#faf9f6] font-mono text-[11px] font-medium text-[#141413]/80 hover:border-[#1D5FBF] hover:text-[#1D5FBF] transition-colors whitespace-nowrap"
                    >
                      2D Diagram
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Low-End Android / Mobile (<640px) / Reduced-Motion Interactive SVG Gyroscopic Fallback */
          <div
            data-testid="pipeline-2d-fallback"
            className="p-4 sm:p-5 space-y-4 bg-[#faf9f6]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#141413]/12 pb-3">
              <div className="min-w-0">
                <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#1D5FBF]">
                  2D Gyroscopic Telemetry Diagram
                </div>
                <div className="text-xs text-[#141413]/65 mt-0.5">
                  {t('p3d.overviewPrefix')}{' '}
                  <strong className="text-[#141413]">{tVerdict(posture)}</strong>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded border border-[#141413]/15 bg-white px-2.5 py-1 font-mono text-[10px] text-[#141413]/70">
                  {fallbackReason || '2D Lightweight Mode'}
                </span>
                {!webglFailed && !isCompactViewport && (
                  <button
                    type="button"
                    onClick={() => setManualViewMode('3d')}
                    className="min-h-[44px] rounded-lg border border-[#1D5FBF]/35 bg-[#1D5FBF]/8 px-3 py-1.5 font-mono text-[11px] font-semibold text-[#1D5FBF] hover:bg-[#1D5FBF]/15 transition-colors"
                  >
                    Open 3D WebGL
                  </button>
                )}
              </div>
            </div>

            {/* Interactive SVG Gyroscopic 8-Node Inspection Diagram */}
            <div className="flex justify-center">
              <svg
                viewBox="0 0 360 320"
                role="img"
                aria-label="Interactive 8-engine gyroscopic defense pipeline diagram"
                className="w-full max-w-[340px] h-auto select-none"
              >
                {/* Outer & Inner Silver Calibration Rings */}
                <circle
                  cx="180"
                  cy="160"
                  r="116"
                  fill="none"
                  stroke="rgba(20,20,19,0.22)"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                />
                <circle
                  cx="180"
                  cy="160"
                  r="76"
                  fill="none"
                  stroke="rgba(29,95,191,0.25)"
                  strokeWidth="1"
                />
                <circle
                  cx="180"
                  cy="160"
                  r="42"
                  fill="#ffffff"
                  stroke={postureMeta.css}
                  strokeWidth="2.5"
                />

                {/* Radial Bus Struts + Clickable 8 Nodes */}
                {PIPELINE_ENGINES.map((engine, idx) => {
                  const angle = (idx / PIPELINE_ENGINES.length) * Math.PI * 2 - Math.PI / 2;
                  const cx = 180 + Math.cos(angle) * 116;
                  const cy = 160 + Math.sin(angle) * 116;
                  const ix = 180 + Math.cos(angle) * 44;
                  const iy = 160 + Math.sin(angle) * 44;
                  const isSelected = engine.index === selectedEngine.index;
                  const inStage = activeStage === 0 || engine.stageGroup === activeStage;

                  return (
                    <g
                      key={engine.id}
                      onClick={() => handleSelectEngine(engine.index)}
                      className="cursor-pointer"
                    >
                      <line
                        x1={ix}
                        y1={iy}
                        x2={cx}
                        y2={cy}
                        stroke={isSelected ? '#1D5FBF' : 'rgba(20,20,19,0.2)'}
                        strokeWidth={isSelected ? '2.2' : '1'}
                      />
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isSelected ? '22' : '19'}
                        fill={isSelected ? '#1D5FBF' : '#ffffff'}
                        stroke={
                          isSelected
                            ? '#141413'
                            : inStage
                              ? 'rgba(29,95,191,0.6)'
                              : 'rgba(20,20,19,0.25)'
                        }
                        strokeWidth={isSelected ? '2' : '1.5'}
                      />
                      <text
                        x={cx}
                        y={cy + 4}
                        textAnchor="middle"
                        fill={isSelected ? '#ffffff' : '#141413'}
                        fontSize="11"
                        fontWeight="700"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {engine.code}
                      </text>
                    </g>
                  );
                })}

                {/* Central Optical Lens Readout */}
                <text
                  x="180"
                  y="156"
                  textAnchor="middle"
                  fill="#1D5FBF"
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  8 / 8
                </text>
                <text
                  x="180"
                  y="172"
                  textAnchor="middle"
                  fill="#141413"
                  fontSize="9"
                  fontWeight="600"
                  fontFamily="JetBrains Mono, monospace"
                >
                  ENGINES
                </text>
              </svg>
            </div>

            {/* Macro Stage Filter Pills (wrap cleanly at 360px, >=44px tap targets) */}
            <div className="flex flex-wrap gap-1.5">
              {[0, 1, 2, 3, 4].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => onSelectStage?.(st)}
                  className={`min-h-[44px] flex-1 min-w-[96px] px-2.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    activeStage === st
                      ? 'bg-[#1D5FBF] text-white'
                      : 'bg-white border border-[#141413]/15 text-[#141413]/80 hover:border-[#1D5FBF]'
                  }`}
                >
                  {st === 0
                    ? t('p3d.allStages')
                    : `0${st}. ${['Detect', 'Certify', 'Contain', 'Escalate'][st - 1]}`}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Interactive 8-Engine Selector Grid (Always Accessible on Desktop & 360px Mobile, >= 44px) */}
      <section aria-label="8-Engine Analytical Pipeline Stages" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#141413]/65">
            Select Engine Stage to Inspect (01–08)
          </h2>
          <span className="font-mono text-[11px] font-semibold text-[#1D5FBF] tabular-nums">
            Active: Engine {selectedEngine.code} / 08
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {PIPELINE_ENGINES.map((engine) => {
            const isSelected = engine.index === selectedEngine.index;
            const inStage = activeStage === 0 || engine.stageGroup === activeStage;
            return (
              <button
                key={engine.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => handleSelectEngine(engine.index)}
                className={`min-h-[56px] rounded-xl border p-3.5 text-left transition-colors flex flex-col justify-between gap-1.5 ${
                  isSelected
                    ? 'border-[#1D5FBF] bg-[#1D5FBF]/8 text-[#141413] shadow-sm'
                    : inStage
                      ? 'border-[#141413]/15 bg-white text-[#141413]/85 hover:border-[#1D5FBF]'
                      : 'border-[#141413]/10 bg-white/60 text-[#141413]/55 hover:border-[#141413]/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <span
                    className={`font-mono text-[11px] font-semibold tabular-nums ${
                      isSelected ? 'text-[#1D5FBF]' : 'text-[#141413]/60'
                    }`}
                  >
                    ENG {engine.code}
                  </span>
                  <span className="font-mono text-[10px] text-[#141413]/55 tabular-nums">
                    {engine.latencyBudget.split('(')[0].trim()}
                  </span>
                </div>
                <div className="text-xs font-semibold text-[#141413] leading-snug">
                  {engine.name}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Selected Engine Forensic Bench Detail Card */}
      <section
        aria-label="Selected Pipeline Engine Telemetry"
        className="rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#141413]/10 pb-3.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <span className="font-semibold text-[#1D5FBF] tabular-nums">
                ENGINE {selectedEngine.code} / 08
              </span>
              <span className="text-[#141413]/35" aria-hidden="true">
                ·
              </span>
              <span className="text-[#141413]/65 uppercase tracking-wider">
                {selectedEngine.stageGroupLabel}
              </span>
            </div>
            <h3 className="text-base sm:text-lg font-semibold text-[#141413] mt-1">
              {selectedEngine.name}
            </h3>
          </div>
          <span className="self-start sm:self-center inline-flex items-center gap-1.5 rounded-md border border-[#1D5FBF]/25 bg-[#1D5FBF]/8 px-3 py-1.5 font-mono text-xs font-semibold text-[#1D5FBF] tabular-nums whitespace-nowrap">
            <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{selectedEngine.latencyBudget}</span>
          </span>
        </div>

        <p className="text-xs sm:text-sm text-[#141413]/80 leading-relaxed">
          {selectedEngine.summary}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded-xl border border-[#141413]/12 bg-[#faf9f6] p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#141413]/60">
              <Database className="w-3.5 h-3.5 text-[#1D5FBF] shrink-0" aria-hidden="true" />
              <span>Engine Inputs</span>
            </div>
            <p className="text-xs text-[#141413] leading-relaxed">{selectedEngine.inputs}</p>
          </div>

          <div className="rounded-xl border border-[#141413]/12 bg-[#faf9f6] p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#141413]/60">
              <Cpu className="w-3.5 h-3.5 text-[#1D5FBF] shrink-0" aria-hidden="true" />
              <span>Latency Budget</span>
            </div>
            <p className="font-mono text-xs font-semibold text-[#1D5FBF] tabular-nums leading-relaxed">
              {selectedEngine.latencyBudget}
            </p>
            <p className="text-[11px] text-[#141413]/65">
              Stage Group: <span className="font-mono text-[#141413]">{selectedEngine.stageGroupLabel}</span>
            </p>
          </div>

          <div className="rounded-xl border border-[#141413]/12 bg-[#faf9f6] p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#141413]/60">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0F6B45] shrink-0" aria-hidden="true" />
              <span>Zero-Retention Rule</span>
            </div>
            <p className="text-xs text-[#141413] leading-relaxed">
              {selectedEngine.zeroRetentionRule}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};

export default DefensePipeline3D;
