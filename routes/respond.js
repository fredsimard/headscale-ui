/**
 * Builds a headscale-api callback that answers the request with JSON.
 * Upstream failures are always 502, so a Headscale 401 (bad API key) is never
 * mistaken by the browser for an expired UI session.
 * @param res Express response.
 * @param shape Optional mapper from API data to the response body.
 * @return Node-style callback (err, data).
 */
module.exports = function respond(res, shape) {
  return function(err, data) {
    if (err) return res.status(502).json({ error: err.message });
    res.json(shape ? shape(data) : { ok: true });
  };
};
