const { Op } = require('sequelize');
const sequelize = require('../database/config');
const Aluno = require('../models/Aluno');
const Plano = require('../models/Plano');
const Matricula = require('../models/Matricula');
const Pagamento = require('../models/Pagamento');
const Checkin = require('../models/Checkin');
const Personal = require('../models/Personal');
const ContatoPersonal = require('../models/ContatoPersonal');
const Vinculo = require('../models/Vinculo');
const Treino = require('../models/Treino');
const ExercicioTreino = require('../models/ExercicioTreino');


// transforma a data em "2026-11-05"
const formatar = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// ---------- painel do aluno (/home) ----------
exports.painel = async (req, res, next) => {
  try {
    const u = req.session.usuario;
    if (u.perfil === 'admin') return res.redirect('/admin');
    if (u.perfil === 'personal') return res.redirect('/personal');

    // pega a matrícula mais recente do aluno, já com os dados do plano
    const matricula = u.alunoId
      ? await Matricula.findOne({
          where: { AlunoId: u.alunoId },
          include: [Plano],
          order: [['createdAt', 'DESC']]
        })
      : null;

    // pega o pagamento pendente mais próximo
    const proximoPagamento = matricula
      ? await Pagamento.findOne({
          where: { MatriculaId: matricula.id, situacao: 'pendente' },
          order: [['dataVencimento', 'ASC']]
        })
      : null;

    // quantos dias faltam pro plano vencer (só faz sentido se já está ativo)
    let diasRestantes = null;
    if (matricula && matricula.situacao === 'ativa') {
      const hoje = new Date();
      hoje.setHours(0, 0, 0, 0);
      const fim = new Date(matricula.dataFim + 'T00:00:00');
      diasRestantes = Math.round((fim - hoje) / 86400000);
    }

    // check-in e contadores de treino
    let checkinHoje = false;
    let treinosMes = 0;
    let treinosTotal = 0;
    if (u.alunoId) {
      const hoje = new Date();
      const hojeTexto = formatar(hoje);
      const inicioMes = formatar(new Date(hoje.getFullYear(), hoje.getMonth(), 1));

      checkinHoje = !!(await Checkin.findOne({ where: { AlunoId: u.alunoId, data: hojeTexto } }));
      treinosMes = await Checkin.count({ where: { AlunoId: u.alunoId, data: { [Op.gte]: inicioMes } } });
      treinosTotal = await Checkin.count({ where: { AlunoId: u.alunoId } });
    }

    res.render('aluno/painel', {
      matricula, proximoPagamento, diasRestantes, checkinHoje, treinosMes, treinosTotal
    });
  } catch (e) {
    next(e);
  }
};

// ---------- check-in (registra que o aluno treinou hoje) ----------
exports.checkin = async (req, res, next) => {
  try {
    const alunoId = req.session.usuario.alunoId;
    if (!alunoId) return res.redirect('/login');

    // só quem tem plano ativo e dentro da validade pode fazer check-in
    const matricula = await Matricula.findOne({
      where: { AlunoId: alunoId, situacao: 'ativa' }
    });
    const hoje = formatar(new Date());
    if (!matricula || matricula.dataFim < hoje) return res.redirect('/home');

    // um check-in por dia
    const jaFez = await Checkin.findOne({ where: { AlunoId: alunoId, data: hoje } });
    if (!jaFez) await Checkin.create({ AlunoId: alunoId, data: hoje });

    res.redirect('/home');
  } catch (e) {
    next(e);
  }
};

// ---------- tela de planos ----------
exports.planos = async (req, res, next) => {
  try {
    const planos = await Plano.findAll({ order: [['valor', 'ASC']] });
    res.render('aluno/planos', { planos, erro: null });
  } catch (e) {
    next(e);
  }
};

