// Longer than the server's own 10 s wait for Headscale, so its error normally arrives first
const TIMEOUT_MS = 30000;

let sessionEndedHandler = () => {};

/**
 * Registers the function to run when the server reports the session has ended.
 * @param handler Callback with no arguments.
 */
export function onSessionEnded(handler) {
  sessionEndedHandler = handler;
}

/**
 * Calls the UI's JSON API.
 * @param method HTTP method.
 * @param path Path below /api, starting with a slash.
 * @param body Optional JSON body.
 * @return The parsed response; throws an Error carrying the server message.
 */
export async function request(method, path, body) {
  let response;
  try {
    response = await fetch('/api' + path, {
      method,
      headers: method === 'GET' ? {} : { 'Content-Type': 'application/json' },
      body: method === 'GET' ? undefined : JSON.stringify(body || {}),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    if (err.name === 'TimeoutError') throw new Error('The Headscale UI server took too long to answer.');
    throw new Error('Cannot reach the Headscale UI server.');
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) sessionEndedHandler();
    const error = new Error(data.error || `Request failed (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return data;
}
