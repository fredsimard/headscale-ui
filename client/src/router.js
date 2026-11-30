import { useSyncExternalStore } from 'react';

const CHANGE_EVENT = 'app:navigate';

/**
 * Subscribes to URL changes.
 * @param listener Called after each change.
 * @return Unsubscribe function.
 */
function subscribe(listener) {
  window.addEventListener('popstate', listener);
  window.addEventListener(CHANGE_EVENT, listener);
  return () => {
    window.removeEventListener('popstate', listener);
    window.removeEventListener(CHANGE_EVENT, listener);
  };
}

/**
 * Changes the URL without reloading the page.
 * @param to Path, optionally with a query string.
 * @param replace Replace the current history entry instead of adding one.
 */
export function navigate(to, replace = false) {
  window.history[replace ? 'replaceState' : 'pushState']({}, '', to);
  window.dispatchEvent(new Event(CHANGE_EVENT));
  window.scrollTo(0, 0);
}

/**
 * Tracks the current location.
 * @return `{ path, params }` for the current URL.
 */
export function useLocation() {
  const href = useSyncExternalStore(subscribe, () => window.location.pathname + window.location.search);
  const url = new URL(href, window.location.origin);
  return { path: url.pathname, params: url.searchParams };
}
