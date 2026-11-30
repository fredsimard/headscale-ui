import { createPortal } from 'react-dom';
import { dismiss, pause, resume, useNotifications } from '../notifications.js';
import Icon from './Icon.jsx';

const ICONS = { success: 'check', error: 'alert', info: 'info' };

/**
 * macOS-style notification stack, top right below the header.
 * @return Portal holding the visible notifications.
 */
export default function Notifications() {
  const { items, host } = useNotifications();
  return createPortal(
    <section className="toasts" aria-label="Notifications" aria-live="polite">
      {items.map((item) => (
        <div
          key={item.id}
          className={`toast ${item.kind}` + (item.leaving ? ' leaving' : '')}
          role={item.kind === 'error' ? 'alert' : undefined}
          onMouseEnter={() => pause(item.id)}
          onMouseLeave={() => resume(item.id)}
          onFocus={() => pause(item.id)}
          onBlur={() => resume(item.id)}
        >
          <span className="toast-icon"><Icon name={ICONS[item.kind]} /></span>
          <div className="toast-body">
            <div className="toast-head">
              <strong>{item.title}</strong>
              <time>{item.time}</time>
            </div>
            <p>{item.message}</p>
          </div>
          <button type="button" className="toast-close" aria-label={`Dismiss: ${item.title}`} onClick={() => dismiss(item.id)}>
            <Icon name="close" />
          </button>
        </div>
      ))}
    </section>,
    host || document.body,
  );
}
