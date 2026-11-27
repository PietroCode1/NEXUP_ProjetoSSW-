const bcrypt = require('bcryptjs');
const sequelize = require('../database/config');
const Usuario = require('../models/Usuario');
const Aluno = require('../models/Aluno');
const Personal = require('../models/Personal');

// pra onde cada tipo de usuário vai depois de entrar
const DESTINOS = { admin: '/admin', personal: '/personal', aluno: '/home' };

const CUSTO = 12; // quanto mais alto, mais difícil de quebrar a senha

// hash falso, usado quando o login não existe, pra demorar o mesmo tempo
const HASH_FALSO = bcrypt.hashSync('senha-falsa-so-para-igualar-o-tempo', CUSTO);

//proteção contra tentativas em sequência
const MAX_ERROS = 5;
const BLOQUEIO_MS = 15 * 60 * 1000; 
const erros = new Map(); 

function minutosRestantes(ip) {
  const e = erros.get(ip);
  if (e && e.bloqueadoAte > Date.now()) {
    return Math.ceil((e.bloqueadoAte - Date.now()) / 60000);
  }
  return 0;
}

function registrarErro(ip) {
  const e = erros.get(ip) || { qtd: 0, bloqueadoAte: 0 };
  e.qtd++;
  if (e.qtd >= MAX_ERROS) {
    e.qtd = 0;
    e.bloqueadoAte = Date.now() + BLOQUEIO_MS;
  }
  erros.set(ip, e);
}

// ---------- login ----------
exports.mostrarLogin = (req, res) => {
  if (req.session.usuario) return res.redirect('/home');
  res.render('login', {
    erro: null,
    ok: req.query.cadastro === 'ok'
  ? 'Cadastro feito! Agora é só entrar.'
  : req.query.senha === 'ok'
    ? 'Senha alterada! Agora é só entrar.'
    : null
  });
};

exports.login = async (req, res, next) => {
  try {
    const ip = req.ip;
    const espera = minutosRestantes(ip);
    if (espera > 0) {
      return res.status(429).render('login', {
        erro: `Muitas tentativas erradas. Tente de novo em ${espera} minuto(s).`,
        ok: null
      });
    }

    const entrada = String(req.body.login || '').trim().toLowerCase();
const somenteNumeros = entrada.replace(/\D/g, '');

let login = entrada;

// se parece um CPF (11 números e sem @), descobre o e-mail desse aluno
if (!entrada.includes('@') && somenteNumeros.length === 11) {
  const aluno = await Aluno.findOne({ where: { cpf: somenteNumeros } });
  if (aluno) login = aluno.email;
}
    const senha = String(req.body.senha || '');

    const usuario = await Usuario.findOne({ where: { login } });

    // sempre compara a senha, mesmo se o usuário não existir
    const certa = await bcrypt.compare(senha, usuario ? usuario.senha : HASH_FALSO);

    if (!usuario || !usuario.ativo || !certa) {
      registrarErro(ip);
      return res.status(401).render('login', {
        erro: 'Usuário ou senha incorretos.',
        ok: null
      });
    }

 erros.delete(ip);


let alunoId = null;
if (usuario.perfil === 'aluno') {
  const aluno = await Aluno.findOne({ where: { email: usuario.login } });
  alunoId = aluno ? aluno.id : null;
}

let personalId = null;
if (usuario.perfil === 'personal') {
  const personal = await Personal.findOne({ where: { UsuarioId: usuario.id, ativo: true } });
  personalId = personal ? personal.id : null;
}


req.session.regenerate((err) => {
  if (err) return next(err);
  req.session.usuario = { id: usuario.id, nome: usuario.nome, perfil: usuario.perfil, alunoId, personalId };
      req.session.save((err2) => {
        if (err2) return next(err2);
        res.redirect(DESTINOS[usuario.perfil] || '/home');
      });
    });
  } catch (e) {
    next(e);
  }
};

exports.logout = (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('connect.sid');
    res.redirect('/');
  });
};

// ---------- esqueci a senha ----------
exports.mostrarEsqueci = (req, res) => {
  if (req.session.usuario) return res.redirect('/home');
  res.render('esqueci-senha', { erro: null, valores: {} });
};

