const { DataTypes } = require('sequelize');
const sequelize = require('../database/config');

const Personal = sequelize.define('Personal', {
  nome: {
    type: DataTypes.STRING,
    allowNull: false
  },
  especialidade: {
    type: DataTypes.STRING,
    allowNull: false
  },
  bio: {
    type: DataTypes.TEXT
  },
  telefone: {
    type: DataTypes.STRING,
    allowNull: false
  },
  ativo: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  }
});

module.exports = Personal;