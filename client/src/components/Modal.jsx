import { useEffect, useId, useRef, useState } from 'react';
import { dismiss, hostIn, notify } from '../notifications.js';

/**
 * Modal form built on the native dialog element.
 * @param title Heading.
 * @param submitLabel Text of the confirm button.
 * @param tone "solid" (default), "danger" or "warn".
 * @param onSubmit Async action; the dialog stays open and an error notification shows if it throws.
 * @param failureTitle Headline of that notification.
 * @param onClose Called when the dialog should be removed.
 * @param dismissible False hides Cancel and ignores Escape.
 * @param children Dialog body.
 * @return Open dialog.
 */
export default function Modal({ title, submitLabel, tone = 'solid', onSubmit, failureTitle, onClose, dismissible = true, children }) {
  const ref = useRef(null);
  const titleId = useId();
  const errorId = useRef(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    const release = hostIn(dialog);
    return () => {
      release();
      dialog.close();
    };
  }, []);

  /**
   * Runs the action and closes the dialog when it succeeds.
   * @param event Form submit event.
   */
  const handleSubmit = async (event) => {
    event.preventDefault();
    setBusy(true);
    dismiss(errorId.current);
    try {
      await onSubmit?.();
      onClose();
    } catch (err) {
      errorId.current = notify.error(failureTitle, err);
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={ref}
      className="dialog card"
      aria-labelledby={titleId}
      onKeyDown={(event) => {
        // Preventing keydown is the reliable way to keep a dialog open on Escape
        if (event.key !== 'Escape') return;
        event.preventDefault();
        if (dismissible && !busy) onClose();
      }}
      onCancel={(event) => {
        // Reached when focus is outside the dialog's own tree, e.g. after dismissing a notification
        event.preventDefault();
        if (dismissible && !busy) onClose();
      }}
    >
      <form onSubmit={handleSubmit} className="stack">
        <h2 id={titleId}>{title}</h2>
        {children}
        <div className="row end">
          {dismissible && <button type="button" className="btn raised" onClick={onClose} disabled={busy}>Cancel</button>}
          <button type="submit" className={'btn ' + (tone === 'solid' ? 'solid' : `raised ${tone}`)} disabled={busy}>
            {submitLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}
