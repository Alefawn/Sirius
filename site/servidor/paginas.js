"use strict";

const { CAMBIO } = require("./banco");

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const usd = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "USD" });

const esc = (v) =>
  String(v == null ? "" : v)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const dinheiro = (cent) => brl.format(cent / 100);
const dolar = (cent) => usd.format(cent / 100);

// Imagem enviada pela equipe vive em /uploads; o acervo em /assets/img.
const imagem = (valor) => {
  const nome = String(valor || "anel.jpg");
  if (nome.startsWith("uploads/")) return "/" + nome;
  if (nome.startsWith("assets/")) return "/" + nome;
  return "/assets/img/" + nome;
};

const ESTRELA = `<svg class="marca__estrela" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0.6 13.9 9.4 22.8 12 13.9 14.6 12 23.4 10.1 14.6 1.2 12 10.1 9.4Z" fill="currentColor"/></svg>`;

const PAPEIS = { cliente: "Cliente", funcionario: "Funcionário", chefe: "Chefe" };

function topo(usuario, carrinhoQtd, ativo) {
  const link = (href, texto, chave) =>
    `<a href="${href}"${ativo === chave ? ' class="atual"' : ""}>${texto}</a>`;

  const conta = usuario
    ? `<a class="topo__saco" href="/conta">${esc(usuario.nome.split(" ")[0])}</a>`
    : `<a class="topo__saco" href="/entrar">Entrar</a>`;

  const admin =
    usuario && usuario.papel !== "cliente"
      ? `<a class="topo__saco topo__saco--equipe" href="/admin">Equipe</a>`
      : "";

  return `
<header class="topo">
  <a class="marca" href="/" aria-label="Sirius Pratas, início">
    ${ESTRELA}
    <span class="marca__nome">Sirius<span class="marca__sub">Pratas</span></span>
  </a>
  <nav class="topo__nav" aria-label="Categorias">
    ${link("/catalogo/aneis", "Anéis", "aneis")}
    ${link("/catalogo/pulseiras", "Pulseiras", "pulseiras")}
    ${link("/catalogo/colares", "Colares", "colares")}
    ${link("/catalogo/brincos", "Brincos", "brincos")}
    ${link("/catalogo/charms", "Charms", "charms")}
    ${link("/catalogo", "Catálogo", "catalogo")}
  </nav>
  ${admin}
  ${conta}
  <a class="topo__saco topo__saco--saco" href="/carrinho">Sacola${carrinhoQtd ? ` <b>${carrinhoQtd}</b>` : ""}</a>
</header>`;
}

function layout({ titulo, corpo, usuario, carrinhoQtd, ativo, corpoClasse, semRodape }) {
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titulo)} — Sirius Pratas</title>
<meta name="theme-color" content="#070A12">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 0.6 13.9 9.4 22.8 12 13.9 14.6 12 23.4 10.1 14.6 1.2 12 10.1 9.4Z' fill='%23A8C4F0'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,opsz,wght@0,6..96,400;0,6..96,500;1,6..96,400&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;1,9..40,300&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/estilo.css">
<link rel="stylesheet" href="/loja.css">
</head>
<body class="${corpoClasse || ""}">
${topo(usuario, carrinhoQtd, ativo)}
<main class="loja">
${corpo}
</main>
${semRodape ? "" : rodape()}
<script src="/harmonia.js" defer></script>
</body>
</html>`;
}

function rodape() {
  return `
<footer class="rodape-loja">
  <div class="rodape-loja__interno">
    <p class="rodape-loja__marca">Sirius Pratas · prata 925</p>
    <p class="rodape-loja__miudo">
      Preços em real derivados do catálogo público da Pandora US (câmbio fixo de
      ${String(CAMBIO).replace(".", ",")}), com o valor em dólar sempre ao lado.
      Fotos de banco livre, usadas como teste visual.
    </p>
    <p class="rodape-loja__miudo">© 2026 Sirius Pratas</p>
  </div>
</footer>`;
}

function aviso(tipo, texto) {
  if (!texto) return "";
  return `<p class="aviso aviso--${tipo}">${esc(texto)}</p>`;
}

function cartaoProduto(p) {
  return `
