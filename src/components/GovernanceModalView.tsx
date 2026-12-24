import React, { useEffect } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { getGovernanceTopicContent, type GovernanceTopicId } from '../data/governanceContent';
import { useLanguage } from '../contexts/LanguageContext';
import { VeridexLogo } from './VeridexLogo';

interface GovernanceModalViewProps {
  topic: GovernanceTopicId | null;
  onClose: () => void;
}

export const GovernanceModalView: React.FC<GovernanceModalViewProps> = ({ topic, onClose }) => {
  const { language } = useLanguage();

  useEffect(() => {
    if (!topic) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [topic, onClose]);

  if (!topic) return null;

  const content = getGovernanceTopicContent(topic, language);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={content.title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/45 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-[#141413]/15 bg-[#faf9f6] shadow-2xl overflow-hidden my-auto text-[#141413]">
        <div className="flex items-start justify-between gap-4 border-b border-[#141413]/12 bg-white px-5 sm:px-6 py-4">
          <div className="space-y-1 min-w-0">
            <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold tracking-wider text-[#1D5FBF]">
              <VeridexLogo variant="mono" size={14} className="text-[#1D5FBF]" />
              <span>{content.badge}</span>
            </div>
            <h2 className="text-lg font-extrabold text-[#141413]">{content.title}</h2>
            <p className="text-xs text-[#141413]/65 leading-relaxed">{content.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close documentation modal"
            className="rounded-lg border border-[#141413]/15 bg-[#faf9f6] p-2 text-[#141413]/70 hover:text-[#141413] shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto p-5 sm:p-6 space-y-5">
          {content.sections.map((sec, idx) => (
            <section key={idx} className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#141413]">
                {sec.heading}
              </h3>
              <ul className="space-y-2">
                {sec.bullets.map((b, bIdx) => (
                  <li
                    key={bIdx}
                    className="flex items-start gap-2.5 rounded-xl border border-[#141413]/12 bg-white px-3.5 py-2.5 text-xs text-[#141413]/85 leading-relaxed"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#1D5FBF] mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-[#141413]/12 bg-white px-5 sm:px-6 py-3 text-[11px] text-[#141413]/65">
          <span>Veridex Shield v0.2 · Built by Preetam Babaleshwar</span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#141413] px-3.5 py-1.5 text-xs font-bold text-[#faf9f6] hover:bg-[#2a2a28]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
