import React, { useId } from 'react';

export type VeridexLogoVariant = 'mark' | 'full' | 'mono' | 'appIcon';

export interface VeridexLogoProps {
  size?: number;
  variant?: VeridexLogoVariant;
  className?: string;
}

const TILE_PATH = 'M96 96 H352 L416 160 V416 H96 Z';
const V_PATH = 'M144 150 H200 L256 276 L312 150 H368 L284 370 H228 Z';
const SEAM_PATH = 'M384 128 L330 188 L300 214 L256 276 L262 330 L236 384 L228 416';

/**
 * Original Veridex "Seam Tile" geometric brand mark.
 * Combines a chamfered alabaster marble tile, bold ink V, and inlaid molten-gold kintsugi seam.
 */
export const VeridexLogo: React.FC<VeridexLogoProps> = ({
  size = 32,
  variant = 'mark',
  className = '',
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const tileGradId = `vx-tile-grad-${uid}`;
  const goldGradId = `vx-gold-grad-${uid}`;

  const renderTilePaths = (isMono: boolean) => (
    <>
      {!isMono && (
        <defs>
          <linearGradient id={tileGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FAF9F6" />
            <stop offset="100%" stopColor="#E9E3D5" />
          </linearGradient>
          <linearGradient id={goldGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#9E7728" />
            <stop offset="50%" stopColor="#DFBE6F" />
            <stop offset="100%" stopColor="#8A6420" />
          </linearGradient>
        </defs>
      )}

      {/* Chamfered Marble Tile */}
      <path
        d={TILE_PATH}
        fill={isMono ? 'none' : `url(#${tileGradId})`}
        stroke={isMono ? 'currentColor' : '#141413'}
        strokeWidth="12"
        strokeLinejoin="miter"
      />

      {/* Bold Ink V */}
      <path
        d={V_PATH}
        fill={isMono ? 'currentColor' : '#141413'}
      />

      {/* Molten Gold Kintsugi Seam */}
      <path
        d={SEAM_PATH}
        fill="none"
        stroke={isMono ? 'currentColor' : `url(#${goldGradId})`}
        strokeWidth="8"
        strokeLinejoin="miter"
        strokeLinecap="butt"
        opacity={isMono ? 0.55 : 1}
      />

      {/* Subtle gleam highlight stroke along gold inlay */}
      {!isMono && (
        <path
          d={SEAM_PATH}
          fill="none"
          stroke="#FFF6DC"
          strokeWidth="2"
          strokeLinejoin="miter"
          strokeLinecap="butt"
          opacity="0.85"
        />
      )}
    </>
  );

  if (variant === 'appIcon') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 512 512"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`shrink-0 ${className}`}
        role="img"
        aria-label="Veridex"
      >
        <rect width="512" height="512" fill="#141413" />
        <g transform="translate(51.2, 51.2) scale(0.8)">
          {renderTilePaths(false)}
        </g>
      </svg>
    );
  }

  const markSvg = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${variant === 'full' ? '' : className}`}
      aria-hidden={variant === 'full' ? true : undefined}
      role={variant === 'full' ? undefined : 'img'}
      aria-label={variant === 'full' ? undefined : 'Veridex'}
    >
      {renderTilePaths(variant === 'mono')}
    </svg>
  );

  if (variant === 'full') {
    return (
      <span className={`inline-flex items-center gap-2 shrink-0 ${className}`}>
        {markSvg}
        <span
          className="font-semibold tracking-[0.06em] text-[#141413] leading-none select-none"
          style={{ fontSize: `${Math.max(13, Math.round(size * 0.56))}px` }}
        >
          VERIDEX
        </span>
      </span>
    );
  }

  return markSvg;
};
