import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Menjaga layar HP Android toko tetap menyala (Stay Awake) saat /printer-mode dibuka
 * menggunakan Screen Wake Lock API standar browser.
 */
export function useScreenWakeLock(shouldKeepAwake = true) {
  const isSupported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  const [isWakeLockActive, setIsWakeLockActive] = useState(false);
  const wakeLockSentinelRef = useRef(null);

  const releaseWakeLock = useCallback(async () => {
    if (wakeLockSentinelRef.current) {
      try {
        await wakeLockSentinelRef.current.release();
      } catch {
        // Abaikan jika sudah dilepas browser
      }
      wakeLockSentinelRef.current = null;
      setIsWakeLockActive(false);
    }
  }, []);

  const requestWakeLock = useCallback(async () => {
    if (!isSupported || !shouldKeepAwake) return false;
    try {
      const sentinel = await navigator.wakeLock.request('screen');
      wakeLockSentinelRef.current = sentinel;
      setIsWakeLockActive(true);

      sentinel.addEventListener('release', () => {
        wakeLockSentinelRef.current = null;
        setIsWakeLockActive(false);
      });
      return true;
    } catch {
      setIsWakeLockActive(false);
      return false;
    }
  }, [isSupported, shouldKeepAwake]);

  useEffect(() => {
    if (shouldKeepAwake) {
      requestWakeLock();
    } else {
      releaseWakeLock();
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && shouldKeepAwake) {
        requestWakeLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      releaseWakeLock();
    };
  }, [shouldKeepAwake, requestWakeLock, releaseWakeLock]);

  return {
    isSupported,
    isWakeLockActive,
    requestWakeLock,
    releaseWakeLock
  };
}
