
const readline = require('readline');
const bcrypt = require('bcryptjs');
const sequelize = require('./database/config');
const Usuario = require('./models/Usuario');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
let escondendo = false;

rl._writeToOutput = (texto) => {
  rl.output.write(escondendo && !texto.includes('\n') && !texto.includes('\r') ? '*' : texto);
};

function perguntar(texto, esconder = false) {
  return new Promise((resolve) => {
    rl.question(texto, (resposta) => {
      escondendo = false;
      if (esconder) console.log();
      resolve(resposta);
    });
    escondendo = esconder;
  });
}

async function main() {
  await sequelize.sync();

  const admins = await Usuario.findAll({ where: { perfil: 'admin' } });
  if (admins.length > 0) {
    console.log(`Já existe um administrador (login: ${admins[0].login}).`);
    const resp = (await perguntar('Quer substituir por uma conta nova? (s/n) ')).trim().toLowerCase();
    if (resp !== 's') {
      console.log('Nada foi alterado.');
      return;
    }
  }

  const nome = (await perguntar('Nome do administrador: ')).trim() || 'Administrador';

  const login = (await perguntar('Login do administrador (ex: um nome que só você saiba): ')).trim().toLowerCase();
  if (login.length < 4) throw new Error('O login precisa ter pelo menos 4 caracteres.');

  const outro = await Usuario.findOne({ where: { login } });
  if (outro && outro.perfil !== 'admin') throw new Error('Esse login já é de um aluno. Escolha outro.');

  const senha = await perguntar('Senha (mínimo 10 caracteres): ', true);
  if (senha.length < 10) throw new Error('A senha precisa ter pelo menos 10 caracteres.');
  const confirmar = await perguntar('Repita a senha: ', true);
  if (senha !== confirmar) throw new Error('As senhas não são iguais.');

  const hash = await bcrypt.hash(senha, 12);

  await sequelize.transaction(async (t) => {
    await Usuario.destroy({ where: { perfil: 'admin' }, transaction: t });
    await Usuario.create({ nome, login, senha: hash, perfil: 'admin' }, { transaction: t });
  });

  console.log(`\nPronto! Administrador criado. Entre em /login com o login "${login}" e a senha que você digitou.`);
}

main()
  .catch((e) => console.error('\nErro: ' + e.message))
  .finally(() => { rl.close(); sequelize.close(); });
