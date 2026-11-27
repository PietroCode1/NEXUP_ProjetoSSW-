// Roda uma vez no terminal:  node atualizar-banco-personal.js
// Cria a coluna UsuarioId na tabela de personais (o sync() sozinho não mexe em tabela que já existe)
const { DataTypes } = require('sequelize');
const sequelize = require('./database/config');

async function main() {
  const qi = sequelize.getQueryInterface();
  const colunas = await qi.describeTable('Personals');

  if (colunas.UsuarioId) {
    console.log('A coluna UsuarioId já existe. Nada foi alterado.');
    return;
  }

  await qi.addColumn('Personals', 'UsuarioId', { type: DataTypes.INTEGER, allowNull: true });
  console.log('Coluna UsuarioId criada!');
}

main()
  .catch((e) => console.error('Erro: ' + e.message))
  .finally(() => sequelize.close());
