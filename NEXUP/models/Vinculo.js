const { DataTypes } = require('sequelize');
const sequelize = require('../database/config');

const Vinculo = sequelize.define('Vinculo', {});

module.exports = Vinculo;