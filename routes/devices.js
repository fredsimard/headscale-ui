var express = require('express');
var api = require('../headscale-api');
var respond = require('./respond');
var maskKey = require('./mask-key');
var validate = require('./validate');

var router = express.Router();

router.get('/', function(req, res) {
  api.listNodes(respond(res, function(nodes) {
    return {
      nodes: nodes.map(function(node) {
        if (!node.preAuthKey) return node;
        return Object.assign({}, node, { preAuthKey: maskKey(node.preAuthKey) });
      }),
    };
  }));
});

router.post('/register', function(req, res) {
  var user = validate.text(req.body.user);
  var key = validate.text(req.body.key);
  if (!user || !key) return validate.reject(res, 'A user and an Auth ID are required.');
  api.registerNode(user, key, respond(res));
});

router.post('/:id/rename', function(req, res) {
  var newName = validate.text(req.body.newName);
  if (!validate.isId(req.params.id)) return validate.reject(res, 'Invalid device ID.');
  if (!newName) return validate.reject(res, 'A new name is required.');
  if (validate.isPathStep(newName)) return validate.reject(res, 'The name cannot be "." or "..".');
  api.renameNode(req.params.id, newName, respond(res));
});

router.delete('/:id', function(req, res) {
  if (!validate.isId(req.params.id)) return validate.reject(res, 'Invalid device ID.');
  api.deleteNode(req.params.id, respond(res));
});

module.exports = router;