<article class="peca-card">
  <a class="peca-card__foto" href="/produto/${esc(p.slug)}">
    <img src="${imagem(p.imagem)}" alt="${esc(p.nome)}" width="900" height="1125" loading="lazy">
  </a>
  <div class="peca-card__corpo">
    <p class="peca-card__cat">${esc(p.categoria_nome)}</p>
    <h3 class="peca-card__nome"><a href="/produto/${esc(p.slug)}">${esc(p.nome)}</a></h3>
    <p class="peca-card__preco">${dinheiro(p.preco_brl_cent)}</p>
    <p class="peca-card__usd">${dolar(p.preco_usd_cent)}</p>
    <form method="post" action="/carrinho/adicionar" class="peca-card__form">
      <input type="hidden" name="produto_id" value="${p.id}">
      <input type="hidden" name="voltar" value="/catalogo/${esc(p.categoria_slug)}">
      <button class="botao botao--mini" type="submit">Pôr na sacola</button>
    </form>
  </div>
</article>`;
}

function paginaCatalogo({ categorias, usuario, carrinhoQtd }) {
  const corpo = `
<section class="faixa">
  <p class="rotulo">Catálogo</p>
  <h1 class="faixa__titulo">Oito famílias de prata.</h1>
  <p class="faixa__linha">Cada categoria tem sua página, com as peças publicadas pela equipe.</p>
</section>
<section class="grade-categorias">
  ${categorias
    .map(
      (c) => `
  <a class="cat-card" href="/catalogo/${esc(c.slug)}">
    <span class="cat-card__nome">${esc(c.nome)}</span>
    <span class="cat-card__desc">${esc(c.descricao || "")}</span>
    <span class="cat-card__n">${c.total} ${c.total === 1 ? "peça" : "peças"}</span>
  </a>`
    )
    .join("")}
</section>`;
  return layout({ titulo: "Catálogo", corpo, usuario, carrinhoQtd, ativo: "catalogo" });
}

function paginaCategoria({ categoria, produtos, categorias, usuario, carrinhoQtd }) {
  const corpo = `
<section class="faixa">
  <p class="rotulo"><a href="/catalogo">Catálogo</a> · ${esc(categoria.nome)}</p>
  <h1 class="faixa__titulo">${esc(categoria.nome)}</h1>
  <p class="faixa__linha">${esc(categoria.descricao || "")}</p>
  <p class="faixa__nota">${produtos.length} ${produtos.length === 1 ? "peça publicada" : "peças publicadas"} · preço em real com o valor em dólar ao lado</p>
</section>
<nav class="abas" aria-label="Categorias">
  ${categorias
    .map(
      (c) =>
        `<a href="/catalogo/${esc(c.slug)}"${c.slug === categoria.slug ? ' class="atual"' : ""}>${esc(c.nome)}</a>`
    )
    .join("")}
</nav>
${
  produtos.length
    ? `<section class="grade-pecas">${produtos.map(cartaoProduto).join("")}</section>`
    : `<section class="vazio"><p class="vazio__titulo">Nenhuma peça publicada nesta categoria.</p><p class="vazio__linha">A equipe pode publicar peças pelo painel em <a href="/admin">/admin</a>.</p></section>`
}`;
  return layout({
    titulo: categoria.nome,
    corpo,
    usuario,
    carrinhoQtd,
    ativo: categoria.slug
  });
}

function paginaProduto({ produto, irmãos, usuario, carrinhoQtd, avisoTexto }) {
  const corpo = `
