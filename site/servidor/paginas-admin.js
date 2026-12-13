"use strict";

const { layout, esc, dinheiro, dolar, aviso, PAPEIS } = require("./paginas");

function abas(ativo) {
  const itens = [
    ["/admin", "Resumo", "resumo"],
    ["/admin/produtos", "Peças", "produtos"],
    ["/admin/pedidos", "Pedidos", "pedidos"],
    ["/admin/usuarios", "Equipe", "usuarios"]
  ];
  return `<nav class="admin__abas">${itens
    .map(([href, texto, chave]) => `<a href="${href}"${ativo === chave ? ' class="atual"' : ""}>${texto}</a>`)
    .join("")}</nav>`;
}

function admin({ titulo, corpo, usuario, carrinhoQtd, ativo, avisoTexto, tipoAviso }) {
  return layout({
    titulo: "Equipe · " + titulo,
    corpoClasse: "pagina-admin",
    usuario,
    carrinhoQtd,
    ativo: "admin",
    corpo: `
<section class="admin">
  <header class="admin__topo">
    <div>
      <p class="rotulo">Painel da equipe</p>
      <h1 class="admin__titulo">${esc(titulo)}</h1>
    </div>
    <p class="admin__quem">${esc(usuario.nome)} · ${esc(PAPEIS[usuario.papel] || usuario.papel)}</p>
  </header>
  ${abas(ativo)}
  ${aviso(tipoAviso || "ok", avisoTexto)}
  ${corpo}
</section>
<script src="/painel.js" defer></script>`
  });
}

function resumo({ usuario, carrinhoQtd, dados, config, avisoTexto }) {
  const ok = (v) => (v ? '<span class="selo selo--pago">pronto</span>' : '<span class="selo selo--cancelado">falta</span>');
  const corpo = `
<section class="admin__numeros">
  <div class="admin__numero"><span>Peças ativas</span><b>${dados.produtosAtivos}</b></div>
  <div class="admin__numero"><span>Categorias</span><b>${dados.categorias}</b></div>
  <div class="admin__numero"><span>Pedidos pagos</span><b>${dados.pagos}</b></div>
  <div class="admin__numero"><span>Aguardando Pix</span><b>${dados.pendentes}</b></div>
  <div class="admin__numero"><span>Receita paga</span><b>${dinheiro(dados.receita)}</b></div>
</section>

<h2 class="admin__subtitulo">Configuração</h2>
<section class="admin__config">
  <div class="admin__config-linha">
    <div><b>Login com Google</b><p>Preencha <code>GOOGLE_CLIENT_ID</code> e <code>GOOGLE_CLIENT_SECRET</code> no <code>.env</code> e reinicie.</p></div>
    ${ok(config.google)}
  </div>
  <div class="admin__config-linha">
    <div><b>URI de redirecionamento</b><p>Cadastre exatamente esta URL no Google Cloud, em "URIs de redirecionamento autorizados".</p><code class="admin__copia">${esc(config.googleRedirect)}</code></div>
    ${ok(config.google)}
  </div>
  <div class="admin__config-linha">
    <div><b>Pix</b><p>${config.pix === "mercadopago" ? "Cobrança real pelo Mercado Pago." : "Modo simulado: nenhuma cobrança real. Defina <code>MP_ACCESS_TOKEN</code> para valer."}</p></div>
    ${ok(config.pix === "mercadopago")}
  </div>
  <div class="admin__config-linha">
    <div><b>Segredo da sessão</b><p>${config.segredo ? "Definido no ambiente." : "Gerado por processo. Em produção é obrigatório definir <code>SESSION_SECRET</code>."}</p></div>
    ${ok(config.segredo)}
  </div>
  <div class="admin__config-linha">
    <div><b>Acesso de teste</b><p>${config.demo ? "Ligado: qualquer e-mail entra sem Google. Desligue com <code>ALLOW_DEMO_LOGIN=0</code> ou em produção." : "Desligado."}</p></div>
    ${ok(!config.demo)}
  </div>
  <div class="admin__config-linha">
    <div><b>Imagens enviadas</b><p>${config.uploads} ${config.uploads === 1 ? "peça usa" : "peças usam"} imagem enviada pela equipe.</p></div>
    <span class="selo selo--papel">${config.uploads}</span>
  </div>
</section>

<h2 class="admin__subtitulo">Últimos pedidos</h2>
${
  dados.ultimos.length
    ? `<table class="tabela">
  <thead><tr><th>Pedido</th><th>Cliente</th><th>Status</th><th>Total</th><th>Quando</th></tr></thead>
  <tbody>${dados.ultimos
    .map(
      (p) => `<tr>
    <td><a href="/pedido/${esc(p.numero)}">${esc(p.numero)}</a></td>
    <td>${esc(p.nome)}</td>
    <td><span class="selo selo--${esc(p.status)}">${esc(p.status.replace("_", " "))}</span></td>
    <td>${dinheiro(p.total_brl_cent)}</td>
    <td>${esc(p.criado_em)}</td>
  </tr>`
    )
    .join("")}</tbody></table>`
    : `<p class="vazio__linha">Nenhum pedido ainda.</p>`
}`;
  return admin({ titulo: "Resumo", corpo, usuario, carrinhoQtd, ativo: "resumo", avisoTexto });
}

