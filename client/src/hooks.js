import { useCallback, useEffect, useRef, useState } from 'react';
import { request } from './api.js';
import { dismiss, notify } from './notifications.js';

/**
 * Loads a GET resource and keeps it refreshable.
 * @param path API path below /api.
 * @param failureTitle Headline of the notification shown if loading fails.
 * @param refreshMs Optional: reload this often, and when the tab is shown again, while the tab is visible.
 * @return `{ data, error, reload }`; `data` is null until the first success.
 */
export function useResource(path, failureTitle, refreshMs = 0) {
  const [state, setState] = useState({ data: null, error: '' });
  const errorId = useRef(null);
  const latest = useRef(0);
  const failing = useRef(false);

  /**
   * Fetches the resource.
   * @param background True for an automatic refresh, which does not announce the same failure again.
   */
  const load = useCallback(async (background) => {
    const call = ++latest.current;
    try {
      const data = await request('GET', path);
      // A slow answer to an older request must not replace a newer one
      if (call !== latest.current) return;
      failing.current = false;
      setState({ data, error: '' });
      dismiss(errorId.current);
    } catch (err) {
      if (call !== latest.current) return;
      if (!background || !failing.current) errorId.current = notify.error(failureTitle, err);
      failing.current = true;
      setState((previous) => ({ ...previous, error: err.message }));
    }
  }, [path, failureTitle]);

  const reload = useCallback(() => load(false), [load]);

  useEffect(() => {
    reload();
    if (!refreshMs) return undefined;

    const refresh = () => {
      if (!document.hidden) load(true);
    };
    const timer = setInterval(refresh, refreshMs);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [reload, load, refreshMs]);

  return { ...state, reload };
}

/**
 * Manages a sort key and direction.
 * @param initialKey Key sorted on first render.
 * @return `{ key, ascending, choose }`; choosing the active key flips direction.
 */
export function useSort(initialKey) {
  const [sort, setSort] = useState({ key: initialKey, ascending: true });

  const choose = (key) =>
    setSort((previous) => ({ key, ascending: previous.key === key ? !previous.ascending : true }));

  return { ...sort, choose };
}

/**
 * Returns a sorted copy of a list.
 * @param list Items to sort.
 * @param sort Result of `useSort`.
 * @param getters Map of sort key to value getter.
 * @return Sorted copy, or the original order when the key is null.
 */
export function sortBy(list, sort, getters) {
  const get = getters[sort.key];
  if (!get) return list;
  const direction = sort.ascending ? 1 : -1;
  return [...list].sort(
    (a, b) => direction * String(get(a)).localeCompare(String(get(b)), undefined, { numeric: true }),
  );
}