<section class="produto">
  <figure class="produto__foto">
    <img src="${imagem(produto.imagem)}" alt="${esc(produto.nome)}" width="900" height="1125">
  </figure>
  <div class="produto__info">
    <p class="rotulo"><a href="/catalogo/${esc(produto.categoria_slug)}">${esc(produto.categoria_nome)}</a></p>
    <h1 class="produto__nome">${esc(produto.nome)}</h1>
    <p class="produto__preco">${dinheiro(produto.preco_brl_cent)}</p>
    <p class="produto__usd">${dolar(produto.preco_usd_cent)} no catálogo original</p>
    <p class="produto__desc">${esc(produto.descricao || "")}</p>
    ${aviso("ok", avisoTexto)}
    <form method="post" action="/carrinho/adicionar" class="produto__form">
      <input type="hidden" name="produto_id" value="${produto.id}">
      <input type="hidden" name="voltar" value="/produto/${esc(produto.slug)}">
      <label class="campo campo--linha">
        <span>Quantidade</span>
        <input type="number" name="quantidade" value="1" min="1" max="9">
      </label>
      <button class="botao" type="submit">Pôr na sacola</button>
    </form>
    <dl class="produto__fichas">
      <div><dt>Material</dt><dd>Prata 925</dd></div>
      <div><dt>Gravação</dt><dd>${/engravable/i.test(produto.nome) ? "Sim, inclusa" : "Não"}</dd></div>
      <div><dt>Origem do dado</dt><dd><a href="${esc(produto.url_pandora || "#")}" rel="noopener">catálogo Pandora US</a></dd></div>
    </dl>
  </div>
</section>
${
  irmãos.length
    ? `<section class="relacionados"><h2 class="relacionados__titulo">Na mesma família</h2><div class="grade-pecas">${irmãos.map(cartaoProduto).join("")}</div></section>`
    : ""
}`;
  return layout({
    titulo: produto.nome,
    corpo,
    usuario,
    carrinhoQtd,
    ativo: produto.categoria_slug
  });
}

function paginaCarrinho({ itens, total, usuario, carrinhoQtd, avisoTexto }) {
  const corpo = `
<section class="faixa faixa--curta">
  <p class="rotulo">Sacola</p>
  <h1 class="faixa__titulo">${itens.length ? "Sua sacola" : "Sacola vazia"}</h1>
</section>
${aviso("ok", avisoTexto)}
${
  itens.length
    ? `<section class="sacola">
  <div class="sacola__lista">
    ${itens
      .map(
        (i) => `
    <article class="sacola__item">
      <img src="${imagem(i.imagem)}" alt="${esc(i.nome)}" width="120" height="150">
      <div class="sacola__dados">
        <p class="sacola__cat">${esc(i.categoria_nome)}</p>
        <h3 class="sacola__nome"><a href="/produto/${esc(i.slug)}">${esc(i.nome)}</a></h3>
        <p class="sacola__preco">${dinheiro(i.preco_brl_cent)} · ${dolar(i.preco_usd_cent)}</p>
      </div>
      <form method="post" action="/carrinho/atualizar" class="sacola__qtd">
        <input type="hidden" name="produto_id" value="${i.produto_id}">
        <label class="campo campo--linha"><span>Qtd</span>
          <input type="number" name="quantidade" value="${i.quantidade}" min="0" max="9">
        </label>
        <button class="botao botao--mini botao--fantasma" type="submit">Atualizar</button>
      </form>
      <p class="sacola__subtotal">${dinheiro(i.preco_brl_cent * i.quantidade)}</p>
    </article>`
      )
      .join("")}
  </div>
  <aside class="sacola__resumo">
    <p class="sacola__rotulo">Total</p>
    <p class="sacola__total">${dinheiro(total)}</p>
    <p class="sacola__miudo">Pagamento por Pix. O código é gerado na próxima etapa.</p>
    <a class="botao botao--largo" href="/checkout">Ir para o pagamento</a>
    <a class="link-texto" href="/catalogo">Continuar comprando</a>
  </aside>
</section>`
    : `<section class="vazio"><p class="vazio__titulo">Nada aqui ainda.</p><p class="vazio__linha"><a href="/catalogo">Ver o catálogo</a></p></section>`
}`;
  return layout({ titulo: "Sacola", corpo, usuario, carrinhoQtd, ativo: "carrinho" });
}

function paginaCheckout({ itens, total, usuario, carrinhoQtd, avisoTexto }) {
  const corpo = `
<section class="faixa faixa--curta">
  <p class="rotulo">Pagamento</p>
  <h1 class="faixa__titulo">Pix, em um passo.</h1>
  <p class="faixa__linha">Confirme seus dados e o código Pix é gerado na hora.</p>
