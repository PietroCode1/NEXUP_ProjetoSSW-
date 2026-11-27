const { Op } = require('sequelize');
const Mensagem = require('../models/Mensagem');
const Vinculo = require('../models/Vinculo');
const Aluno = require('../models/Aluno');
const Personal = require('../models/Personal');
const Matricula = require('../models/Matricula');
const Usuario = require('../models/Usuario');

const formatar = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// descobre quem conversa com quem. O id do outro vem da URL (:id),
// o id de quem está logado vem sempre da sessão
function conversa(req, papel) {
  const u = req.session.usuario;
  const outro = Number(req.params.id);
  if (!Number.isInteger(outro) || outro < 1) return null;

  return papel === 'aluno'
    ? { AlunoId: u.alunoId, PersonalId: outro }
    : { AlunoId: outro, PersonalId: u.personalId };
}

// só pode conversar quem tem vínculo (o aluno escolheu o personal)
async function temVinculo(c) {
  if (!c || !c.AlunoId || !c.PersonalId) return false;
  return !!(await Vinculo.findOne({ where: { AlunoId: c.AlunoId, PersonalId: c.PersonalId } }));
}

// abre a tela do chat
exports.pagina = (papel) => async (req, res, next) => {
  try {
    const c = conversa(req, papel);
    if (!(await temVinculo(c))) return res.status(404).send('Conversa não encontrada');

    const outro = papel === 'aluno'
      ? await Personal.findByPk(c.PersonalId)
      : await Aluno.findByPk(c.AlunoId);

    // endereço base que o JavaScript da tela vai usar pra buscar e enviar
    const base = papel === 'aluno' ? '/chat/' + c.PersonalId : '/personal/chat/' + c.AlunoId;

    res.render(papel === 'aluno' ? 'aluno/chat' : 'personal/chat', { outro, base });
  } catch (e) {
    next(e);
  }
};

// devolve as mensagens em JSON (a tela chama isso de poucos em poucos segundos)
exports.mensagens = (papel) => async (req, res, next) => {
  try {
    const c = conversa(req, papel);
    if (!(await temVinculo(c))) return res.status(404).json({ erro: 'Conversa não encontrada' });

    // "depois" = id da última mensagem que a tela já mostrou
    const depois = Number(req.query.depois) || 0;
    const where = { AlunoId: c.AlunoId, PersonalId: c.PersonalId };
    if (depois > 0) where.id = { [Op.gt]: depois };

    // pega as 100 mais novas e depois põe na ordem certa
    const lista = await Mensagem.findAll({ where, order: [['id', 'DESC']], limit: 100 });
    lista.reverse();

    // as mensagens que a outra pessoa mandou agora contam como lidas
    const outro = papel === 'aluno' ? 'personal' : 'aluno';
    await Mensagem.update(
      { lida: true },
      { where: { AlunoId: c.AlunoId, PersonalId: c.PersonalId, remetente: outro, lida: false } }
    );

    res.json({
      mensagens: lista.map((m) => ({
        id: m.id,
        texto: m.texto,
        minha: m.remetente === papel,
        criadaEm: m.createdAt
      }))
    });
  } catch (e) {
    next(e);
  }
};

// grava uma mensagem nova
exports.enviar = (papel) => async (req, res, next) => {
  try {
    const c = conversa(req, papel);
    if (!(await temVinculo(c))) return res.status(404).json({ erro: 'Conversa não encontrada' });

    const texto = String(req.body.texto || '').trim();
    if (texto.length < 1 || texto.length > 500) {
      return res.status(400).json({ erro: 'A mensagem precisa ter de 1 a 500 letras.' });
    }

    // o aluno só envia se tiver plano ativo e dentro da validade (o personal sempre pode)
    if (papel === 'aluno') {
      const ativa = await Matricula.findOne({
        where: { AlunoId: c.AlunoId, situacao: 'ativa', dataFim: { [Op.gte]: formatar(new Date()) } }
      });
      if (!ativa) return res.status(403).json({ erro: 'Você precisa de um plano ativo pra enviar mensagens.' });
    }

    const m = await Mensagem.create({
      texto, remetente: papel, AlunoId: c.AlunoId, PersonalId: c.PersonalId
    });
    res.json({ ok: true, id: m.id });
  } catch (e) {
    next(e);
  }
};

// consulta se a outra pessoa está online
exports.status = (papel) => async (req, res, next) => {
  try {
    const c = conversa(req, papel);

    if (!(await temVinculo(c))) {
      return res.status(404).json({ erro: 'Conversa não encontrada' });
    }

    let usuarioOutro;

    if (papel === 'aluno') {
      // O aluno está conversando com um personal
      const personal = await Personal.findByPk(c.PersonalId);

      if (personal) {
        usuarioOutro = await Usuario.findByPk(personal.UsuarioId);
      }
    } else {
      // O personal está conversando com um aluno
      const aluno = await Aluno.findByPk(c.AlunoId);

      if (aluno) {
        usuarioOutro = await Usuario.findOne({
          where: {
            login: aluno.email,
            perfil: 'aluno'
          }
        });
      }
    }

    const agora = Date.now();

    const online = !!(
      usuarioOutro &&
      usuarioOutro.ativo &&
      usuarioOutro.ultimoAcesso &&
      agora - new Date(usuarioOutro.ultimoAcesso).getTime() < 60000
    );

    res.json({ online });
  } catch (e) {
    next(e);
  }
};