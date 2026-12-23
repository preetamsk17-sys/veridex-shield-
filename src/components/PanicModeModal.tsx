import React, { useEffect, useState } from 'react';
import { ExternalLink, PhoneCall, ShieldAlert, Volume2, VolumeX, X } from 'lucide-react';
import {
  LANGUAGE_LABELS,
  PANIC_MODE_SCRIPTS,
  type SupportedLanguage,
} from '../data/veridexData';
import { useLanguage } from '../contexts/LanguageContext';

interface PanicModeModalProps {
  open: boolean;
  onClose: () => void;
  language: SupportedLanguage;
  onChangeLanguage: (lang: SupportedLanguage) => void;
}

export const PanicModeModal: React.FC<PanicModeModalProps> = ({
  open,
  onClose,
  language,
  onChangeLanguage,
}) => {
  const { t } = useLanguage();
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    if (!open && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
    }
  }, [open]);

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
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-[#141413]/45 backdrop-blur-md p-3 sm:p-4 overflow-y-auto"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-[#B3122F]/35 bg-[#faf9f6] p-5 sm:p-7 space-y-5 my-2 sm:my-6 max-h-[94vh] overflow-y-auto shadow-2xl text-[#141413]">
        <div className="flex items-start justify-between gap-3 border-b border-[#141413]/12 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#B3122F]">
              <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t('panic.badge')}</span>
            </div>
            <h2 id="panic-mode-heading" className="text-lg sm:text-2xl font-bold text-[#141413]">
              {script.headline}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Panic Mode"
            className="rounded-lg border border-[#141413]/15 bg-white p-2 text-[#141413]/70 hover:bg-[#f2f0ea] hover:text-[#141413] shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#141413]/12 bg-white p-3">
          <label className="flex items-center gap-2 text-xs font-medium text-[#141413]/75">
            <span>{t('panic.languageLabel')}</span>
            <select
              value={language}
              onChange={(e) => {
                if ('speechSynthesis' in window) window.speechSynthesis.cancel();
                setSpeaking(false);
                onChangeLanguage(e.target.value as SupportedLanguage);
              }}
              className="rounded-lg hud-input px-2.5 py-1.5 text-xs"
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
            className="inline-flex items-center gap-2 rounded-lg bg-[#141413] px-3.5 py-2 text-xs font-bold text-[#faf9f6] hover:bg-[#2a2a28] whitespace-nowrap"
          >
            {speaking ? (
              <VolumeX className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Volume2 className="w-4 h-4" aria-hidden="true" />
            )}
            {speaking ? t('panic.stopVoice') : t('panic.readCalmly')}
          </button>
        </div>

        <div className="rounded-xl border border-amber-700/30 bg-amber-50 p-4 text-sm text-[#7A4B00] font-medium">
          {script.calmNote}
        </div>

        <ol className="space-y-2.5">
          {script.checklist.map((step, idx) => (
            <li
              key={idx}
              className="flex items-start gap-3 rounded-xl border border-[#141413]/12 bg-white p-3.5 text-sm text-[#141413]"
            >
              <span className="font-mono text-xs font-bold text-[#1D5FBF] pt-0.5 tabular-nums">
                0{idx + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#141413]/12">
          <a
            href="tel:1930"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#B3122F] px-4 py-3 text-sm font-bold text-white hover:bg-[#961028]"
          >
            <PhoneCall className="w-4 h-4" aria-hidden="true" />
            {t('panic.call1930')}
          </a>
          <a
            href="https://cybercrime.gov.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#141413]/15 bg-white px-4 py-3 text-sm font-bold text-[#141413] hover:border-[#1D5FBF] hover:text-[#1D5FBF]"
          >
            <span>{t('panic.openPortal')}</span>
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
          </a>
          <a
            href="https://sancharsaathi.gov.in/sfc/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#141413]/12 bg-white px-4 py-2.5 text-xs font-medium text-[#141413] hover:border-[#1D5FBF]/50"
          >
            <span>{t('panic.reportChakshu')}</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
          <a
            href="tel:14416"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#141413]/12 bg-white px-4 py-2.5 text-xs font-medium text-[#141413] hover:border-[#1D5FBF]/50"
          >
            <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('panic.teleManas')}</span>
          </a>
        </div>
      </div>
    </div>
  );
};
