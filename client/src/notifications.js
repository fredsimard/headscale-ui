import { useSyncExternalStore } from 'react';

const DURATION_MS = 5000;
const EXIT_MS = 220;
const MAX_VISIBLE = 4;

let items = [];
let hosts = []; // open modal dialogs, newest last
let snapshot = { items, host: null };
let nextId = 1;
const timers = new Map();
const listeners = new Set();

/** Publishes the current state to subscribers. */
function emit() {
  snapshot = { items, host: hosts[hosts.length - 1] || null };
  listeners.forEach((listener) => listener());
}

/**
 * Subscribes to store changes.
 * @param listener Called after each change.
 * @return Unsubscribe function.
 */
function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Stops a notification's auto-dismiss countdown. */
export function pause(id) {
  clearTimeout(timers.get(id));
  timers.delete(id);
}

/** Starts the countdown again; errors have none and stay until dismissed. */
export function resume(id) {
  pause(id);
  const item = items.find((i) => i.id === id);
  if (item && item.kind !== 'error') timers.set(id, setTimeout(() => dismiss(id), DURATION_MS));
}

/**
 * Slides a notification out and removes it.
 * @param id Notification id; unknown ids are ignored.
 */
export function dismiss(id) {
  if (!items.some((i) => i.id === id && !i.leaving)) return;
  pause(id);
  items = items.map((i) => (i.id === id ? { ...i, leaving: true } : i));
  emit();
  setTimeout(() => {
    items = items.filter((i) => i.id !== id);
    emit();
  }, EXIT_MS);
}

/** Dismisses every error, for example once sign-in succeeds. */
export function dismissErrors() {
  items.filter((i) => i.kind === 'error').forEach((i) => dismiss(i.id));
}

/**
 * Shows a notification, newest on top. A repeat of a visible one is not stacked.
 * @param kind "success", "error" or "info".
 * @param title Short headline.
 * @param message Detail text.
 * @return Notification id.
 */
function push(kind, title, message) {
  const twin = items.find((i) => !i.leaving && i.kind === kind && i.title === title && i.message === message);
  if (twin) {
    resume(twin.id);
    return twin.id;
  }
  const id = nextId++;
  const time = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  items = [{ id, kind, title, message, time }, ...items];
  items.filter((i) => !i.leaving).slice(MAX_VISIBLE).forEach((i) => dismiss(i.id));
  resume(id);
  emit();
  return id;
}

export const notify = {
  success: (title, message) => push('success', title, message),
  info: (title, message) => push('info', title, message),
  /**
   * Reports a failure. An ended session (401) is skipped because it is announced once, centrally.
   * @param title What failed.
   * @param error Error from the API client.
   * @return Notification id, or null when skipped.
   */
  error: (title, error) => (error.status === 401 ? null : push('error', title, error.message)),
};

/**
 * Moves notifications into an open modal dialog, since the rest of the page is inert.
 * @param dialog Dialog element.
 * @return Function that releases the dialog.
 */
export function hostIn(dialog) {
  hosts = [...hosts, dialog];
  emit();
  return () => {
    hosts = hosts.filter((h) => h !== dialog);
    // A hovered notification gets no mouseleave when it moves, so restart every countdown
    items.forEach((i) => resume(i.id));
    emit();
  };
}

/**
 * Reads the notification state.
 * @return `{ items, host }`.
 */
export function useNotifications() {
  return useSyncExternalStore(subscribe, () => snapshot);
}
