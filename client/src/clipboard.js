import { notify } from './notifications.js';

/**
 * Copies through a temporary text area, for when the Clipboard API is unavailable or refused.
 * @param text Text to copy.
 * @return True when the browser reports success.
 */
function copyWithTextArea(text) {
  // A modal dialog makes the rest of the page inert, so the helper must live inside it
  const host = document.querySelector('dialog[open]') || document.body;
  const area = document.createElement('textarea');
  area.value = text;
  area.className = 'offscreen';
  host.appendChild(area);
  area.select();
  const copied = document.execCommand('copy');
  host.removeChild(area);
  return copied;
}

/**
 * Copies text to the clipboard; works over plain HTTP and HTTPS.
 * @param text Text to copy.
 * @return Promise that resolves once copied and rejects if copying failed.
 */
export async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Permission refused: try the older method below
    }
  }
  if (!copyWithTextArea(text)) {
    throw new Error('Your browser blocked clipboard access. Select the text and copy it manually.');
  }
}

/**
 * Copies text and reports the outcome as a notification.
 * @param text Text to copy.
 * @param description What was copied, as shown to the user.
 */
export async function copyWithNotice(text, description) {
  try {
    await copyText(text);
    notify.success('Copied to clipboard', description);
  } catch (err) {
    notify.error('Copy failed', err);
  }
}
