var express = require('express');
var api = require('../headscale-api');
var respond = require('./respond');
var maskKey = require('./mask-key');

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
  api.registerNode(req.body.user, req.body.key, respond(res));
});

router.post('/:id/rename', function(req, res) {
  api.renameNode(req.params.id, req.body.newName, respond(res));
});

router.delete('/:id', function(req, res) {
  api.deleteNode(req.params.id, respond(res));
});

module.exports = router;
