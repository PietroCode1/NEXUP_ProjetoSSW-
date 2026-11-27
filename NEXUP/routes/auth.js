const express = require('express');
const router = express.Router();
const auth = require('../controllers/authController');

router.get('/login', auth.mostrarLogin);
router.post('/login', auth.login);
router.post('/logout', auth.logout);

router.get('/cadastro', auth.mostrarCadastro);
router.post('/cadastro', auth.cadastrar);
router.get('/esqueci-senha', auth.mostrarEsqueci);
router.post('/esqueci-senha', auth.esqueci);


module.exports = router;
