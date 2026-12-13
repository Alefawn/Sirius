"use strict";

const { join } = require("node:path");
const { randomBytes } = require("node:crypto");
const express = require("express");

const { db } = require("./banco");
const sessao = require("./sessao");
const oauth = require("./oauth");
const pagamentos = require("./pagamentos");
const paginas = require("./paginas");
const admin = require("./paginas-admin");
const { upload, assinaturaValida } = require("./upload");

const app = express();
const PORTA = Number(process.env.PORT || 4600);
const PUBLICO = join(__dirname, "..", "publico");

app.disable("x-powered-by");
app.use(express.urlencoded({ extended: false, limit: "64kb" }));
app.use(express.json({ limit: "64kb" }));

app.use(
  express.static(PUBLICO, {
    index: false,
    maxAge: process.env.NODE_ENV === "production" ? "7d" : 0
  })
);

app.use(sessao.middleware);

/* ---------- consultas ---------- */

const qCategorias = db.prepare(`
  SELECT c.*, (SELECT COUNT(*) FROM produtos p WHERE p.categoria_id = c.id AND p.ativo = 1) AS total
  FROM categorias c ORDER BY c.ordem
`);

const qProdutosPorCategoria = db.prepare(`
  SELECT p.*, c.nome AS categoria_nome, c.slug AS categoria_slug
  FROM produtos p JOIN categorias c ON c.id = p.categoria_id
  WHERE c.slug = ? AND p.ativo = 1 ORDER BY p.nome
`);

const qProdutoPorSlug = db.prepare(`
  SELECT p.*, c.nome AS categoria_nome, c.slug AS categoria_slug
  FROM produtos p JOIN categorias c ON c.id = p.categoria_id
  WHERE p.slug = ? AND p.ativo = 1
`);

const qProdutoPorId = db.prepare(`
  SELECT p.*, c.nome AS categoria_nome, c.slug AS categoria_slug
  FROM produtos p JOIN categorias c ON c.id = p.categoria_id
  WHERE p.id = ?
`);

const qIrmaos = db.prepare(`
  SELECT p.*, c.nome AS categoria_nome, c.slug AS categoria_slug
  FROM produtos p JOIN categorias c ON c.id = p.categoria_id
  WHERE p.categoria_id = ? AND p.ativo = 1 AND p.id <> ? ORDER BY p.nome LIMIT 4
`);

function carrinhoDe(sessaoId) {
  let c = db.prepare("SELECT * FROM carrinhos WHERE sessao_id = ?").get(sessaoId);
  if (!c) {
    db.prepare("INSERT INTO carrinhos (sessao_id) VALUES (?)").run(sessaoId);
    c = db.prepare("SELECT * FROM carrinhos WHERE sessao_id = ?").get(sessaoId);
  }
  return c;
}

const qItens = db.prepare(`
  SELECT i.produto_id, i.quantidade, p.nome, p.slug, p.imagem,
         p.preco_brl_cent, p.preco_usd_cent, c.nome AS categoria_nome
  FROM carrinho_itens i
  JOIN produtos p ON p.id = i.produto_id
  JOIN categorias c ON c.id = p.categoria_id
  WHERE i.carrinho_id = ? ORDER BY i.id
`);

function itensDoCarrinho(sessaoId) {
  const c = carrinhoDe(sessaoId);
  const itens = qItens.all(c.id);
  const total = itens.reduce((s, i) => s + i.preco_brl_cent * i.quantidade, 0);
  return { carrinho: c, itens, total };
}

app.use((req, res, next) => {
  const { itens } = itensDoCarrinho(req.sessao.id);
  res.locals.carrinhoQtd = itens.reduce((s, i) => s + i.quantidade, 0);
  res.locals.carrinhoItens = itens;
  next();
});

function voltarSeguro(destino) {
  return typeof destino === "string" && destino.startsWith("/") && !destino.startsWith("//")
    ? destino
    : "/carrinho";
}

/* ---------- loja ---------- */

app.get("/", (req, res) => {
  res.sendFile(join(PUBLICO, "index.html"));
});

app.get("/catalogo", (req, res) => {
  res.send(
    paginas.paginaCatalogo({
      categorias: qCategorias.all(),
      usuario: req.usuario,
      carrinhoQtd: res.locals.carrinhoQtd
    })
  );
});

