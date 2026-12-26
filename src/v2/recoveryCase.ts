import type { SupportedLanguage } from '../data/veridexData';
import { safeStorageGet, safeStorageRemove, safeStorageSet } from '../utils/safeStorage';

export const RECOVERY_CASE_STORAGE_KEY = 'veridex_recovery_case_v2';

export type RecoveryStepStatus = 'todo' | 'done';

export interface RecoveryCaseForm {
  amount: string;
  lossDateTime: string;
  utrOrTxId: string;
  receiverUpiOrAccount: string;
  howContacted: string;
  linksOrNumbers: string;
  bankName: string;
  bankHelpline: string;
  ncrpAckNumber: string;
  otherComplaintNumbers: string;
}

export interface RecoveryCaseState {
  version: 2;
  form: RecoveryCaseForm;
  steps: Record<number, RecoveryStepStatus>;
  updatedAt: string | null;
}

export const RECOVERY_STEP_IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

export function createEmptyRecoveryForm(): RecoveryCaseForm {
  return {
    amount: '',
    lossDateTime: '',
    utrOrTxId: '',
    receiverUpiOrAccount: '',
    howContacted: '',
    linksOrNumbers: '',
    bankName: '',
    bankHelpline: '',
    ncrpAckNumber: '',
    otherComplaintNumbers: '',
  };
}

export function createEmptyRecoveryCase(): RecoveryCaseState {
  const steps: Record<number, RecoveryStepStatus> = {};
  for (const id of RECOVERY_STEP_IDS) {
    steps[id] = 'todo';
  }
  return {
    version: 2,
    form: createEmptyRecoveryForm(),
    steps,
    updatedAt: null,
  };
}

function sanitizeStringField(value: unknown, maxLen = 400): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').slice(0, maxLen);
}

export function normalizeRecoveryCase(raw: unknown): RecoveryCaseState {
  const empty = createEmptyRecoveryCase();
  if (!raw || typeof raw !== 'object') return empty;
  const obj = raw as Record<string, unknown>;
  const rawForm =
    obj.form && typeof obj.form === 'object' ? (obj.form as Record<string, unknown>) : {};
  const rawSteps =
    obj.steps && typeof obj.steps === 'object' ? (obj.steps as Record<string, unknown>) : {};

  const form: RecoveryCaseForm = {
    amount: sanitizeStringField(rawForm.amount, 64),
    lossDateTime: sanitizeStringField(rawForm.lossDateTime, 64),
    utrOrTxId: sanitizeStringField(rawForm.utrOrTxId, 140),
    receiverUpiOrAccount: sanitizeStringField(rawForm.receiverUpiOrAccount, 180),
    howContacted: sanitizeStringField(rawForm.howContacted, 180),
    linksOrNumbers: sanitizeStringField(rawForm.linksOrNumbers, 360),
    bankName: sanitizeStringField(rawForm.bankName, 140),
    bankHelpline: sanitizeStringField(rawForm.bankHelpline, 80),
    ncrpAckNumber: sanitizeStringField(rawForm.ncrpAckNumber, 140),
    otherComplaintNumbers: sanitizeStringField(rawForm.otherComplaintNumbers, 240),
  };

  const steps: Record<number, RecoveryStepStatus> = {};
  for (const id of RECOVERY_STEP_IDS) {
    const val = rawSteps[String(id)] ?? rawSteps[id as unknown as string];
    steps[id] = val === 'done' ? 'done' : 'todo';
  }

  return {
    version: 2,
    form,
    steps,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : null,
  };
}

export function loadRecoveryCase(storage?: Pick<Storage, 'getItem'> | null): RecoveryCaseState {
  try {
    const raw =
      storage !== undefined
        ? storage?.getItem(RECOVERY_CASE_STORAGE_KEY) ?? null
        : safeStorageGet(RECOVERY_CASE_STORAGE_KEY);
    if (!raw) return createEmptyRecoveryCase();
    const parsed: unknown = JSON.parse(raw);
    return normalizeRecoveryCase(parsed);
  } catch {
    return createEmptyRecoveryCase();
  }
}

export function saveRecoveryCase(
  state: RecoveryCaseState,
  storage?: Pick<Storage, 'setItem'> | null
): boolean {
  try {
    const payload: RecoveryCaseState = {
      ...normalizeRecoveryCase(state),
      updatedAt: state.updatedAt ?? new Date().toISOString(),
    };
    const serialized = JSON.stringify(payload);
    if (storage !== undefined) {
      if (!storage) return false;
      storage.setItem(RECOVERY_CASE_STORAGE_KEY, serialized);
      return true;
    }
    return safeStorageSet(RECOVERY_CASE_STORAGE_KEY, serialized);
  } catch {
    return false;
  }
}

export function deleteRecoveryCase(storage?: Pick<Storage, 'removeItem'> | null): boolean {
  try {
    if (storage !== undefined) {
      if (!storage) return false;
      storage.removeItem(RECOVERY_CASE_STORAGE_KEY);
      return true;
    }
    return safeStorageRemove(RECOVERY_CASE_STORAGE_KEY);
  } catch {
    return false;
  }
}

export function hasAnyRecoveryData(state: RecoveryCaseState): boolean {
  const anyField = Object.values(state.form).some((v) => v.trim().length > 0);
  const anyStepDone = Object.values(state.steps).some((s) => s === 'done');
  return anyField || anyStepDone;
}

export interface ElapsedTimeResult {
  valid: boolean;
  isFuture: boolean;
  totalMinutes: number;
  days: number;
  hours: number;
  minutes: number;
  compact: string;
}

