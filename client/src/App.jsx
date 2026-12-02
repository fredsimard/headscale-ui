import { useCallback, useEffect, useRef, useState } from 'react';
import { onSessionEnded, request } from './api.js';
import { navigate, useLocation } from './router.js';
import Layout from './components/Layout.jsx';
import Notifications from './components/Notifications.jsx';
import { dismissErrors, notify } from './notifications.js';
import Login from './pages/Login.jsx';
import Devices from './pages/Devices.jsx';
import Users from './pages/Users.jsx';
import Keys from './pages/Keys.jsx';
import Preferences from './pages/Preferences.jsx';

const PAGES = {
  '/devices': { title: 'Devices', Component: Devices },
  '/users': { title: 'Users', Component: Users },
  '/preauth': { title: 'Pre-Auth Keys', Component: Keys },
  '/prefs': { title: 'Preferences', Component: Preferences },
};

const THEME_KEY = 'headscale-ui.theme';

/**
 * Reads the theme this browser used last.
 * @return "light", "dark" or null.
 */
function storedTheme() {
  try {
    return localStorage.getItem(THEME_KEY);
  } catch {
    return null;
  }
}

/**
 * Remembers a theme in this browser, so the sign-in screen can match it next time.
 * Called only for a theme the user picked or the server saved, never for the
 * built-in default: an empty store is what lets the server theme apply before sign-in.
 * @param theme "light" or "dark".
 */
function storeTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage may be blocked; the server copy still applies after sign-in
  }
}

/**
 * Root component: session, theme, preferences and page routing.
 * @return The current screen.
 */
export default function App() {
  const { path, params } = useLocation();
  const [user, setUser] = useState(undefined); // undefined = still checking
  const [theme, setTheme] = useState(() => storedTheme() || 'light');
  const [settings, setSettings] = useState(null);
  const [status, setStatus] = useState({ policyActive: false, headscaleVersion: '' });
  const signedIn = useRef(false);
  const chosenSignedOut = useRef(false);

  /**
   * Fetches the session; a server theme applies if this browser has none yet.
   */
  const checkSession = useCallback(async () => {
    try {
      const session = await request('GET', '/session');
      if (!storedTheme()) setTheme(session.theme || 'light');
      signedIn.current = Boolean(session.user);
      setUser(session.user);
    } catch (err) {
      notify.error('Cannot connect', err);
    }
  }, []);

  useEffect(() => {
    onSessionEnded(() => {
      if (signedIn.current) notify.info('Session ended', 'Sign in again to continue.');
      signedIn.current = false;
      setUser(null);
      setSettings(null);
    });
    checkSession();
  }, [checkSession]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  // Load what every signed-in page needs. A theme picked on the sign-in screen
  // wins and is saved; otherwise the saved server theme applies.
  useEffect(() => {
    if (!user) return;
    const load = async () => {
      try {
        let result;
        if (chosenSignedOut.current) {
          try {
            result = await request('PUT', '/prefs', { theme: document.documentElement.dataset.theme });
          } catch (err) {
            // The pick could not be saved, but the app must still load
            notify.error('Theme not saved', err);
          }
        }
        chosenSignedOut.current = false;
        result = result || await request('GET', '/prefs');
        setSettings(result);
        setTheme(result.prefs.theme);
        storeTheme(result.prefs.theme);
        setStatus(await request('GET', '/status'));
      } catch (err) {
        notify.error('Could not load Headscale UI', err);
      }
    };
    load();
  }, [user]);

  // Keep the URL consistent with the session state
  useEffect(() => {
    if (user === null && path !== '/login') navigate('/login', true);
    if (user && !PAGES[path]) navigate('/devices', true);
  }, [user, path]);

  useEffect(() => {
    document.title = `${PAGES[path]?.title || 'Sign in'} — Headscale UI`;
  }, [path]);

  /**
   * Flips the theme and saves it when signed in.
   */
  const toggleTheme = async () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    storeTheme(next);
    if (!user) {
      chosenSignedOut.current = true;
      return;
    }
    try {
      setSettings(await request('PUT', '/prefs', { theme: next }));
    } catch (err) {
      notify.error('Theme not saved', err);
    }
  };

  /**
   * Greets the user after a successful sign-in.
   * @param nextUser The signed-in user.
   */
  const signIn = (nextUser) => {
    dismissErrors();
    notify.success('Signed in', `Welcome, ${nextUser.username}.`);
    signedIn.current = true;
    setUser(nextUser);
  };

  /**
   * Ends the session and returns to the sign-in screen.
   */
  const signOut = async () => {
    try {
      signedIn.current = false;
      await request('POST', '/logout');
      setUser(null);
      setSettings(null);
      notify.info('Signed out', 'Your session has been closed.');
    } catch (err) {
      signedIn.current = true;
      notify.error('Sign out failed', err);
    }
  };

  const page = PAGES[path];

  /**
   * Picks the screen for the current session state.
   * @return Blank while checking, the sign-in screen, or the signed-in layout.
   */
  const screen = () => {
    if (user === undefined) return null;
    if (!user) return <Login theme={theme} onToggleTheme={toggleTheme} onSignedIn={signIn} />;
    return (
      <Layout path={path} theme={theme} onToggleTheme={toggleTheme} onSignOut={signOut} status={status}>
        {settings && page && (
          <page.Component key={path} params={params} settings={settings} onSettings={setSettings} />
        )}
      </Layout>
    );
  };

  // The stack stays mounted across screens so messages survive sign-in and sign-out
  return (
    <>
      {screen()}
      <Notifications />
    </>
  );
}
