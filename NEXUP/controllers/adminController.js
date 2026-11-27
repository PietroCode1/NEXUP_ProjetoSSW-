const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const sequelize = require('../database/config');
const Aluno = require('../models/Aluno');
const Usuario = require('../models/Usuario');
const Plano = require('../models/Plano');
const Matricula = require('../models/Matricula');
const Pagamento = require('../models/Pagamento');
const Checkin = require('../models/Checkin');

const formatar = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

async function buscarAluno(req) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return null;
  return Aluno.findByPk(id);
}

exports.verAluno = async (req, res, next) => {
  try {
    const aluno = await buscarAluno(req);
    if (!aluno) return res.status(404).send('Aluno não encontrado');

    const matriculas = await Matricula.findAll({
      where: { AlunoId: aluno.id }, include: [Plano],
      order: [['createdAt', 'DESC'], ['id', 'DESC']]
    });
    const pagamentos = await Pagamento.findAll({
      include: [{ model: Matricula, where: { AlunoId: aluno.id }, include: [Plano] }],
      order: [['dataVencimento', 'DESC'], ['id', 'DESC']]
    });
    const checkins = await Checkin.findAll({
      where: { AlunoId: aluno.id }, order: [['data', 'DESC'], ['id', 'DESC']], limit: 10
    });
    const checkinsTotal = await Checkin.count({ where: { AlunoId: aluno.id } });

    const MENSAGENS = { editado: 'Dados atualizados!', inativado: 'Aluno inativado.', reativado: 'Aluno reativado.' };
    const ok = Object.hasOwn(MENSAGENS, req.query.ok) ? MENSAGENS[req.query.ok] : null;

    res.render('admin/aluno-detalhe', { aluno, matriculas, pagamentos, checkins, checkinsTotal, hoje: formatar(new Date()), ok });
  } catch (e) {
    next(e);
  }
};

exports.painel = async (req, res, next) => {
  try {
    const hoje = formatar(new Date());
    const alunosAtivos = await Aluno.count({ where: { ativo: true } });
    const alunosInativos = await Aluno.count({ where: { ativo: false } });
    const matriculasVigentes = await Matricula.count({
      where: { situacao: 'ativa', dataFim: { [Op.gte]: hoje } }
    });
    const pagamentosPendentes = await Pagamento.count({ where: { situacao: 'pendente' } });

    res.render('admin/painel', { alunosAtivos, alunosInativos, matriculasVigentes, pagamentosPendentes });
  } catch (e) {
    next(e);
  }
};

exports.listarAlunos = async (req, res, next) => {
  try {
    const busca = String(req.query.busca || '').replace(/[%_]/g, '').trim();
    const situacao = ['ativos', 'inativos'].includes(req.query.situacao) ? req.query.situacao : 'todos';

    const where = {};
    if (situacao === 'ativos') where.ativo = true;
    if (situacao === 'inativos') where.ativo = false;
    if (busca) {
      const digitos = busca.replace(/\D/g, '');
      const ou = [{ nome: { [Op.like]: `%${busca}%` } }];
      if (digitos) ou.push({ cpf: { [Op.like]: `%${digitos}%` } });
      if (/^\d+$/.test(busca)) ou.push({ id: Number(busca) });
      where[Op.or] = ou;
    }

    const alunos = await Aluno.findAll({ where, order: [['nome', 'ASC']], limit: 100 });

    // matrícula mais recente de cada aluno, em uma consulta só
    const ids = alunos.map((a) => a.id);
    const matriculas = ids.length
      ? await Matricula.findAll({
          where: { AlunoId: { [Op.in]: ids } },
          include: [Plano],
          order: [['createdAt', 'DESC'], ['id', 'DESC']]
        })
      : [];
    const ultima = {};
    matriculas.forEach((m) => { if (!ultima[m.AlunoId]) ultima[m.AlunoId] = m; });

    res.render('admin/alunos', { alunos, ultima, busca, situacao, hoje: formatar(new Date()) });
  } catch (e) {
    next(e);
  }
};


// ===================== funções de apoio =====================
const Personal = require('../models/Personal');

const soDigitos = (v) => String(v || '').replace(/\D/g, '');

