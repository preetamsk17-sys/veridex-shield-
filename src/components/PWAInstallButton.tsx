import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { getInstallInstructions } from '../utils/pwa';
import { useLanguage } from '../contexts/LanguageContext';

interface PWAInstallButtonProps {
  variant?: 'header' | 'card';
  alwaysShowLabel?: boolean;
  onOpenAndroidCenter?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'card',
  alwaysShowLabel = false,
  onOpenAndroidCenter,
}) => {
  const { t } = useLanguage();
  const { isInstallable, isInstalled, platform, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (!showGuide) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowGuide(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showGuide]);

  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'unavailable') {
        setShowGuide(true);
      }
      return;
    }

    if (variant === 'card' && onOpenAndroidCenter) {
      onOpenAndroidCenter();
      return;
    }

    setShowGuide(true);
  };

  const guide = getInstallInstructions(platform);

  const buttonClass =
    variant === 'header'
      ? isInstallable
        ? 'inline-flex items-center gap-1.5 rounded-lg border border-[#1D5FBF]/40 bg-[#1D5FBF]/8 px-2.5 py-1.5 text-xs font-semibold text-[#1D5FBF] hover:bg-[#1D5FBF]/15 transition-colors whitespace-nowrap shrink-0'
        : 'inline-flex items-center gap-1.5 rounded-lg border border-[#141413]/15 bg-white px-2.5 py-1.5 text-xs font-medium text-[#141413] hover:border-[#1D5FBF]/45 hover:bg-[#f2f0ea] transition-colors whitespace-nowrap shrink-0'
      : isInstallable
      ? 'inline-flex items-center gap-2 rounded-lg bg-[#141413] px-3.5 py-2 text-xs font-bold text-[#faf9f6] hover:bg-[#2a2a28] transition-colors whitespace-nowrap shrink-0'
      : 'inline-flex items-center gap-1.5 rounded-lg border border-[#141413]/15 bg-white px-3 py-2 text-xs font-medium text-[#141413] hover:border-[#1D5FBF]/45 transition-colors whitespace-nowrap shrink-0';

  const modalContent =
    showGuide && typeof document !== 'undefined'
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-guide-title"
            onClick={() => setShowGuide(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/45 backdrop-blur-sm p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl border border-[#141413]/15 bg-[#faf9f6] p-6 shadow-2xl text-[#141413]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#1D5FBF]/30 bg-white">
                    <Smartphone className="h-4 w-4 text-[#1D5FBF]" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 id="pwa-install-guide-title" className="text-base font-bold text-[#141413]">
                      {guide.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#141413]/65">{guide.subtitle}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Close install instructions"
                  className="rounded-lg p-1.5 text-[#141413]/60 hover:bg-[#f2f0ea] hover:text-[#141413] transition-colors"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <ol className="mt-4 space-y-2.5 text-sm text-[#141413]">
                {guide.steps.map((step, index) => (
                  <li
                    key={step}
                    className="flex items-start gap-2.5 rounded-xl border border-[#141413]/12 bg-white px-3 py-2.5"
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#1D5FBF]/12 text-xs font-bold text-[#1D5FBF] tabular-nums">
                      {index + 1}
                    </span>
                    <span className="text-xs leading-relaxed text-[#141413]">{step}</span>
                  </li>
                ))}
              </ol>

              <p className="mt-3 text-xs leading-relaxed text-[#141413]/65">{guide.note}</p>

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 w-full rounded-xl bg-[#141413] py-2.5 text-sm font-bold text-[#faf9f6] hover:bg-[#2a2a28] transition-colors"
              >
                {t('pwa.gotIt')}
              </button>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        type="button"
        onClick={handleInstallClick}
        aria-label={t('header.installApp')}
        title={t('header.installTip')}
        className={buttonClass}
      >
        {variant === 'header' || isInstallable ? (
          <Download
            className={`w-3.5 h-3.5 shrink-0 ${
              variant === 'header' ? 'text-[#1D5FBF]' : ''
            }`}
            aria-hidden="true"
          />
        ) : (
          <Smartphone className="w-3.5 h-3.5 text-[#1D5FBF] shrink-0" aria-hidden="true" />
        )}
        {variant === 'header' && !alwaysShowLabel ? (
          <span className="hidden min-[430px]:inline">{t('header.installApp')}</span>
        ) : (
          <span>{t('header.installApp')}</span>
        )}
      </button>

      {modalContent}
    </>
  );
};