exports.esqueci = async (req, res, next) => {
  try {
    const ip = req.ip;
    const email = String(req.body.email || '').trim().toLowerCase();
    const cpf = String(req.body.cpf || '').replace(/\D/g, '');
    const senha = String(req.body.senha || '');
    const confirmar = String(req.body.confirmar || '');

    const valores = { email, cpf: req.body.cpf || '' };
    const voltar = (erro, status = 400) =>
      res.status(status).render('esqueci-senha', { erro, valores });

    const espera = minutosRestantes(ip);
    if (espera > 0) {
      return voltar(`Muitas tentativas erradas. Tente de novo em ${espera} minuto(s).`, 429);
    }

    if (senha.length < 8) return voltar('A senha precisa ter pelo menos 8 caracteres.');
    if (senha !== confirmar) return voltar('As senhas não são iguais.');

    // o e-mail e o CPF precisam ser do mesmo aluno
    const aluno = await Aluno.findOne({ where: { email, cpf } });
    const usuario = aluno
      ? await Usuario.findOne({ where: { login: email, perfil: 'aluno' } })
      : null;

    if (!usuario || !usuario.ativo) {
      registrarErro(ip);
      return voltar('E-mail ou CPF não conferem.');
    }

    usuario.senha = await bcrypt.hash(senha, CUSTO);
    await usuario.save();
    erros.delete(ip);

    res.redirect('/login?senha=ok');
  } catch (e) {
    next(e);
  }
};
// ---------- cadastro (só cria aluno, nunca admin) ----------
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

exports.mostrarCadastro = (req, res) => {
  if (req.session.usuario) return res.redirect('/home');
  res.render('alunos/cadastrar', { erro: null, valores: {} });
};

exports.cadastrar = async (req, res, next) => {
  // pega só os campos que existem no formulário (ignora qualquer outro, como "perfil")
  const nome = String(req.body.nome || '').trim();
  const cpf = String(req.body.cpf || '').replace(/\D/g, '');
  const nascimento = String(req.body.nascimento || '');
  const telefone = String(req.body.telefone || '').replace(/\D/g, '');
  const email = String(req.body.email || '').trim().toLowerCase();
  const endereco = String(req.body.endereco || '').trim();
  const senha = String(req.body.senha || '');
  const confirmar = String(req.body.confirmar || '');

  const valores = { nome, cpf: req.body.cpf || '', nascimento, telefone: req.body.telefone || '', email, endereco };
  const voltar = (erro) => res.status(400).render('alunos/cadastrar', { erro, valores });

  if (nome.length < 3) return voltar('Digite seu nome completo.');
  if (!cpfValido(cpf)) return voltar('CPF inválido.');

  const data = new Date(nascimento + 'T00:00:00');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nascimento) || isNaN(data) || data > new Date() || data.getFullYear() < 1900) {
    return voltar('Data de nascimento inválida.');
  }

  if (telefone.length < 10 || telefone.length > 11) return voltar('Telefone inválido. Use DDD + número.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return voltar('E-mail inválido.');
  if (senha.length < 8) return voltar('A senha precisa ter pelo menos 8 caracteres.');
  if (senha !== confirmar) return voltar('As senhas não são iguais.');

  const t = await sequelize.transaction();
  try {
   const aluno = await Aluno.create({ nome, cpf, nascimento, telefone, email, endereço: endereco || null }, { transaction: t });

const usuario = await Usuario.create({
  nome,
  login: email,
  senha: await bcrypt.hash(senha, CUSTO),
  perfil: 'aluno'
}, { transaction: t });

await t.commit();

// já deixa a pessoa logada e manda pro site
req.session.regenerate((err) => {
  if (err) return next(err);
  req.session.usuario = { id: usuario.id, nome: usuario.nome, perfil: 'aluno', alunoId: aluno.id };
  req.session.save((err2) => {
    if (err2) return next(err2);
    res.redirect('/home');
  });
});
  } catch (e) {
    await t.rollback();
    if (e.name === 'SequelizeUniqueConstraintError') {
      const campo = e.errors && e.errors[0] && e.errors[0].path;
      return voltar(campo === 'cpf' ? 'Esse CPF já está cadastrado.' : 'Esse e-mail já está cadastrado.');
    }
    next(e);
  }
};

// ---------- páginas depois do login ----------
exports.home = (req, res) => {
  if (req.session.usuario.perfil === 'admin') return res.redirect('/admin');
  res.render('home');
};

exports.painelAdmin = async (req, res, next) => {
  try {
    const totalAlunos = await Aluno.count();
    res.render('admin/painel', { totalAlunos });
  } catch (e) {
    next(e);
  }
};
