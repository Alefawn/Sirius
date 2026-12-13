/* Sirius Pratas — harmonia
   Suavização e acabamento por cima do motor: nada aqui disputa transform
   com data-fx-*. Tudo usa atributos próprios (data-hm-*) e variáveis CSS. */

(function () {
  "use strict";

  var reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fino = window.matchMedia("(pointer: fine)").matches;
  var raiz = document.documentElement;

  function limitar(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ---------- 1. camadas de acabamento ---------- */

  function camadas() {
    if (document.querySelector(".hm-grao")) return;

    var grao = document.createElement("div");
    grao.className = "hm-grao";
    grao.setAttribute("aria-hidden", "true");

    var vinheta = document.createElement("div");
    vinheta.className = "hm-vinheta";
    vinheta.setAttribute("aria-hidden", "true");

    var linha = document.createElement("div");
    linha.className = "hm-progresso";
    linha.setAttribute("aria-hidden", "true");
    linha.innerHTML = "<i></i>";

    document.body.append(grao, vinheta, linha);
  }

  /* ---------- 2. luz que segue o ponteiro ---------- */

  function luz() {
    if (reduzido || !fino) return;
    var el = document.createElement("div");
    el.className = "hm-luz";
    el.setAttribute("aria-hidden", "true");
    document.body.appendChild(el);

    var alvoX = window.innerWidth / 2, alvoY = window.innerHeight / 2;
    var x = alvoX, y = alvoY;

    window.addEventListener("pointermove", function (e) {
      alvoX = e.clientX;
      alvoY = e.clientY;
      el.classList.add("hm-luz--ativa");
    }, { passive: true });

    window.addEventListener("pointerleave", function () {
      el.classList.remove("hm-luz--ativa");
    });

    (function laco() {
      x += (alvoX - x) * 0.08;
      y += (alvoY - y) * 0.08;
      el.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0)";
      requestAnimationFrame(laco);
    })();
  }

  /* ---------- 3. botões magnéticos ---------- */

  function magneticos() {
    if (reduzido || !fino) return;
    var alvos = document.querySelectorAll(".botao, .topo__saco, .envio__botao, .link-texto");

    alvos.forEach(function (el) {
      var alvoX = 0, alvoY = 0, x = 0, y = 0, ativo = false, animando = false;

      function laco() {
        x += (alvoX - x) * 0.14;
        y += (alvoY - y) * 0.14;
        el.style.setProperty("--hm-mx", x.toFixed(2) + "px");
        el.style.setProperty("--hm-my", y.toFixed(2) + "px");
        if (Math.abs(alvoX - x) > 0.1 || Math.abs(alvoY - y) > 0.1 || ativo) {
          requestAnimationFrame(laco);
        } else {
          animando = false;
        }
      }

      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        alvoX = limitar(((e.clientX - r.left) / r.width - 0.5) * 12, -8, 8);
        alvoY = limitar(((e.clientY - r.top) / r.height - 0.5) * 10, -6, 6);
        ativo = true;
        if (!animando) { animando = true; requestAnimationFrame(laco); }
      }, { passive: true });

      el.addEventListener("pointerleave", function () {
        alvoX = 0; alvoY = 0; ativo = false;
        if (!animando) { animando = true; requestAnimationFrame(laco); }
      });
    });
  }

  /* ---------- 4. inclinação e brilho nos cartões ---------- */

  function cartoes() {
    if (reduzido || !fino) return;
    var alvos = document.querySelectorAll(".cartao, .peca-card, .cat-card");

    alvos.forEach(function (el) {
      el.classList.add("hm-cartao");
      var brilho = document.createElement("span");
      brilho.className = "hm-cartao__brilho";
      brilho.setAttribute("aria-hidden", "true");
      el.appendChild(brilho);

      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width;
        var py = (e.clientY - r.top) / r.height;
        el.style.setProperty("--hm-rx", ((0.5 - py) * 5).toFixed(2) + "deg");
        el.style.setProperty("--hm-ry", ((px - 0.5) * 6).toFixed(2) + "deg");
        el.style.setProperty("--hm-bx", (px * 100).toFixed(1) + "%");
        el.style.setProperty("--hm-by", (py * 100).toFixed(1) + "%");
      }, { passive: true });

      el.addEventListener("pointerleave", function () {
        el.style.setProperty("--hm-rx", "0deg");
        el.style.setProperty("--hm-ry", "0deg");
      });
    });
  }

  /* ---------- 5. entrada escalonada de grades ---------- */

  function entradas() {
    var grupos = document.querySelectorAll("[data-hm='entrar'], .grade-pecas, .grade-categorias, .admin__numeros");
    if (!grupos.length) return;

    if (reduzido) {
      grupos.forEach(function (g) { g.classList.add("hm-entrou"); });
      return;
    }

    var observador = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (entrada) {
        if (!entrada.isIntersecting) return;
        observador.unobserve(entrada.target);
        var filhos = Array.prototype.slice.call(entrada.target.children);
        filhos.forEach(function (filho, i) {
          filho.style.setProperty("--hm-atraso", Math.min(i * 70, 560) + "ms");
        });
        entrada.target.classList.add("hm-entrou");
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });

    grupos.forEach(function (g) { observador.observe(g); });
  }

  /* ---------- 6. paralaxe amortecida ---------- */

  function paralaxe() {
    if (reduzido) return;
    var alvos = Array.prototype.slice.call(document.querySelectorAll("[data-hm-paralaxe]"));
    if (!alvos.length) return;

    var itens = alvos.map(function (el) {
      return { el: el, forca: parseFloat(el.dataset.hmParalaxe) || 0.12, atual: 0, alvo: 0 };
    });

    function medir() {
      var meio = window.innerHeight / 2;
      itens.forEach(function (i) {
        var r = i.el.getBoundingClientRect();
        i.alvo = (r.top + r.height / 2 - meio) * -i.forca;
      });
    }

    window.addEventListener("scroll", medir, { passive: true });
    window.addEventListener("resize", medir);
    medir();

    (function laco() {
      var mexeu = false;
      itens.forEach(function (i) {
        i.atual += (i.alvo - i.atual) * 0.09;
        if (Math.abs(i.alvo - i.atual) > 0.05) mexeu = true;
        i.el.style.setProperty("--hm-py", i.atual.toFixed(2) + "px");
      });
      if (mexeu) requestAnimationFrame(laco);
      else requestAnimationFrame(laco);
    })();
  }

  /* ---------- 7. barra de progresso da página ---------- */

  function progresso() {
    var barra = document.querySelector(".hm-progresso i");
    if (!barra) return;
    var alvo = 0, atual = 0;

    function medir() {
      var total = document.documentElement.scrollHeight - window.innerHeight;
      alvo = total > 0 ? limitar(window.scrollY / total, 0, 1) : 0;
    }

    window.addEventListener("scroll", medir, { passive: true });
    window.addEventListener("resize", medir);
    medir();

    (function laco() {
      atual += (alvo - atual) * 0.12;
      barra.style.transform = "scaleX(" + atual.toFixed(4) + ")";
      requestAnimationFrame(laco);
    })();
  }

  /* ---------- 8. respiração do acento ---------- */

  function respirar() {
    if (reduzido) return;
    raiz.classList.add("hm-vivo");
  }

  function iniciar() {
    camadas();
    luz();
    magneticos();
    cartoes();
    entradas();
    paralaxe();
    progresso();
    respirar();
    raiz.classList.add("hm-pronto");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
