const express = require('express');
const session = require('express-session'); 
const crypto = require('crypto');
const app = express(); 
const sequelize = require('./database/config');
require('./models');

app.set('view engine', 'ejs'); 

app.use(express.urlencoded({extended: true})); 
app.use(express.static('public'));

app.use(session({
  secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
  saveUninitialized: false,
  cookie: {
    httpOnly: true, 
    sameSite: 'lax',
    maxAge: 2 * 60 * 60 * 1000
   
  }
}));


app.use((req, res, next) => {
  res.locals.usuario = req.session.usuario || null;
  next();
});

app.get('/', (req, res) => res.render('inicio'));
app.use(require('./routes/auth'));
app.use(require('./routes/aluno'));
app.use(require('./routes/admin'));
app.use(require('./routes/personal'));
app.use(require('./routes/chat'));
app.use(require('./routes/presenca'));


app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).send('Erro interno no servidor');
});

sequelize.sync().then(() => {
  app.listen(3000, () => console.log('Rodando em http://localhost:3000'));
}); 
