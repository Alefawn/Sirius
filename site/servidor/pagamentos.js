"use strict";

const { randomBytes } = require("node:crypto");

const TOKEN = process.env.MP_ACCESS_TOKEN || "";
const WEBHOOK = process.env.MP_WEBHOOK_URL || "";
const API = "https://api.mercadopago.com";

const modo = TOKEN ? "mercadopago" : "simulado";

function reais(centavos) {
  return Number((centavos / 100).toFixed(2));
}

async function criarCobrancaMercadoPago({ pedido, totalCent, email, nome }) {
  const corpo = {
    transaction_amount: reais(totalCent),
    description: `Sirius Pratas — pedido ${pedido}`,
    payment_method_id: "pix",
    external_reference: pedido,
    payer: { email, first_name: nome.split(" ")[0] || nome }
  };
  if (WEBHOOK) corpo.notification_url = WEBHOOK;

  const resposta = await fetch(`${API}/v1/payments`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": `${pedido}-${randomBytes(6).toString("hex")}`
    },
    body: JSON.stringify(corpo)
  });

  const dados = await resposta.json().catch(() => ({}));
  if (!resposta.ok) {
    const motivo = dados.message || dados.error || `HTTP ${resposta.status}`;
    throw new Error(`Mercado Pago recusou a cobrança: ${motivo}`);
  }

  const transacao = dados.point_of_interaction && dados.point_of_interaction.transaction_data;
  return {
    provedor: "mercadopago",
    pixId: String(dados.id),
    copiaCola: (transacao && transacao.qr_code) || "",
    expiraEm: dados.date_of_expiration || null,
    status: dados.status || "pending"
  };
}

function criarCobrancaSimulada({ pedido }) {
  return {
    provedor: "simulado",
    pixId: `SIM-${pedido}-${randomBytes(4).toString("hex")}`,
    copiaCola: `PIX-SIMULADO-${pedido}-${randomBytes(8).toString("hex").toUpperCase()}`,
    expiraEm: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
    status: "pending"
  };
}

async function criarCobranca(dados) {
  if (modo === "mercadopago") return criarCobrancaMercadoPago(dados);
  return criarCobrancaSimulada(dados);
}

async function consultarPagamento(pixId) {
  if (modo !== "mercadopago") return { status: "pending" };
  const resposta = await fetch(`${API}/v1/payments/${encodeURIComponent(pixId)}`, {
    headers: { Authorization: `Bearer ${TOKEN}` }
  });
  if (!resposta.ok) throw new Error(`Consulta ao Mercado Pago falhou (${resposta.status}).`);
  const dados = await resposta.json();
  return { status: dados.status === "approved" ? "pago" : "pending", bruto: dados.status };
}

module.exports = { modo, criarCobranca, consultarPagamento, reais };
