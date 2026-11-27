const Personal = require('../models/Personal');
const Vinculo = require('../models/Vinculo');
const Aluno = require('../models/Aluno');
const Treino = require('../models/Treino');
const ExercicioTreino = require('../models/ExercicioTreino');
const Mensagem = require('../models/Mensagem');

// ---------- painel do personal (/personal) ----------
exports.painel = async (req, res, next) => {
  try {
    // pega o personal que está logado (o id vem da sessão, que o login guardou)
    const personalId = req.session.usuario.personalId;
    const personal = await Personal.findByPk(personalId);
    if (!personal) return res.status(404).send('Personal não encontrado');

    // números que aparecem nos quadradinhos do painel
    const totalAlunos = await Vinculo.count({ where: { PersonalId: personalId } });
    const treinosCriados = await Treino.count({ where: { PersonalId: personalId } });
    const mensagensNovas = await Mensagem.count({
      where: { PersonalId: personalId, remetente: 'aluno', lida: false }
    });

    res.render('personal/painel', { personal, totalAlunos, treinosCriados, mensagensNovas });
  } catch (e) {
    next(e);
  }
};

// ---------- lista dos alunos desse personal ----------
exports.alunos = async (req, res, next) => {
  try {
    const vinculos = await Vinculo.findAll({
      where: { PersonalId: req.session.usuario.personalId }, // vem da sessão, não do formulário
      include: [Aluno],
      order: [['createdAt', 'DESC']]
    });
        // quantas mensagens novas cada aluno mandou
    const novas = {};
    for (const v of vinculos) {
      novas[v.AlunoId] = await Mensagem.count({
        where: { AlunoId: v.AlunoId, PersonalId: req.session.usuario.personalId, remetente: 'aluno', lida: false }
      });
    }

    res.render('personal/alunos', { vinculos, novas });
  } catch (e) {
    next(e);
  }
};

// ---------- treinos ----------

// só devolve o aluno se ele for mesmo deste personal
async function alunoDoPersonal(req) {
  const alunoId = Number(req.params.id);
  if (!Number.isInteger(alunoId) || alunoId < 1) return null;

  const vinculo = await Vinculo.findOne({
    where: { PersonalId: req.session.usuario.personalId, AlunoId: alunoId },
    include: [Aluno]
  });
  return vinculo ? vinculo.Aluno : null;
}

// só devolve o treino se ele foi criado por este personal
async function treinoDoPersonal(req) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return null;

  return Treino.findOne({ where: { id, PersonalId: req.session.usuario.personalId } });
}

// monta a tela do aluno (usada no começo e quando dá erro de formulário)
async function mostrarAluno(req, res, aluno, erro = null, status = 200) {
  const treinos = await Treino.findAll({
    where: { AlunoId: aluno.id, PersonalId: req.session.usuario.personalId },
    include: [ExercicioTreino],
    order: [['createdAt', 'DESC'], [ExercicioTreino, 'id', 'ASC']]
  });
  res.status(status).render('personal/aluno', { aluno, treinos, erro });
}

exports.verAluno = async (req, res, next) => {
  try {
    const aluno = await alunoDoPersonal(req);
    if (!aluno) return res.status(404).send('Aluno não encontrado');
    await mostrarAluno(req, res, aluno);
  } catch (e) {
    next(e);
  }
};

exports.criarTreino = async (req, res, next) => {
  try {
    const aluno = await alunoDoPersonal(req);
    if (!aluno) return res.status(404).send('Aluno não encontrado');

    const nome = String(req.body.nome || '').trim();
    const observacao = String(req.body.observacao || '').trim();

    if (nome.length < 3 || nome.length > 100) {
      return mostrarAluno(req, res, aluno, 'O nome do treino precisa ter entre 3 e 100 letras.', 400);
    }
    if (observacao.length > 300) {
      return mostrarAluno(req, res, aluno, 'A observação pode ter no máximo 300 letras.', 400);
    }

    await Treino.create({
      nome,
      observacao: observacao || null,
      AlunoId: aluno.id,
      PersonalId: req.session.usuario.personalId
    });

    res.redirect('/personal/alunos/' + aluno.id);
  } catch (e) {
    next(e);
  }
};

exports.adicionarExercicio = async (req, res, next) => {
  try {
    const treino = await treinoDoPersonal(req);
    if (!treino) return res.status(404).send('Treino não encontrado');

    const aluno = await Aluno.findByPk(treino.AlunoId);
    const voltar = (erro) => mostrarAluno(req, res, aluno, erro, 400);

    const exercicio = String(req.body.exercicio || '').trim();
    const series = Number(req.body.series);
    const repeticoes = String(req.body.repeticoes || '').trim();
    const carga = String(req.body.carga || '').trim();
    const descanso = String(req.body.descanso || '').trim();

    if (exercicio.length < 2 || exercicio.length > 100) return voltar('Escreva o nome do exercício (2 a 100 letras).');
    if (!Number.isInteger(series) || series < 1 || series > 20) return voltar('As séries precisam ser um número de 1 a 20.');
    if (repeticoes.length < 1 || repeticoes.length > 20) return voltar('Escreva as repetições (ex: 12 ou 8 a 12).');
    if (carga.length > 20) return voltar('A carga pode ter no máximo 20 letras.');
    if (descanso.length > 20) return voltar('O descanso pode ter no máximo 20 letras.');

    await ExercicioTreino.create({
      exercicio, series, repeticoes,
      carga: carga || null,
      descanso: descanso || null,
      TreinoId: treino.id
    });

    res.redirect('/personal/alunos/' + treino.AlunoId);
  } catch (e) {
    next(e);
  }
};

exports.excluirExercicio = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) return res.status(404).send('Exercício não encontrado');

    const exercicio = await ExercicioTreino.findByPk(id, { include: [Treino] });
    // confere se o treino desse exercício é deste personal
    if (!exercicio || exercicio.Treino.PersonalId !== req.session.usuario.personalId) {
      return res.status(404).send('Exercício não encontrado');
    }

    const alunoId = exercicio.Treino.AlunoId;
    await exercicio.destroy();
    res.redirect('/personal/alunos/' + alunoId);
  } catch (e) {
    next(e);
  }
};

exports.excluirTreino = async (req, res, next) => {
  try {
    const treino = await treinoDoPersonal(req);
    if (!treino) return res.status(404).send('Treino não encontrado');

    // apaga primeiro os exercícios, depois o treino
    await ExercicioTreino.destroy({ where: { TreinoId: treino.id } });
    await treino.destroy();

    res.redirect('/personal/alunos/' + treino.AlunoId);
  } catch (e) {
    next(e);
  }
};