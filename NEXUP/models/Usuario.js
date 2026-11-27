const { DataTypes, DATE } = require('sequelize');
const sequelize = require('../database/config');

const Usuario = sequelize.define('Usuario', {
  nome: 
  { 
    type: DataTypes.STRING,
    allowNull: false 
  },
  login: 
  { 
    type: DataTypes.STRING, 
    allowNull: false,
     unique: true
     },
  senha: { 
    type: DataTypes.STRING,
     allowNull: false
     },
  perfil: { 
    type: DataTypes.STRING,
     allowNull: false 
    }, 
  ativo: {
     type: DataTypes.BOOLEAN,
     defaultValue: true
     },
     ultimoAcesso: {
      type: DataTypes.DATE,
      allowNull: true
     }
});

module.exports = Usuario;