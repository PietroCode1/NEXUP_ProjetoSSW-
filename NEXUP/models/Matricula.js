const { DataTypes } = require('sequelize');
const sequelize = require('../database/config');

const Matricula = sequelize.define('Matricula', {
  dataInicio: { type: DataTypes.DATEONLY, allowNull: false },
  dataFim: { type: DataTypes.DATEONLY, allowNull: false },
  valor: { type: DataTypes.FLOAT, allowNull: false },
  situacao: { type: DataTypes.STRING, defaultValue: 'pendente' }
});

module.exports = Matricula;