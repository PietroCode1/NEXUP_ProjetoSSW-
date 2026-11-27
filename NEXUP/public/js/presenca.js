(function () {
  async function atualizarPresenca() {
    try {
      await fetch('/presenca/atualizar', {
        method: 'POST',
        credentials: 'same-origin'
      });
    } catch (erro) {
      console.error('Não foi possível atualizar a presença.');
    }
  }

  // Atualiza assim que a página é aberta
  atualizarPresenca();

  // Atualiza a cada 20 segundos
  setInterval(atualizarPresenca, 20000);

  // Atualiza quando o usuário volta para a página
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) {
      atualizarPresenca();
    }
  });
})();