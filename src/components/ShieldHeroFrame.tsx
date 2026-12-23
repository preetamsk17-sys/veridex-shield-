import React, { useEffect, useId, useState } from 'react';
import type { ThreatVerdict } from '../utils/scamEngine';
import type { ThreatEngineStatusItem } from './AnalyzerWorkbench';
import {
  ENGINE_SEGMENT_ORDER,
  isEngineSegmentActive,
  resolveVerdictSealColor,
  type ShieldScanPhase,
} from './shieldState';

export {
  ENGINE_SEGMENT_ORDER,
  isEngineSegmentActive,
  resolveVerdictSealColor,
  type ShieldScanPhase,
};

export interface ShieldVisualStateProps {
  isAnalyzing: boolean;
  scanPhase: ShieldScanPhase;
  scanStage: 1 | 2 | 3 | 4;
  threatEngines?: ThreatEngineStatusItem[];
  activeVerdict?: ThreatVerdict | null;
  activeRiskScore?: number | null;
  activeUrgency?: 'LOW' | 'MODERATE' | 'MEDIUM' | 'HIGH' | 'CRITICAL' | null;
  activeLedgerId?: string | null;
}

function buildSvgSegmentPath(index: number, insetDelta: number): string {
  const cx = 110;
  const cy = 110;
  const centerAngle = -Math.PI / 2 + index * (Math.PI / 4);
  const halfAngle = Math.PI / 8 - 0.055;
  const a1 = centerAngle - halfAngle;
  const a2 = centerAngle + halfAngle;

  const rIn = 34 + insetDelta;
  const rCorner = 75 + insetDelta;
  const rMid = 84 + insetDelta;

  const x1In = cx + Math.cos(a1) * rIn;
  const y1In = cy + Math.sin(a1) * rIn;
  const x2In = cx + Math.cos(a2) * rIn;
  const y2In = cy + Math.sin(a2) * rIn;

  const x1Out = cx + Math.cos(a1) * rCorner;
  const y1Out = cy + Math.sin(a1) * rCorner;
  const xMidOut = cx + Math.cos(centerAngle) * rMid;
  const yMidOut = cy + Math.sin(centerAngle) * rMid;
  const x2Out = cx + Math.cos(a2) * rCorner;
  const y2Out = cy + Math.sin(a2) * rCorner;

  return [
    `M ${x1In.toFixed(1)} ${y1In.toFixed(1)}`,
    `L ${x1Out.toFixed(1)} ${y1Out.toFixed(1)}`,
    `L ${xMidOut.toFixed(1)} ${yMidOut.toFixed(1)}`,
    `L ${x2Out.toFixed(1)} ${y2Out.toFixed(1)}`,
    `L ${x2In.toFixed(1)} ${y2In.toFixed(1)}`,
    `A ${rIn.toFixed(1)} ${rIn.toFixed(1)} 0 0 0 ${x1In.toFixed(1)} ${y1In.toFixed(1)}`,
    'Z',
  ].join(' ');
}

export const BrushedTitaniumShieldSvg: React.FC<
  ShieldVisualStateProps & { className?: string }
