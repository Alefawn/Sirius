/* Sirius Pratas — cena própria
   A chuva de prata: estrelas caem, pousam no corpo e viram peças.
   O motor cuida da rolagem e publica --progresso; aqui só leio esse número. */

(function () {
  "use strict";

  var reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var raiz = document.documentElement;

  /* ---------- céu de fundo ---------- */

  function ceu() {
    var canvas = document.getElementById("ceu-canvas");
    if (!canvas) return null;
    var ctx = canvas.getContext("2d");
    var estrelas = [];
    var largura = 0, altura = 0, dpr = 1;
    var estrelaCadente = null;
    var proxima = 4 + Math.random() * 5;

    function medir() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      largura = window.innerWidth;
      altura = window.innerHeight;
      canvas.width = Math.round(largura * dpr);
      canvas.height = Math.round(altura * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var total = Math.round((largura * altura) / 14000);
      estrelas = [];
      for (var i = 0; i < total; i++) {
        estrelas.push({
          x: Math.random() * largura,
          y: Math.random() * altura,
          r: Math.random() * 1.1 + 0.25,
          a: Math.random() * 0.5 + 0.15,
          f: Math.random() * 0.9 + 0.25,
          d: Math.random() * Math.PI * 2
        });
      }
    }

    medir();
    window.addEventListener("resize", medir);

    return function desenhar(t) {
      ctx.clearRect(0, 0, largura, altura);
      var s = t / 1000;
      for (var i = 0; i < estrelas.length; i++) {
        var e = estrelas[i];
        var brilho = reduzido ? e.a : e.a * (0.62 + 0.38 * Math.sin(s * e.f + e.d));
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(238,242,248," + brilho.toFixed(3) + ")";
        ctx.fill();
      }
      if (reduzido) return;
      if (!estrelaCadente && s > proxima) {
        estrelaCadente = {
          x: Math.random() * largura * 0.7,
          y: Math.random() * altura * 0.35,
          vx: 3.4 + Math.random() * 1.8,
          vy: 1.5 + Math.random() * 0.9,
          vida: 0
        };
      }
      if (estrelaCadente) {
        var c = estrelaCadente;
        c.x += c.vx; c.y += c.vy; c.vida += 1;
        var alfa = Math.max(0, 1 - c.vida / 90);
        var grad = ctx.createLinearGradient(c.x, c.y, c.x - c.vx * 14, c.y - c.vy * 14);
        grad.addColorStop(0, "rgba(200,220,255," + (0.75 * alfa).toFixed(3) + ")");
        grad.addColorStop(1, "rgba(200,220,255,0)");
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(c.x - c.vx * 14, c.y - c.vy * 14);
        ctx.stroke();
        if (c.vida > 90 || c.x > largura + 60 || c.y > altura + 60) {
          estrelaCadente = null;
          proxima = s + 5 + Math.random() * 7;
        }
      }
    };
  }

  /* ---------- a chuva de prata ---------- */

  var ALVOS = [
    { x: 320, y: 172 },
    { x: 260, y: 254 },
    { x: 260, y: 382 },
    { x: 386, y: 658 },
    { x: 134, y: 658 },
    { x: 168, y: 742 }
  ];

  function chuva() {
    var secao = document.getElementById("chuva");
    if (!secao) return null;
    var palco = secao.querySelector(".chuva__palco");
    var canvas = document.getElementById("chuva-canvas");
    var svg = document.getElementById("corpo");
    var lista = document.getElementById("chuva-lista");
    if (!palco || !canvas || !svg) return null;

    var ctx = canvas.getContext("2d");
    var pecas = Array.prototype.slice.call(svg.querySelectorAll(".peca"));
    var itens = lista ? Array.prototype.slice.call(lista.children) : [];
    var largura = 0, altura = 0, dpr = 1;
    var pontos = [];
    var estado = [];
    var faiscas = [];

    pecas.forEach(function (g) {
      Array.prototype.forEach.call(g.querySelectorAll(".traco"), function (p) {
        var comp = 0;
        try { comp = p.getTotalLength(); } catch (e) { comp = 400; }
        p.style.setProperty("--len", comp.toFixed(1));
      });
    });

    function medir() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      var r = palco.getBoundingClientRect();
      largura = r.width;
      altura = r.height;
      canvas.width = Math.round(largura * dpr);
      canvas.height = Math.round(altura * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var rs = svg.getBoundingClientRect();
      pontos = ALVOS.map(function (a) {
        return {
          x: rs.left - r.left + (a.x / 520) * rs.width,
          y: rs.top - r.top + (a.y / 900) * rs.height
        };
      });
    }

    medir();
    window.addEventListener("resize", medir);

    function progresso() {
      var v = parseFloat(getComputedStyle(secao).getPropertyValue("--progresso"));
      if (!isNaN(v)) return v;
      var r = secao.getBoundingClientRect();
      var percurso = secao.offsetHeight - window.innerHeight;
      if (percurso <= 0) return 0;
      return Math.min(1, Math.max(0, -r.top / percurso));
    }

    function janela(i) {
      var inicio = 0.03 + i * 0.145;
      return { inicio: inicio, fim: inicio + 0.15 };
    }

    var progSuave = null;

    function desenhar(t) {
      var alvo = progresso();
      if (progSuave === null) progSuave = alvo;
      progSuave += (alvo - progSuave) * 0.11;
      if (Math.abs(alvo - progSuave) < 0.0004) progSuave = alvo;
      var prog = progSuave;
      ctx.clearRect(0, 0, largura, altura);

      // chuva ambiente: fios contínuos que atravessam a cena
      if (prog > 0.01 && prog < 0.99) {
        for (var a = 0; a < 34; a++) {
          var fase = (prog * 2.6 + a * 0.137) % 1;
          var ax = ((a * 97) % 100) / 100 * largura + Math.sin(a) * 30;
          var ay = -120 + fase * (altura + 240);
          var comp = 90 + (a % 5) * 26;
          var alfa = Math.sin(fase * Math.PI) * 0.5;
          var g2 = ctx.createLinearGradient(ax, ay, ax - 8, ay - comp);
          g2.addColorStop(0, "rgba(220,232,255," + (alfa * 0.9).toFixed(3) + ")");
          g2.addColorStop(1, "rgba(168,196,240,0)");
          ctx.strokeStyle = g2;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(ax - 8, ay - comp);
          ctx.stroke();
        }
      }

      for (var i = 0; i < pecas.length; i++) {
        var j = janela(i);
        var p = (prog - j.inicio) / (j.fim - j.inicio);
        p = p < 0 ? 0 : p > 1 ? 1 : p;
        var alvo = pontos[i];
        if (!alvo) continue;

        var aceso = prog >= j.fim;
        if (aceso !== estado[i]) {
          estado[i] = aceso;
          pecas[i].classList.toggle("acesa", aceso);
          if (itens[i]) itens[i].classList.toggle("acesa", aceso);
          if (aceso) faiscas.push({ x: alvo.x, y: alvo.y, vida: 0 });
        }

        if (p > 0 && p < 1) {
          var suave = 1 - Math.pow(1 - p, 3);
          var partida = { x: alvo.x + 90 + i * 22, y: -110 - i * 24 };
          var x = partida.x + (alvo.x - partida.x) * suave;
          var y = partida.y + (alvo.y - partida.y) * suave;
          var cauda = 70 + 150 * suave;
          var brilhoQueda = Math.sin(p * Math.PI) * 0.35 + 0.65;

          var halo = ctx.createRadialGradient(x, y, 0, x, y, 18);
          halo.addColorStop(0, "rgba(200,220,255," + (0.4 * brilhoQueda).toFixed(3) + ")");
          halo.addColorStop(1, "rgba(200,220,255,0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(x, y, 18, 0, Math.PI * 2);
          ctx.fill();

          var grad = ctx.createLinearGradient(x, y, x - 12, y - cauda);
          grad.addColorStop(0, "rgba(255,255,255," + (0.98 * brilhoQueda).toFixed(3) + ")");
          grad.addColorStop(0.3, "rgba(168,196,240," + (0.6 * brilhoQueda).toFixed(3) + ")");
          grad.addColorStop(1, "rgba(168,196,240,0)");
          ctx.strokeStyle = grad;
          ctx.lineWidth = 2.2;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - 12, y - cauda);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(x, y, 2.6, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(255,255,255," + brilhoQueda.toFixed(3) + ")";
          ctx.fill();
        }
      }

      for (var k = faiscas.length - 1; k >= 0; k--) {
        var f = faiscas[k];
        f.vida += 1;
        var q = f.vida / 46;
        if (q >= 1) { faiscas.splice(k, 1); continue; }
        ctx.beginPath();
        ctx.arc(f.x, f.y, 3 + q * 18, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(200,220,255," + (0.42 * (1 - q)).toFixed(3) + ")";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    return desenhar;
  }

  /* ---------- laço único ---------- */

  function iniciar() {
    var desenharCeu = ceu();
    var desenharChuva = chuva();

    if (reduzido) {
      if (desenharCeu) desenharCeu(0);
      return;
    }

    var visivel = true;
    document.addEventListener("visibilitychange", function () {
      visivel = !document.hidden;
    });

    function laco(t) {
      if (visivel) {
        if (desenharCeu) desenharCeu(t);
        if (desenharChuva) desenharChuva(t);
      }
      requestAnimationFrame(laco);
    }
    requestAnimationFrame(laco);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
