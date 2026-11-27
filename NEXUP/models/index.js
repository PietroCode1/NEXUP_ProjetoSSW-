const Aluno = require('./Aluno');
const Matricula = require('./Matricula');
const Pagamento = require('./Pagamento');
const Plano = require('./Plano');
const Usuario = require('./Usuario');

Aluno.hasMany(Matricula);
Matricula.belongsTo(Aluno);

Plano.hasMany(Matricula);
Matricula.belongsTo(Plano);

Matricula.hasMany(Pagamento);
Pagamento.belongsTo(Matricula);

const Checkin = require('./Checkin');

Aluno.hasMany(Checkin);
Checkin.belongsTo(Aluno);

const Personal = require('./Personal');
const ContatoPersonal = require('./ContatoPersonal');

Aluno.hasMany(ContatoPersonal);
ContatoPersonal.belongsTo(Aluno);

Personal.hasMany(ContatoPersonal);
ContatoPersonal.belongsTo(Personal);

Usuario.hasOne(Personal);
Personal.belongsTo(Usuario);

const Vinculo = require('./Vinculo');

Aluno.hasMany(Vinculo);
Vinculo.belongsTo(Aluno);

Personal.hasMany(Vinculo);
Vinculo.belongsTo(Personal);

const Treino = require('./Treino');
const ExercicioTreino = require('./ExercicioTreino')

Aluno.hasMany(Treino);
Treino.belongsTo(Aluno);

Personal.hasMany(Treino);
Treino.belongsTo(Personal);

Treino.hasMany(ExercicioTreino);
ExercicioTreino.belongsTo(Treino);

const Mensagem = require('./Mensagem');

Aluno.hasMany(Mensagem);
Mensagem.belongsTo(Aluno);

Personal.hasMany(Mensagem);
Mensagem.belongsTo(Personal);