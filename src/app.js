import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { hashPassword, signToken, verifyPassword, verifyToken } from './auth.js';
import { PRICING, quotePrice } from './pricing.js';
import { JsonStore } from './store.js';

export const TERMS_SUMMARY = `Termos de uso (resumo do piloto Veyra): a Veyra conecta lojas/clientes a entregadores na capital de São Paulo. Antes do aceite, o entregador vê valor, distância e pontos de coleta/entrega. Tarifa: base R$ 5,00 + R$ 1,90/km, mínimo R$ 10,00, comissão da plataforma de 25%. O piloto está em estruturação; não há promessa de renda, volume ou contratação. Pagamento via Pix manual assistido, com confirmação do admin. Documento completo deve ser revisado juridicamente antes da operação pública.`;

export const PRIVACY_SUMMARY = `Privacidade (resumo, LGPD): coletamos apenas dados necessários para cadastro, pedidos e pagamento (nome, e-mail, telefone opcional, veículo, endereços de coleta/entrega). Não vendemos dados pessoais. O titular pode pedir acesso, correção ou exclusão pelo contato do fundador. Senhas são guardadas com hash; nunca compartilhe sua senha. Política completa deve ser revisada juridicamente antes da operação pública.`;

const ROLES = ['courier', 'store', 'admin'];
const publicUser = ({ passwordHash, ...u }) => u;
let indexHtml = '';
try {
  indexHtml = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
} catch {
  indexHtml = '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Veyra</title><p>Veyra — piloto em estruturação.</p>';
}

