const DATE_STYLES = {
  long: { dateStyle: 'long', timeStyle: 'medium' },
  medium: { dateStyle: 'medium', timeStyle: 'short' },
  short: { dateStyle: 'short', timeStyle: 'short' },
};

/**
 * Tells whether a Headscale timestamp is real (it uses year 1 or epoch for "unset").
 * @param value ISO timestamp or empty.
 * @return True when the value is a meaningful date.
 */
export function isRealDate(value) {
  if (!value) return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.getFullYear() > 1970;
}

/**
 * Tells whether a timestamp is a real date in the past.
 * @param value ISO timestamp or empty.
 * @return True when expired.
 */
export function isPast(value) {
  return isRealDate(value) && new Date(value).getTime() < Date.now();
}

/**
 * Names a user in a picker. Headscale allows users with the same name, or with
 * none, across identity providers; those get their ID appended so they can be told apart.
 * @param user User from the API.
 * @param all Every user offered in the same picker.
 * @return Label such as "alice" or "alice (ID 7)".
 */
export function userLabel(user, all) {
  const base = (u) => u.name || u.displayName || u.email || 'Unnamed user';
  const name = base(user);
  const shared = all.filter((u) => base(u) === name).length > 1;
  return shared || !user.name ? `${name} (ID ${user.id})` : name;
}

/**
 * Describes a past date relative to now.
 * @param date A date that is not in the future.
 * @return Text such as "2 days and 3 hours ago".
 */
function relativeDate(date) {
  const mins = Math.floor((Date.now() - date.getTime()) / 60000);
  const hours = Math.floor(mins / 60);
  const days = Math.floor(hours / 24);
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

  if (mins < 1) return 'just now';
  if (hours < 1) return `${plural(mins, 'minute')} ago`;
  if (days < 1) {
    const rest = mins % 60;
    return rest ? `${plural(hours, 'hour')} and ${plural(rest, 'minute')} ago` : `${plural(hours, 'hour')} ago`;
  }
  if (days < 7) {
    const rest = hours % 24;
    return rest ? `${plural(days, 'day')} and ${plural(rest, 'hour')} ago` : `${plural(days, 'day')} ago`;
  }
  // One week or more: no time detail
  if (days >= 365.25) return `${plural(Math.floor(days / 365.25), 'year')} ago`;
  if (days >= 30.44) return `${plural(Math.floor(days / 30.44), 'month')} ago`;
  return `${plural(Math.floor(days / 7), 'week')} ago`;
}

/**
 * Formats a timestamp according to the saved preferences.
 * @param value ISO timestamp or empty.
 * @param prefs Object with timezone, timeFormat and dateFormat.
 * @return Formatted text, or an em dash when unset.
 */
export function formatDate(value, prefs) {
  if (!isRealDate(value)) return '—';
  const date = new Date(value);
  let style = DATE_STYLES[prefs.dateFormat] || DATE_STYLES.medium;

  if (prefs.dateFormat === 'relative') {
    // Relative wording only covers the past; future dates use the long form
    if (date.getTime() <= Date.now()) return relativeDate(date);
    style = DATE_STYLES.long;
  }

  const options = { ...style, hour12: prefs.timeFormat !== '24h' };
  try {
    return date.toLocaleString('en-US', { ...options, timeZone: prefs.timezone || undefined });
  } catch {
    // The server's zone list can be newer than this browser's: show local time instead of failing
    return date.toLocaleString('en-US', options);
  }
}