// ---------- escolher um plano (cria matrícula + 1º pagamento) ----------
exports.matricular = async (req, res, next) => {
  try {
    const alunoId = req.session.usuario.alunoId;
    if (!alunoId) return res.redirect('/login');

    const planos = await Plano.findAll({ order: [['valor', 'ASC']] });
    const voltar = (erro) => res.status(400).render('aluno/planos', { planos, erro });

    const plano = await Plano.findByPk(Number(req.body.planoId));
    if (!plano) return voltar('Plano inválido.');

    // plano já pago (ativo) não pode ser trocado
    const ativa = await Matricula.findOne({
      where: { AlunoId: alunoId, situacao: 'ativa' }
    });
    if (ativa) return voltar('Você já tem um plano ativo.');

    const inicio = new Date();
    const fim = new Date();
    fim.setMonth(fim.getMonth() + Math.round(plano.duracaoMeses));

    const t = await sequelize.transaction();
    try {
      // se tinha uma matrícula pendente, cancela ela e os pagamentos dela
      const pendentes = await Matricula.findAll({
        where: { AlunoId: alunoId, situacao: 'pendente' },
        transaction: t
      });
      for (const m of pendentes) {
        await m.update({ situacao: 'cancelada' }, { transaction: t });
        await Pagamento.update(
          { situacao: 'cancelado' },
          { where: { MatriculaId: m.id, situacao: 'pendente' }, transaction: t }
        );
      }

      const matricula = await Matricula.create({
        dataInicio: formatar(inicio),
        dataFim: formatar(fim),
        valor: plano.valor,
        situacao: 'pendente',
        AlunoId: alunoId,
        PlanoId: plano.id
      }, { transaction: t });

      // já cria o primeiro pagamento, vencendo hoje
      await Pagamento.create({
        valor: plano.valor,
        dataVencimento: formatar(inicio),
        MatriculaId: matricula.id
      }, { transaction: t });

      await t.commit();
    } catch (e) {
      await t.rollback();
      throw e;
    }

    res.redirect('/home');
  } catch (e) {
    next(e);
  }
};

// ---------- histórico de pagamentos ----------
exports.pagamentos = async (req, res, next) => {
  try {
    const alunoId = req.session.usuario.alunoId;
    if (!alunoId) return res.redirect('/login');

    const lista = await Pagamento.findAll({
      include: [{ model: Matricula, where: { AlunoId: alunoId }, include: [Plano] }],
      order: [['dataVencimento', 'DESC'], ['id', 'DESC']]
    });

    res.render('aluno/pagamentos', { lista, erro: null });
  } catch (e) {
    next(e);
  }
};

// ---------- pagar (simulado): pagamento vira "pago" e a matrícula vira "ativa" ----------
exports.pagar = async (req, res, next) => {
  try {
    const alunoId = req.session.usuario.alunoId;
    if (!alunoId) return res.redirect('/login');

    const forma = String(req.body.forma || '');
    if (!['pix', 'cartao', 'boleto'].includes(forma)) return res.redirect('/pagamentos');

    // só acha o pagamento se ele for do aluno logado e ainda estiver pendente
    const pagamento = await Pagamento.findOne({
      where: { id: Number(req.body.pagamentoId), situacao: 'pendente' },
      include: [{ model: Matricula, where: { AlunoId: alunoId, situacao: 'pendente' } }]
    });
    if (!pagamento) return res.redirect('/pagamentos');

    const t = await sequelize.transaction();
    try {
      await pagamento.update(
        { situacao: 'pago', forma, dataPagamento: formatar(new Date()) },
        { transaction: t }
      );
      await Matricula.update(
        { situacao: 'ativa' },
        { where: { id: pagamento.MatriculaId }, transaction: t }
      );
      await t.commit();
    } catch (e) {
      await t.rollback();
      throw e;
    }

    res.redirect('/pagamentos');
  } catch (e) {
    next(e);
  }
};

// ---------- meus dados ----------
exports.verDados = async (req, res, next) => {
  try {
    const aluno = await Aluno.findByPk(req.session.usuario.alunoId);
    if (!aluno) return res.redirect('/login');

    res.render('aluno/meus-dados', {
      aluno,
      valores: { telefone: aluno.telefone, endereco: aluno['endereço'] || '' },
      erro: null,
      ok: req.query.ok === '1' ? 'Dados atualizados!' : null
    });
  } catch (e) {
    next(e);
  }
};

exports.salvarDados = async (req, res, next) => {
  try {
    const aluno = await Aluno.findByPk(req.session.usuario.alunoId);
    if (!aluno) return res.redirect('/login');

    // só aceita telefone e endereço (o resto não pode ser mudado aqui)
    const telefone = String(req.body.telefone || '').replace(/\D/g, '');
    const endereco = String(req.body.endereco || '').trim();

    const voltar = (erro) => res.status(400).render('aluno/meus-dados', {
      aluno,
      valores: { telefone: req.body.telefone || '', endereco },
      erro,
      ok: null
    });

    if (telefone.length < 10 || telefone.length > 11) return voltar('Telefone inválido. Use DDD + número.');
    if (endereco.length > 200) return voltar('Endereço muito grande (máximo 200 letras).');

    await aluno.update({ telefone, endereço: endereco || null });

    res.redirect('/meus-dados?ok=1');
  } catch (e) {
    next(e);
  }
};

