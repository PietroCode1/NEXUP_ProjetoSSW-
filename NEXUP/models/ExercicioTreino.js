const { DataTypes } = require('sequelize');
const sequelize = require('../database/config');

const ExercicioTreino = sequelize.define('ExercicioTreino', {
  exercicio: { type: DataTypes.STRING, allowNull: false },
  series: { type: DataTypes.INTEGER, allowNull: false },
  repeticoes: { type: DataTypes.STRING, allowNull: false }, // texto, pra aceitar "8 a 12"
  carga: { type: DataTypes.STRING },
  descanso: { type: DataTypes.STRING }
});

module.exports = ExercicioTreino;