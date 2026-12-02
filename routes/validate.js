/**
 * Reads a text field from a request body.
 * @param value Raw body value.
 * @return The trimmed string, or '' when the value is missing or not a string.
 */
exports.text = function text(value) {
  return typeof value === 'string' ? value.trim() : '';
};

/**
 * Tells whether a value is a whole number, 1 or more.
 * @param value Path parameter or body value, as a string or number.
 * @return True for values such as 7 or "24"; false for 0, "1.5", "abc" or other types.
 */
function isPositiveInteger(value) {
  return (typeof value === 'string' || typeof value === 'number') && /^[1-9]\d*$/.test(String(value));
}

exports.isPositiveInteger = isPositiveInteger;

// Headscale ids are positive integers
exports.isId = isPositiveInteger;

/**
 * Tells whether a name would act as a path step when placed in a Headscale URL,
 * where "." means "here" and ".." means "one level up".
 * @param name Trimmed name.
 * @return True for "." and "..".
 */
exports.isPathStep = function isPathStep(name) {
  return name === '.' || name === '..';
};

/**
 * Answers 400 with a message for the user.
 * @param res Express response.
 * @param message What is wrong with the request.
 */
exports.reject = function reject(res, message) {
  res.status(400).json({ error: message });
};