function produtos({ usuario, carrinhoQtd, lista, categorias, avisoTexto }) {
  const corpo = `
<div class="admin__barra">
  <a class="botao" href="/admin/produtos/novo">Nova peça</a>
  <p class="admin__contagem">${lista.length} ${lista.length === 1 ? "peça" : "peças"} no catálogo</p>
</div>
<table class="tabela tabela--larga">
  <thead><tr><th>Peça</th><th>Categoria</th><th>R$</th><th>US$</th><th>Estado</th><th></th></tr></thead>
  <tbody>
  ${lista
    .map(
      (p) => `<tr>
    <td class="tabela__nome"><a href="/produto/${esc(p.slug)}">${esc(p.nome)}</a></td>
    <td>${esc(p.categoria_nome)}</td>
    <td>${dinheiro(p.preco_brl_cent)}</td>
    <td>${dolar(p.preco_usd_cent)}</td>
    <td><span class="selo selo--${p.ativo ? "pago" : "cancelado"}">${p.ativo ? "ativo" : "oculto"}</span></td>
    <td class="tabela__acoes">
      <a href="/admin/produtos/${p.id}">editar</a>
      <form method="post" action="/admin/produtos/${p.id}/estado">
        <button type="submit">${p.ativo ? "ocultar" : "publicar"}</button>
      </form>
    </td>
  </tr>`
    )
    .join("")}
  </tbody>
</table>`;
  return admin({ titulo: "Peças", corpo, usuario, carrinhoQtd, ativo: "produtos", avisoTexto });
}

function produtoForm({ usuario, carrinhoQtd, produto, categorias, avisoTexto, tipoAviso }) {
  const p = produto || {};
  const atual = p.imagem || "";
  const enviada = atual.startsWith("uploads/");
  const corpo = `
<form method="post" action="${p.id ? `/admin/produtos/${p.id}` : "/admin/produtos"}" class="admin__form" enctype="multipart/form-data">
  <div class="admin__coluna">
    <label class="campo"><span>Nome</span><input type="text" name="nome" required value="${esc(p.nome || "")}"></label>
    <label class="campo"><span>Slug (URL)</span><input type="text" name="slug" value="${esc(p.slug || "")}" placeholder="gerado do nome se vazio"></label>
    <label class="campo"><span>Categoria</span>
      <select name="categoria_id" required>
        ${categorias
          .map(
            (c) =>
              `<option value="${c.id}"${p.categoria_id === c.id ? " selected" : ""}>${esc(c.nome)}</option>`
          )
          .join("")}
      </select>
    </label>
    <label class="campo"><span>Descrição</span><textarea name="descricao" rows="4">${esc(p.descricao || "")}</textarea></label>
  </div>
  <div class="admin__coluna">
    <label class="campo"><span>Preço em dólar (centavos)</span><input type="number" name="preco_usd_cent" required min="0" value="${p.preco_usd_cent || 0}"></label>
    <label class="campo"><span>Preço em real (centavos)</span><input type="number" name="preco_brl_cent" required min="0" value="${p.preco_brl_cent || 0}"></label>

    <div class="campo">
      <span>Imagem da peça</span>
      <div class="envio" data-envio>
        <div class="envio__previa">
          <img data-envio-previa src="${atual ? "/" + esc(atual) : "/assets/img/anel.jpg"}" alt="Prévia da imagem">
        </div>
        <div class="envio__acoes">
          <label class="envio__botao">
            <input type="file" name="arquivo" accept="image/jpeg,image/png,image/webp,image/avif" data-envio-campo>
            <span>Escolher imagem</span>
          </label>
          <p class="envio__dica">JPG, PNG, WebP ou AVIF · até 6 MB · recorte 4:5 fica melhor</p>
          <p class="envio__nome" data-envio-nome>${enviada ? "Imagem enviada pela equipe" : "Usando imagem do acervo"}</p>
        </div>
      </div>
      <input type="hidden" name="imagem" value="${esc(atual || "anel.jpg")}">
    </div>

    <label class="campo"><span>Ou escolha do acervo</span>
      <select name="imagem_acervo" data-envio-acervo>
        ${enviada ? `<option value="${esc(atual)}" selected>imagem enviada (atual)</option>` : ""}
        ${["anel.jpg", "pulseira.jpg", "colar.jpg", "brinco.jpg", "choker.jpg", "charms.jpg", "tornozeleira.jpg", "relogio.jpg", "maos.jpg", "colar-retrato.jpg"]
          .map((i) => `<option value="assets/img/${i}"${atual === "assets/img/" + i ? " selected" : ""}>${i}</option>`)
          .join("")}
      </select>
    </label>
    <label class="campo"><span>Link no catálogo original</span><input type="url" name="url_pandora" value="${esc(p.url_pandora || "")}"></label>
    <label class="campo campo--check"><input type="checkbox" name="ativo" value="1"${p.ativo === 0 ? "" : " checked"}> <span>Publicada</span></label>
  </div>
  <div class="admin__acoes">
    <button class="botao" type="submit">${p.id ? "Salvar" : "Criar peça"}</button>
    <a class="link-texto" href="/admin/produtos">Cancelar</a>
  </div>
</form>`;
  return admin({
    titulo: p.id ? "Editar peça" : "Nova peça",
    corpo,
    usuario,
    carrinhoQtd,
    ativo: "produtos",
    avisoTexto,
    tipoAviso
  });
}

