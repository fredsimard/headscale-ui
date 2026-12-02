var express = require('express');
var bcrypt = require('bcryptjs');
var prefsStore = require('../prefs-store');
var loginLimiter = require('../middleware/login-limiter');

var router = express.Router();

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
  var adminHash = process.env.ADMIN_PASSWORD_HASH || '';

  if (!adminHash) {
    return res.status(500).json({ error: 'Admin password not configured. Set ADMIN_PASSWORD_HASH in .env' });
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
