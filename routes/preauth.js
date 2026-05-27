var express = require('express');
var api = require('../headscale-api');

var router = express.Router();

// Shared helper — fetch users + all keys and render
function renderPage(req, res, extra) {
  var newKey = req.session.newKey || null;
  if (newKey) {
    delete req.session.newKey;
    req.session.save(function() {});
  }

  api.listUsers(function(err, users) {
    if (err) {
      return res.render('preauth', Object.assign({
        title: 'Pre-Auth Keys',
        users: [],
        keys: [],
        defaultUser: '',
        defaultUserId: '',
        newKey: null,
        error: err.message,
        success: null,
      }, extra));
    }

    users = users || [];

    var defaultUser   = req.query.user || (users.length > 0 ? users[0].name : '');
    var defaultUserObj = users.find(function(u) { return u.name === defaultUser; }) || users[0];
    var defaultUserId = defaultUserObj ? defaultUserObj.id : '';

    if (users.length === 0) {
      return res.render('preauth', Object.assign({
        title: 'Pre-Auth Keys',
        users: [],
        keys: [],
        defaultUser: '',
        defaultUserId: '',
        newKey: newKey,
        error: req.query.error || null,
        success: req.query.success || null,
      }, extra));
    }

    api.listAllPreAuthKeys(function(keyErr, keys) {
      var allKeys = [];
      if (!keyErr && keys) {
        keys.forEach(function(k) {
          var userName = (k.user && (k.user.name || k.user.displayName)) || '';
          var userId   = (k.user && k.user.id) || '';
          allKeys.push(Object.assign({}, k, { userName: userName, userId: userId }));
        });
      }
      allKeys.sort(function(a, b) {
        return new Date(b.expiration || 0) - new Date(a.expiration || 0);
      });
      res.render('preauth', Object.assign({
        title: 'Pre-Auth Keys',
        users: users,
        keys: allKeys,
        defaultUser: defaultUser,
        defaultUserId: defaultUserId,
        newKey: newKey,
        error: keyErr ? keyErr.message : (req.query.error || null),
        success: req.query.success || null,
      }, extra));
    });
  });
}

router.get('/', function(req, res) {
  renderPage(req, res, {});
});

router.post('/create', function(req, res) {
  var user   = req.body.user;
  var userId = req.body.userId;
  var value  = parseInt(req.body.expiry_value, 10) || 1;
  var unit   = req.body.expiry_unit === 'd' ? 'd' : 'h';
  var ms     = value * (unit === 'd' ? 86400000 : 3600000);
  var expiration = new Date(Date.now() + ms).toISOString();

  api.createPreAuthKey(userId, {
    reusable:   req.body.reusable  === 'on',
    ephemeral:  req.body.ephemeral === 'on',
    expiration: expiration,
  }, function(err, data) {
    if (err) return res.redirect('/preauth?user=' + encodeURIComponent(user) + '&error=' + encodeURIComponent(err.message));

    // Handle both response shapes: { preAuthKey: { key: ... } } and { key: ... }
    var newKey = '';
    if (data) {
      if (data.preAuthKey && data.preAuthKey.key) newKey = data.preAuthKey.key;
      else if (data.key) newKey = data.key;
    }
    req.session.newKey = newKey;
    req.session.save(function() {
      res.redirect('/preauth?user=' + encodeURIComponent(user) + '&success=Pre-auth key created.');
    });
  });
});

router.post('/expire', function(req, res) {
  var user = req.body.user || '';
  api.expirePreAuthKey(req.body.keyId, function(err) {
    if (err) return res.redirect('/preauth?user=' + encodeURIComponent(user) + '&error=' + encodeURIComponent(err.message));
    res.redirect('/preauth?user=' + encodeURIComponent(user) + '&success=Key expired.');
  });
});

module.exports = router;