app.get("/catalogo/:slug", (req, res, next) => {
  const categoria = db.prepare("SELECT * FROM categorias WHERE slug = ?").get(req.params.slug);
  if (!categoria) return next();
  res.send(
    paginas.paginaCategoria({
      categoria,
      produtos: qProdutosPorCategoria.all(categoria.slug),
      categorias: qCategorias.all(),
      usuario: req.usuario,
      carrinhoQtd: res.locals.carrinhoQtd
    })
  );
});

app.get("/produto/:slug", (req, res, next) => {
  const produto = qProdutoPorSlug.get(req.params.slug);
  if (!produto) return next();
  res.send(
    paginas.paginaProduto({
      produto,
      irmãos: qIrmaos.all(produto.categoria_id, produto.id),
      usuario: req.usuario,
      carrinhoQtd: res.locals.carrinhoQtd,
      avisoTexto: req.query.adicionado ? "Peça posta na sacola." : ""
    })
  );
});

app.post("/carrinho/adicionar", (req, res) => {
  const produto = qProdutoPorId.get(Number(req.body.produto_id));
  const destino = voltarSeguro(req.body.voltar);
  if (!produto || !produto.ativo) return res.redirect("/carrinho");
  const qtd = Math.min(9, Math.max(1, Number(req.body.quantidade) || 1));
  const c = carrinhoDe(req.sessao.id);
  db.prepare(`
    INSERT INTO carrinho_itens (carrinho_id, produto_id, quantidade) VALUES (?, ?, ?)
    ON CONFLICT (carrinho_id, produto_id) DO UPDATE SET quantidade = MIN(9, quantidade + excluded.quantidade)
  `).run(c.id, produto.id, qtd);
  res.redirect(destino + (destino.includes("?") ? "&" : "?") + "adicionado=1");
});

app.post("/carrinho/atualizar", (req, res) => {
  const c = carrinhoDe(req.sessao.id);
  const id = Number(req.body.produto_id);
  const qtd = Math.min(9, Math.max(0, Number(req.body.quantidade) || 0));
  if (qtd === 0) {
    db.prepare("DELETE FROM carrinho_itens WHERE carrinho_id = ? AND produto_id = ?").run(c.id, id);
  } else {
    db.prepare("UPDATE carrinho_itens SET quantidade = ? WHERE carrinho_id = ? AND produto_id = ?").run(
      qtd,
      c.id,
      id
    );
  }
  res.redirect("/carrinho");
});

app.get("/carrinho", (req, res) => {
  const { itens, total } = itensDoCarrinho(req.sessao.id);
  res.send(
    paginas.paginaCarrinho({
      itens,
      total,
      usuario: req.usuario,
      carrinhoQtd: res.locals.carrinhoQtd,
      avisoTexto: req.query.adicionado ? "Peça posta na sacola." : ""
    })
  );
});

app.get("/checkout", (req, res) => {
  const { itens, total } = itensDoCarrinho(req.sessao.id);
  if (!itens.length) return res.redirect("/carrinho");
  res.send(
    paginas.paginaCheckout({
      itens,
      total,
      usuario: req.usuario,
      carrinhoQtd: res.locals.carrinhoQtd
    })
  );
});

function numeroPedido() {
  const agora = Date.now().toString(36).toUpperCase();
  return `SP-${agora}-${randomBytes(2).toString("hex").toUpperCase()}`;
}

