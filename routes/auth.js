var express = require('express');
var bcrypt = require('bcryptjs');
var prefsStore = require('../prefs-store');
var loginLimiter = require('../middleware/login-limiter');

var router = express.Router();

// A bcrypt hash: "$2a$", "$2b$" or "$2y$", a two-digit cost, then 53 characters
var BCRYPT_HASH = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;

/**
 * Reads the admin password hash from the environment.
 * `docker run --env-file` keeps quotes that Compose and dotenv remove, so one
 * surrounding pair is dropped here.
 * @return The hash, or '' when unset.
 */
function adminPasswordHash() {
  return (process.env.ADMIN_PASSWORD_HASH || '').trim().replace(/^(['"])(.*)\1$/, '$2');
}

// Say so at start-up: with a damaged hash every sign-in fails as "Invalid credentials",
// which looks like a wrong password. The usual cause is Docker Compose replacing the
// "$..." parts of an unquoted value in an env file.
if (adminPasswordHash() && !BCRYPT_HASH.test(adminPasswordHash())) {
  console.error('ADMIN_PASSWORD_HASH is not a valid bcrypt hash, so nobody can sign in. It must be the 60-character output of `node hash-password.js`. In a Docker Compose env file, put it inside single quotes: Compose otherwise replaces the parts that start with "$".');
}

// Public: who is signed in, plus the theme so the sign-in screen matches
router.get('/session', function(req, res) {
  res.json({
    user: (req.session && req.session.user) || null,
    theme: prefsStore.get('theme'),
  });
});

router.post('/login', loginLimiter.limit, function(req, res) {
  var username = req.body.username;
  var password = req.body.password;
  var adminUser = process.env.ADMIN_USERNAME || 'admin';
  var adminHash = adminPasswordHash();

  if (!adminHash) {
    return res.status(500).json({ error: 'Admin password not configured. Set ADMIN_PASSWORD_HASH in .env' });
  }
  if (!BCRYPT_HASH.test(adminHash)) {
    return res.status(500).json({ error: 'Admin password hash is not valid. The server log explains how to fix it.' });
  }

  // A Secure cookie is never set on a plain-HTTP request: signing in would
  // appear to work and then bounce back to this screen on the next request
  if (req.session.cookie.secure && !req.secure) {
    return res.status(400).json({ error: 'Sign-in needs HTTPS here. Open Headscale UI through its HTTPS address.' });
  }

  // The password is always checked, even when the username is already wrong:
  // answering early would let response time reveal whether the username exists
  var knownUser = username === adminUser && typeof password === 'string';

  bcrypt.compare(typeof password === 'string' ? password : '', adminHash, function(err, valid) {
    // 403 rather than 401: 401 is reserved for "your session has ended"
    if (err || !valid || !knownUser) {
      return res.status(403).json({ error: 'Invalid credentials.' });
    }

    loginLimiter.succeeded(req);
    req.session.regenerate(function(err) {
      if (err) return res.status(500).json({ error: 'Session error.' });
      req.session.user = { username: adminUser };
      req.session.save(function() { res.json({ user: req.session.user }); });
    });
  });
});

router.post('/logout', function(req, res) {
  req.session.destroy(function() { res.json({ ok: true }); });
});

module.exports = router;
