const { Sequelize } = require('sequelize'); //importa a classe sequelize do pacote

const sequelize = new Sequelize({
  dialect: 'sqlite', //o tipo do banco
  storage: './database/nexup.sqlite', //caminho do arquivo
  logging: false //serve para desligar as mensagens do sql no terminal
}); // cria a conexão

module.exports = sequelize; //exporta a conexão pra outros arquivos poderem usar