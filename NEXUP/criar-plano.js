const sequelize = require('./database/config');
require('./models');
const Plano = require('./models/Plano');

async function main() {
  await sequelize.sync();

  const total = await Plano.count();
  if (total > 0) {
    console.log('Já existem planos cadastrados. Nada foi alterado.');
    return;
  }

  await Plano.bulkCreate([
    { nome: 'Mensal', descrição: 'Pague mês a mês', valor: 99.9, duracaoMeses: 1, beneficios: 'Acesso a todos os aparelhos' },
    { nome: 'Trimestral', descrição: 'Economize pagando 3 meses', valor: 269.9, duracaoMeses: 3, beneficios: 'Acesso a todos os aparelhos, avaliação física' },
    { nome: 'Anual', descrição: 'O melhor preço', valor: 899.9, duracaoMeses: 12, beneficios: 'Acesso a todos os aparelhos, avaliação física, 1 convidado por mês' }
  ]);

  console.log('Planos criados!');
}

main()
  .catch((e) => console.error('Erro: ' + e.message))
  .finally(() => sequelize.close());