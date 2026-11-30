/**
 * Rejects API requests that have no signed-in session.
 * @param req Request. @param res Response. @param next Continuation.
 */
module.exports = function requireAuth(req, res, next) {
  if (req.session && req.session.user) {
    return next();
  }
  res.status(401).json({ error: 'Not signed in.' });
};
