const express = require('express');
const router = express.Router();
const aluno = require('../controllers/alunoController');
const { estaLogado } = require('../middlewares/auth');

router.get('/home', estaLogado, aluno.painel);
router.post('/checkin', estaLogado, aluno.checkin);
router.get('/planos', estaLogado, aluno.planos);
router.post('/matricular', estaLogado, aluno.matricular);
router.get('/pagamentos', estaLogado, aluno.pagamentos);
router.post('/pagar', estaLogado, aluno.pagar);
router.get('/meus-dados', estaLogado, aluno.verDados);
router.post('/meus-dados', estaLogado, aluno.salvarDados);
router.post('/checkin', estaLogado, aluno.checkin);
router.get('/personais', estaLogado, aluno.personais);
router.post('/personais/contato', estaLogado, aluno.contatarPersonal);
router.post('/personais/escolher', estaLogado, aluno.escolherPersonal);
router.get('/meus-treinos', estaLogado, aluno.treinos);


module.exports = router;