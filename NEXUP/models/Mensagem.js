const { DataTypes } = require('sequelize');
const sequelize = require('../database/config');

const Mensagem = sequelize.define('Mensagem', {
  texto: { type: DataTypes.STRING(500), allowNull: false },
  remetente: { type: DataTypes.STRING, allowNull: false }, // 'aluno' ou 'personal'
  lida: { type: DataTypes.BOOLEAN, defaultValue: false }
});

module.exports = Mensagem;