var express = require('express');
var api = require('../headscale-api');
var respond = require('./respond');

var router = express.Router();

router.get('/', function(req, res) {
  api.listUsers(respond(res, function(users) { return { users: users }; }));
});

router.post('/', function(req, res) {
  api.createUser(req.body.name, respond(res));
});

router.post('/:id/rename', function(req, res) {
  api.renameUser(req.params.id, req.body.newName, respond(res));
});

router.delete('/:id', function(req, res) {
  api.deleteUser(req.params.id, respond(res));
});

module.exports = router;
