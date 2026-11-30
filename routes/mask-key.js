var VISIBLE_CHARS = 22;

/**
 * Truncates a pre-auth key so existing full keys never reach the browser.
 * @param preAuthKey Headscale pre-auth key object.
 * @return Copy of the object with a shortened `key`.
 */
module.exports = function maskKey(preAuthKey) {
  return Object.assign({}, preAuthKey, {
    key: String(preAuthKey.key || '').substring(0, VISIBLE_CHARS),
  });
};
