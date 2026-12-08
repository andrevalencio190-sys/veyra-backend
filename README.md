# Veyra — backend do piloto (base)

Base simples e documentada para a operação pública futura da Veyra.
**Nada aqui está publicado**: é código local, sem custo, pronto para hospedar quando André aprovar.

- Node.js ≥ 20, **sem dependências externas** (`npm install` não é necessário).
- Autenticação por perfil: `courier` (entregador), `store` (loja), `admin`.
  Admin **não** se cadastra pela rota pública: nasce das variáveis `ADMIN_EMAIL`/`ADMIN_PASSWORD`.
- Senhas com hash scrypt; token assinado HMAC (defina `AUTH_SECRET` forte em produção).
- Pedidos com tarifa oficial: **base R$ 5,00 + R$ 1,90/km, mínimo R$ 10,00, comissão 25%**.
- Aceite/recusa (com proteção contra aceite duplo), status `open → accepted → collected → delivered`.
- Pix **manual assistido**: loja vê instruções, marca como pago; admin confirma recebimento.
  Recebedor: André Valêncio Ferreira de Campos · Banco: Nubank. A chave vem da variável `PIX_KEY` (não fica no código).
- Termos/privacidade resumidos em `GET /terms` e `GET /privacy` (ver `docs/`).
- Banco em arquivo JSON (`DATA_FILE`) para o piloto; migrar para PostgreSQL ao escalar.

## Rodar localmente

```bash
cd veyra-backend
cp .env.example .env   # preencha os valores (nunca commite o .env)
# carregue as variáveis do seu jeito; ex. simples:
AUTH_SECRET=segredo-longo ADMIN_EMAIL=voce@exemplo.com ADMIN_PASSWORD='senha-forte' PIX_KEY='sua-chave' npm start
# http://localhost:3000/health
```

## Testes

```bash
npm test
```

## Rotas principais

| Método | Rota | Quem | Descrição |
|---|---|---|---|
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

## Hospedagem (passos, quando André aprovar — pode ter custo)

1. Criar conta numa hospedagem Node (ex.: Render, Railway, Fly.io, VPS) **na conta do André/empresa**.
2. Subir esta pasta (git ou upload), comando de start `npm start`, Node ≥ 20.
3. Configurar as variáveis de ambiente acima na hospedagem (segredos só lá).
4. Garantir disco persistente para `DATA_FILE` ou migrar para PostgreSQL gerenciado.
5. Apontar o domínio: criar registro DNS (ex.: `api.veyra.app.br` → hospedagem) no Registro.br.
6. Ativar HTTPS (a hospedagem costuma emitir certificado automaticamente).
7. Testar `/health`, cadastro, pedido e Pix com valores pequenos antes de divulgar.

## Checklist Play Store (quando André aprovar)

- [ ] Conta Google Play Console do André/empresa — taxa única de **US$ 25**.
- [ ] App Android empacotado (ex.: PWA/TWA a partir do site, ou React Native/Flutter) apontando para esta API.
- [ ] Ícone, capturas de tela, descrição, categoria e contato de suporte.
- [ ] Política de privacidade pública (URL) e formulário de segurança de dados.
- [ ] Termos de uso revisados; regras para entregadores/lojas.
- [ ] Teste fechado com entregadores/lojas reais do piloto antes da produção.
- [ ] Revisão do Google (pode levar dias; não é instantâneo).

## O que ainda depende de André

- Conta de hospedagem (e eventual custo mensal aprovado por ele).
- Apontar o domínio `veyra.app.br`/`api.veyra.app.br` para a hospedagem.
- Conta Play Store (US$ 25) e envio para revisão.
- Confirmar a chave Pix oficial na variável `PIX_KEY` da hospedagem.
- Revisão jurídica de termos/privacidade antes da operação pública.