function cpfValido(cpf) {
  if (cpf.length !== 11 || /^(\d)\1+$/.test(cpf)) return false;
  for (let t = 9; t < 11; t++) {
    let soma = 0;
    for (let i = 0; i < t; i++) soma += Number(cpf[i]) * (t + 1 - i);
    const digito = ((soma * 10) % 11) % 10;
    if (digito !== Number(cpf[t])) return false;
  }
  return true;
}

// "99,90" ou "99.90" vira o número 99.9
const paraNumero = (v) => Number(String(v || '').trim().replace(',', '.'));

// ===================== alunos: editar, inativar, reativar =====================
exports.mostrarEditarAluno = async (req, res, next) => {
  try {
    const aluno = await buscarAluno(req);
    if (!aluno) return res.status(404).send('Aluno não encontrado');

    res.render('admin/aluno-editar', {
      aluno,
      valores: {
        nome: aluno.nome, cpf: aluno.cpf, nascimento: aluno.nascimento,
        telefone: aluno.telefone, email: aluno.email, endereco: aluno['endereço'] || ''
      },
      erro: null
    });
  } catch (e) {
    next(e);
  }
};

exports.salvarAluno = async (req, res, next) => {
  try {
    const aluno = await buscarAluno(req);
    if (!aluno) return res.status(404).send('Aluno não encontrado');

    const nome = String(req.body.nome || '').trim();
    const cpf = soDigitos(req.body.cpf);
    const nascimento = String(req.body.nascimento || '');
    const telefone = soDigitos(req.body.telefone);
    const email = String(req.body.email || '').trim().toLowerCase();
    const endereco = String(req.body.endereco || '').trim();

    const voltar = (erro) => res.status(400).render('admin/aluno-editar', {
      aluno,
      valores: { nome, cpf: req.body.cpf || '', nascimento, telefone: req.body.telefone || '', email, endereco },
      erro
    });

    if (nome.length < 3) return voltar('Digite o nome completo.');
    if (!cpfValido(cpf)) return voltar('CPF inválido.');

    const data = new Date(nascimento + 'T00:00:00');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nascimento) || isNaN(data) || data > new Date() || data.getFullYear() < 1900) {
      return voltar('Data de nascimento inválida.');
    }
    if (telefone.length < 10 || telefone.length > 11) return voltar('Telefone inválido. Use DDD + número.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return voltar('E-mail inválido.');
    if (endereco.length > 200) return voltar('Endereço muito grande (máximo 200 letras).');

    // CPF e e-mail não podem ser de outro aluno
    const outroCpf = await Aluno.findOne({ where: { cpf, id: { [Op.ne]: aluno.id } } });
    if (outroCpf) return voltar('Esse CPF já está cadastrado em outro aluno.');
    const outroEmail = await Aluno.findOne({ where: { email, id: { [Op.ne]: aluno.id } } });
    if (outroEmail) return voltar('Esse e-mail já está cadastrado em outro aluno.');

    const t = await sequelize.transaction();
    try {
      const emailAntigo = aluno.email;
      await aluno.update({ nome, cpf, nascimento, telefone, email, endereço: endereco || null }, { transaction: t });

      // o e-mail é o login do aluno, então o login acompanha a mudança
      const usuario = await Usuario.findOne({ where: { login: emailAntigo, perfil: 'aluno' }, transaction: t });
      if (usuario) {
        if (email !== emailAntigo) {
          const ocupado = await Usuario.findOne({ where: { login: email }, transaction: t });
          if (ocupado) {
            await t.rollback();
            return voltar('Esse e-mail já é usado em outro login.');
          }
        }
        await usuario.update({ nome, login: email }, { transaction: t });
      }
      await t.commit();
    } catch (e) {
      await t.rollback();
      throw e;
    }

    res.redirect(`/admin/alunos/${aluno.id}?ok=editado`);
  } catch (e) {
    next(e);
  }
};

exports.inativarAluno = async (req, res, next) => {
  try {
    const aluno = await buscarAluno(req);
    if (!aluno) return res.status(404).send('Aluno não encontrado');
    await aluno.update({ ativo: false });
    res.redirect(`/admin/alunos/${aluno.id}?ok=inativado`);
  } catch (e) {
    next(e);
  }
};

