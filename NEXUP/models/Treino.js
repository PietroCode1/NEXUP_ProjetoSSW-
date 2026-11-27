const { DataTypes } = require('sequelize');
const sequelize = require('../database/config');

const Treino = sequelize.define('Treino', {
  nome: { type: DataTypes.STRING, allowNull: false },
  observacao: { type: DataTypes.STRING(300) }
});

module.exports = Treino; 