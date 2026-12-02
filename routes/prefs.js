var express = require('express');
var prefsStore = require('../prefs-store');

var router = express.Router();

var SERVER_TZ    = 'America/Toronto';
// The runtime's list holds regional zones only, so UTC is added by hand
var ALL_TZ       = ['UTC'].concat(Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : [SERVER_TZ])
  .filter(function(zone, index, zones) { return zones.indexOf(zone) === index; });
var TIME_FORMATS = ['12h', '24h'];
var DATE_FORMATS = ['long', 'medium', 'short', 'relative'];

/**
 * Builds the preferences payload sent to the browser.
 * @return Current preferences plus the available time zones.
 */
function payload() {
  var prefs = prefsStore.getAll();
  return {
    prefs: {
      timezone:      prefs.timezone      || SERVER_TZ,
      timeFormat:    prefs.timeFormat    || '12h',
      dateFormat:    prefs.dateFormat    || 'medium',
      headscaleFqdn: prefs.headscaleFqdn || '',
      theme:         prefs.theme         || 'light',
    },
    serverTz: SERVER_TZ,
    timezones: ALL_TZ,
  };
}

router.get('/', function(req, res) {
  res.json(payload());
});

// Accepted fields, each with the test its value must pass
var FIELDS = {
  timezone:      function(value) { return ALL_TZ.includes(value); },
  timeFormat:    function(value) { return TIME_FORMATS.includes(value); },
  dateFormat:    function(value) { return DATE_FORMATS.includes(value); },
  theme:         function(value) { return value === 'dark' || value === 'light'; },
  headscaleFqdn: function(value) { return typeof value === 'string'; },
};

// Partial update: only the fields present in the body change. An invalid value
// or a failed write is an error, so the browser never reports a save that did not happen.
router.put('/', function(req, res) {
  var updates = {};
  var invalid = [];

  Object.keys(FIELDS).forEach(function(field) {
    var value = req.body[field];
    if (value === undefined) return;
    if (!FIELDS[field](value)) return invalid.push(field);
    updates[field] = value.trim();
  });

  if (invalid.length) {
    return res.status(400).json({ error: 'Invalid value for: ' + invalid.join(', ') + '.' });
  }

  if (Object.keys(updates).length) {
    try {
      prefsStore.merge(updates);
    } catch(e) {
      console.error('Failed to write prefs file:', e.message);
      return res.status(500).json({ error: 'Preferences could not be saved on the server.' });
    }
  }
  res.json(payload());
});

module.exports = router;
