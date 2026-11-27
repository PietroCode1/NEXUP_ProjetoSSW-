const Usuario = require('../models/Usuario');

exports.atualizar = async (req, res, next) => {
  try {
    const usuarioId = req.session.usuario.id;

    const [atualizados] = await Usuario.update(
      { ultimoAcesso: new Date() },
      {
        where: {
          id: usuarioId,
          ativo: true
        }
      }
    );

    if (!atualizados) {
      return res.status(401).json({
        erro: 'Usuário não encontrado ou inativo.'
      });
    }

    res.json({ ok: true });
  } catch (erro) {
    next(erro);
  }
};