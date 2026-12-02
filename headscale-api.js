var http = require('http');
var https = require('https');

var BASE_URL = (process.env.HEADSCALE_URL || 'http://headscale:8080').replace(/\/+$/, '');
var API_KEY = process.env.HEADSCALE_API_KEY || '';

function httpRequest(method, urlPath, body, done) {
  // A timeout aborts the request, which also fires 'error': answer only once
  var settled = false;
  function callback(err, data) {
    if (settled) return;
    settled = true;
    done(err, data);
  }

  // A URL parser resolves "." and ".." steps (also written %2e), which would send the
  // request to a different endpoint than the caller named. No caller needs them.
  var hasDotStep = urlPath.split('?')[0].split('/').some(function(step) {
    return /^(\.|%2e){1,2}$/i.test(step);
  });
  if (hasDotStep) {
    var refused = new Error('Refused a Headscale request whose path contains "." or ".." as a step');
    refused.status = 400;
    return callback(refused);
  }

  var target;
  try {
    target = new URL(BASE_URL + urlPath);
  } catch(e) {
    console.error('HEADSCALE_URL is not a valid URL: ' + BASE_URL);
    var invalid = new Error('HEADSCALE_URL is not a valid URL. The server log has the details.');
    invalid.status = 500;
    return callback(invalid);
  }
  var transport = target.protocol === 'https:' ? https : http;

  var options = {
    method: method,
    headers: {
      'Authorization': 'Bearer ' + API_KEY,
      'Content-Type': 'application/json',
    },
  };

  var data = body && method !== 'GET' ? JSON.stringify(body) : null;
  if (data) {
    options.headers['Content-Length'] = Buffer.byteLength(data);
  }

  var req = transport.request(target, options, function(res) {
    var chunks = [];

    // The connection can drop after the headers; 'end' never fires then, so answer here
    function incomplete() {
      var error = new Error('Headscale closed the connection before its response was complete');
      error.status = 502;
      callback(error);
    }
    res.on('error', incomplete);
    res.on('close', function() { if (!res.complete) incomplete(); });

    res.on('data', function(chunk) { chunks.push(chunk); });
    res.on('end', function() {
      var responseBody = Buffer.concat(chunks).toString();

      if (res.statusCode < 200 || res.statusCode >= 300) {
        var detail = '';
        try { detail = JSON.parse(responseBody).message || responseBody; }
        catch(e) { detail = responseBody; }
        var err = new Error('Headscale API error (' + res.statusCode + '): ' + detail);
        err.status = res.statusCode;
        return callback(err);
      }

      if (res.statusCode === 204 || !responseBody) {
        return callback(null, null);
      }

      // Only parsing is guarded: an exception thrown by the caller must not be mistaken for bad JSON
      var parsed;
      try {
        parsed = JSON.parse(responseBody);
      } catch(e) {
        return callback(new Error('Invalid JSON response from Headscale'));
      }
      callback(null, parsed);
    });
  });

  req.on('error', function(err) {
    // Already answered: this is the socket closing after a timeout or a cut-off response
    if (settled) return;

    // The internal address and port stay in the server log; the browser only
    // learns what kind of failure it was
    console.error('Cannot reach Headscale at ' + BASE_URL + ': ' + err.message);
    var error = new Error('Cannot reach Headscale (' + (err.code || 'connection error') + '). The server log has the details.');
    error.status = 503;
    callback(error);
  });

  req.setTimeout(10000, function() {
    var error = new Error('Request to Headscale timed out');
    error.status = 504;
    callback(error);
    req.destroy();
  });

  if (data) req.write(data);
  req.end();
}

/**
 * Calls an endpoint of the Headscale REST API (under /api/v1).
 * @param method HTTP method.
 * @param apiPath Path below /api/v1.
 * @param body Optional JSON body.
 * @param callback Node-style callback (err, data).
 */
function apiRequest(method, apiPath, body, callback) {
  httpRequest(method, '/api/v1' + apiPath, body, callback);
}

// Nodes
exports.listNodes = function(callback) {
  apiRequest('GET', '/node', null, function(err, data) {
    if (err) return callback(err);
    callback(null, (data && data.nodes) || []);
  });
};

exports.deleteNode = function(nodeId, callback) {
  apiRequest('DELETE', '/node/' + encodeURIComponent(nodeId), null, callback);
};

exports.renameNode = function(nodeId, newName, callback) {
  apiRequest('POST', '/node/' + encodeURIComponent(nodeId) + '/rename/' + encodeURIComponent(newName), null, callback);
};

exports.registerNode = function(user, key, callback) {
  apiRequest('POST', '/node/register?user=' + encodeURIComponent(user) + '&key=' + encodeURIComponent(key), null, callback);
};

// Users
exports.listUsers = function(callback) {
  apiRequest('GET', '/user', null, function(err, data) {
    if (err) return callback(err);
    callback(null, (data && data.users) || []);
  });
};

exports.createUser = function(name, callback) {
  apiRequest('POST', '/user', { name: name }, callback);
};

exports.deleteUser = function(id, callback) {
  apiRequest('DELETE', '/user/' + encodeURIComponent(id), null, callback);
};

exports.renameUser = function(id, newName, callback) {
  apiRequest('POST', '/user/' + encodeURIComponent(id) + '/rename/' + encodeURIComponent(newName), null, callback);
};

// Pre-auth keys
exports.listAllPreAuthKeys = function(callback) {
  apiRequest('GET', '/preauthkey', null, function(err, data) {
    if (err) return callback(err);
    callback(null, (data && data.preAuthKeys) || []);
  });
};

exports.createPreAuthKey = function(userId, opts, callback) {
  var body = {
    user: userId,
    reusable: opts.reusable || false,
    ephemeral: opts.ephemeral || false,
    expiration: opts.expiration || new Date(Date.now() + 3600 * 1000).toISOString(),
  };
  apiRequest('POST', '/preauthkey', body, callback);
};

// Headscale 0.28 identifies the key by its numeric id; any other field is ignored
exports.expirePreAuthKey = function(keyId, callback) {
  apiRequest('POST', '/preauthkey/expire', { id: String(keyId) }, callback);
};

// Server version: served at the root, not under /api/v1
exports.getVersion = function(callback) {
  httpRequest('GET', '/version', null, function(err, data) {
    if (err) return callback(err);
    callback(null, (data && typeof data.version === 'string' && data.version) || '');
  });
};

// Policy
exports.getPolicy = function(callback) {
  apiRequest('GET', '/policy', null, function(err, data) {
    if (err) return callback(err);
    callback(null, data || {});
  });
};
