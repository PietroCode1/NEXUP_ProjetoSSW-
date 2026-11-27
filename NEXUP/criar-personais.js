// Roda uma vez no terminal:  node criar-personais.js
const sequelize = require('./database/config');
require('./models');
const Personal = require('./models/Personal');

async function main() {
  await sequelize.sync();

  const total = await Personal.count();
  if (total > 0) {
    console.log('Já existem personais cadastrados. Nada foi alterado.');
    return;
  }

  // telefone: DDD + número, só números (troque pelo seu pra testar)
  await Personal.bulkCreate([
    {
      nome: 'Rafael Souza',
      especialidade: 'Musculação e hipertrofia',
      bio: 'Montagem de treinos focados em ganho de massa e força, com acompanhamento de carga e técnica.',
      telefone: '11999990001'
    },
    {
      nome: 'Camila Torres',
      especialidade: 'Emagrecimento e funcional',
      bio: 'Treinos dinâmicos para queimar gordura e melhorar o condicionamento, do iniciante ao avançado.',
      telefone: '11999990002'
    }
  ]);

  console.log('Personais criados!');
}

main()
  .catch((e) => console.error('Erro: ' + e.message))
  .finally(() => sequelize.close());