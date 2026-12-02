// Simple in-memory limiter for sign-in attempts, used instead of express-rate-limit.
//
// Attempts are limited twice: per client network, and for all clients together.
// The overall limit does not depend on anything the client sends, so it still
// holds when the client address is forged (an X-Forwarded-For header reaching
// the app directly) or rotated. Its cost: enough attempts from several networks
// pause sign-in for everyone until the window ends. Open sessions keep working.

var net = require('net');

var WINDOW_MS = 15 * 60 * 1000;
var MAX_ATTEMPTS = 10;   // per client network
var OVERALL_MAX = 100;   // all clients together

var clients = new Map(); // client key -> { count, resetAt }
var overall = { count: 0, resetAt: 0 };

/**
 * Returns the /64 network of an IPv6 address. One subscriber usually holds a
 * whole /64, so limiting single addresses would be trivial to evade.
 * @param ip Valid IPv6 address.
 * @return Text such as "2001:db8:0:1::/64".
 */
function ipv6Network(ip) {
  var halves = ip.split('%')[0].split('::');
  var head = halves[0] ? halves[0].split(':') : [];
  var tail = halves[1] ? halves[1].split(':') : [];
  var gap = halves.length === 2 ? Math.max(8 - head.length - tail.length, 0) : 0;
  var groups = head.concat(new Array(gap).fill('0'), tail);

  return groups.slice(0, 4).map(function(group) {
    return (parseInt(group, 16) || 0).toString(16);
  }).join(':') + '::/64';
}

/**
 * Names the bucket a request counts against.
 * @param req Request.
 * @return The IPv4 address, the IPv6 /64 network, or "unknown" for anything that is not an address.
 */
function clientKey(req) {
  var ip = String(req.ip || (req.socket && req.socket.remoteAddress) || '');

  // An IPv4 client seen through an IPv6 socket is still that IPv4 client
  var mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mapped) ip = mapped[1];

  if (net.isIPv4(ip)) return ip;
  if (net.isIPv6(ip)) return ipv6Network(ip);

  // A forged header can hold any text: all such requests share one bucket
  return 'unknown';
}

/**
 * Counts a sign-in attempt and refuses it once a limit is reached.
 * @param req Request. @param res Response. @param next Continuation.
 */
function limit(req, res, next) {
  var now = Date.now();
  var key = clientKey(req);
  var client = clients.get(key);

  if (client && client.resetAt < now) {
    clients.delete(key);
    client = null;
  }
  if (overall.resetAt < now) {
    overall = { count: 0, resetAt: now + WINDOW_MS };
  }

  // A client that is already blocked does not use up the overall allowance
  if (client && client.count >= MAX_ATTEMPTS) {
    return res.status(429).json({ error: 'Too many login attempts. Try again in 15 minutes.' });
  }
  if (overall.count >= OVERALL_MAX) {
    return res.status(429).json({ error: 'Sign-in is paused after too many attempts. Try again in 15 minutes.' });
  }

  // A bucket is created only for an attempt that is let through, so the number
  // of buckets is bounded by the overall limit however many addresses are tried
  if (!client) {
    client = { count: 0, resetAt: now + WINDOW_MS };
    clients.set(key, client);
  }

  // Counted before the password is checked, so a burst of parallel requests cannot slip past
  client.count++;
  overall.count++;
  next();
}

/**
 * Forgets a client's attempts after it signed in: earlier mistakes were typos,
 * and the admin must be able to sign in and out as often as needed.
 * @param req The request that signed in.
 */
function succeeded(req) {
  var key = clientKey(req);
  var client = clients.get(key);
  if (!client) return;
  clients.delete(key);
  overall.count = Math.max(overall.count - client.count, 0);
}

/**
 * Drops the buckets whose window has ended, so clients that never return do not accumulate.
 */
function sweep() {
  var now = Date.now();
  clients.forEach(function(client, key) {
    if (client.resetAt < now) clients.delete(key);
  });
}

// unref: this timer must not keep the process alive at shutdown
setInterval(sweep, WINDOW_MS).unref();

module.exports = {
  limit: limit,
  succeeded: succeeded,
};