exports.reativarAluno = async (req, res, next) => {
  try {
    const aluno = await buscarAluno(req);
    if (!aluno) return res.status(404).send('Aluno não encontrado');
    await aluno.update({ ativo: true });
    res.redirect(`/admin/alunos/${aluno.id}?ok=reativado`);
  } catch (e) {
    next(e);
  }
};

// ===================== planos =====================
const MENSAGENS_PLANO = { criado: 'Plano criado!', editado: 'Plano atualizado!' };

exports.listarPlanos = async (req, res, next) => {
  try {
    const planos = await Plano.findAll({ order: [['valor', 'ASC']] });
    const ok = Object.hasOwn(MENSAGENS_PLANO, req.query.ok) ? MENSAGENS_PLANO[req.query.ok] : null;
    res.render('admin/planos', { planos, ok });
  } catch (e) {
    next(e);
  }
};

exports.mostrarNovoPlano = (req, res) => {
  res.render('admin/plano-form', { plano: null, valores: {}, erro: null });
};

exports.mostrarEditarPlano = async (req, res, next) => {
  try {
    const plano = await Plano.findByPk(Number(req.params.id));
    if (!plano) return res.status(404).send('Plano não encontrado');
    res.render('admin/plano-form', {
      plano,
      valores: {
        nome: plano.nome, descricao: plano['descrição'] || '', valor: String(plano.valor).replace('.', ','),
        duracaoMeses: plano.duracaoMeses, beneficios: plano.beneficios || ''
      },
      erro: null
    });
  } catch (e) {
    next(e);
  }
};

// serve pra criar (sem :id) e pra editar (com :id)
exports.salvarPlano = async (req, res, next) => {
  try {
    const plano = req.params.id ? await Plano.findByPk(Number(req.params.id)) : null;
    if (req.params.id && !plano) return res.status(404).send('Plano não encontrado');

    const nome = String(req.body.nome || '').trim();
    const descricao = String(req.body.descricao || '').trim();
    const valor = paraNumero(req.body.valor);
    const duracaoMeses = Number(req.body.duracaoMeses);
    const beneficios = String(req.body.beneficios || '').trim();

    const voltar = (erro) => res.status(400).render('admin/plano-form', {
      plano,
      valores: { nome, descricao, valor: req.body.valor || '', duracaoMeses: req.body.duracaoMeses || '', beneficios },
      erro
    });

    if (nome.length < 2 || nome.length > 60) return voltar('O nome precisa ter entre 2 e 60 letras.');
    if (!Number.isFinite(valor) || valor <= 0 || valor > 100000) return voltar('Valor inválido.');
    if (!Number.isInteger(duracaoMeses) || duracaoMeses < 1 || duracaoMeses > 60) {
      return voltar('A duração precisa ser um número inteiro de meses (1 a 60).');
    }
    if (descricao.length > 300) return voltar('A descrição pode ter no máximo 300 letras.');
    if (beneficios.length > 300) return voltar('Os benefícios podem ter no máximo 300 letras.');

    const dados = {
      nome, descrição: descricao || null, valor: Math.round(valor * 100) / 100,
      duracaoMeses, beneficios: beneficios || null
    };

    // matrículas antigas guardam o próprio valor, então mudar o plano não mexe nelas
    if (plano) await plano.update(dados);
    else await Plano.create(dados);

    res.redirect(`/admin/planos?ok=${plano ? 'editado' : 'criado'}`);
  } catch (e) {
    next(e);
  }
};

// ===================== personais =====================
const MENSAGENS_PERSONAL = {
  criado: 'Personal cadastrado!', editado: 'Personal atualizado!',
  ativado: 'Personal ativado.', desativado: 'Personal desativado.'
};

exports.listarPersonais = async (req, res, next) => {
  try {
    const personais = await Personal.findAll({ order: [['ativo', 'DESC'], ['nome', 'ASC']] });
    const ok = Object.hasOwn(MENSAGENS_PERSONAL, req.query.ok) ? MENSAGENS_PERSONAL[req.query.ok] : null;
    res.render('admin/personais', { personais, ok });
  } catch (e) {
    next(e);
  }
};

