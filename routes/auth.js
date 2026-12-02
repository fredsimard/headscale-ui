var express = require('express');
var bcrypt = require('bcryptjs');
var prefsStore = require('../prefs-store');

var router = express.Router();

// Simple in-memory rate limiter for login
var loginAttempts = {};
var WINDOW_MS = 15 * 60 * 1000;
var MAX_ATTEMPTS = 10;

/**
 * Limits login attempts per IP address.
 * @param req Request. @param res Response. @param next Continuation.
 */
function loginLimiter(req, res, next) {
  var ip = req.ip || req.connection.remoteAddress;
  var now = Date.now();

  if (!loginAttempts[ip] || loginAttempts[ip].resetAt < now) {
    loginAttempts[ip] = { count: 0, resetAt: now + WINDOW_MS };
  }

  loginAttempts[ip].count++;

  if (loginAttempts[ip].count > MAX_ATTEMPTS) {
    return res.status(429).json({ error: 'Too many login attempts. Try again in 15 minutes.' });
  }
  next();
}

// Public: who is signed in, plus the theme so the sign-in screen matches
router.get('/session', function(req, res) {
  res.json({
    user: (req.session && req.session.user) || null,
    theme: prefsStore.get('theme'),
  });
});

router.post('/login', loginLimiter, function(req, res) {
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

  // 403 rather than 401: 401 is reserved for "your session has ended"
  if (username !== adminUser || typeof password !== 'string') {
    return res.status(403).json({ error: 'Invalid credentials.' });
  }

  bcrypt.compare(password, adminHash, function(err, valid) {
    if (err || !valid) {
      return res.status(403).json({ error: 'Invalid credentials.' });
    }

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
