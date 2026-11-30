import Icon from './Icon.jsx';
import Link from './Link.jsx';
import ThemeSwitch from './ThemeSwitch.jsx';

/**
 * Labels the Headscale server with its reported version.
 * @param version Version string from the server, possibly empty.
 * @return "Headscale v1.2.3", or just "Headscale" when no release number is known.
 */
function serverLabel(version) {
  const release = /^v?(\d.*)$/.exec(version || '');
  return release ? `Headscale v${release[1]}` : 'Headscale';
}

const NAV = [
  { to: '/devices', label: 'Devices' },
  { to: '/users', label: 'Users' },
  { to: '/preauth', label: 'Pre-Auth Keys' },
];

/**
 * Signed-in page frame: header, page content and footer.
 * @param path Current path, used to mark the active link.
 * @param theme Current theme.
 * @param onToggleTheme Flips the theme.
 * @param onSignOut Ends the session.
 * @param status `{ policyActive, headscaleVersion }` from the server.
 * @param children Page content.
 * @return Page layout.
 */
export default function Layout({ path, theme, onToggleTheme, onSignOut, status, children }) {
  const onPrefs = path === '/prefs';
  return (
    <div className="wrap">
      <header className="bar">
        <Link to="/devices" className="brand" aria-label="Headscale">
          <span className="well raised"><Icon name="logo" /></span><span className="brand-name">Headscale</span>
        </Link>
        <nav className="segmented inset" aria-label="Primary">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={'btn ' + (path === item.to ? 'on' : 'flat')}
              aria-current={path === item.to ? 'page' : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="row actions">
          <ThemeSwitch theme={theme} onToggle={onToggleTheme} />
          <Link to="/prefs" className={'btn round ' + (onPrefs ? 'inset' : 'raised')} aria-label="Preferences" title="Preferences" aria-current={onPrefs ? 'page' : undefined}>
            <Icon name="sliders" />
          </Link>
          <button type="button" className="btn raised" onClick={onSignOut}>Sign out</button>
        </div>
      </header>

      {children}

      <footer className="foot sub">
        <span>Headscale UI</span>
        <span className="row">
          {status.policyActive && <span className="chip inset ok"><span className="dot" />ACL policy active</span>}
          {serverLabel(status.headscaleVersion)}
        </span>
      </footer>
    </div>
  );
}