app.post("/checkout", async (req, res, next) => {
  try {
    const { itens, total, carrinho } = itensDoCarrinho(req.sessao.id);
    if (!itens.length) return res.redirect("/carrinho");

    const nome = String(req.body.nome || "").trim().slice(0, 120);
    const email = String(req.body.email || "").trim().slice(0, 160);
    if (!nome || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return res.status(400).send(
        paginas.paginaCheckout({
          itens,
          total,
          usuario: req.usuario,
          carrinhoQtd: res.locals.carrinhoQtd,
          avisoTexto: "Informe nome e e-mail válidos."
        })
      );
    }

    const numero = numeroPedido();
    const pedidoId = db
      .prepare(
        "INSERT INTO pedidos (numero, usuario_id, nome, email, total_brl_cent) VALUES (?, ?, ?, ?, ?)"
      )
      .run(numero, req.usuario ? req.usuario.id : null, nome, email, total).lastInsertRowid;

    const insItem = db.prepare(
      "INSERT INTO pedido_itens (pedido_id, produto_id, nome, preco_brl_cent, quantidade) VALUES (?, ?, ?, ?, ?)"
    );
    for (const i of itens) insItem.run(pedidoId, i.produto_id, i.nome, i.preco_brl_cent, i.quantidade);

    const cobranca = await pagamentos.criarCobranca({
      pedido: numero,
      totalCent: total,
      email,
      nome
    });

    db.prepare(
      "UPDATE pedidos SET pix_id = ?, pix_copia_cola = ?, pix_expira_em = ?, provedor = ? WHERE id = ?"
    ).run(cobranca.pixId, cobranca.copiaCola, cobranca.expiraEm, cobranca.provedor, pedidoId);

    db.prepare("DELETE FROM carrinho_itens WHERE carrinho_id = ?").run(carrinho.id);

    res.redirect(`/pedido/${numero}`);
  } catch (erro) {
    next(erro);
  }
});

app.get("/pedido/:numero", (req, res, next) => {
  const pedido = db.prepare("SELECT * FROM pedidos WHERE numero = ?").get(req.params.numero);
  if (!pedido) return next();
  const dono = !pedido.usuario_id || (req.usuario && req.usuario.id === pedido.usuario_id);
  const equipe = req.usuario && req.usuario.papel !== "cliente";
  if (!dono && !equipe) return res.status(403).send(paginas.paginaErro({ codigo: 403, mensagem: "Este pedido não é seu.", usuario: req.usuario, carrinhoQtd: res.locals.carrinhoQtd }));

  const itens = db.prepare("SELECT * FROM pedido_itens WHERE pedido_id = ?").all(pedido.id);
  res.send(
    paginas.paginaPedido({
      pedido,
      itens,
      usuario: req.usuario,
      carrinhoQtd: res.locals.carrinhoQtd,
      simulado: pagamentos.modo === "simulado",
      avisoTexto: req.query.pago ? "Pagamento confirmado." : ""
    })
  );
});

app.post("/pedido/:numero/simular", (req, res, next) => {
  if (pagamentos.modo !== "simulado") return next();
  const pedido = db.prepare("SELECT * FROM pedidos WHERE numero = ?").get(req.params.numero);
  if (!pedido) return next();
  db.prepare("UPDATE pedidos SET status = 'pago', pago_em = datetime('now') WHERE id = ?").run(pedido.id);
  res.redirect(`/pedido/${pedido.numero}?pago=1`);
});

app.post("/webhook/pagamentos", async (req, res) => {
  try {
    const id = (req.body && req.body.data && req.body.data.id) || (req.query && req.query["data.id"]);
    if (!id) return res.sendStatus(200);
    const pedido = db.prepare("SELECT * FROM pedidos WHERE pix_id = ?").get(String(id));
    if (!pedido) return res.sendStatus(200);
    const { status } = await pagamentos.consultarPagamento(String(id));
    if (status === "pago") {
      db.prepare("UPDATE pedidos SET status = 'pago', pago_em = datetime('now') WHERE id = ?").run(pedido.id);
    }
    res.sendStatus(200);
  } catch {
    res.sendStatus(200);
  }
});

/* ---------- conta ---------- */

app.get("/entrar", (req, res) => {
  if (req.usuario) return res.redirect("/conta");
  res.send(
    paginas.paginaEntrar({
      usuario: null,
      carrinhoQtd: res.locals.carrinhoQtd,
      googleAtivo: oauth.configurado,
      demoAtivo: oauth.demoPermitido,
      avisoTexto: req.query.erro || ""
    })
  );
});

app.get("/auth/google", (req, res) => {
  if (!oauth.configurado) return res.redirect("/entrar?erro=Login%20com%20Google%20n%C3%A3o%20configurado.");
  const estado = oauth.novoEstado();
  res.append(
    "Set-Cookie",
    `sirius_oauth=${estado}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600${process.env.NODE_ENV === "production" ? "; Secure" : ""}`
  );
  res.redirect(oauth.urlAutorizacao(estado));
});

