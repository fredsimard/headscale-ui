require('dotenv').config();

var express = require('express');
var session = require('express-session');
var path = require('path');
var fs = require('fs');
var crypto = require('crypto');

var authMiddleware = require('./middleware/auth');
var authRoutes = require('./routes/auth');
var devicesRoutes = require('./routes/devices');
var usersRoutes = require('./routes/users');
var preauthRoutes = require('./routes/preauth');
var prefsRoutes = require('./routes/prefs');
var statusRoutes = require('./routes/status');

var CLIENT_DIR = path.join(__dirname, 'client', 'dist');
var INDEX_HTML = path.join(CLIENT_DIR, 'index.html');

// Values that ship in this repository, so anyone can know them
var PLACEHOLDER_SECRETS = ['change-me', 'change-me-to-a-random-string'];

/**
 * Returns the secret that signs the session cookie.
 * A missing or example secret is public knowledge. In production the server
 * refuses to start with one; elsewhere it uses a random secret for this run.
 * @return Secret string.
 */
function sessionSecret() {
  var secret = process.env.SESSION_SECRET || '';

  if (secret && PLACEHOLDER_SECRETS.indexOf(secret) === -1) {
    if (secret.length < 32) {
      console.warn('SESSION_SECRET is shorter than 32 characters. Generate a stronger one with: openssl rand -hex 32');
    }
    return secret;
  }

  if (process.env.NODE_ENV === 'production') {
    console.error('SESSION_SECRET is not set or is still the example value. Set it in .env to a random string, for example the output of: openssl rand -hex 32');
    process.exit(1);
  }

  console.warn('SESSION_SECRET is not set: using a random secret for this run.');
  return crypto.randomBytes(32).toString('hex');
}

var app = express();
var PORT = process.env.PORT || 3000;

// Do not advertise the framework in every response
app.disable('x-powered-by');

/**
 * Sets the security headers on every response.
 * @param req Request. @param res Response. @param next Continuation.
 */
app.use(function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '0');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Content-Security-Policy',
    "default-src 'self'; " +
    "script-src 'self'; " +
    "style-src 'self' https://fonts.googleapis.com; " +
    "font-src 'self' https://fonts.gstatic.com; " +
    "img-src 'self' data:; " +
    // Not covered by default-src: no plugins, no <base> to another site,
    // no form posting elsewhere, no framing (the CSP form of X-Frame-Options)
    "object-src 'none'; " +
    "base-uri 'self'; " +
    "form-action 'self'; " +
    "frame-ancestors 'none'"
  );
  // Only meaningful over HTTPS: tells the browser to refuse plain HTTP for this host from now on
  if (req.secure) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  }
  next();
});

if (process.env.TRUST_PROXY === 'true') {
  app.set('trust proxy', 1);
}

app.use(express.static(CLIENT_DIR, { index: false }));

// --- JSON API ---

var apiRouter = express.Router();

apiRouter.use(express.json());

apiRouter.use(session({
  secret: sessionSecret(),
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production' && process.env.TRUST_PROXY === 'true',
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000,
    sameSite: 'lax',
  },
}));

/**
 * CSRF hardening: state-changing requests must be declared as JSON, which a
 * cross-origin page cannot send without a CORS preflight (never granted here).
 * @param req Request. @param res Response. @param next Continuation.
 */
apiRouter.use(function requireJson(req, res, next) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET' || req.method === 'HEAD') return next();
  var type = (req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') {
    return res.status(415).json({ error: 'Requests must use Content-Type: application/json.' });
  }
  next();
});

apiRouter.use('/', authRoutes);

apiRouter.use(authMiddleware);

apiRouter.use('/nodes', devicesRoutes);
apiRouter.use('/users', usersRoutes);
apiRouter.use('/preauth', preauthRoutes);
apiRouter.use('/prefs', prefsRoutes);
apiRouter.use('/status', statusRoutes);

/**
 * Answers unknown API paths with JSON instead of the React page.
 * @param req Request. @param res Response.
 */
apiRouter.use(function apiNotFound(req, res) {
  res.status(404).json({ error: 'Not found.' });
});

app.use('/api', apiRouter);

/**
 * Serves the React page for every other GET; routing happens in the browser.
 * @param req Request. @param res Response. @param next Continuation.
 */
app.get('*', function spaFallback(req, res, next) {
  if (!fs.existsSync(INDEX_HTML)) {
    return res.status(503).type('text').send('Client not built. Run: npm run build');
  }
  res.sendFile(INDEX_HTML, function(err) { if (err) next(err); });
});

/**
 * Last-resort error handler.
 * @param err Error. @param req Request. @param res Response. @param _next Unused.
 */
app.use(function errorHandler(err, req, res, _next) {
  console.error('Unhandled error:', err);
  var status = err.status >= 400 && err.status < 500 ? err.status : 500;
  res.status(status).json({ error: 'An unexpected error occurred.' });
});

var server = app.listen(PORT, '0.0.0.0', function() {
  console.log('Headscale UI running on http://0.0.0.0:' + PORT);
});

/**
 * Stops accepting connections and exits. In a container Node runs as PID 1,
 * where a signal without a handler is ignored and `docker stop` waits for its
 * timeout before killing the process.
 */
function shutdown() {
  server.close(function() { process.exit(0); });
  // Do not wait on a request that never finishes
  setTimeout(function() { process.exit(0); }, 5000).unref();
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
