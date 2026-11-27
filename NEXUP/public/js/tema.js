(function () {
    var html = document.documentElement;
    var botao = document.getElementById('botao-tema');

   
    function aplicar(tema) {
      if (tema === 'claro') {
        html.setAttribute('data-theme', 'light');
      } else {
        html.removeAttribute('data-theme');
      }
      if (botao) botao.textContent = tema === 'claro' ? 'Modo escuro' : 'Modo claro';
    }

   
    var salvo = null;
    try { salvo = localStorage.getItem('tema'); } catch (e) {}
    aplicar(salvo === 'claro' ? 'claro' : 'escuro');

    if (botao) {
      botao.addEventListener('click', function () {
        var novo = html.getAttribute('data-theme') === 'light' ? 'escuro' : 'claro';
        aplicar(novo);
        try { localStorage.setItem('tema', novo); } catch (e) {}
      });
    }
  })();