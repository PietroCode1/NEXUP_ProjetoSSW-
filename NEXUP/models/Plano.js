const { DataTypes } = require('sequelize');
const sequelize = require('../database/config');

const Plano = sequelize.define('Plano', {
    nome: {
        type: DataTypes.STRING,
        allowNull: false
    }, 
    descrição: {
        type: DataTypes.TEXT
    },
    valor: {
        type: DataTypes.FLOAT,
        allowNull: false
    },
    duracaoMeses: {
        type: DataTypes.FLOAT,
        allowNull: false
    },
    beneficios: {
        type: DataTypes.TEXT
    }
});

module.exports = Plano;