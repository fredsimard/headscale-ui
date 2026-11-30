import { useState } from 'react';
import { request } from '../api.js';
import { notify } from '../notifications.js';
import { navigate } from '../router.js';
import Icon from '../components/Icon.jsx';
import ThemeSwitch from '../components/ThemeSwitch.jsx';

/**
 * Sign-in screen.
 * @param theme Current theme.
 * @param onToggleTheme Flips the theme.
 * @param onSignedIn Receives the user after a successful sign-in.
 * @return Login form.
 */
export default function Login({ theme, onToggleTheme, onSignedIn }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  /**
   * Submits the credentials.
   * @param event Form submit event.
   */
  const handleSubmit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const { user } = await request('POST', '/login', { username, password });
      navigate('/devices', true);
      onSignedIn(user);
    } catch (err) {
      notify.error('Sign in failed', err);
      setBusy(false);
    }
  };

  return (
    <div className="center">
      <div className="corner"><ThemeSwitch theme={theme} onToggle={onToggleTheme} /></div>
      <main className="card raised login">
        <form onSubmit={handleSubmit} className="stack">
          <div className="login-brand">
            <span className="well raised large"><Icon name="logo" /></span>
            <h1>Headscale</h1>
          </div>
          <label className="label">
            Username
            <input className="field inset" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="admin" autoComplete="username" required autoFocus />
          </label>
          <label className="label">
            Password
            <input className="field inset" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" required />
          </label>
          <button type="submit" className="btn solid" disabled={busy}>Sign in</button>
        </form>
      </main>
    </div>
  );
}
