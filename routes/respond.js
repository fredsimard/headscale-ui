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

    // A mapper that meets data it does not expect must still produce an answer
    var body;
    try {
      body = shape ? shape(data) : { ok: true };
    } catch(e) {
      console.error('Unexpected response from Headscale:', e);
      return res.status(502).json({ error: 'Unexpected response from Headscale.' });
    }
    res.json(body);
  };
};
