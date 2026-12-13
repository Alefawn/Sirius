"use strict";

const { randomBytes, createHmac, timingSafeEqual } = require("node:crypto");
const { db } = require("./banco");

const SEGREDO = process.env.SESSION_SECRET || "";
const PRODUCAO = process.env.NODE_ENV === "production";
const NOME_COOKIE = "sirius_sid";
const DIAS = 14;

if (PRODUCAO && !SEGREDO) {
  throw new Error("SESSION_SECRET é obrigatório em produção.");
}

const segredoEfetivo = SEGREDO || randomBytes(32).toString("hex");

function assinar(id) {
  return createHmac("sha256", segredoEfetivo).update(id).digest("base64url");
}

function assinaturaValida(id, assinatura) {
  const esperada = Buffer.from(assinar(id));
  const recebida = Buffer.from(String(assinatura || ""));
  if (esperada.length !== recebida.length) return false;
  return timingSafeEqual(esperada, recebida);
}

function lerCookies(cabecalho) {
  const saida = {};
  if (!cabecalho) return saida;
  for (const parte of cabecalho.split(";")) {
    const i = parte.indexOf("=");
    if (i < 0) continue;
    const chave = parte.slice(0, i).trim();
    const valor = parte.slice(i + 1).trim();
    if (chave) saida[chave] = decodeURIComponent(valor);
  }
  return saida;
}

function definirCookie(res, valor, maxAgeSegundos) {
  const partes = [
    `${NOME_COOKIE}=${encodeURIComponent(valor)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSegundos}`
  ];
  if (PRODUCAO) partes.push("Secure");
  res.append("Set-Cookie", partes.join("; "));
}

function limparCookie(res) {
  const partes = [`${NOME_COOKIE}=`, "Path=/", "HttpOnly", "SameSite=Lax", "Max-Age=0"];
  if (PRODUCAO) partes.push("Secure");
  res.append("Set-Cookie", partes.join("; "));
}

const buscarSessao = db.prepare("SELECT * FROM sessoes WHERE id = ?");
const apagarSessao = db.prepare("DELETE FROM sessoes WHERE id = ?");
const apagarExpiradas = db.prepare("DELETE FROM sessoes WHERE expira_em < datetime('now')");
const buscarUsuario = db.prepare("SELECT * FROM usuarios WHERE id = ?");

function criarSessao(usuarioId) {
  const id = randomBytes(24).toString("base64url");
  db.prepare(
    "INSERT INTO sessoes (id, usuario_id, expira_em) VALUES (?, ?, datetime('now', ?))"
  ).run(id, usuarioId || null, `+${DIAS} days`);
  return id;
}

function middleware(req, res, next) {
  const cookies = lerCookies(req.headers.cookie);
  const bruto = cookies[NOME_COOKIE] || "";
  const [id, assinatura] = bruto.split(".");

  req.sessao = null;
  req.usuario = null;

  if (id && assinaturaValida(id, assinatura)) {
    const linha = buscarSessao.get(id);
    if (linha && new Date(linha.expira_em + "Z") > new Date()) {
      req.sessao = linha;
      if (linha.usuario_id) req.usuario = buscarUsuario.get(linha.usuario_id) || null;
    } else if (linha) {
      apagarSessao.run(id);
    }
  }

  if (!req.sessao) {
    apagarExpiradas.run();
    const novoId = criarSessao(null);
    req.sessao = buscarSessao.get(novoId);
    definirCookie(res, `${novoId}.${assinar(novoId)}`, DIAS * 24 * 3600);
  }

  res.locals.usuario = req.usuario;
  next();
}

function entrar(req, res, usuarioId) {
  const anterior = req.sessao && req.sessao.id;
  const novoId = criarSessao(usuarioId);
  if (anterior) apagarSessao.run(anterior);
  definirCookie(res, `${novoId}.${assinar(novoId)}`, DIAS * 24 * 3600);
  req.sessao = buscarSessao.get(novoId);
  req.usuario = buscarUsuario.get(usuarioId) || null;
}

function sair(req, res) {
  if (req.sessao) apagarSessao.run(req.sessao.id);
  limparCookie(res);
  req.sessao = null;
  req.usuario = null;
}

module.exports = { middleware, entrar, sair, lerCookies, assinar, DIAS };
