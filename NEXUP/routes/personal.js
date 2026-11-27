const express = require('express');
const router = express.Router();
const personal = require('../controllers/personalController');
const { soPersonal } = require('../middlewares/auth');

router.get('/personal', soPersonal, personal.painel);
router.get('/personal/alunos', soPersonal, personal.alunos);
router.get('/personal/alunos/:id', soPersonal, personal.verAluno);
router.post('/personal/alunos/:id/treinos', soPersonal, personal.criarTreino);

router.post('/personal/treinos/:id/exercicios', soPersonal, personal.adicionarExercicio);
router.post('/personal/treinos/:id/excluir', soPersonal, personal.excluirTreino);
router.post('/personal/exercicios/:id/excluir', soPersonal, personal.excluirExercicio);

module.exports = router;

