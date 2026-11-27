const express = require('express');
const router = express.Router();

const presenca = require('../controllers/presencaController');
const { estaLogado } = require('../middlewares/auth');

router.post('/presenca/atualizar', estaLogado, presenca.atualizar);

module.exports = router;