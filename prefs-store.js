// Persistent preferences stored as a JSON file on disk.
// Single-admin app so one global prefs object is sufficient.

var fs = require('fs');
var path = require('path');

var PREFS_PATH = process.env.PREFS_PATH || path.join(__dirname, 'data', 'prefs.json');

var DEFAULTS = {
  timezone:      'America/Toronto',
  timeFormat:    '12h',
  dateFormat:    'medium',
  headscaleFqdn: '',
  theme:         'light',
};

var _cache = null;

function load() {
  if (_cache) return _cache;
  try {
    var raw = fs.readFileSync(PREFS_PATH, 'utf8');
    _cache = Object.assign({}, DEFAULTS, JSON.parse(raw));
  } catch(e) {
    // A missing file is normal on first run; anything else means saved preferences were lost
    if (e.code !== 'ENOENT') console.error('Could not read prefs file, using defaults:', e.message);
    _cache = Object.assign({}, DEFAULTS);
  }
  return _cache;
}

/**
 * Writes the preferences to disk and makes them current only once that succeeded.
 * The file is replaced in one step, so a crash cannot leave it half written.
 * @param prefs Complete preferences object.
 * @return The saved preferences; throws when the file cannot be written.
 */
function save(prefs) {
  var next = Object.assign({}, DEFAULTS, prefs);
  var tmp = PREFS_PATH + '.tmp';
  fs.mkdirSync(path.dirname(PREFS_PATH), { recursive: true });
  fs.writeFileSync(tmp, JSON.stringify(next, null, 2), 'utf8');
  fs.renameSync(tmp, PREFS_PATH);
  _cache = next;
  return _cache;
}

function get(key) {
  var p = load();
  return p[key] !== undefined ? p[key] : DEFAULTS[key];
}

function getAll() {
  return load();
}

// set and merge work on a copy, so a failed write leaves the current preferences untouched
function set(key, value) {
  var next = Object.assign({}, load());
  next[key] = value;
  return save(next);
}

function merge(obj) {
  return save(Object.assign({}, load(), obj));
}

module.exports = {
  load:    load,
  save:    save,
  get:     get,
  getAll:  getAll,
  set:     set,
  merge:   merge,
  DEFAULTS: DEFAULTS,
};
