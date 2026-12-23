import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Lock,
  PhoneCall,
  Scale,
  Trash2,
} from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import {
  RECOVERY_STEP_IDS,
  buildBankFraudEmail,
  buildShortPortalSummary,
  buildThirtySecondCallScript,
  computeElapsedSinceLoss,
  createEmptyRecoveryCase,
  deleteRecoveryCase,
  hasAnyRecoveryData,
  loadRecoveryCase,
  saveRecoveryCase,
  type RecoveryCaseForm,
  type RecoveryCaseState,
} from './recoveryCase';
import {
  RECOVERY_STEP_DEFINITIONS,
  getRecoveryLocalePack,
} from './recoveryContent';

interface RecoveryV2Props {
  onBackToScanner?: () => void;
}

type CopySlot = 'call' | 'email' | 'portal';

async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to execCommand below
  }
  try {
    if (typeof document === 'undefined') return false;
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', 'true');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export const RecoveryV2: React.FC<RecoveryV2Props> = ({ onBackToScanner }) => {
  const { language } = useLanguage();
  const pack = getRecoveryLocalePack(language);

  const [caseState, setCaseState] = useState<RecoveryCaseState>(() => loadRecoveryCase());
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [copiedSlot, setCopiedSlot] = useState<CopySlot | null>(null);
  const [activeScriptTab, setActiveScriptTab] = useState<CopySlot>('call');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletedBanner, setDeletedBanner] = useState(false);
  const [laterStepsOpen, setLaterStepsOpen] = useState(false);

  // Live elapsed timer tick (local clock only, zero network calls)
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  const persistNext = (updater: (prev: RecoveryCaseState) => RecoveryCaseState) => {
    setDeletedBanner(false);
    setCaseState((prev) => {
      const next: RecoveryCaseState = {
        ...updater(prev),
        updatedAt: new Date().toISOString(),
      };
      saveRecoveryCase(next);
      return next;
    });
  };

  const updateField = <K extends keyof RecoveryCaseForm>(key: K, value: string) => {
    persistNext((prev) => ({
      ...prev,
      form: {
        ...prev.form,
        [key]: value,
      },
    }));
  };

  const toggleStep = (stepId: number) => {
    persistNext((prev) => ({
      ...prev,
      steps: {
        ...prev.steps,
        [stepId]: prev.steps[stepId] === 'done' ? 'todo' : 'done',
      },
    }));
  };

  const handleConfirmDelete = () => {
    deleteRecoveryCase();
    setCaseState(createEmptyRecoveryCase());
    setConfirmDeleteOpen(false);
    setDeletedBanner(true);
  };

  const elapsed = useMemo(
    () => computeElapsedSinceLoss(caseState.form.lossDateTime, nowMs),
    [caseState.form.lossDateTime, nowMs]
  );

  const completedCount = useMemo(
    () => RECOVERY_STEP_IDS.filter((id) => caseState.steps[id] === 'done').length,
    [caseState.steps]
  );

  const callScriptText = useMemo(
    () => buildThirtySecondCallScript(caseState.form, language),
    [caseState.form, language]
  );
  const bankEmailText = useMemo(
    () => buildBankFraudEmail(caseState.form, language),
    [caseState.form, language]
  );
  const portalSummaryText = useMemo(
    () => buildShortPortalSummary(caseState.form, language),
    [caseState.form, language]
  );

  const handleCopy = async (slot: CopySlot, text: string) => {
    setActiveScriptTab(slot);
    await copyTextSafely(text);
    setCopiedSlot(slot);
    window.setTimeout(() => {
      setCopiedSlot((prev) => (prev === slot ? null : prev));
    }, 2200);
  };

  const activePreviewText =
    activeScriptTab === 'call'
      ? callScriptText
      : activeScriptTab === 'email'
        ? bankEmailText
        : portalSummaryText;

  const activePreviewHeading =
    activeScriptTab === 'call'
      ? pack.callScriptHeading
      : activeScriptTab === 'email'
        ? pack.bankEmailHeading
        : pack.portalSummaryHeading;

  const hasSavedData = hasAnyRecoveryData(caseState);

  const inputCls =
    'w-full min-h-[44px] rounded-[6px] border border-[rgba(16,24,40,0.18)] bg-white px-3 py-2 text-sm text-[#101828] placeholder:text-[#667085] focus:border-[#1D5FBF] focus:outline-none focus:ring-2 focus:ring-[#1D5FBF]/20 transition-colors';

  return (
    <div
      data-testid="recovery-playbook-view"
      className="mx-auto max-w-5xl space-y-6 pb-8"
    >
      {/* Top Navigation Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {onBackToScanner ? (
          <button
            type="button"
            onClick={onBackToScanner}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[8px] border border-[#141413]/15 bg-white px-3.5 py-2 text-xs font-semibold text-[#141413] hover:border-[#1D5FBF] hover:text-[#1D5FBF] transition-colors"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{pack.backToScanner}</span>
          </button>
        ) : (
          <span />
        )}

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#141413]/15 bg-white px-2.5 py-1.5 font-mono text-[11px] text-[#141413]/70">
            <Lock className="h-3.5 w-3.5 text-[#1D5FBF] shrink-0" aria-hidden="true" />
            <span>{pack.offlineLocalBadge}</span>
          </span>
          <span
            data-testid="recovery-not-legal-advice"
            className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#141413]/15 bg-white px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#141413]"
          >
            <Scale className="h-3.5 w-3.5 text-[#1D5FBF] shrink-0" aria-hidden="true" />
            <span>{pack.notLegalAdvice}</span>
          </span>
        </div>
      </div>

      {/* Calm Top Banner (Light Case-File Header Sheet — No Flashing Red) */}
      <section
        aria-labelledby="recovery-heading"
        className="vx-casefile-sheet p-5 sm:p-6 space-y-4"
      >
        <div className="space-y-1.5">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#475467]">
            {pack.pageBadge}
          </div>
          <h1
            id="recovery-heading"
            className="text-xl sm:text-2xl font-bold text-[#101828] leading-snug"
          >
            {pack.pageTitle}
          </h1>
        </div>

        <div
          data-testid="recovery-top-banner"
          role="note"
          className="rounded-[4px] border border-[rgba(16,24,40,0.2)] bg-white/85 px-4 py-3.5 text-sm font-medium text-[#101828] leading-relaxed"
        >
          {pack.topBanner}
        </div>

        {/* Elapsed Timer + Progress Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div
            data-testid="recovery-elapsed-timer"
            className="rounded-[4px] border border-[rgba(16,24,40,0.14)] bg-white/75 px-3.5 py-3 flex items-center gap-3"
          >
            <Clock className="h-4 w-4 text-[#1D5FBF] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#475467]">
                {pack.elapsedLabel}
              </div>
              <div className="font-mono text-sm font-bold text-[#101828] tabular-nums">
                {elapsed.valid
                  ? elapsed.isFuture
                    ? pack.elapsedFuture
                    : elapsed.compact
                  : pack.elapsedPrompt}
              </div>
            </div>
          </div>

          <div className="rounded-[4px] border border-[rgba(16,24,40,0.14)] bg-white/75 px-3.5 py-3 flex items-center justify-between gap-3">
            <div>
              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#475467]">
                {pack.progressLabel}
              </div>
              <div className="font-mono text-sm font-bold text-[#101828] tabular-nums">
                {completedCount} / {RECOVERY_STEP_IDS.length}
              </div>
            </div>
            <a
              href="tel:1930"
              data-testid="recovery-call-1930"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[4px] bg-[#1D5FBF] px-4 py-2 text-xs font-bold text-white hover:bg-[#174E9E] transition-colors shrink-0"
            >
              <PhoneCall className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{pack.call1930Label}</span>
            </a>
          </div>
        </div>
      </section>

      {deletedBanner && (
        <div
          role="status"
          data-testid="recovery-deleted-notice"
          className="rounded-[8px] border border-[#0F6B45]/30 bg-[#0F6B45]/8 px-4 py-3 text-xs font-medium text-[#0F6B45]"
        >
          {pack.deletedNotice}
        </div>
      )}

      {/* Optional Local Case Form */}
      <section
        aria-labelledby="recovery-form-heading"
        className="vx-casefile-sheet p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[rgba(16,24,40,0.12)] pb-3.5">
          <div className="space-y-1 min-w-0">
            <h2
              id="recovery-form-heading"
              className="text-base sm:text-lg font-bold text-[#101828]"
            >
              {pack.caseFormTitle}
            </h2>
            <p className="text-xs text-[#475467]">{pack.caseFormSubtitle}</p>
          </div>

          <button
            type="button"
            data-testid="recovery-delete-btn"
            onClick={() => setConfirmDeleteOpen(true)}
            disabled={!hasSavedData && !confirmDeleteOpen}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[4px] border border-[rgba(16,24,40,0.22)] bg-white px-3.5 py-2 text-xs font-semibold text-[#101828] hover:border-[#B3122F] hover:text-[#B3122F] disabled:opacity-45 transition-colors shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{pack.deleteCaseButton}</span>
          </button>
        </div>

        {/* In-page Delete Confirmation (No window.confirm()) */}
        {confirmDeleteOpen && (
          <div
            role="region"
            aria-label="Confirm case deletion"
            data-testid="recovery-delete-confirm"
            className="rounded-[4px] border border-[rgba(179,18,47,0.35)] bg-[rgba(179,18,47,0.06)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <p className="text-xs sm:text-sm font-medium text-[#101828]">
              {pack.deleteCaseConfirmText}
            </p>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="recovery-delete-confirm-yes"
                onClick={handleConfirmDelete}
                className="inline-flex min-h-[44px] items-center justify-center rounded-[4px] bg-[#B3122F] px-4 py-2 text-xs font-bold text-white hover:bg-[#961028] transition-colors"
              >
                {pack.deleteCaseConfirmYes}
              </button>
              <button
                type="button"
                data-testid="recovery-delete-cancel"
                onClick={() => setConfirmDeleteOpen(false)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-[4px] border border-[rgba(16,24,40,0.22)] bg-white px-4 py-2 text-xs font-semibold text-[#101828] hover:bg-slate-50 transition-colors"
              >
                {pack.deleteCaseCancel}
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5 block">
            <span className="block text-xs font-semibold text-[#344054]">
              {pack.formFields.amount}
            </span>
            <input
              type="text"
              inputMode="decimal"
              data-testid="recovery-input-amount"
              value={caseState.form.amount}
              onChange={(e) => updateField('amount', e.target.value)}
              placeholder={pack.formFields.amountPlaceholder}
              className={inputCls}
            />
          </label>

          <label className="space-y-1.5 block">
            <span className="block text-xs font-semibold text-[#344054]">
              {pack.formFields.lossDateTime}
            </span>
            <input
              type="datetime-local"
              data-testid="recovery-input-datetime"
              value={caseState.form.lossDateTime}
              onChange={(e) => updateField('lossDateTime', e.target.value)}
              className={inputCls}
            />
          </label>

          <label className="space-y-1.5 block">
            <span className="block text-xs font-semibold text-[#344054]">
              {pack.formFields.utrOrTxId}
            </span>
            <input
              type="text"
              data-testid="recovery-input-utr"
              value={caseState.form.utrOrTxId}
              onChange={(e) => updateField('utrOrTxId', e.target.value)}
              placeholder={pack.formFields.utrPlaceholder}
              className={`${inputCls} font-mono`}
            />
          </label>

          <label className="space-y-1.5 block">
            <span className="block text-xs font-semibold text-[#344054]">
              {pack.formFields.receiverUpiOrAccount}
            </span>
            <input
              type="text"
              data-testid="recovery-input-receiver"
              value={caseState.form.receiverUpiOrAccount}
              onChange={(e) => updateField('receiverUpiOrAccount', e.target.value)}
              placeholder={pack.formFields.receiverPlaceholder}
              className={`${inputCls} font-mono`}
            />
          </label>

          <label className="space-y-1.5 block">
            <span className="block text-xs font-semibold text-[#344054]">
              {pack.formFields.howContacted}
            </span>
            <input
              type="text"
              data-testid="recovery-input-contact"
              value={caseState.form.howContacted}
              onChange={(e) => updateField('howContacted', e.target.value)}
              placeholder={pack.formFields.howContactedPlaceholder}
              className={inputCls}
            />
          </label>

          <label className="space-y-1.5 block">
            <span className="block text-xs font-semibold text-[#344054]">
              {pack.formFields.linksOrNumbers}
            </span>
            <input
              type="text"
              data-testid="recovery-input-links"
              value={caseState.form.linksOrNumbers}
              onChange={(e) => updateField('linksOrNumbers', e.target.value)}
              placeholder={pack.formFields.linksPlaceholder}
              className={`${inputCls} font-mono`}
            />
          </label>

          <label className="space-y-1.5 block">
            <span className="block text-xs font-semibold text-[#344054]">
              {pack.formFields.bankName}
            </span>
            <input
              type="text"
              data-testid="recovery-input-bank"
              value={caseState.form.bankName}
              onChange={(e) => updateField('bankName', e.target.value)}
              placeholder={pack.formFields.bankNamePlaceholder}
              className={inputCls}
            />
          </label>

          <label className="space-y-1.5 block">
            <span className="block text-xs font-semibold text-[#344054]">
              {pack.formFields.bankHelpline}
            </span>
            <input
              type="text"
              inputMode="tel"
              data-testid="recovery-input-helpline"
              value={caseState.form.bankHelpline}
              onChange={(e) => updateField('bankHelpline', e.target.value)}
              placeholder={pack.formFields.bankHelplinePlaceholder}
              className={`${inputCls} font-mono`}
            />
            <span className="block text-[11px] text-[#475467]">
              {pack.formFields.bankHelplineHint}
            </span>
          </label>

          <label className="space-y-1.5 block">
            <span className="block text-xs font-semibold text-[#344054]">
              {pack.formFields.ncrpAckNumber}
            </span>
            <input
              type="text"
              data-testid="recovery-input-ncrp"
              value={caseState.form.ncrpAckNumber}
              onChange={(e) => updateField('ncrpAckNumber', e.target.value)}
              placeholder={pack.formFields.ncrpPlaceholder}
              className={`${inputCls} font-mono`}
            />
          </label>

          <label className="space-y-1.5 block">
            <span className="block text-xs font-semibold text-[#344054]">
              {pack.formFields.otherComplaintNumbers}
            </span>
            <input
              type="text"
              data-testid="recovery-input-other"
              value={caseState.form.otherComplaintNumbers}
              onChange={(e) => updateField('otherComplaintNumbers', e.target.value)}
              placeholder={pack.formFields.otherPlaceholder}
              className={`${inputCls} font-mono`}
            />
          </label>
        </div>
      </section>

      {/* Ready-to-Copy Scripts & Summaries */}
      <section
        aria-labelledby="recovery-scripts-heading"
        className="vx-casefile-sheet p-5 sm:p-6 space-y-4"
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#1D5FBF] shrink-0" aria-hidden="true" />
            <h2
              id="recovery-scripts-heading"
              className="text-base sm:text-lg font-bold text-[#101828]"
            >
              {pack.scriptsSectionTitle}
            </h2>
          </div>
          <p className="text-xs text-[#475467]">{pack.scriptsSectionSubtitle}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            data-testid="recovery-copy-call"
            onClick={() => handleCopy('call', callScriptText)}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[4px] border px-3.5 py-2.5 text-xs font-semibold transition-colors ${
              activeScriptTab === 'call'
                ? 'border-[#1D5FBF] bg-[#1D5FBF] text-white'
                : 'border-[rgba(16,24,40,0.2)] bg-white text-[#101828] hover:border-[#1D5FBF]'
            }`}
          >
            {copiedSlot === 'call' ? (
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{copiedSlot === 'call' ? pack.copiedLabel : pack.copyCallScript}</span>
          </button>

          <button
            type="button"
            data-testid="recovery-copy-email"
            onClick={() => handleCopy('email', bankEmailText)}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[4px] border px-3.5 py-2.5 text-xs font-semibold transition-colors ${
              activeScriptTab === 'email'
                ? 'border-[#1D5FBF] bg-[#1D5FBF] text-white'
                : 'border-[rgba(16,24,40,0.2)] bg-white text-[#101828] hover:border-[#1D5FBF]'
            }`}
          >
            {copiedSlot === 'email' ? (
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{copiedSlot === 'email' ? pack.copiedLabel : pack.copyBankEmail}</span>
          </button>

          <button
            type="button"
            data-testid="recovery-copy-portal"
            onClick={() => handleCopy('portal', portalSummaryText)}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[4px] border px-3.5 py-2.5 text-xs font-semibold transition-colors ${
              activeScriptTab === 'portal'
                ? 'border-[#1D5FBF] bg-[#1D5FBF] text-white'
                : 'border-[rgba(16,24,40,0.2)] bg-white text-[#101828] hover:border-[#1D5FBF]'
            }`}
          >
            {copiedSlot === 'portal' ? (
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{copiedSlot === 'portal' ? pack.copiedLabel : pack.copyPortalSummary}</span>
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#475467]">
            {activePreviewHeading}
          </div>
          <pre
            data-testid="recovery-script-preview"
            className="whitespace-pre-wrap break-words rounded-[4px] border border-[rgba(16,24,40,0.16)] bg-white p-3.5 font-mono text-xs leading-relaxed text-[#101828] overflow-x-auto"
          >
            {activePreviewText}
          </pre>
        </div>
      </section>

      {/* 10 Step Cards (Focus Mode: Steps 1-3 expanded, Steps 4-10 collapsed accordion) */}
      <section aria-labelledby="recovery-checklist-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="recovery-checklist-heading"
            className="text-lg font-bold text-[#141413]"
          >
            {pack.checklistSectionTitle}
          </h2>
          <span className="font-mono text-xs text-[#141413]/65 tabular-nums">
            {pack.progressLabel}: {completedCount} / {RECOVERY_STEP_IDS.length}
          </span>
        </div>

        {(() => {
          const immediateSteps = RECOVERY_STEP_DEFINITIONS.filter((d) => d.id <= 3);
          const laterSteps = RECOVERY_STEP_DEFINITIONS.filter((d) => d.id >= 4);
          const laterDoneCount = laterSteps.filter((d) => caseState.steps[d.id] === 'done').length;

          const renderStepCard = (def: (typeof RECOVERY_STEP_DEFINITIONS)[number]) => {
            const copy = pack.steps[def.id];
            const isDone = caseState.steps[def.id] === 'done';
            return (
              <li
                key={def.id}
                data-testid={`recovery-step-${def.id}`}
                data-step-status={isDone ? 'done' : 'todo'}
                className={`vx-casefile-sheet p-4 sm:p-5 transition-colors ${
                  isDone ? 'opacity-90' : ''
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] border border-[rgba(16,24,40,0.18)] bg-white font-mono text-xs font-bold text-[#101828] tabular-nums">
                        {def.id}
                      </span>
                      <div className="min-w-0 space-y-1">
                        <h3
                          className={`text-sm sm:text-base font-bold leading-snug ${
                            isDone ? 'line-through text-[#475467]' : 'text-[#101828]'
                          }`}
                        >
                          {copy.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-[#344054] leading-relaxed">
                          {copy.note}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pl-8 pt-1 text-xs">
                      <a
                        href={def.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid={`recovery-step-source-${def.id}`}
                        className="inline-flex min-h-[36px] items-center gap-1 font-medium text-[#1D5FBF] hover:underline break-all"
                      >
                        <span>
                          {pack.sourceLabelPrefix}: {def.sourceLabel}
                        </span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </a>
                      <span
                        data-testid={`recovery-step-verified-${def.id}`}
                        className="font-mono text-[11px] text-[#475467] tabular-nums"
                      >
                        {pack.verifiedLabelPrefix}: {def.lastVerified}
                      </span>
                      {def.directTelHref && (
                        <a
                          href={def.directTelHref}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[4px] bg-[#1D5FBF] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#174E9E] transition-colors"
                        >
                          <PhoneCall className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{pack.call1930Label}</span>
                        </a>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid={`recovery-step-toggle-${def.id}`}
                    aria-pressed={isDone}
                    onClick={() => toggleStep(def.id)}
                    className={`inline-flex min-h-[44px] min-w-[104px] items-center justify-center gap-1.5 rounded-[4px] border px-3.5 py-2 text-xs font-semibold transition-colors shrink-0 ${
                      isDone
                        ? 'border-[#0F6B45] bg-[#0F6B45] text-white hover:bg-[#0B5536]'
                        : 'border-[rgba(16,24,40,0.22)] bg-white text-[#101828] hover:border-[#1D5FBF] hover:text-[#1D5FBF]'
                    }`}
                  >
                    {isDone ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <Circle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>{isDone ? pack.doneLabel : pack.todoLabel}</span>
                  </button>
                </div>
              </li>
            );
          };

          return (
            <div className="space-y-3">
              {/* Immediate First-Call Steps (1-3 Expanded by Default) */}
              <ol className="space-y-3">{immediateSteps.map(renderStepCard)}</ol>

              {/* Collapsed Accordion for Later Steps (4-10) */}
              <div className="rounded-[8px] border border-[#141413]/15 bg-white overflow-hidden">
                <button
                  type="button"
                  data-testid="recovery-later-steps-toggle"
                  aria-expanded={laterStepsOpen}
                  aria-controls="recovery-later-steps-panel"
                  onClick={() => setLaterStepsOpen((prev) => !prev)}
                  className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-3 text-left text-sm font-semibold text-[#141413] hover:bg-[#faf9f6] transition-colors"
                >
                  <span className="min-w-0">Later steps (after your call) — 7 steps</span>
                  <span className="inline-flex items-center gap-2 shrink-0">
                    <span className="font-mono text-[11px] text-[#141413]/65 tabular-nums">
                      {laterDoneCount} / {laterSteps.length}
                    </span>
                    {laterStepsOpen ? (
                      <ChevronUp className="h-4 w-4 text-[#1D5FBF]" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-[#1D5FBF]" aria-hidden="true" />
                    )}
                  </span>
                </button>

                {laterStepsOpen && (
                  <div
                    id="recovery-later-steps-panel"
                    data-testid="recovery-later-steps-panel"
                    className="border-t border-[#141413]/12 p-3 sm:p-4 bg-[#faf9f6]"
                  >
                    <ol className="space-y-3">{laterSteps.map(renderStepCard)}</ol>
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </section>

      {/* Calm Footer Notice: Not Legal Advice */}
      <div className="rounded-[8px] border border-[#141413]/15 bg-white px-4 py-3 text-xs text-[#141413]/65 flex flex-wrap items-center justify-between gap-2">
        <span>{pack.legalReviewNote}</span>
        <span className="font-mono text-[11px] font-semibold text-[#141413]">
          {pack.notLegalAdvice}
        </span>
      </div>
    </div>
  );
};
