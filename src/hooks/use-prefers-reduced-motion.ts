import { useSyncExternalStore } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';
const MOTION_EVENT = 'ksy-motion-preference-change';

function subscribe(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const media = window.matchMedia(QUERY);
  media.addEventListener('change', callback);
  window.addEventListener(MOTION_EVENT, callback);
  window.addEventListener('storage', callback);
  const observer =
    typeof MutationObserver !== 'undefined'
      ? new MutationObserver(callback)
      : null;
  observer?.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-reduced-motion'],
  });
  return () => {
    media.removeEventListener('change', callback);
    window.removeEventListener(MOTION_EVENT, callback);
    window.removeEventListener('storage', callback);
    observer?.disconnect();
  };
}

function getSnapshot(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  if (window.matchMedia(QUERY).matches) return true;
  try {
    if (window.localStorage.getItem('ksy-reduce-motion') === '1') return true;
  } catch {
    // Ignore storage errors.
  }
  return document.documentElement.getAttribute('data-reduced-motion') === 'reduce';
}

function getServerSnapshot(): boolean {
  return false;
}

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
