const express = require('express');
const router = express.Router();
const admin = require('../controllers/adminController');
const { soAdmin } = require('../middlewares/auth');

router.get('/admin', soAdmin, admin.painel);

// alunos
router.get('/admin/alunos', soAdmin, admin.listarAlunos);
router.get('/admin/alunos/:id', soAdmin, admin.verAluno);
router.get('/admin/alunos/:id/editar', soAdmin, admin.mostrarEditarAluno);
router.post('/admin/alunos/:id/editar', soAdmin, admin.salvarAluno);
router.post('/admin/alunos/:id/inativar', soAdmin, admin.inativarAluno);
router.post('/admin/alunos/:id/reativar', soAdmin, admin.reativarAluno);

// planos (a rota /novo precisa vir antes da /:id)
router.get('/admin/planos', soAdmin, admin.listarPlanos);
router.get('/admin/planos/novo', soAdmin, admin.mostrarNovoPlano);
router.post('/admin/planos/novo', soAdmin, admin.salvarPlano);
router.get('/admin/planos/:id/editar', soAdmin, admin.mostrarEditarPlano);
router.post('/admin/planos/:id/editar', soAdmin, admin.salvarPlano);

// personais
router.get('/admin/personais', soAdmin, admin.listarPersonais);
router.get('/admin/personais/novo', soAdmin, admin.mostrarNovoPersonal);
router.post('/admin/personais/novo', soAdmin, admin.salvarPersonal);
router.get('/admin/personais/:id/editar', soAdmin, admin.mostrarEditarPersonal);
router.post('/admin/personais/:id/editar', soAdmin, admin.salvarPersonal);
router.post('/admin/personais/:id/alternar', soAdmin, admin.alternarPersonal);

module.exports = router;
