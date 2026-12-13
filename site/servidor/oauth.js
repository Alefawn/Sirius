"use strict";

const { randomBytes } = require("node:crypto");
const { db } = require("./banco");

const CLIENTE_ID = process.env.GOOGLE_CLIENT_ID || "";
const CLIENTE_SEGREDO = process.env.GOOGLE_CLIENT_SECRET || "";
const REDIRECIONAR =
  process.env.GOOGLE_REDIRECT_URI || "http://localhost:4600/auth/google/retorno";

const configurado = Boolean(CLIENTE_ID && CLIENTE_SEGREDO);
const demoPermitido =
  process.env.ALLOW_DEMO_LOGIN === "1" || process.env.NODE_ENV !== "production";

const ESCOPO = "openid email profile";

function urlAutorizacao(estado) {
  const p = new URLSearchParams({
    client_id: CLIENTE_ID,
    redirect_uri: REDIRECIONAR,
    response_type: "code",
    scope: ESCOPO,
    state: estado,
    access_type: "online",
    prompt: "select_account"
  });
  return "https://accounts.google.com/o/oauth2/v2/auth?" + p.toString();
}

async function trocarCodigo(code) {
  const corpo = new URLSearchParams({
    code,
    client_id: CLIENTE_ID,
    client_secret: CLIENTE_SEGREDO,
    redirect_uri: REDIRECIONAR,
    grant_type: "authorization_code"
  });

  const resposta = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: corpo
  });

  if (!resposta.ok) {
    const texto = await resposta.text();
    throw new Error(`Google recusou a troca do código (${resposta.status}): ${texto.slice(0, 200)}`);
  }
  return resposta.json();
}

async function dadosDoUsuario(accessToken) {
  const resposta = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (!resposta.ok) {
    throw new Error(`Não foi possível ler o perfil do Google (${resposta.status}).`);
  }
  return resposta.json();
}

const porGoogle = db.prepare("SELECT * FROM usuarios WHERE google_id = ?");
const porEmail = db.prepare("SELECT * FROM usuarios WHERE email = ?");
const inserir = db.prepare(
  "INSERT INTO usuarios (google_id, email, nome, foto, papel) VALUES (?, ?, ?, ?, ?)"
);
const atualizarPerfil = db.prepare(
  "UPDATE usuarios SET nome = ?, foto = ?, google_id = ? WHERE id = ?"
);

function papelInicial(email) {
  const chefes = (process.env.CHEFES_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const equipe = (process.env.EQUIPE_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const alvo = String(email || "").toLowerCase();
  if (chefes.includes(alvo)) return "chefe";
  if (equipe.includes(alvo)) return "funcionario";
  return "cliente";
}

function salvarUsuario(perfil) {
  const email = String(perfil.email || "").toLowerCase();
  if (!email) throw new Error("O Google não devolveu e-mail para esta conta.");

  const existente = (perfil.sub && porGoogle.get(perfil.sub)) || porEmail.get(email);
  if (existente) {
    atualizarPerfil.run(
      perfil.name || existente.nome,
      perfil.picture || existente.foto,
      perfil.sub || existente.google_id,
      existente.id
    );
    return porEmail.get(email);
  }

  const papel = papelInicial(email);
  inserir.run(perfil.sub || null, email, perfil.name || email, perfil.picture || null, papel);
  return porEmail.get(email);
}

function novoEstado() {
  return randomBytes(16).toString("base64url");
}

module.exports = {
  configurado,
  demoPermitido,
  urlAutorizacao,
  trocarCodigo,
  dadosDoUsuario,
  salvarUsuario,
  novoEstado,
  REDIRECIONAR
};
