var express = require('express');
var api = require('../headscale-api');
var respond = require('./respond');
var validate = require('./validate');

var router = express.Router();

router.get('/', function(req, res) {
  api.listUsers(respond(res, function(users) { return { users: users }; }));
});

// Headscale applies its own rules to the name; here only its presence is checked
router.post('/', function(req, res) {
  var name = validate.text(req.body.name);
  if (!name) return validate.reject(res, 'A username is required.');
  api.createUser(name, respond(res));
});

router.post('/:id/rename', function(req, res) {
  var newName = validate.text(req.body.newName);
  if (!validate.isId(req.params.id)) return validate.reject(res, 'Invalid user ID.');
  if (!newName) return validate.reject(res, 'A new username is required.');
  if (validate.isPathStep(newName)) return validate.reject(res, 'The username cannot be "." or "..".');
  api.renameUser(req.params.id, newName, respond(res));
});

router.delete('/:id', function(req, res) {
  if (!validate.isId(req.params.id)) return validate.reject(res, 'Invalid user ID.');
  api.deleteUser(req.params.id, respond(res));
});

module.exports = router;
