const { DataTypes } = require('sequelize');
const sequelize = require('../database/config');

const Checkin = sequelize.define('Checkin', {
  data: {
    type: DataTypes.DATEONLY,
    allowNull: false
  }
});

module.exports = Checkin;