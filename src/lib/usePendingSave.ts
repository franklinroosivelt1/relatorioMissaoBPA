import { useEffect, useRef } from 'react';

export function useDebouncedAutoSave(delayMs = 250) {
  const timerRef = useRef<number | null>(null);
  const pendingFnRef = useRef<(() => void) | null>(null);

  const flush = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const fn = pendingFnRef.current;
    if (fn) {
      pendingFnRef.current = null;
      fn();
    }
  };

  const schedule = (fn: () => void) => {
    pendingFnRef.current = fn;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      const run = pendingFnRef.current;
      pendingFnRef.current = null;
      if (run) run();
    }, delayMs);
  };

  const cancel = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    pendingFnRef.current = null;
  };

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    const onPageHide = () => flush();
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onPageHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onPageHide);
      document.removeEventListener('visibilitychange', onHide);
      flush();
    };
  }, []);

  return { schedule, flush, cancel };
}
