var express = require('express');
var api = require('../headscale-api');
var respond = require('./respond');
var maskKey = require('./mask-key');
var validate = require('./validate');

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
  var unit = req.body.expiryUnit;
  if (!validate.isId(req.body.userId)) return validate.reject(res, 'Choose a user for the key.');
  // The expiry is a whole number of hours or days; nothing is guessed for an invalid one
  if (!validate.isPositiveInteger(req.body.expiryValue) || (unit !== 'h' && unit !== 'd')) {
    return validate.reject(res, 'Expiry must be a whole number of hours or days, 1 or more.');
  }

  var ms     = Number(req.body.expiryValue) * (unit === 'd' ? 86400000 : 3600000);
  var expiry = new Date(Date.now() + ms);

  if (isNaN(expiry.getTime())) {
    return validate.reject(res, 'Expiry is too large.');
  }

  api.createPreAuthKey(req.body.userId, {
    reusable:   req.body.reusable === true,
    ephemeral:  req.body.ephemeral === true,
    expiration: expiry.toISOString(),
  }, function(err, data) {
    if (err) return res.status(502).json({ error: err.message });

    // Handle both response shapes: { preAuthKey: { key: ... } } and { key: ... }
    // This is the only time the full key is sent to the browser.
    var newKey = '';
    if (data) {
      if (data.preAuthKey && data.preAuthKey.key) newKey = data.preAuthKey.key;
      else if (data.key) newKey = data.key;
    }

    // A key that cannot be shown is useless: say so instead of reporting success
    if (typeof newKey !== 'string' || !newKey) {
      return res.status(502).json({ error: 'Headscale created a key but did not return it. Expire the new key in the list and create another.' });
    }
    res.json({ newKey: newKey });
  });
});

router.post('/:id/expire', function(req, res) {
  // Headscale reports success for an id that matches no key, so refuse anything that cannot be one
  if (!validate.isId(req.params.id)) return validate.reject(res, 'Invalid key ID.');
  api.expirePreAuthKey(req.params.id, respond(res));
});

module.exports = router;
