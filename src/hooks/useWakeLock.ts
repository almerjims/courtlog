import { useEffect, useState } from 'react';

/**
 * Keeps the screen awake via the Screen Wake Lock API while `active` is true,
 * automatically re-acquiring on tab visibility restore and releasing cleanly even
 * if unmounted while `wakeLock.request()` is still resolving.
 */
export function useWakeLock(active: boolean): boolean {
  const [wakeLocked, setWakeLocked] = useState(false);

  useEffect(() => {
    if (!active) {
      setWakeLocked(false);
      return;
    }
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    if (!nav.wakeLock) return;

    let sentinel: { release: () => Promise<void> } | null = null;
    let cancelled = false;

    const acquire = async () => {
      try {
        const next = await nav.wakeLock!.request('screen');
        if (cancelled) {
          void next.release().catch(() => {});
          return;
        }
        sentinel = next;
        setWakeLocked(true);
      } catch {
        if (!cancelled) setWakeLocked(false);
      }
    };

    void acquire();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void acquire();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      setWakeLocked(false);
      void sentinel?.release().catch(() => {});
    };
  }, [active]);

  return wakeLocked;
}