export function createApp(options = {}) {
  const store = options.store || new JsonStore(options.dataFile || null);
  const secret = options.authSecret || process.env.AUTH_SECRET || 'dev-only-change-me';
  const pix = {
    key: options.pixKey ?? process.env.PIX_KEY ?? '',
    receiver: options.pixReceiver || process.env.PIX_RECEIVER || 'André Valêncio Ferreira de Campos',
    bank: options.pixBank || process.env.PIX_BANK || 'Nubank',
  };

  // Admin inicial só via variáveis de ambiente (sem senha padrão no código).
  const adminEmail = options.adminEmail || process.env.ADMIN_EMAIL;
  const adminPassword = options.adminPassword || process.env.ADMIN_PASSWORD;
  if (adminEmail && adminPassword && !store.data.users.some((u) => u.email === adminEmail.toLowerCase())) {
    store.data.users.push({
      id: randomUUID(), role: 'admin', name: 'Admin Veyra',
      email: adminEmail.toLowerCase(), passwordHash: hashPassword(adminPassword),
      createdAt: new Date().toISOString(),
    });
    store.save();
  }

  function send(res, status, body) {
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(body));
  }
  async function readJson(req) {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    if (!chunks.length) return {};
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  }
  function currentUser(req) {
    const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const payload = verifyToken(token, secret);
    if (!payload) return null;
    return store.data.users.find((u) => u.id === payload.sub) || null;
  }
  const requireRole = (user, roles) => user && roles.includes(user.role);

  return async function handler(req, res) {
    try {
      const url = new URL(req.url, 'http://localhost');
      const path = url.pathname;
      const method = req.method;

      if (method === 'GET' && (path === '/' || path === '/index.html')) {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' });
        return res.end(indexHtml);
      }
      if (method === 'GET' && path === '/health') return send(res, 200, { ok: true, service: 'veyra-backend' });
      if (method === 'GET' && path === '/terms') return send(res, 200, { terms: TERMS_SUMMARY });
      if (method === 'GET' && path === '/privacy') return send(res, 200, { privacy: PRIVACY_SUMMARY });
      if (method === 'GET' && path === '/settings') {
        return send(res, 200, { pricing: PRICING, pixConfigured: Boolean(pix.key), pixReceiver: pix.receiver, pixBank: pix.bank });
      }
      if (method === 'GET' && path === '/quote') {
        return send(res, 200, quotePrice(url.searchParams.get('distanceKm')));
      }

      if (method === 'POST' && path === '/auth/register') {
        const b = await readJson(req);
        const role = String(b.role || '');
        const email = String(b.email || '').trim().toLowerCase();
        if (!['courier', 'store'].includes(role)) return send(res, 400, { error: 'role deve ser courier ou store (admin só via ambiente)' });
        if (!b.name || !email.includes('@') || String(b.password || '').length < 8) {
          return send(res, 400, { error: 'Informe nome, e-mail válido e senha com pelo menos 8 caracteres' });
        }
        if (store.data.users.some((u) => u.email === email)) return send(res, 409, { error: 'E-mail já cadastrado' });
        const user = {
          id: randomUUID(), role, name: String(b.name), email,
          phone: b.phone ? String(b.phone) : null,
          vehicle: role === 'courier' ? String(b.vehicle || '') : null,
          electric: role === 'courier' ? Boolean(b.electric) : null,
          storeName: role === 'store' ? String(b.storeName || b.name) : null,
          passwordHash: hashPassword(String(b.password)),
          createdAt: new Date().toISOString(),
        };
        store.data.users.push(user); store.save();
        return send(res, 201, { user: publicUser(user), token: signToken({ sub: user.id, role }, secret) });
      }

      if (method === 'POST' && path === '/auth/login') {
        const b = await readJson(req);
        const email = String(b.email || '').trim().toLowerCase();
        const user = store.data.users.find((u) => u.email === email);
        if (!user || !verifyPassword(String(b.password || ''), user.passwordHash)) {
          return send(res, 401, { error: 'E-mail ou senha inválidos' });
        }
        return send(res, 200, { user: publicUser(user), token: signToken({ sub: user.id, role: user.role }, secret) });
      }

      const user = currentUser(req);
      if (method === 'GET' && path === '/me') {
        if (!user) return send(res, 401, { error: 'Não autenticado' });
        return send(res, 200, { user: publicUser(user) });
      }

      if (method === 'POST' && path === '/orders') {
        if (!requireRole(user, ['store'])) return send(res, 403, { error: 'Somente loja pode criar pedido' });
        const b = await readJson(req);
        if (!b.pickup || !b.dropoff) return send(res, 400, { error: 'Informe coleta e entrega' });
        const price = quotePrice(b.distanceKm);
        const order = {
          id: randomUUID(), storeId: user.id, courierId: null,
          pickup: String(b.pickup), dropoff: String(b.dropoff),
          description: String(b.description || ''),
          ...price, status: 'open', refusedBy: [],
          paymentStatus: 'pending', paymentMarkedAt: null, paymentConfirmedAt: null,
          createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
        };
        store.data.orders.push(order); store.save();
        return send(res, 201, { order });
      }

      if (method === 'GET' && path === '/orders') {
        if (!user) return send(res, 401, { error: 'Não autenticado' });
        let orders = store.data.orders;
        if (user.role === 'store') orders = orders.filter((o) => o.storeId === user.id);
        if (user.role === 'courier') orders = orders.filter((o) => o.courierId === user.id || (o.status === 'open' && !o.refusedBy.includes(user.id)));
        return send(res, 200, { orders: [...orders].reverse() });
      }

      const m = path.match(/^\/orders\/([^/]+)(?:\/(accept|refuse|status|payment|pix\/mark-paid|pix\/confirm))?$/);
      if (m) {
        if (!user) return send(res, 401, { error: 'Não autenticado' });
        const order = store.data.orders.find((o) => o.id === m[1]);
        if (!order) return send(res, 404, { error: 'Pedido não encontrado' });
        const action = m[2] || '';
        const touch = () => { order.updatedAt = new Date().toISOString(); store.save(); };

        if (method === 'GET' && action === 'payment') {
          const allowed = user.role === 'admin' || order.storeId === user.id || order.courierId === user.id;
          if (!allowed) return send(res, 403, { error: 'Sem acesso a este pedido' });
          return send(res, 200, {
            paymentStatus: order.paymentStatus, amountCents: order.totalCents,
            pix: pix.key ? { key: pix.key, receiver: pix.receiver, bank: pix.bank } : null,
            instructions: pix.key
              ? `Pague via Pix para ${pix.receiver} (${pix.bank}), confira recebedor e valor antes de confirmar, depois marque como pago.`
              : 'Chave Pix ainda não configurada pelo admin (variável PIX_KEY).',
          });
        }
        if (method === 'POST' && action === 'accept') {
          if (!requireRole(user, ['courier'])) return send(res, 403, { error: 'Somente entregador aceita' });
          if (order.status !== 'open' || order.courierId) return send(res, 409, { error: 'Pedido já aceito ou indisponível' });
          order.courierId = user.id; order.status = 'accepted'; touch();
          return send(res, 200, { order });
        }
        if (method === 'POST' && action === 'refuse') {
          if (!requireRole(user, ['courier'])) return send(res, 403, { error: 'Somente entregador recusa' });
          if (!order.refusedBy.includes(user.id)) order.refusedBy.push(user.id);
          touch();
          return send(res, 200, { order });
        }
        if (method === 'POST' && action === 'status') {
          const b = await readJson(req);
          const next = String(b.status || '');
          const flow = { accepted: ['collected'], collected: ['delivered'] };
          const isOwnerCourier = user.role === 'courier' && order.courierId === user.id;
          if (user.role === 'admin' && ['open', 'accepted', 'collected', 'delivered', 'cancelled'].includes(next)) {
            order.status = next;
          } else if (isOwnerCourier && (flow[order.status] || []).includes(next)) {
            order.status = next;
          } else {
            return send(res, 400, { error: `Transição inválida: ${order.status} -> ${next}` });
          }
          touch();
          return send(res, 200, { order });
        }
        if (method === 'POST' && action === 'pix/mark-paid') {
          if (!(user.role === 'store' && order.storeId === user.id)) return send(res, 403, { error: 'Somente a loja do pedido marca como pago' });
          order.paymentStatus = 'marked_paid'; order.paymentMarkedAt = new Date().toISOString(); touch();
          return send(res, 200, { order });
        }
        if (method === 'POST' && action === 'pix/confirm') {
          if (!requireRole(user, ['admin'])) return send(res, 403, { error: 'Somente admin confirma Pix' });
          order.paymentStatus = 'confirmed'; order.paymentConfirmedAt = new Date().toISOString(); touch();
          return send(res, 200, { order });
        }
      }

      if (method === 'GET' && path === '/admin/overview') {
        if (!requireRole(user, ['admin'])) return send(res, 403, { error: 'Somente admin' });
        const orders = store.data.orders;
        return send(res, 200, {
          users: { couriers: store.data.users.filter((u) => u.role === 'courier').length, stores: store.data.users.filter((u) => u.role === 'store').length },
          orders: orders.length,
          grossCents: orders.reduce((s, o) => s + o.totalCents, 0),
          commissionCents: orders.reduce((s, o) => s + o.commissionCents, 0),
          courierPayoutCents: orders.reduce((s, o) => s + o.courierPayoutCents, 0),
        });
      }

      return send(res, 404, { error: 'Rota não encontrada' });
    } catch (err) {
      return send(res, 400, { error: err.message || 'Erro' });
    }
  };
}

export { ROLES };