function pedidos({ usuario, carrinhoQtd, lista, avisoTexto }) {
  const corpo = `
<table class="tabela tabela--larga">
  <thead><tr><th>Pedido</th><th>Cliente</th><th>Status</th><th>Total</th><th>Provedor</th><th>Criado</th><th></th></tr></thead>
  <tbody>
  ${lista
    .map(
      (p) => `<tr>
    <td><a href="/pedido/${esc(p.numero)}">${esc(p.numero)}</a></td>
    <td>${esc(p.nome)}<br><small>${esc(p.email)}</small></td>
    <td><span class="selo selo--${esc(p.status)}">${esc(p.status.replace("_", " "))}</span></td>
    <td>${dinheiro(p.total_brl_cent)}</td>
    <td>${esc(p.provedor || "—")}</td>
    <td>${esc(p.criado_em)}</td>
    <td class="tabela__acoes">
      <form method="post" action="/admin/pedidos/${p.id}/status">
        <select name="status">
          ${["aguardando_pagamento", "pago", "enviado", "entregue", "cancelado"]
            .map((s) => `<option value="${s}"${p.status === s ? " selected" : ""}>${s.replace("_", " ")}</option>`)
            .join("")}
        </select>
        <button type="submit">mudar</button>
      </form>
    </td>
  </tr>`
    )
    .join("")}
  </tbody>
</table>
${lista.length ? "" : `<p class="vazio__linha">Nenhum pedido ainda.</p>`}`;
  return admin({ titulo: "Pedidos", corpo, usuario, carrinhoQtd, ativo: "pedidos", avisoTexto });
}

function usuarios({ usuario, carrinhoQtd, lista, avisoTexto, podeEditar }) {
  const corpo = `
<table class="tabela tabela--larga">
  <thead><tr><th>Nome</th><th>E-mail</th><th>Papel</th><th>Desde</th><th></th></tr></thead>
  <tbody>
  ${lista
    .map(
      (u) => `<tr>
    <td>${esc(u.nome)}</td>
    <td>${esc(u.email)}</td>
    <td><span class="selo selo--papel">${esc(PAPEIS[u.papel] || u.papel)}</span></td>
    <td>${esc(u.criado_em)}</td>
    <td class="tabela__acoes">
      ${
        podeEditar
          ? `<form method="post" action="/admin/usuarios/${u.id}/papel">
        <select name="papel">
          ${Object.keys(PAPEIS)
            .map((k) => `<option value="${k}"${u.papel === k ? " selected" : ""}>${PAPEIS[k]}</option>`)
            .join("")}
        </select>
        <button type="submit">mudar</button>
      </form>`
          : `<span class="tabela__nota">só o chefe altera</span>`
      }
    </td>
  </tr>`
    )
    .join("")}
  </tbody>
</table>`;
  return admin({ titulo: "Equipe", corpo, usuario, carrinhoQtd, ativo: "usuarios", avisoTexto });
}

module.exports = { resumo, produtos, produtoForm, pedidos, usuarios };