// ---------- personais da NEXUP ----------
// junta tudo que a tela de personais precisa
async function dadosPersonais(alunoId) {
  const personais = await Personal.findAll({ where: { ativo: true }, order: [['nome', 'ASC']] });

  const mensagens = alunoId
    ? await ContatoPersonal.findAll({
        where: { AlunoId: alunoId },
        include: [Personal],
        order: [['createdAt', 'DESC']],
        limit: 10
      })
    : [];

  // só quem tem plano ativo e dentro da validade pode mandar mensagem
  const ativa = alunoId
    ? await Matricula.findOne({ where: { AlunoId: alunoId, situacao: 'ativa' } })
    : null;
  const planoAtivo = !!ativa && ativa.dataFim >= formatar(new Date());

  // ids dos personais que esse aluno já escolheu
  const vinculos = alunoId ? await Vinculo.findAll({ where: { AlunoId: alunoId } }) : [];
  const meusPersonais = vinculos.map((v) => v.PersonalId);

  return { personais, mensagens, planoAtivo, meusPersonais };
}

exports.personais = async (req, res, next) => {
  try {
    const dados = await dadosPersonais(req.session.usuario.alunoId);
    res.render('aluno/personais', {
      ...dados,
      erro: null,
      ok: req.query.ok === '1' ? 'Mensagem enviada! O personal vai entrar em contato.' 
      : req.query.ok === '2' ? 'Personal escolhido!'
      : null
    });
  } catch (e) {
    next(e);
  }
};

exports.contatarPersonal = async (req, res, next) => {
  try {
    const alunoId = req.session.usuario.alunoId;
    if (!alunoId) return res.redirect('/login');

    const mensagem = String(req.body.mensagem || '').trim();
    const dados = await dadosPersonais(alunoId);
    const voltar = (erro) => res.status(400).render('aluno/personais', { ...dados, erro, ok: null });

    if (!dados.planoAtivo) return voltar('Você precisa ter um plano ativo pra falar com um personal.');

    const personal = await Personal.findOne({
      where: { id: Number(req.body.personalId), ativo: true }
    });
    if (!personal) return voltar('Personal não encontrado.');

    if (mensagem.length < 5) return voltar('Escreva uma mensagem com pelo menos 5 letras.');
    if (mensagem.length > 300) return voltar('A mensagem pode ter no máximo 300 letras.');

    // evita mandar várias mensagens seguidas pro mesmo personal
    const pendente = await ContatoPersonal.findOne({
      where: { AlunoId: alunoId, PersonalId: personal.id, situacao: 'novo' }
    });
    if (pendente) return voltar('Você já enviou uma mensagem pra ' + personal.nome + ' e ela ainda não foi respondida.');

    await ContatoPersonal.create({ mensagem, AlunoId: alunoId, PersonalId: personal.id });

    res.redirect('/personais?ok=1');
  } catch (e) {
    next(e);
  }
};

exports.escolherPersonal = async (req, res, next) => {
  try {
    const alunoId = req.session.usuario.alunoId;
    if (!alunoId) return res.redirect('/login');

    const dados = await dadosPersonais(alunoId);
    const voltar = (erro) => res.status(400).render('aluno/personais', { ...dados, erro, ok: null });

    if (!dados.planoAtivo) return voltar('Você precisa ter um plano ativo pra escolher um personal.');

    const personal = await Personal.findOne({
      where: { id: Number(req.body.personalId), ativo: true }
    });
    if (!personal) return voltar('Personal não encontrado.');

    // findOrCreate não deixa duplicar: se já existe, não cria de novo
    await Vinculo.findOrCreate({ where: { AlunoId: alunoId, PersonalId: personal.id } });

    res.redirect('/personais?ok=2');
  } catch (e) {
    next(e);
  }
};

// ---------- treinos do aluno ----------
exports.treinos = async (req, res, next) => {
  try {
    const alunoId = req.session.usuario.alunoId;
    if (!alunoId) return res.redirect('/login');

    const treinos = await Treino.findAll({
      where: { AlunoId: alunoId },
      include: [ExercicioTreino, Personal],
      order: [['createdAt', 'DESC'], [ExercicioTreino, 'id', 'ASC']]
    });

    res.render('aluno/treinos', { treinos });
  } catch (e) {
    next(e);
  }
};