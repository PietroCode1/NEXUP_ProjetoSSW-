// só deixa passar quem está logado
function estaLogado(req, res, next) {
  if (req.session.usuario) return next();
  res.redirect('/login');
}

// só deixa passar o administrador
function soAdmin(req, res, next) {
  const u = req.session.usuario;
  if (!u) return res.redirect('/login');
  if (u.perfil !== 'admin') return res.status(403).send('Acesso negado');
  next();
}

// só deixa passar o personal
function soPersonal(req, res, next) {
  const u = req.session.usuario;
  if (!u) return res.redirect('/login');
  if (u.perfil !== 'personal' || !u.personalId) return res.status(403).send('Acesso negado');
  next();
}

module.exports = { estaLogado, soAdmin, soPersonal };
