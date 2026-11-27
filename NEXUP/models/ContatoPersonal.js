const { DataTypes } = require('sequelize');
const sequelize = require('../database/config');

const ContatoPersonal = sequelize.define('ContatoPersonal', {
  mensagem: {
    type: DataTypes.STRING(300),
    allowNull: false
  },
  situacao: {
    type: DataTypes.STRING,
    defaultValue: 'novo'
  }
});

module.exports = ContatoPersonal;