</section>
${aviso("erro", avisoTexto)}
<section class="checkout">
  <form method="post" action="/checkout" class="checkout__form">
    <label class="campo"><span>Nome completo</span>
      <input type="text" name="nome" required value="${esc(usuario ? usuario.nome : "")}" autocomplete="name">
    </label>
    <label class="campo"><span>E-mail</span>
      <input type="email" name="email" required value="${esc(usuario ? usuario.email : "")}" autocomplete="email">
    </label>
    <button class="botao botao--largo" type="submit">Gerar código Pix · ${dinheiro(total)}</button>
    <p class="checkout__miudo">Ao gerar o código você cria um pedido. O status muda para pago quando o Pix é confirmado.</p>
  </form>
  <aside class="checkout__resumo">
    <p class="sacola__rotulo">Resumo</p>
    ${itens
      .map(
        (i) => `<p class="checkout__linha"><span>${i.quantidade}× ${esc(i.nome)}</span><b>${dinheiro(i.preco_brl_cent * i.quantidade)}</b></p>`
      )
      .join("")}
    <p class="checkout__total"><span>Total</span><b>${dinheiro(total)}</b></p>
  </aside>
</section>`;
  return layout({ titulo: "Pagamento", corpo, usuario, carrinhoQtd, ativo: "carrinho" });
}

function paginaPedido({ pedido, itens, usuario, carrinhoQtd, simulado, avisoTexto }) {
  const pago = pedido.status === "pago";
  const corpo = `
<section class="faixa faixa--curta">
  <p class="rotulo">Pedido ${esc(pedido.numero)}</p>
  <h1 class="faixa__titulo">${pago ? "Pix confirmado." : "Aguardando o Pix."}</h1>
  <p class="faixa__linha">${
    pago
      ? "O pagamento foi confirmado e o pedido entrou na fila de separação."
      : "Pague o código abaixo no app do seu banco. Esta página atualiza o status sozinha."
  }</p>
</section>
${aviso("ok", avisoTexto)}
<section class="pedido">
  <div class="pedido__pix">
    <p class="sacola__rotulo">Código Pix copia e cola</p>
    <textarea class="pedido__codigo" readonly rows="4">${esc(pedido.pix_copia_cola || "")}</textarea>
    <p class="pedido__status" data-status="${esc(pedido.status)}">Status: <b>${esc(pedido.status.replace("_", " "))}</b></p>
    ${
      simulado && !pago
        ? `<form method="post" action="/pedido/${esc(pedido.numero)}/simular"><button class="botao botao--fantasma" type="submit">Simular pagamento aprovado</button></form>
           <p class="pedido__miudo">Botão de teste: só existe porque não há credencial de pagamento configurada.</p>`
        : ""
    }
    <p class="pedido__miudo">Provedor: ${esc(pedido.provedor || "—")} · Total ${dinheiro(pedido.total_brl_cent)}</p>
  </div>
  <div class="pedido__itens">
    <p class="sacola__rotulo">Itens</p>
    ${itens
      .map(
        (i) => `<p class="checkout__linha"><span>${i.quantidade}× ${esc(i.nome)}</span><b>${dinheiro(i.preco_brl_cent * i.quantidade)}</b></p>`
      )
      .join("")}
    <p class="checkout__total"><span>Total</span><b>${dinheiro(pedido.total_brl_cent)}</b></p>
  </div>
</section>`;
  return layout({ titulo: `Pedido ${pedido.numero}`, corpo, usuario, carrinhoQtd, ativo: "carrinho" });
}

function paginaEntrar({ usuario, carrinhoQtd, googleAtivo, demoAtivo, avisoTexto }) {
  const corpo = `
