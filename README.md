# Veyra — app web + backend do piloto

Backend e interface pública mobile-first do piloto Veyra, servidos na mesma origem.
O serviço foi publicado no Render Free em **https://veyra-backend-fdnv.onrender.com**
e o endpoint `/health` respondeu OK. A interface nova fica em `/` e usa as rotas reais
desta API para cadastro/login, pedidos, aceite/recusa, status e Pix manual assistido.

> Transparência: piloto em estruturação na capital de São Paulo. Ainda não há promessa
> de volume, renda, contratação ou parcerias. Pix é manual assistido, sem confirmação automática.

- Node.js ≥ 20, **sem dependências externas** (`npm install` não é necessário).
- Autenticação por perfil: `courier` (entregador), `store` (loja), `admin`.
  Admin **não** se cadastra pela rota pública: nasce das variáveis `ADMIN_EMAIL`/`ADMIN_PASSWORD`.
- Senhas com hash scrypt; token assinado HMAC (defina `AUTH_SECRET` forte em produção).
- Pedidos com tarifa oficial: **base R$ 5,00 + R$ 1,90/km, mínimo R$ 10,00, comissão 25%**.
- Aceite/recusa (com proteção contra aceite duplo), status `open → accepted → collected → delivered`.
- Pix **manual assistido**: loja vê instruções, marca como pago; admin confirma recebimento.
  Recebedor: André Valêncio Ferreira de Campos · Banco: Nubank. A chave vem da variável `PIX_KEY` (não fica no código).
- Termos/privacidade resumidos em `GET /terms` e `GET /privacy` (ver `docs/`).
- Interface em `public/index.html`, servida em `GET /`, mobile-first e em pt-BR:
  entregador protagonista, preferência por veículos elétricos sem excluir outros veículos,
  cadastro/login de entregador e loja, sessão no aparelho, cotação, criação/listagem de
  pedidos, ofertas com repasse/distância/coleta/entrega antes do aceite, aceite/recusa,
  avanço coletado/entregue, visualização do Pix e marcação como pago pela loja.
  Admin entra pelo mesmo login quando `ADMIN_EMAIL`/`ADMIN_PASSWORD` estiverem configurados
  no ambiente; não há senha padrão nem cadastro público de admin.
- Banco em arquivo JSON (`DATA_FILE`) para o piloto; migrar para PostgreSQL ao escalar.

## Rodar localmente

```bash
cd veyra-backend
cp .env.example .env   # preencha os valores (nunca commite o .env)
# carregue as variáveis do seu jeito; ex. simples:
AUTH_SECRET=segredo-longo ADMIN_EMAIL=voce@exemplo.com ADMIN_PASSWORD='senha-forte' PIX_KEY='sua-chave' npm start
# http://localhost:3000/       (interface)
# http://localhost:3000/health (API)
```

## Testes

```bash
npm test
```

## Rotas principais

| Método | Rota | Quem | Descrição |
|---|---|---|---|
| GET | `/` | público | interface web do app Veyra |
| GET | `/health` | público | saúde do serviço |
| GET | `/settings` | público | tarifa + recebedor/banco do Pix (sem a chave) |
| GET | `/quote?distanceKm=4.2` | público | cotação |
| GET | `/terms`, `/privacy` | público | resumos legais |
| POST | `/auth/register` | público | cadastro entregador/loja |
| POST | `/auth/login` | público | login |
| GET | `/me` | logado | perfil atual |
| POST | `/orders` | loja | criar pedido (coleta, entrega, distanceKm) |
| GET | `/orders` | logado | loja: seus pedidos · entregador: ofertas + suas entregas · admin: tudo |
| POST | `/orders/:id/accept` | entregador | aceitar oferta |
| POST | `/orders/:id/refuse` | entregador | recusar oferta |
| POST | `/orders/:id/status` | entregador dono/admin | `collected`, `delivered` (admin também cancela) |
| GET | `/orders/:id/payment` | loja/entregador do pedido/admin | instruções Pix |
| POST | `/orders/:id/pix/mark-paid` | loja do pedido | marcar como pago |
| POST | `/orders/:id/pix/confirm` | admin | confirmar recebimento |
| GET | `/admin/overview` | admin | totais |

Autenticação: header `Authorization: Bearer <token>`.

## Variáveis de ambiente

Ver `.env.example`: `PORT`, `AUTH_SECRET`, `DATA_FILE`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`,
`PIX_KEY`, `PIX_RECEIVER`, `PIX_BANK`.

## Hospedagem atual

- Render Free: **https://veyra-backend-fdnv.onrender.com**
- Start: `npm start` · Node ≥ 20.
- `AUTH_SECRET` e Pix foram configurados no ambiente do Render; segredos não ficam no código.
- Para publicar esta interface, enviar o conteúdo atualizado ao repositório GitHub ligado
  ao Render e aguardar o deploy automático/manual. Este pacote local, sozinho, não faz deploy.
- Limitações do piloto: o plano Free pode dormir após inatividade e demorar para acordar;
  o banco JSON em `DATA_FILE` não substitui banco gerenciado/persistente para operação em escala;
  ainda faltam senha admin configurada, confirmação automática de Pix, GPS/rotas reais,
  notificações, verificação documental e revisão jurídica completa.

## Checklist Play Store (quando André aprovar)

- [ ] Conta Google Play Console do André/empresa — taxa única de **US$ 25**.
- [ ] App Android empacotado (ex.: PWA/TWA a partir do site, ou React Native/Flutter) apontando para esta API.
- [ ] Ícone, capturas de tela, descrição, categoria e contato de suporte.
- [ ] Política de privacidade pública (URL) e formulário de segurança de dados.
- [ ] Termos de uso revisados; regras para entregadores/lojas.
- [ ] Teste fechado com entregadores/lojas reais do piloto antes da produção.
- [ ] Revisão do Google (pode levar dias; não é instantâneo).

## Próximos passos reais

- Enviar este pacote ao GitHub ligado ao Render para a interface nova entrar no ar.
- Configurar `ADMIN_EMAIL`/`ADMIN_PASSWORD` no Render com senha definida por André.
- Apontar `veyra.app.br` ou um subdomínio para este serviço, se André aprovar.
- Migrar dados para banco persistente/gerenciado antes de volume real.
- Conta Play Store (US$ 25), empacotamento e revisão do Google.
- Revisão jurídica de termos/privacidade antes da operação pública ampla.
