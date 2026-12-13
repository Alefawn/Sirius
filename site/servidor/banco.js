"use strict";

const { DatabaseSync } = require("node:sqlite");
const { mkdirSync } = require("node:fs");
const { dirname, join } = require("node:path");

const CAMINHO = process.env.BANCO_CAMINHO || join(__dirname, "..", "dados", "sirius.db");
mkdirSync(dirname(CAMINHO), { recursive: true });

const db = new DatabaseSync(CAMINHO);
db.exec("PRAGMA journal_mode = WAL");
db.exec("PRAGMA foreign_keys = ON");

db.exec(`
CREATE TABLE IF NOT EXISTS usuarios (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  google_id     TEXT UNIQUE,
  email         TEXT NOT NULL UNIQUE,
  nome          TEXT NOT NULL,
  foto          TEXT,
  papel         TEXT NOT NULL DEFAULT 'cliente',
  criado_em     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessoes (
  id          TEXT PRIMARY KEY,
  usuario_id  INTEGER REFERENCES usuarios(id) ON DELETE CASCADE,
  criada_em   TEXT NOT NULL DEFAULT (datetime('now')),
  expira_em   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS categorias (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT NOT NULL UNIQUE,
  nome        TEXT NOT NULL,
  descricao   TEXT,
  ordem       INTEGER NOT NULL DEFAULT 0,
  url_pandora TEXT
);

CREATE TABLE IF NOT EXISTS produtos (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  slug              TEXT NOT NULL UNIQUE,
  nome              TEXT NOT NULL,
  categoria_id      INTEGER NOT NULL REFERENCES categorias(id),
  preco_usd_cent    INTEGER NOT NULL,
  preco_brl_cent    INTEGER NOT NULL,
  imagem            TEXT,
  descricao         TEXT,
  url_pandora       TEXT,
  ativo             INTEGER NOT NULL DEFAULT 1,
  criado_em         TEXT NOT NULL DEFAULT (datetime('now')),
  atualizado_em     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS carrinhos (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  sessao_id   TEXT NOT NULL UNIQUE,
  criado_em   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS carrinho_itens (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  carrinho_id INTEGER NOT NULL REFERENCES carrinhos(id) ON DELETE CASCADE,
  produto_id  INTEGER NOT NULL REFERENCES produtos(id),
  quantidade  INTEGER NOT NULL DEFAULT 1,
  UNIQUE (carrinho_id, produto_id)
);

CREATE TABLE IF NOT EXISTS pedidos (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  numero           TEXT NOT NULL UNIQUE,
  usuario_id       INTEGER REFERENCES usuarios(id),
  nome             TEXT NOT NULL,
  email            TEXT NOT NULL,
  total_brl_cent   INTEGER NOT NULL,
  status           TEXT NOT NULL DEFAULT 'aguardando_pagamento',
  pix_id           TEXT,
  pix_copia_cola   TEXT,
  pix_expira_em    TEXT,
  provedor         TEXT,
  criado_em        TEXT NOT NULL DEFAULT (datetime('now')),
  pago_em          TEXT
);

CREATE TABLE IF NOT EXISTS pedido_itens (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  pedido_id         INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  produto_id        INTEGER REFERENCES produtos(id),
  nome              TEXT NOT NULL,
  preco_brl_cent    INTEGER NOT NULL,
  quantidade        INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS ix_produtos_cat ON produtos(categoria_id, ativo);
CREATE INDEX IF NOT EXISTS ix_sessoes_exp ON sessoes(expira_em);
`);

const CATEGORIAS = [
  ["aneis", "Anéis", "Alianças, solitários e aros que ficam na mão o dia inteiro.", 1, "https://us.pandora.net/en/rings/"],
  ["pulseiras", "Pulseiras", "Correntes, elos e fechos que se movem com o pulso.", 2, "https://us.pandora.net/en/bracelets/"],
  ["colares", "Colares", "Correntes e pingentes na altura do peito.", 3, "https://us.pandora.net/en/necklaces/"],
  ["brincos", "Brincos", "Argolas, studs e huggies para a orelha.", 4, "https://us.pandora.net/en/earrings/"],
  ["charms", "Charms", "Pingentes que se encaixam na pulseira e contam uma história.", 5, "https://us.pandora.net/en/charms/"],
  ["chokers", "Chokers", "Correntes curtas, coladas no pescoço.", 6, "https://us.pandora.net/en/necklaces/"],
  ["tornozeleiras", "Tornozeleiras", "Correntes finas para o tornozelo.", 7, "https://us.pandora.net/en/"],
  ["relogios", "Relógios", "Caixa e bracelete em prata.", 8, "https://us.pandora.net/en/"]
];

