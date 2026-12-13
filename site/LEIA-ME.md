# Sirius Pratas — como rodar

Vitrine (a página de rolagem), catálogo por categoria, sacola, checkout com Pix,
login com Google e painel da equipe. Um processo Node, um banco SQLite.

## Rodar

```bash
cd site
npm install          # só express
npm start            # http://localhost:4600
```

`npm start` lê o `.env` se ele existir. Para criar o seu:

```bash
cp .env.example .env
```

Sem `.env`, o app sobe em modo de teste: login sem Google liberado e Pix
simulado. Nada quebra, mas nenhuma cobrança real acontece.

## O que precisa de credencial

| Recurso | Variáveis | Sem elas |
|---|---|---|
| Login com Google | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | botão do Google some; resta o acesso de teste |
| Pix real | `MP_ACCESS_TOKEN`, `MP_WEBHOOK_URL` | checkout gera código `PIX-SIMULADO-…` e um botão de simular pagamento |
| Sessão assinada | `SESSION_SECRET` | obrigatório em produção; em dev é gerado por processo |
| Papéis iniciais | `CHEFES_EMAILS`, `EQUIPE_EMAILS` | quem entra pelo Google vira `cliente` |

No Google Cloud, o redirect autorizado é
`http://localhost:4600/auth/google/retorno` (ou o domínio real em produção).

## Papéis

- `cliente` — compra, vê os próprios pedidos em `/conta`.
- `funcionario` — tudo do cliente mais o painel: cria, edita, publica e oculta
  peças, envia imagens e muda o status dos pedidos.
- `chefe` — tudo do funcionário mais trocar o papel de qualquer pessoa.

O primeiro chefe entra por `CHEFES_EMAILS` ou pelo acesso de teste.

## Imagens das peças

No formulário de peça (`/admin/produtos/novo` ou `/admin/produtos/:id`) há o
botão **Escolher imagem**. O arquivo sobe junto com o formulário, é conferido
pelos primeiros bytes (não só pelo tipo declarado) e fica em
`publico/uploads/`. Limite de 6 MB, formatos JPG, PNG, WebP e AVIF.

Se o arquivo não for imagem de verdade, ele é apagado e a peça usa a imagem do
acervo. Sem envio, vale a imagem escolhida na lista do acervo.

## Configuração no painel

`/admin` mostra o estado de cada integração e a URI exata que precisa ser
cadastrada no Google Cloud. É o lugar para conferir se as chaves pegaram antes
de testar o login.

## Rotas

| Rota | O que é |
|---|---|
| `/` | a página de rolagem (a chuva de prata) |
| `/catalogo` | as oito famílias |
| `/catalogo/:slug` | uma categoria (`aneis`, `pulseiras`, `colares`, `brincos`, `charms`, `chokers`, `tornozeleiras`, `relogios`) |
| `/produto/:slug` | a peça, com quantidade e "pôr na sacola" |
| `/carrinho` | sacola da sessão |
| `/checkout` | nome, e-mail e geração do Pix |
| `/pedido/:numero` | código copia e cola, status, itens |
| `/entrar`, `/auth/google`, `/auth/google/retorno`, `/entrar/demo`, `/sair` | autenticação |
| `/conta` | pedidos da pessoa |
| `/admin`, `/admin/produtos`, `/admin/produtos/novo`, `/admin/produtos/:id`, `/admin/pedidos`, `/admin/usuarios` | painel da equipe |
| `POST /webhook/pagamentos` | aviso de pagamento do provedor |

## Movimento

- `publico/sites-incriveis.js` — o motor da skill: revelações, cenas fixas,
  fundo que viaja, paralaxe e reação ao ponteiro. Não é editado.
- `publico/cena.js` — a chuva de prata, com progresso amortecido (lerp) para a
  queda não pular quadro.
- `publico/harmonia.js` — acabamento por cima: grão, vinheta, luz que segue o
  ponteiro, botões magnéticos, inclinação e brilho nos cartões, entrada
  escalonada das grades, paralaxe amortecida e barra de progresso.
- `publico/painel.js` — prévia da imagem antes de enviar.

Tudo respeita `prefers-reduced-motion`: com movimento reduzido, nada anima e
todo o conteúdo aparece.

## Banco

SQLite em `dados/sirius.db`, criado e populado no primeiro start. Tabelas:
`usuarios`, `sessoes`, `categorias`, `produtos`, `carrinhos`, `carrinho_itens`,
`pedidos`, `pedido_itens`.

Para zerar e repopular: `npm run banco:zerar`.

## Sobre os dados

- Nomes, preços em dólar e links vêm do catálogo público da Pandora US,
  coletados em 15/11/2026.
- O preço em real é derivado com câmbio fixo de 5,40 e aparece sempre ao lado
  do valor em dólar. Não é cotação de mercado.
- `tornozeleiras` e `relogios` estão sem peças: não havia dado real para elas.
  A equipe publica pelo painel.
- Fotos de banco livre (Pexels), usadas como teste visual.