export function computeElapsedSinceLoss(
  lossDateTime: string,
  nowMs: number = Date.now()
): ElapsedTimeResult {
  const trimmed = lossDateTime.trim();
  if (!trimmed) {
    return {
      valid: false,
      isFuture: false,
      totalMinutes: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      compact: '',
    };
  }
  const parsedMs = Date.parse(trimmed);
  if (Number.isNaN(parsedMs)) {
    return {
      valid: false,
      isFuture: false,
      totalMinutes: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      compact: '',
    };
  }
  const diffMs = nowMs - parsedMs;
  if (diffMs < 0) {
    return {
      valid: true,
      isFuture: true,
      totalMinutes: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      compact: '0m',
    };
  }
  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  let compact = `${minutes}m`;
  if (days > 0) {
    compact = `${days}d ${hours}h ${minutes}m`;
  } else if (hours > 0) {
    compact = `${hours}h ${minutes}m`;
  }

  return {
    valid: true,
    isFuture: false,
    totalMinutes,
    days,
    hours,
    minutes,
    compact,
  };
}

export const BLANK_PLACEHOLDER = '[fill in]';

function fieldOrBlank(value: string): string {
  const cleaned = value.trim();
  return cleaned.length > 0 ? cleaned : BLANK_PLACEHOLDER;
}

function formatReadableLossTime(lossDateTime: string): string {
  const cleaned = lossDateTime.trim();
  if (!cleaned) return BLANK_PLACEHOLDER;
  return cleaned.replace('T', ' ');
}

export function buildThirtySecondCallScript(
  form: RecoveryCaseForm,
  _language: SupportedLanguage = 'en'
): string {
  const bank = fieldOrBlank(form.bankName);
  const amount = fieldOrBlank(form.amount);
  const when = formatReadableLossTime(form.lossDateTime);
  const utr = fieldOrBlank(form.utrOrTxId);
  const receiver = fieldOrBlank(form.receiverUpiOrAccount);
  const ncrp = fieldOrBlank(form.ncrpAckNumber);

  return [
    `Hello, I am reporting an unauthorised / fraudulent transaction on my ${bank} account.`,
    `Amount: INR ${amount}. Date and time: ${when}.`,
    `UTR / Transaction ID: ${utr}.`,
    `Receiver UPI / Account: ${receiver}.`,
    `Please log a fraud dispute immediately, request a hold/lien on the recipient funds, and give me the complaint reference number.`,
    `NCRP acknowledgement number (if already filed): ${ncrp}.`,
  ].join('\n');
}

export function buildBankFraudEmail(
  form: RecoveryCaseForm,
  _language: SupportedLanguage = 'en'
): string {
  const bank = fieldOrBlank(form.bankName);
  const amount = fieldOrBlank(form.amount);
  const when = formatReadableLossTime(form.lossDateTime);
  const utr = fieldOrBlank(form.utrOrTxId);
  const receiver = fieldOrBlank(form.receiverUpiOrAccount);
  const contact = fieldOrBlank(form.howContacted);
  const links = fieldOrBlank(form.linksOrNumbers);
  const helpline = fieldOrBlank(form.bankHelpline);
  const ncrp = fieldOrBlank(form.ncrpAckNumber);
  const otherRefs = fieldOrBlank(form.otherComplaintNumbers);

  return [
    `Subject: Urgent Fraud Dispute & Fund Hold Request — UTR ${utr} — INR ${amount}`,
    '',
    `Dear ${bank} Fraud & Grievance Team,`,
    '',
    `I am writing to report a fraudulent transaction from my account and request immediate logging, fund-hold coordination, and a written complaint reference number.`,
    '',
    `- Amount: INR ${amount}`,
    `- Date and time: ${when}`,
    `- UTR / Transaction ID: ${utr}`,
    `- Receiver UPI / Account: ${receiver}`,
    `- How contacted: ${contact}`,
    `- Suspicious links / numbers: ${links}`,
    `- Bank helpline contacted: ${helpline}`,
    `- NCRP (1930 / cybercrime.gov.in) acknowledgement number: ${ncrp}`,
    `- Other complaint / dispute numbers: ${otherRefs}`,
    '',
    `Please acknowledge receipt and share the complaint reference number and next steps.`,
    '',
    `Regards,`,
    `Name: ${BLANK_PLACEHOLDER}`,
    `Registered mobile number: ${BLANK_PLACEHOLDER}`,
    `Account / Card last 4 digits: ${BLANK_PLACEHOLDER}`,
  ].join('\n');
}

export function buildShortPortalSummary(
  form: RecoveryCaseForm,
  _language: SupportedLanguage = 'en'
): string {
  const amount = fieldOrBlank(form.amount);
  const when = formatReadableLossTime(form.lossDateTime);
  const utr = fieldOrBlank(form.utrOrTxId);
  const receiver = fieldOrBlank(form.receiverUpiOrAccount);
  const contact = fieldOrBlank(form.howContacted);
  const links = fieldOrBlank(form.linksOrNumbers);
  const bank = fieldOrBlank(form.bankName);
  const ncrp = fieldOrBlank(form.ncrpAckNumber);
  const otherRefs = fieldOrBlank(form.otherComplaintNumbers);

  return [
    `Fraud incident summary:`,
    `On ${when}, INR ${amount} was transferred via ${bank} (UTR/Tx ID: ${utr}) to ${receiver}.`,
    `Contact method: ${contact}. Suspicious links/numbers: ${links}.`,
    `NCRP acknowledgement: ${ncrp}. Other complaint references: ${otherRefs}.`,
    `Original screenshots and transaction records are preserved for verification.`,
  ].join('\n');
}
