const { DataTypes } = require('sequelize');
const sequelize = require('../database/config');

const Pagamento = sequelize.define('Pagamento', {
  valor: { type: DataTypes.FLOAT, allowNull: false },
  dataVencimento: { type: DataTypes.DATEONLY, allowNull: false },
  dataPagamento: { type: DataTypes.DATEONLY },
  forma: { type: DataTypes.STRING }, 
  situacao: { type: DataTypes.STRING, defaultValue: 'pendente' }
});

module.exports = Pagamento;