<section class="entrar">
  <div class="entrar__caixa">
    <p class="rotulo">Entrar</p>
    <h1 class="entrar__titulo">Sua conta Sirius.</h1>
    <p class="entrar__linha">Pedidos, endereços e a sacola ficam ligados à sua conta.</p>
    ${aviso("erro", avisoTexto)}
    ${
      googleAtivo
        ? `<a class="botao botao--largo botao--google" href="/auth/google">
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.7-2.4 3.5v2.9h3.9c2.3-2.1 3.5-5.2 3.5-8.6Z"/><path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.9-2.9c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9H1.4v3C3.4 21.4 7.4 24 12 24Z"/><path fill="#FBBC05" d="M5.4 14.5c-.2-.7-.4-1.5-.4-2.5s.1-1.7.4-2.5v-3H1.4C.5 8.2 0 10 0 12s.5 3.8 1.4 5.5l4-3Z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C17.9 1.2 15.2 0 12 0 7.4 0 3.4 2.6 1.4 6.5l4 3C6.3 6.8 8.9 4.8 12 4.8Z"/></svg>
      Entrar com Google</a>`
        : `<p class="entrar__aviso">Login com Google não configurado neste ambiente. Defina <code>GOOGLE_CLIENT_ID</code> e <code>GOOGLE_CLIENT_SECRET</code>.</p>`
    }
    ${
      demoAtivo
        ? `<form method="post" action="/entrar/demo" class="entrar__demo">
      <p class="entrar__rotulo">Acesso de teste</p>
      <label class="campo"><span>E-mail</span><input type="email" name="email" value="cliente@exemplo.com" required></label>
      <label class="campo"><span>Papel</span>
        <select name="papel">
          <option value="cliente">Cliente</option>
          <option value="funcionario">Funcionário</option>
          <option value="chefe">Chefe</option>
        </select>
      </label>
      <button class="botao botao--fantasma botao--largo" type="submit">Entrar sem Google</button>
      <p class="entrar__miudo">Só existe fora de produção. Serve para testar o painel da equipe.</p>
    </form>`
        : ""
    }
  </div>
</section>`;
  return layout({ titulo: "Entrar", corpo, usuario, carrinhoQtd, ativo: "entrar" });
}

function paginaConta({ usuario, pedidos, carrinhoQtd, avisoTexto }) {
  const corpo = `
<section class="faixa faixa--curta">
  <p class="rotulo">Conta</p>
  <h1 class="faixa__titulo">${esc(usuario.nome)}</h1>
  <p class="faixa__linha">${esc(usuario.email)} · ${esc(PAPEIS[usuario.papel] || usuario.papel)}</p>
</section>
${aviso("ok", avisoTexto)}
<section class="conta">
  <div class="conta__acoes">
    ${usuario.papel !== "cliente" ? `<a class="botao botao--fantasma" href="/admin">Painel da equipe</a>` : ""}
    <form method="post" action="/sair"><button class="botao botao--fantasma" type="submit">Sair</button></form>
  </div>
  <h2 class="conta__titulo">Pedidos</h2>
  ${
    pedidos.length
      ? `<table class="tabela">
    <thead><tr><th>Pedido</th><th>Data</th><th>Status</th><th>Total</th><th></th></tr></thead>
    <tbody>
      ${pedidos
        .map(
          (p) => `<tr>
        <td>${esc(p.numero)}</td>
        <td>${esc(p.criado_em)}</td>
        <td><span class="selo selo--${esc(p.status)}">${esc(p.status.replace("_", " "))}</span></td>
        <td>${dinheiro(p.total_brl_cent)}</td>
        <td><a href="/pedido/${esc(p.numero)}">abrir</a></td>
      </tr>`
        )
        .join("")}
    </tbody></table>`
      : `<p class="vazio__linha">Nenhum pedido ainda. <a href="/catalogo">Ver o catálogo</a></p>`
  }
</section>`;
  return layout({ titulo: "Conta", corpo, usuario, carrinhoQtd, ativo: "conta" });
}

function paginaErro({ codigo, mensagem, usuario, carrinhoQtd }) {
  const corpo = `
<section class="vazio vazio--erro">
  <p class="vazio__codigo">${codigo}</p>
  <p class="vazio__titulo">${esc(mensagem)}</p>
  <p class="vazio__linha"><a href="/">Voltar ao início</a> · <a href="/catalogo">Ver o catálogo</a></p>
</section>`;
  return layout({ titulo: String(codigo), corpo, usuario, carrinhoQtd });
}

module.exports = {
  layout,
  esc,
  imagem,
  dinheiro,
  dolar,
  aviso,
  PAPEIS,
  paginaCatalogo,
  paginaCategoria,
  paginaProduto,
  paginaCarrinho,
  paginaCheckout,
  paginaPedido,
  paginaEntrar,
  paginaConta,
  paginaErro
};