// Câmbio usado para derivar o preço em real. Documentado, não é preço de mercado.
const CAMBIO = 5.4;
const brl = (usdCent) => Math.round((usdCent * CAMBIO) / 100) * 100;

const PRODUTOS = [
  ["double-heart-sparkling-ring", "Double Heart Sparkling Ring", "aneis", 16000, "anel.jpg", "Dois corações em zircônia sobre aro de prata 925.", "https://us.pandora.net/en/rings/"],
  ["disney-princess-rapunzel-tiara-ring", "Disney Princess Rapunzel Tiara Ring", "aneis", 12800, "anel.jpg", "Aro com coroa inspirada na tiara da Rapunzel.", "https://us.pandora.net/en/rings/"],
  ["engravable-bar-ring", "Engravable Bar Ring", "aneis", 8000, "anel.jpg", "Barra reta com face lisa para gravação.", "https://us.pandora.net/en/rings/"],
  ["elevated-pink-heart-ring", "Elevated Pink Heart Ring", "aneis", 9800, "anel.jpg", "Coração rosa elevado sobre aro fino.", "https://us.pandora.net/en/rings/"],
  ["elevated-heart-ring", "Elevated Heart Ring", "aneis", 13000, "anel.jpg", "Coração em prata elevado, acabamento polido.", "https://us.pandora.net/en/rings/"],
  ["double-band-heart-ring", "Double Band Heart Ring", "aneis", 14000, "anel.jpg", "Duas bandas e um coração central.", "https://us.pandora.net/en/rings/"],

  ["heart-clasp-snake-chain-bracelet", "Heart Clasp Snake Chain Bracelet", "pulseiras", 18000, "pulseira.jpg", "Corrente snake com fecho de coração.", "https://us.pandora.net/en/bracelets/"],
  ["blue-and-clear-sparkle-slider-bracelet", "Blue and Clear Sparkle Slider Bracelet", "pulseiras", 6500, "pulseira.jpg", "Corrente ajustável com zircônias azuis e incolores.", "https://us.pandora.net/en/bracelets/"],
  ["engravable-bar-link-bracelet", "Engravable Bar Link Bracelet", "pulseiras", 11000, "pulseira.jpg", "Elos com barra gravável.", "https://us.pandora.net/en/bracelets/"],
  ["peppermint-cord-box-chain-bracelet", "Peppermint Cord Box Chain Bracelet", "pulseiras", 10000, "pulseira.jpg", "Corrente box com cordão menta.", "https://us.pandora.net/en/bracelets/"],
  ["moments-heart-snake-chain-bracelet", "Moments Heart & Snake Chain Bracelet", "pulseiras", 9000, "pulseira.jpg", "Corrente snake com fecho de coração Moments.", "https://us.pandora.net/en/bracelets/"],
  ["moments-engravable-heart-clasp-bracelet", "Pandora Moments Engravable Heart Clasp Snake Chain Bracelet", "pulseiras", 8000, "pulseira.jpg", "Fecho de coração gravável em corrente snake.", "https://us.pandora.net/en/bracelets/"],

  ["sparkling-infinity-heart-collier-necklace", "Sparkling Infinity Heart Collier Necklace", "colares", 16000, "colar.jpg", "Infinito com coração cravejado, corrente collier.", "https://us.pandora.net/en/necklaces/"],
  ["slim-snake-chain-necklace", "Slim Snake Chain Necklace", "colares", 8000, "colar.jpg", "Corrente snake fina, base para charms.", "https://us.pandora.net/en/necklaces/"],
  ["infinity-chain-necklace", "Infinity Chain Necklace", "colares", 13500, "colar.jpg", "Elos de infinito encadeados.", "https://us.pandora.net/en/necklaces/"],
  ["engravable-rectangle-tag-pendant", "Engravable Rectangle Tag Pendant", "colares", 8000, "colar.jpg", "Pingente retangular com face gravável.", "https://us.pandora.net/en/necklaces/"],

  ["triple-star-stud-earrings", "Triple Star Stud Earrings", "brincos", 5800, "brinco.jpg", "Três estrelas em prata, fecho de pressão.", "https://us.pandora.net/en/earrings/"],
  ["sparkling-huggie-hoop-earrings", "Sparkling Huggie Hoop Earrings", "brincos", 6800, "brinco.jpg", "Argola huggie com zircônias.", "https://us.pandora.net/en/earrings/"],
  ["round-huggie-hoop-earrings", "Round Huggie Hoop Earrings", "brincos", 5500, "brinco.jpg", "Argola huggie redonda, acabamento polido.", "https://us.pandora.net/en/earrings/"],
  ["sparkling-stella-openwork-hoop-earrings", "Sparkling Stella Openwork Hoop Earrings", "brincos", 17000, "brinco.jpg", "Argola vazada com estrelas cravejadas.", "https://us.pandora.net/en/earrings/"],
  ["square-halo-stud-earrings", "Square Halo Stud Earrings", "brincos", 11000, "brinco.jpg", "Stud quadrado com halo de zircônias.", "https://us.pandora.net/en/earrings/"],

  ["engravable-heart-charm", "Engravable Heart Charm", "charms", 4500, "charms.jpg", "Coração liso para gravar nome ou data.", "https://us.pandora.net/en/charms/"],
  ["christmas-holly-charm", "Christmas Holly Charm", "charms", 4500, "charms.jpg", "Azevinho natalino em prata.", "https://us.pandora.net/en/charms/"],
  ["glow-in-the-dark-gnome-charm", "Glow-in-the-dark Gnome Charm", "charms", 6800, "charms.jpg", "Gnomo que brilha no escuro.", "https://us.pandora.net/en/charms/"],
  ["snowy-yeti-charm", "Snowy Yeti Charm", "charms", 6800, "charms.jpg", "Yeti com acabamento em esmalte branco.", "https://us.pandora.net/en/charms/"],
  ["christmas-dachshund-dangle-charm", "Christmas Dachshund Dangle Charm", "charms", 8000, "charms.jpg", "Salsicha pendurada com gorro de Natal.", "https://us.pandora.net/en/charms/"],
  ["disney-mickey-mouse-christmas-ornament-charm", "Disney Mickey Mouse Christmas Ornament Charm", "charms", 9800, "charms.jpg", "Mickey em forma de ornamento de Natal.", "https://us.pandora.net/en/charms/"],

  ["moments-heart-clasp-snake-chain-necklace", "Pandora Moments Heart Clasp Snake Chain Necklace", "chokers", 19000, "choker.jpg", "Corrente snake curta com fecho de coração.", "https://us.pandora.net/en/necklaces/"],
  ["moments-snake-chain-necklace-platinum", "Pandora Moments Snake Chain Necklace (Platinum Plated)", "chokers", 17000, "choker.jpg", "Corrente snake com banho de platina.", "https://us.pandora.net/en/necklaces/"]
];

const contar = db.prepare("SELECT COUNT(*) AS n FROM categorias").get();
if (contar.n === 0) {
  const insCat = db.prepare(
    "INSERT INTO categorias (slug, nome, descricao, ordem, url_pandora) VALUES (?, ?, ?, ?, ?)"
  );
  for (const c of CATEGORIAS) insCat.run(...c);

  const idPorSlug = new Map(
    db.prepare("SELECT id, slug FROM categorias").all().map((r) => [r.slug, r.id])
  );

  const insProd = db.prepare(`
    INSERT INTO produtos (slug, nome, categoria_id, preco_usd_cent, preco_brl_cent, imagem, descricao, url_pandora)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const [slug, nome, cat, usd, imagem, desc, url] of PRODUTOS) {
    insProd.run(slug, nome, idPorSlug.get(cat), usd, brl(usd), imagem, desc, url);
  }
}

module.exports = { db, CAMBIO };
