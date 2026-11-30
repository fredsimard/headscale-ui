import { navigate } from '../router.js';

/**
 * In-app link that keeps normal browser behaviour for modified clicks.
 * @param to Destination path.
 * @param props Other anchor attributes.
 * @return Anchor element.
 */
export default function Link({ to, onClick, ...props }) {
  /**
   * Routes plain left clicks in the browser without a reload.
   * @param event Click event.
   */
  const handleClick = (event) => {
    onClick?.(event);
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(to);
  };

  return <a href={to} onClick={handleClick} {...props} />;
}
