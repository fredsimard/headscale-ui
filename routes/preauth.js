var express = require('express');
var api = require('../headscale-api');
var respond = require('./respond');
var maskKey = require('./mask-key');

var router = express.Router();

router.get('/', function(req, res) {
  api.listAllPreAuthKeys(respond(res, function(keys) {
    var allKeys = keys.map(function(k) {
      return Object.assign(maskKey(k), {
        userName: (k.user && (k.user.name || k.user.displayName)) || '',
      });
    });
    allKeys.sort(function(a, b) {
      return new Date(b.expiration || 0) - new Date(a.expiration || 0);
    });
    return { keys: allKeys };
  }));
});

router.post('/', function(req, res) {
  var value  = Math.max(parseInt(req.body.expiryValue, 10) || 1, 1);
  var unit   = req.body.expiryUnit === 'd' ? 'd' : 'h';
  var ms     = value * (unit === 'd' ? 86400000 : 3600000);
  var expiry = new Date(Date.now() + ms);

  if (isNaN(expiry.getTime())) {
    return res.status(400).json({ error: 'Expiry is too large.' });
  }

  api.createPreAuthKey(req.body.userId, {
    reusable:   req.body.reusable === true,
    ephemeral:  req.body.ephemeral === true,
    expiration: expiry.toISOString(),
  }, respond(res, function(data) {
    // Handle both response shapes: { preAuthKey: { key: ... } } and { key: ... }
    // This is the only time the full key is sent to the browser.
    var newKey = '';
    if (data) {
      if (data.preAuthKey && data.preAuthKey.key) newKey = data.preAuthKey.key;
      else if (data.key) newKey = data.key;
    }
    return { newKey: newKey };
  }));
});

router.post('/:id/expire', function(req, res) {
  // Headscale reports success for an id that matches no key, so refuse anything that cannot be one
  if (!/^[1-9]\d*$/.test(req.params.id)) {
    return res.status(400).json({ error: 'Invalid key ID.' });
  }
  api.expirePreAuthKey(req.params.id, respond(res));
});

module.exports = router;
