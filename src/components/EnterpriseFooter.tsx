import React from 'react';
import { Shield } from 'lucide-react';
import type { GovernanceTopicId } from '../data/governanceContent';
import { useLanguage } from '../contexts/LanguageContext';

export type FooterNavTab = 'analyzer' | 'social' | 'matrix' | 'pipeline3d' | 'history' | 'privacy';

interface EnterpriseFooterProps {
  enginesOnline: boolean;
  onNavigateTab: (tab: FooterNavTab) => void;
  onOpenSampleAudit: () => void;
  onOpenGovernanceModal: (topic: GovernanceTopicId) => void;
}

export const EnterpriseFooter: React.FC<EnterpriseFooterProps> = ({
  enginesOnline,
  onNavigateTab,
  onOpenSampleAudit,
  onOpenGovernanceModal,
}) => {
  const { t } = useLanguage();

  const linkCls =
    'text-left text-xs text-[#141413]/65 hover:text-[#1D5FBF] transition-colors cursor-pointer';

  return (
    <footer className="no-print border-t border-[#141413]/12 bg-[#faf9f6] text-[#141413]/80">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-8 pb-24 sm:pb-10 sm:pr-44 space-y-8">
        {/* Top Command Status Strip */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-[#141413]/12">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#1D5FBF]/10 border border-[#1D5FBF]/25 flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4 text-[#1D5FBF]" aria-hidden="true" />
            </div>
            <span className="font-mono text-xs sm:text-sm font-bold tracking-wider text-[#141413]">
              {t('footer.brandBanner')}
            </span>
            <span className="rounded-md border border-[#1D5FBF]/25 bg-[#1D5FBF]/8 px-2 py-0.5 font-mono text-[10px] font-bold text-[#1D5FBF]">
              v0.2
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <span
              className={`rounded-md border px-2.5 py-1 font-semibold ${
                enginesOnline
                  ? 'border-[#0F6B45]/30 bg-[#0F6B45]/8 text-[#0F6B45]'
                  : 'border-[#1D5FBF]/30 bg-[#1D5FBF]/8 text-[#1D5FBF]'
              }`}
            >
              {enginesOnline ? t('footer.engineOnline') : t('footer.engineStandby')}
            </span>
            <span className="rounded-md border border-[#141413]/12 bg-white px-2.5 py-1 text-[#141413]/75">
              {t('footer.ephemeralPipeline')}
            </span>
          </div>
        </div>

        {/* 3-Column Enterprise Directory */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
          {/* Column 1: Platform */}
          <div className="space-y-3">
            <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#141413]">
              {t('footer.colPlatform')}
            </h3>
            <ul className="space-y-2">
              <li>
                <button type="button" onClick={() => onNavigateTab('analyzer')} className={linkCls}>
                  {t('footer.linkScanner')}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigateTab('social')} className={linkCls}>
                  {t('footer.linkSocial')}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigateTab('matrix')} className={linkCls}>
                  {t('footer.linkMatrix')}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigateTab('pipeline3d')} className={linkCls}>
                  {t('footer.linkPipeline')}
                </button>
              </li>
              <li>
                <button type="button" onClick={onOpenSampleAudit} className={linkCls}>
                  {t('footer.linkSampleAudit')}
                </button>
              </li>
            </ul>
          </div>

          {/* Column 2: Methodology */}
          <div className="space-y-3">
            <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#141413]">
              {t('footer.colMethodology')}
            </h3>
            <ul className="space-y-2">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenGovernanceModal('methodology')}
                  className={linkCls}
                >
                  {t('footer.linkMethodology')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenGovernanceModal('limitations')}
                  className={linkCls}
                >
                  {t('footer.linkLimitations')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenGovernanceModal('zeroRetention')}
                  className={linkCls}
                >
                  {t('footer.linkZeroRetention')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenGovernanceModal('about')}
                  className={linkCls}
                >
                  {t('footer.linkAbout')}
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: Knowledge & Legal */}
          <div className="space-y-3">
            <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#141413]">
              {t('footer.colKnowledge')}
            </h3>
            <ul className="space-y-2">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenGovernanceModal('fieldGuide')}
                  className={linkCls}
                >
                  {t('footer.linkFieldGuide')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenGovernanceModal('helpline1930')}
                  className={linkCls}
                >
                  {t('footer.linkHelpline1930')}
                </button>
              </li>
              <li>
                <a
                  href="/privacy"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigateTab('privacy');
                  }}
                  className={linkCls}
                >
                  {t('footer.privacyPolicy')}
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenGovernanceModal('terms')}
                  className={linkCls}
                >
                  {t('footer.linkTerms')}
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Helplines & Creator Attribution */}
        <div className="border-t border-[#141413]/12 pt-5 space-y-2 text-xs text-[#141413]/65">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div>
              {t('footer.helpline')} <strong className="text-[#141413]">1930</strong> ·{' '}
              {t('footer.teleManas')} <strong className="text-[#141413]">14416</strong>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{t('footer.keepOriginals')}</span>
              <span className="text-[#141413]/30" aria-hidden="true">·</span>
              <span className="font-semibold text-[#141413]">{t('footer.builtBy')}</span>
            </div>
          </div>

          <p className="text-[11px] text-[#141413]/65 leading-relaxed">
            <span className="font-semibold text-[#141413]">{t('footer.aboutTitle')}</span>{' '}
            {t('footer.aboutBody')}
          </p>
        </div>
      </div>
    </footer>
  );
};