> = ({
  isAnalyzing,
  scanPhase,
  scanStage,
  threatEngines,
  activeVerdict,
  activeRiskScore,
  activeUrgency,
  className = 'h-56 w-56',
}) => {
  const uid = useId().replace(/:/g, '');
  const segGradId = `vxTitaniumSeg-${uid}`;
  const rimGradId = `vxTitaniumRim-${uid}`;
  const glassGradId = `vxOpticalGlass-${uid}`;

  const lensAccent = resolveVerdictSealColor(
    scanPhase,
    isAnalyzing,
    activeVerdict,
    activeRiskScore,
    activeUrgency
  );
  const sealed = !isAnalyzing && scanPhase === 'complete';
  const radialShift = sealed ? -2.2 : 0;

  return (
    <svg
      viewBox="0 0 220 220"
      className={className}
      role="img"
      aria-label="Brushed titanium 8-segment Veridex Shield"
      data-shield-mode="svg"
      data-verdict-color={lensAccent}
    >
      <defs>
        <linearGradient id={segGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#E6E3DA" stopOpacity="0.96" />
          <stop offset="50%" stopColor="#CFCAC0" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#ACA699" stopOpacity="0.96" />
        </linearGradient>
        <linearGradient id={rimGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#949087" stopOpacity="0.8" />
          <stop offset="100%" stopColor="#57544D" stopOpacity="0.85" />
        </linearGradient>
        <radialGradient id={glassGradId} cx="42%" cy="38%" r="60%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
          <stop offset="65%" stopColor="#F2F0EA" stopOpacity="0.98" />
          <stop offset="100%" stopColor="#E1DDD2" stopOpacity="1" />
        </radialGradient>
      </defs>

      {/* Outer calibration instrument ring */}
      <circle
        cx="110"
        cy="110"
        r="97"
        fill="none"
        stroke="rgba(20,20,19,0.16)"
        strokeWidth="1"
        strokeDasharray="3 5"
      />
      <circle
        cx="110"
        cy="110"
        r="90"
        fill="none"
        stroke="rgba(20,20,19,0.12)"
        strokeWidth="1"
      />

      {/* 8 Radial Brushed-Titanium Segments mapped to 8 Engine IDs */}
      {ENGINE_SEGMENT_ORDER.map((engineId, idx) => {
        const active = isEngineSegmentActive(
          idx,
          isAnalyzing,
          scanPhase,
          scanStage,
          threatEngines
        );
        const angle = -Math.PI / 2 + idx * (Math.PI / 4);
        const pipX = 110 + Math.cos(angle) * (41 + radialShift);
        const pipY = 110 + Math.sin(angle) * (41 + radialShift);

        return (
          <g
            key={engineId}
            data-engine-segment={engineId}
            data-segment-active={active ? 'true' : 'false'}
          >
            <path
              d={buildSvgSegmentPath(idx, radialShift)}
              fill={`url(#${segGradId})`}
              stroke={active ? lensAccent : `url(#${rimGradId})`}
              strokeOpacity={active ? 0.8 : 0.65}
              strokeWidth={active ? '1.6' : '1.1'}
              strokeLinejoin="round"
            />
            <circle
              cx={pipX.toFixed(1)}
              cy={pipY.toFixed(1)}
              r="2.1"
              fill={active ? lensAccent : '#8A877F'}
            />
          </g>
        );
      })}

      {/* Central Optical Glass Lens Assembly */}
      <circle
        cx="110"
        cy="110"
        r="27"
        fill={`url(#${glassGradId})`}
        stroke={lensAccent}
        strokeWidth="2.2"
        strokeOpacity="0.9"
      />
      <circle
        cx="110"
        cy="110"
        r="18"
        fill="none"
        stroke={lensAccent}
        strokeOpacity="0.45"
        strokeWidth="1"
      />
      <circle cx="110" cy="110" r="5" fill={lensAccent} />
    </svg>
  );
};

export function useDesktopWebglEligibility(): boolean {
  const [eligible, setEligible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const mqDesktop = window.matchMedia('(min-width: 1200px)');
    const mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)');

    let webglOk = false;
    try {
      const probeCanvas = document.createElement('canvas');
      const gl =
        probeCanvas.getContext('webgl2') ||
        probeCanvas.getContext('webgl') ||
        probeCanvas.getContext('experimental-webgl');
      webglOk = Boolean(gl);
      if (gl && 'getExtension' in gl) {
        (gl as WebGLRenderingContext).getExtension('WEBGL_lose_context')?.loseContext();
      }
    } catch {
      webglOk = false;
    }

    const evaluate = () => {
      setEligible(mqDesktop.matches && !mqReduced.matches && webglOk);
    };
    evaluate();

    mqDesktop.addEventListener('change', evaluate);
    mqReduced.addEventListener('change', evaluate);
    return () => {
      mqDesktop.removeEventListener('change', evaluate);
      mqReduced.removeEventListener('change', evaluate);
    };
  }, []);

  return eligible;
}

interface ShieldHeroFrameProps extends ShieldVisualStateProps {
  children?: React.ReactNode;
}

export const ShieldHeroFrame: React.FC<ShieldHeroFrameProps> = ({
  isAnalyzing,
  scanPhase,
  scanStage,
  threatEngines,
  activeVerdict,
  activeRiskScore,
  activeUrgency,
  activeLedgerId,
  children,
}) => {
  const liveConfiguredCount = threatEngines?.filter((e) => e.configured).length ?? 0;
  const totalCount = threatEngines?.length || 8;

  const statusText = isAnalyzing
    ? `Stage ${scanStage}/4 · Illuminating engine segments`
    : scanPhase === 'complete' && activeVerdict && typeof activeRiskScore === 'number'
      ? `${activeLedgerId ?? 'Case'} · Verdict Seal (${activeRiskScore}/100)`
      : `${liveConfiguredCount}/${totalCount} Live · ${totalCount}/8 Ready`;

  return (
    <aside
      aria-label="Veridex Shield Inspection Frame"
      className="hidden min-[1200px]:flex flex-col justify-between vx-bench-panel rounded-2xl p-6 relative overflow-hidden min-h-[380px]"
    >
      {/* Subtle hairline calibration grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(20,20,19,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(20,20,19,0.04) 1px, transparent 1px)',
          backgroundSize: '32px 32px',
        }}
      />

      <div className="relative z-10 flex items-center justify-between text-[11px] font-mono text-[#141413]/60 tabular-nums">
        <span>SHIELD OPTICAL MOUNT</span>
        <span>8 SEGMENTS</span>
      </div>

      {/* Reserved exact-dimension mount for ExaminationShield (CLS < 0.1) */}
      <div
        id="vx-shield-mount"
        data-analyzing={isAnalyzing ? 'true' : 'false'}
        data-phase={scanPhase}
        data-stage={scanStage}
        className="relative z-10 mx-auto my-2 flex h-56 w-56 items-center justify-center rounded-xl border border-[#141413]/12 bg-[#faf9f6] overflow-hidden shrink-0"
      >
        {children}
      </div>

      <div className="relative z-10 border-t border-[#141413]/10 pt-3 text-center">
        <p className="font-mono text-[11px] text-[#141413]/65 tabular-nums truncate">
          {statusText}
        </p>
      </div>
    </aside>
  );
};
