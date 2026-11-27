(function () {
  var caixa = document.getElementById("chat-caixa");
  var lista = document.getElementById("chat-lista");
  var form = document.getElementById("chat-form");
  var campo = document.getElementById("chat-texto");
  var aviso = document.getElementById("chat-aviso");
  var base = caixa.dataset.base; // endereço que veio da tela (ex: /chat/1)
  var statusElemento = document.getElementById("chat-status");
  var statusUrl = statusElemento.dataset.url;
  var ultimoId = 0; // id da última mensagem que já está na tela

  function hora(texto) {
    return new Date(texto).toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  // desenha um balão. textContent (e não innerHTML) impede que alguém
  // mande um código HTML na mensagem e ele rode na tela do outro
  function mostrar(m) {
    var balao = document.createElement("div");
    balao.className = "balao " + (m.minha ? "minha" : "dele");

    var texto = document.createElement("p");
    texto.textContent = m.texto;

    var horario = document.createElement("small");
    horario.textContent = hora(m.criadaEm);

    balao.appendChild(texto);
    balao.appendChild(horario);
    lista.appendChild(balao);
  }

  // pergunta pro servidor se tem mensagem nova
  async function buscar() {
    try {
      var resposta = await fetch(base + "/mensagens?depois=" + ultimoId);
      if (!resposta.ok) return;
      var dados = await resposta.json();
      if (dados.mensagens.length === 0) return;

      // só desce a tela sozinho se a pessoa já estava lendo o final
      var noFim =
        lista.scrollTop + lista.clientHeight >= lista.scrollHeight - 40;
      dados.mensagens.forEach(function (m) {
        mostrar(m);
        ultimoId = m.id;
      });
      if (noFim) lista.scrollTop = lista.scrollHeight;
    } catch (e) {}
  }
async function atualizarStatus() {
  if (!statusElemento) {
    console.error("Elemento chat-status não encontrado.");
    return;
  }

  try {
    var resposta = await fetch(base + "/status");
    if (!resposta.ok) return;

    var dados = await resposta.json();

    console.log("Status recebido:", dados);

    statusElemento.textContent = dados.online ? "Online" : "Offline";
    statusElemento.classList.toggle("online", dados.online);
    statusElemento.classList.toggle("offline", !dados.online);

  } catch (erro) {
    console.error("Erro ao atualizar status:", erro);
  }
}

  form.addEventListener("submit", async function (evento) {
    evento.preventDefault(); // não deixa a página recarregar
    var texto = campo.value.trim();
    if (!texto) return;
    aviso.textContent = "";

    try {
      var resposta = await fetch(base + "/enviar", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ texto: texto }),
      });
      var dados = await resposta.json();
      if (!resposta.ok) {
        aviso.textContent = dados.erro || "Não foi possível enviar.";
        return;
      }
      campo.value = "";
      await buscar();
      lista.scrollTop = lista.scrollHeight;
    } catch (e) {
      aviso.textContent = "Sem conexão. Tente de novo.";
    }
  });

  buscar();
  setInterval(buscar, 3000); // olha de novo a cada 3 segundos
  atualizarStatus();
setInterval(atualizarStatus, 10000);
})();
