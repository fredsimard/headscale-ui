var express = require('express');
var prefsStore = require('../prefs-store');

var router = express.Router();

var SERVER_TZ    = 'America/Toronto';
var ALL_TZ       = Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : [SERVER_TZ];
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

// Partial update: only the fields present in the body change
router.put('/', function(req, res) {
  var updates = {};
  var tz = req.body.timezone;
  if (tz && ALL_TZ.includes(tz))                  updates.timezone   = tz;
  if (TIME_FORMATS.includes(req.body.timeFormat)) updates.timeFormat = req.body.timeFormat;
  if (DATE_FORMATS.includes(req.body.dateFormat)) updates.dateFormat = req.body.dateFormat;
  if (req.body.theme === 'dark' || req.body.theme === 'light') updates.theme = req.body.theme;
  if (typeof req.body.headscaleFqdn === 'string') updates.headscaleFqdn = req.body.headscaleFqdn.trim();
  prefsStore.merge(updates);
  res.json(payload());
});

module.exports = router;
