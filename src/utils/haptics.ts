/**
 * Triggers a subtle native haptic pulse on supporting mobile browsers (e.g. Android Chrome).
 * Safe no-op on iOS Safari, desktop browsers, or restricted contexts.
 */
export function triggerHaptic(durationMs = 12): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return;
  }
  try {
    navigator.vibrate(durationMs);
  } catch {
    // Ignore vibration errors in blocked or unsupported contexts
  }
}
