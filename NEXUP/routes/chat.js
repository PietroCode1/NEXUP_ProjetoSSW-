const express = require('express');
const router = express.Router();
const chat = require('../controllers/chatController');
const { estaLogado, soPersonal } = require('../middlewares/auth');

router.get('/chat/:id', estaLogado, chat.pagina('aluno'));
router.get('/chat/:id/mensagens', estaLogado, chat.mensagens('aluno'));
router.post('/chat/:id/enviar', estaLogado, chat.enviar('aluno'));
router.get('/chat/:id/status', estaLogado, chat.status('aluno'));

router.get('/personal/chat/:id', soPersonal, chat.pagina('personal'));
router.get('/personal/chat/:id/mensagens', soPersonal, chat.mensagens('personal'));
router.post('/personal/chat/:id/enviar', soPersonal, chat.enviar('personal'));
router.get('/personal/chat/:id/status', soPersonal, chat.status('personal'));

module.exports = router;