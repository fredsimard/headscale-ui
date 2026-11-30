var express = require('express');
var api = require('../headscale-api');

var router = express.Router();

// Footer info: ACL policy flag and Headscale version. Errors never fail the
// request; a failed lookup reads as "no policy" or an unknown version.
router.get('/', function(req, res) {
  var status = { policyActive: false, headscaleVersion: '' };
  var pending = 2;

  /** Sends the response once both lookups have answered. */
  function finish() {
    pending -= 1;
    if (pending === 0) res.json(status);
  }

  api.getPolicy(function(err, data) {
    status.policyActive = Boolean(!err && data && typeof data.policy === 'string' && data.policy.trim());
    finish();
  });

  api.getVersion(function(err, version) {
    if (!err) status.headscaleVersion = version;
    finish();
  });
});

module.exports = router;