app.get("/auth/google/retorno", async (req, res, next) => {
  try {
    const cookies = sessao.lerCookies(req.headers.cookie);
    if (!req.query.code || !req.query.state || req.query.state !== cookies.sirius_oauth) {
      return res.redirect("/entrar?erro=Falha%20na%20verifica%C3%A7%C3%A3o%20do%20login.");
    }
    const tokens = await oauth.trocarCodigo(String(req.query.code));
    const perfil = await oauth.dadosDoUsuario(tokens.access_token);
    const usuario = oauth.salvarUsuario(perfil);
    sessao.entrar(req, res, usuario.id);
    res.append("Set-Cookie", "sirius_oauth=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0");
    res.redirect("/conta");
  } catch (erro) {
    next(erro);
  }
});

app.post("/entrar/demo", (req, res, next) => {
  if (!oauth.demoPermitido) return next();
  const email = String(req.body.email || "").trim().toLowerCase();
  const papel = ["cliente", "funcionario", "chefe"].includes(req.body.papel) ? req.body.papel : "cliente";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.redirect("/entrar?erro=E-mail%20inv%C3%A1lido.");
  const usuario = oauth.salvarUsuario({
    sub: `demo:${email}`,
    email,
    name: email.split("@")[0].replace(/[._-]/g, " "),
    picture: null
  });
  db.prepare("UPDATE usuarios SET papel = ? WHERE id = ?").run(papel, usuario.id);
  sessao.entrar(req, res, usuario.id);
  res.redirect(papel === "cliente" ? "/conta" : "/admin");
});

app.post("/sair", (req, res) => {
  sessao.sair(req, res);
  res.redirect("/");
});

app.get("/conta", (req, res) => {
  if (!req.usuario) return res.redirect("/entrar");
  const pedidos = db
    .prepare("SELECT * FROM pedidos WHERE usuario_id = ? OR email = ? ORDER BY id DESC LIMIT 30")
    .all(req.usuario.id, req.usuario.email);
  res.send(
    paginas.paginaConta({
      usuario: req.usuario,
      pedidos,
      carrinhoQtd: res.locals.carrinhoQtd
    })
  );
});

/* ---------- painel da equipe ---------- */

function exigirEquipe(req, res, next) {
  if (!req.usuario) return res.redirect("/entrar");
  if (req.usuario.papel === "cliente") {
    return res.status(403).send(
      paginas.paginaErro({
        codigo: 403,
        mensagem: "Esta área é da equipe.",
        usuario: req.usuario,
        carrinhoQtd: res.locals.carrinhoQtd
      })
    );
  }
  next();
}

function exigirChefe(req, res, next) {
  if (!req.usuario) return res.redirect("/entrar");
  if (req.usuario.papel !== "chefe") {
    return res.status(403).send(
      paginas.paginaErro({
        codigo: 403,
        mensagem: "Só o chefe altera papéis.",
        usuario: req.usuario,
        carrinhoQtd: res.locals.carrinhoQtd
      })
    );
  }
  next();
}

app.get("/admin", exigirEquipe, (req, res) => {
  const dados = {
    produtosAtivos: db.prepare("SELECT COUNT(*) n FROM produtos WHERE ativo = 1").get().n,
    categorias: db.prepare("SELECT COUNT(*) n FROM categorias").get().n,
    pagos: db.prepare("SELECT COUNT(*) n FROM pedidos WHERE status = 'pago'").get().n,
    pendentes: db.prepare("SELECT COUNT(*) n FROM pedidos WHERE status = 'aguardando_pagamento'").get().n,
    receita: db.prepare("SELECT COALESCE(SUM(total_brl_cent),0) n FROM pedidos WHERE status = 'pago'").get().n,
    ultimos: db.prepare("SELECT * FROM pedidos ORDER BY id DESC LIMIT 8").all()
  };
  const config = {
    google: oauth.configurado,
    googleRedirect: oauth.REDIRECIONAR,
    googleCliente: process.env.GOOGLE_CLIENT_ID ? process.env.GOOGLE_CLIENT_ID.slice(0, 18) + "…" : "",
    pix: pagamentos.modo,
    segredo: Boolean(process.env.SESSION_SECRET),
    demo: oauth.demoPermitido,
    uploads: db.prepare("SELECT COUNT(*) n FROM produtos WHERE imagem LIKE 'uploads/%'").get().n
  };
  res.send(
    admin.resumo({
      usuario: req.usuario,
      carrinhoQtd: res.locals.carrinhoQtd,
      dados,
      config,
      avisoTexto: req.query.ok || ""
    })
  );
});

