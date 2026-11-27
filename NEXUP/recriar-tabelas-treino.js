// Roda uma vez no terminal:  node recriar-tabelas-treino.js
// Apaga as tabelas de treino (que nasceram sem as colunas de ligação) e cria de novo certinho
const sequelize = require('./database/config');
require('./models'); // carrega os models e as relações

async function main() {
  await sequelize.query('DROP TABLE IF EXISTS ExercicioTreinos'); // esta primeiro, porque depende da outra
  await sequelize.query('DROP TABLE IF EXISTS Treinos');
  await sequelize.sync(); // cria as duas de novo, agora com AlunoId, PersonalId e TreinoId
  console.log('Tabelas de treino recriadas!');
}

main()
  .catch((e) => console.error('Erro: ' + e.message))
  .finally(() => sequelize.close());