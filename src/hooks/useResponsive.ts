import { useSyncExternalStore } from 'react';

/**
 * Subscribe to a CSS media query and re-render when it changes.
 * SSR-safe (returns `false` when `window` is absent) and cleans up its listener.
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = (cb: () => void): (() => void) => {
    if (typeof window === 'undefined' || !window.matchMedia) return () => {};
    const mql = window.matchMedia(query);
    mql.addEventListener('change', cb);
    return () => mql.removeEventListener('change', cb);
  };
  const get = (): boolean =>
    typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(query).matches;
  return useSyncExternalStore(subscribe, get, () => false);
}

/** Narrow viewport — below the app's single 920px layout breakpoint. */
export function useIsMobile(): boolean {
  return useMediaQuery('(max-width: 919px)');
}

/** Primary input is a coarse pointer (finger/stylus) rather than a mouse. */
export function useIsCoarsePointer(): boolean {
  return useMediaQuery('(pointer: coarse)');
}