app.get("/admin/produtos", exigirEquipe, (req, res) => {
  const lista = db
    .prepare(
      `SELECT p.*, c.nome AS categoria_nome FROM produtos p JOIN categorias c ON c.id = p.categoria_id ORDER BY c.ordem, p.nome`
    )
    .all();
  res.send(
    admin.produtos({
      usuario: req.usuario,
      carrinhoQtd: res.locals.carrinhoQtd,
      lista,
      categorias: qCategorias.all(),
      avisoTexto: req.query.ok || ""
    })
  );
});

app.get("/admin/produtos/novo", exigirEquipe, (req, res) => {
  res.send(
    admin.produtoForm({
      usuario: req.usuario,
      carrinhoQtd: res.locals.carrinhoQtd,
      produto: null,
      categorias: qCategorias.all(),
      avisoTexto: req.query.erro || "",
      tipoAviso: "erro"
    })
  );
});

function slugificar(texto) {
  return String(texto)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

// Aceita o arquivo enviado, confere os bytes e devolve o caminho público.
// Se o arquivo não for imagem de verdade, apaga e devolve null.
function imagemEnviada(req) {
  if (!req.file) return null;
  const caminho = req.file.path;
  if (!assinaturaValida(caminho)) {
    try { require("node:fs").unlinkSync(caminho); } catch {}
    return null;
  }
  return "uploads/" + req.file.filename;
}

function receberArquivo(req, res, next) {
  upload.single("arquivo")(req, res, (erro) => {
    if (!erro) return next();
    const motivo = erro.code === "LIMIT_FILE_SIZE" ? "Imagem acima de 6 MB." : erro.message;
    const destino = req.params.id ? `/admin/produtos/${req.params.id}` : "/admin/produtos/novo";
    res.redirect(destino + "?erro=" + encodeURIComponent(motivo));
  });
}

app.post("/admin/produtos", exigirEquipe, receberArquivo, (req, res) => {
  const nome = String(req.body.nome || "").trim();
  const slug = slugificar(req.body.slug || nome);
  const categoriaId = Number(req.body.categoria_id);
  const usdCent = Math.max(0, Number(req.body.preco_usd_cent) || 0);
  const brlCent = Math.max(0, Number(req.body.preco_brl_cent) || 0);
  if (!nome || !slug || !categoriaId) return res.redirect("/admin/produtos/novo");

  const enviada = imagemEnviada(req);
  db.prepare(`
    INSERT INTO produtos (slug, nome, categoria_id, preco_usd_cent, preco_brl_cent, imagem, descricao, url_pandora, ativo)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    slug,
    nome,
    categoriaId,
    usdCent,
    brlCent,
    enviada || String(req.body.imagem_acervo || req.body.imagem || "anel.jpg"),
    String(req.body.descricao || "").slice(0, 600),
    String(req.body.url_pandora || ""),
    req.body.ativo ? 1 : 0
  );
  res.redirect("/admin/produtos?ok=Pe%C3%A7a%20criada.");
});

app.get("/admin/produtos/:id", exigirEquipe, (req, res, next) => {
  const produto = db.prepare("SELECT * FROM produtos WHERE id = ?").get(Number(req.params.id));
  if (!produto) return next();
  res.send(
    admin.produtoForm({
      usuario: req.usuario,
      carrinhoQtd: res.locals.carrinhoQtd,
      produto,
      categorias: qCategorias.all(),
      avisoTexto: req.query.erro || "",
      tipoAviso: "erro"
    })
  );
});

app.post("/admin/produtos/:id", exigirEquipe, receberArquivo, (req, res, next) => {
  const id = Number(req.params.id);
  const atual = db.prepare("SELECT * FROM produtos WHERE id = ?").get(id);
  if (!atual) return next();
  const nome = String(req.body.nome || "").trim();
  const slug = slugificar(req.body.slug || nome);
  const enviada = imagemEnviada(req);
  db.prepare(`
    UPDATE produtos SET slug = ?, nome = ?, categoria_id = ?, preco_usd_cent = ?, preco_brl_cent = ?,
      imagem = ?, descricao = ?, url_pandora = ?, ativo = ?, atualizado_em = datetime('now')
    WHERE id = ?
  `).run(
    slug || atual.slug,
    nome || atual.nome,
    Number(req.body.categoria_id) || atual.categoria_id,
    Math.max(0, Number(req.body.preco_usd_cent) || 0),
    Math.max(0, Number(req.body.preco_brl_cent) || 0),
    enviada || String(req.body.imagem_acervo || req.body.imagem || atual.imagem),
    String(req.body.descricao || "").slice(0, 600),
    String(req.body.url_pandora || ""),
    req.body.ativo ? 1 : 0,
    id
  );
  res.redirect("/admin/produtos?ok=Pe%C3%A7a%20salva.");
});

app.post("/admin/produtos/:id/estado", exigirEquipe, (req, res, next) => {
  const id = Number(req.params.id);
  const atual = db.prepare("SELECT * FROM produtos WHERE id = ?").get(id);
  if (!atual) return next();
  db.prepare("UPDATE produtos SET ativo = ?, atualizado_em = datetime('now') WHERE id = ?").run(
    atual.ativo ? 0 : 1,
    id
  );
  res.redirect("/admin/produtos");
});

app.get("/admin/pedidos", exigirEquipe, (req, res) => {
  res.send(
    admin.pedidos({
      usuario: req.usuario,
      carrinhoQtd: res.locals.carrinhoQtd,
      lista: db.prepare("SELECT * FROM pedidos ORDER BY id DESC LIMIT 100").all(),
      avisoTexto: req.query.ok || ""
    })
  );
});

app.post("/admin/pedidos/:id/status", exigirEquipe, (req, res, next) => {
  const id = Number(req.params.id);
  const pedido = db.prepare("SELECT * FROM pedidos WHERE id = ?").get(id);
  if (!pedido) return next();
  const status = String(req.body.status || "");
  const validos = ["aguardando_pagamento", "pago", "enviado", "entregue", "cancelado"];
  if (!validos.includes(status)) return res.redirect("/admin/pedidos");
  db.prepare("UPDATE pedidos SET status = ?, pago_em = CASE WHEN ? = 'pago' AND pago_em IS NULL THEN datetime('now') ELSE pago_em END WHERE id = ?").run(
    status,
    status,
    id
  );
  res.redirect("/admin/pedidos?ok=Status%20atualizado.");
});

app.get("/admin/usuarios", exigirEquipe, (req, res) => {
  res.send(
    admin.usuarios({
      usuario: req.usuario,
      carrinhoQtd: res.locals.carrinhoQtd,
      lista: db.prepare("SELECT * FROM usuarios ORDER BY id").all(),
      podeEditar: req.usuario.papel === "chefe",
      avisoTexto: req.query.ok || ""
    })
  );
});

app.post("/admin/usuarios/:id/papel", exigirChefe, (req, res, next) => {
  const id = Number(req.params.id);
  const alvo = db.prepare("SELECT * FROM usuarios WHERE id = ?").get(id);
  if (!alvo) return next();
  const papel = String(req.body.papel || "");
  if (!["cliente", "funcionario", "chefe"].includes(papel)) return res.redirect("/admin/usuarios");
  db.prepare("UPDATE usuarios SET papel = ? WHERE id = ?").run(papel, id);
  res.redirect("/admin/usuarios?ok=Papel%20atualizado.");
});

/* ---------- erros ---------- */

app.use((req, res) => {
  res.status(404).send(
    paginas.paginaErro({
      codigo: 404,
      mensagem: "Esta página não existe.",
      usuario: req.usuario,
      carrinhoQtd: res.locals.carrinhoQtd || 0
    })
  );
});

app.use((erro, req, res, _next) => {
  console.error("[erro]", erro && erro.message);
  res.status(500).send(
    paginas.paginaErro({
      codigo: 500,
      mensagem: "Algo falhou aqui. Tente de novo.",
      usuario: req.usuario,
      carrinhoQtd: res.locals.carrinhoQtd || 0
    })
  );
});

app.listen(PORTA, () => {
  console.log(`Sirius Pratas em http://localhost:${PORTA}`);
  console.log(`Pagamento: ${pagamentos.modo} · Google OAuth: ${oauth.configurado ? "configurado" : "não configurado"}`);
});
