const sequelize = require('./config');

async function atualizarPresenca() {
  try {
    const [colunas] = await sequelize.query(
      "PRAGMA table_info('Usuarios')"
    );

    const existe = colunas.some(
      coluna => coluna.name === 'ultimoAcesso'
    );

    if (!existe) {
      await sequelize.query(
        'ALTER TABLE Usuarios ADD COLUMN ultimoAcesso DATETIME'
      );

      console.log('Coluna ultimoAcesso criada!');
    } else {
      console.log('Coluna ultimoAcesso já existe.');
    }
  } catch (erro) {
    console.error('Erro ao atualizar banco:', erro);
  } finally {
    await sequelize.close();
  }
}

atualizarPresenca();