exports.mostrarNovoPersonal = (req, res) => {
  res.render('admin/personal-form', { personal: null, valores: {}, erro: null });
};

exports.mostrarEditarPersonal = async (req, res, next) => {
  try {
    const personal = await Personal.findByPk(Number(req.params.id), { include: [Usuario] });
    if (!personal) return res.status(404).send('Personal não encontrado');
    res.render('admin/personal-form', {
      personal,
      valores: {
        nome: personal.nome, especialidade: personal.especialidade,
        bio: personal.bio || '', telefone: personal.telefone,
        login: personal.Usuario ? personal.Usuario.login : ''
      },
      erro: null
    });
  } catch (e) {
    next(e);
  }
};

exports.salvarPersonal = async (req, res, next) => {
  try {
    const personal = req.params.id ? await Personal.findByPk(Number(req.params.id)) : null;
    if (req.params.id && !personal) return res.status(404).send('Personal não encontrado');

    const nome = String(req.body.nome || '').trim();
    const especialidade = String(req.body.especialidade || '').trim();
    const bio = String(req.body.bio || '').trim();
    const telefone = soDigitos(req.body.telefone);
    const login = String(req.body.login || '').trim().toLowerCase();
    const senha = String(req.body.senha || '');

    // se o personal ainda não tem login, esse cadastro precisa criar um
    const temLogin = !!(personal && personal.UsuarioId);

    const voltar = (erro) => res.status(400).render('admin/personal-form', {
      personal,
      valores: { nome, especialidade, bio, telefone: req.body.telefone || '', login },
      erro
    });

    if (nome.length < 3 || nome.length > 100) return voltar('O nome precisa ter entre 3 e 100 letras.');
    if (especialidade.length < 3 || especialidade.length > 100) return voltar('Escreva a especialidade (3 a 100 letras).');
    if (bio.length > 500) return voltar('A bio pode ter no máximo 500 letras.');
    if (telefone.length < 10 || telefone.length > 11) return voltar('Telefone inválido. Use DDD + número.');

    if (!temLogin) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(login)) return voltar('Digite um e-mail válido pro login.');
      if (senha.length < 8) return voltar('A senha precisa ter pelo menos 8 caracteres.');
      if (await Usuario.findOne({ where: { login } })) return voltar('Esse login já está em uso.');
    } else if (senha && senha.length < 8) {
      return voltar('A nova senha precisa ter pelo menos 8 caracteres.');
    }

    // o hash é feito antes da transação pra ela ficar rápida
    const hash = senha ? await bcrypt.hash(senha, 12) : null;

    // salva o login e o personal juntos: se um falhar, o outro volta atrás
    await sequelize.transaction(async (t) => {
      let usuarioId = personal ? personal.UsuarioId : null;

      if (!usuarioId) {
        const usuario = await Usuario.create(
          { nome, login, senha: hash, perfil: 'personal' },
          { transaction: t }
        );
        usuarioId = usuario.id;
      } else {
        const mudancas = { nome };
        if (hash) mudancas.senha = hash;
        await Usuario.update(mudancas, { where: { id: usuarioId }, transaction: t });
      }

      const dados = { nome, especialidade, bio: bio || null, telefone, UsuarioId: usuarioId };
      if (personal) await personal.update(dados, { transaction: t });
      else await Personal.create(dados, { transaction: t });
    });

    res.redirect(`/admin/personais?ok=${personal ? 'editado' : 'criado'}`);
  } catch (e) {
    next(e);
  }
};

// liga ou desliga o personal (ele some da tela do aluno e não consegue mais entrar, mas o histórico fica)
exports.alternarPersonal = async (req, res, next) => {
  try {
    const personal = await Personal.findByPk(Number(req.params.id));
    if (!personal) return res.status(404).send('Personal não encontrado');

    const novoValor = !personal.ativo;
    await sequelize.transaction(async (t) => {
      await personal.update({ ativo: novoValor }, { transaction: t });
      if (personal.UsuarioId) {
        await Usuario.update({ ativo: novoValor }, { where: { id: personal.UsuarioId }, transaction: t });
      }
    });

    res.redirect(`/admin/personais?ok=${novoValor ? 'ativado' : 'desativado'}`);
  } catch (e) {
    next(e);
  }
};
