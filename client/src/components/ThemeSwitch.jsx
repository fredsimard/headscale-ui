import Icon from './Icon.jsx';

/**
 * Light/dark switch.
 * @param theme "light" or "dark".
 * @param onToggle Called to flip the theme.
 * @return Switch button.
 */
export default function ThemeSwitch({ theme, onToggle }) {
  const dark = theme === 'dark';
  return (
    <button type="button" className="switch inset" role="switch" aria-checked={dark} aria-label="Dark mode" onClick={onToggle}>
      <span className="knob raised">
        <Icon name={dark ? 'moon' : 'sun'} />
      </span>
    </button>
  );
}
