import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';

interface MagneticButtonProps {
  children: React.ReactNode;
  className?: string;
  strength?: number;
  tiltStrength?: number;
  disabled?: boolean;
}

/**
 * Physics-based magnetic + subtle 3D tilt wrapper powered by GSAP.
 * Automatically disables pointer magnetism on touch devices and prefers-reduced-motion.
 */
export const MagneticButton: React.FC<MagneticButtonProps> = ({
  children,
  className = '',
  strength = 0.26,
  tiltStrength = 7,
  disabled = false,
}) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const enabledRef = useRef(false);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof window === 'undefined') return;

    const canAnimate = () => {
      if (disabled) return false;
      const finePointer =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(hover: hover) and (pointer: fine)').matches;
      const reducedMotion =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      return finePointer && !reducedMotion;
    };

    enabledRef.current = canAnimate();

    if (!enabledRef.current) {
      gsap.set(el, { x: 0, y: 0, rotateX: 0, rotateY: 0 });
      return;
    }

    const handlePointerMove = (e: PointerEvent) => {
      if (!enabledRef.current) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const relX = e.clientX - (rect.left + rect.width / 2);
      const relY = e.clientY - (rect.top + rect.height / 2);
      const maxShiftX = Math.min(12, rect.width * 0.14);
      const maxShiftY = Math.min(8, rect.height * 0.2);

      const moveX = Math.max(-maxShiftX, Math.min(maxShiftX, relX * strength));
      const moveY = Math.max(-maxShiftY, Math.min(maxShiftY, relY * strength));
      const rotX = (-relY / (rect.height / 2)) * tiltStrength;
      const rotY = (relX / (rect.width / 2)) * tiltStrength;

      gsap.to(el, {
        x: moveX,
        y: moveY,
        rotateX: Math.max(-tiltStrength, Math.min(tiltStrength, rotX)),
        rotateY: Math.max(-tiltStrength, Math.min(tiltStrength, rotY)),
        transformPerspective: 720,
        duration: 0.26,
        ease: 'power3.out',
        overwrite: 'auto',
      });
    };

    const handlePointerLeave = () => {
      gsap.to(el, {
        x: 0,
        y: 0,
        rotateX: 0,
        rotateY: 0,
        duration: 0.75,
        ease: 'elastic.out(1, 0.3)',
        overwrite: 'auto',
      });
    };

    el.addEventListener('pointermove', handlePointerMove);
    el.addEventListener('pointerleave', handlePointerLeave);

    return () => {
      el.removeEventListener('pointermove', handlePointerMove);
      el.removeEventListener('pointerleave', handlePointerLeave);
      gsap.killTweensOf(el);
      gsap.set(el, { x: 0, y: 0, rotateX: 0, rotateY: 0 });
    };
  }, [disabled, strength, tiltStrength]);

  return (
    <div
      ref={wrapRef}
      data-testid="magnetic-button-wrap"
      style={{ willChange: 'transform', transformStyle: 'preserve-3d' }}
      className={`inline-flex max-w-full ${className}`}
    >
      {children}
    </div>
  );
};
