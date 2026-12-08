import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import { createApp } from '../src/app.js';

async function withServer(fn) {
  const server = createServer(createApp({
    authSecret: 'test-secret', pixKey: 'chave-teste',
    adminEmail: 'admin@teste.local', adminPassword: 'senha-admin-teste',
  }));
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try { await fn(base); } finally { server.close(); }
}
const post = async (base, path, body, token) => {
  const res = await fetch(base + path, {
    method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body || {}),
  });
  return { status: res.status, json: await res.json() };
};
const get = async (base, path, token) => {
  const res = await fetch(base + path, { headers: token ? { authorization: `Bearer ${token}` } : {} });
  return { status: res.status, json: await res.json() };
};

test('fluxo completo: cadastro, pedido, aceite, status e Pix manual', async () => {
  await withServer(async (base) => {
    assert.equal((await get(base, '/health')).json.ok, true);
    assert.match((await get(base, '/terms')).json.terms, /R\$ 1,90\/km/);
    assert.match((await get(base, '/privacy')).json.privacy, /LGPD/);
    const settings = (await get(base, '/settings')).json;
    assert.equal(settings.pixReceiver, 'André Valêncio Ferreira de Campos');
    assert.equal(settings.pixBank, 'Nubank');

    const store = await post(base, '/auth/register', { role: 'store', name: 'Loja Teste', email: 'loja@teste.local', password: 'senha-loja-123' });
    assert.equal(store.status, 201);
    const courier = await post(base, '/auth/register', { role: 'courier', name: 'Entregador Teste', email: 'ent@teste.local', password: 'senha-ent-123', vehicle: 'moto', electric: true });
    assert.equal(courier.status, 201);
    // admin não se cadastra pela rota pública
    assert.equal((await post(base, '/auth/register', { role: 'admin', name: 'X', email: 'x@teste.local', password: 'senha-x-12345' })).status, 400);

    const orderRes = await post(base, '/orders', { pickup: 'Centro', dropoff: 'Tatuapé', distanceKm: 4.2 }, store.json.token);
    assert.equal(orderRes.status, 201);
    assert.equal(orderRes.json.order.totalCents, 1298);
    const id = orderRes.json.order.id;

    // entregador vê oferta com valor/distância antes do aceite
    const offers = await get(base, '/orders', courier.json.token);
    assert.equal(offers.json.orders.length, 1);

    assert.equal((await post(base, `/orders/${id}/accept`, {}, courier.json.token)).json.order.status, 'accepted');
    // aceite duplo bloqueado
    assert.equal((await post(base, `/orders/${id}/accept`, {}, courier.json.token)).status, 409);
    assert.equal((await post(base, `/orders/${id}/status`, { status: 'collected' }, courier.json.token)).json.order.status, 'collected');
    assert.equal((await post(base, `/orders/${id}/status`, { status: 'delivered' }, courier.json.token)).json.order.status, 'delivered');

    const pay = await get(base, `/orders/${id}/payment`, store.json.token);
    assert.equal(pay.json.pix.receiver, 'André Valêncio Ferreira de Campos');
    assert.equal((await post(base, `/orders/${id}/pix/mark-paid`, {}, store.json.token)).json.order.paymentStatus, 'marked_paid');

    const admin = await post(base, '/auth/login', { email: 'admin@teste.local', password: 'senha-admin-teste' });
    assert.equal(admin.status, 200);
    assert.equal((await post(base, `/orders/${id}/pix/confirm`, {}, admin.json.token)).json.order.paymentStatus, 'confirmed');
    assert.equal((await get(base, '/admin/overview', admin.json.token)).json.orders, 1);
  });
});

test('recusa remove oferta para aquele entregador', async () => {
  await withServer(async (base) => {
    const store = await post(base, '/auth/register', { role: 'store', name: 'L', email: 'l@teste.local', password: 'senha-loja-123' });
    const courier = await post(base, '/auth/register', { role: 'courier', name: 'E', email: 'e@teste.local', password: 'senha-ent-123' });
    const order = await post(base, '/orders', { pickup: 'A', dropoff: 'B', distanceKm: 10 }, store.json.token);
    await post(base, `/orders/${order.json.order.id}/refuse`, {}, courier.json.token);
    assert.equal((await get(base, '/orders', courier.json.token)).json.orders.length, 0);
  });
});
