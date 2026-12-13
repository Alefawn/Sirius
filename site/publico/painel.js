/* Sirius Pratas — painel: prévia da imagem antes de enviar */

(function () {
  "use strict";

  var caixa = document.querySelector("[data-envio]");
  if (!caixa) return;

  var campo = caixa.querySelector("[data-envio-campo]");
  var previa = caixa.querySelector("[data-envio-previa]");
  var nome = caixa.querySelector("[data-envio-nome]");
  var acervo = document.querySelector("[data-envio-acervo]");
  var escondido = document.querySelector('input[name="imagem"]');

  if (campo) {
    campo.addEventListener("change", function () {
      var arquivo = campo.files && campo.files[0];
      if (!arquivo) return;
      if (!/^image\//.test(arquivo.type)) {
        nome.textContent = "Isso não é uma imagem.";
        campo.value = "";
        return;
      }
      if (arquivo.size > 6 * 1024 * 1024) {
        nome.textContent = "Arquivo acima de 6 MB.";
        campo.value = "";
        return;
      }
      var url = URL.createObjectURL(arquivo);
      previa.src = url;
      previa.onload = function () { URL.revokeObjectURL(url); };
      nome.textContent = arquivo.name + " · " + Math.round(arquivo.size / 1024) + " KB";
      caixa.classList.add("envio--novo");
    });
  }

  if (acervo) {
    acervo.addEventListener("change", function () {
      if (campo && campo.files && campo.files.length) return;
      previa.src = "/" + acervo.value;
      if (escondido) escondido.value = acervo.value;
      if (nome) nome.textContent = "Usando imagem do acervo";
      caixa.classList.remove("envio--novo");
    });
  }
})();
