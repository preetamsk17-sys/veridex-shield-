const MEMORY_STORAGE_CAP = 200;
const memoryFallback = new Map<string, string>();

function setMemoryFallback(key: string, value: string): void {
  if (!memoryFallback.has(key) && memoryFallback.size >= MEMORY_STORAGE_CAP) {
    const oldest = memoryFallback.keys().next().value;
    if (oldest !== undefined) memoryFallback.delete(oldest);
  }
  memoryFallback.set(key, value);
}

export function safeStorageGet(
  key: string,
  storage?: Pick<Storage, 'getItem'> | null
): string | null {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (store) {
      return store.getItem(key);
    }
  } catch {
    // Fall back to bounded in-memory map when storage is blocked/unavailable
  }
  return memoryFallback.get(key) ?? null;
}

export function safeStorageSet(
  key: string,
  value: string,
  storage?: Pick<Storage, 'setItem'> | null
): boolean {
  setMemoryFallback(key, value);
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (store) {
      store.setItem(key, value);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function safeStorageRemove(
  key: string,
  storage?: Pick<Storage, 'removeItem'> | null
): boolean {
  memoryFallback.delete(key);
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (store) {
      store.removeItem(key);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
