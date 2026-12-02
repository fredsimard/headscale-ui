/**
 * Shown in place of the app when it could not load; the reason is in the notification.
 * @param onRetry Called to try again.
 * @return Card with a retry button.
 */
export default function Retry({ onRetry }) {
  return (
    <main className="card raised stack start narrow">
      <h1>Headscale UI could not load</h1>
      <button type="button" className="btn solid" onClick={onRetry}>Try again</button>
    </main>
  );
}
