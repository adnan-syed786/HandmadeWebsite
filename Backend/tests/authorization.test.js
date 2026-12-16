const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'authorization-test-secret-not-used-by-the-app';
const User = require('../Models/User');
const Product = require('../Models/Product');
const Order = require('../Models/Order');
const userId = '000000000000000000000001';
const sign = payload => jwt.sign(payload, process.env.JWT_SECRET);
const token = sign({ user: { id: userId } });
let server, base;

before(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/auth', require('../routes/auth'));
  app.use('/api/admin', require('../routes/admin'));
  app.use('/api/products', require('../routes/products'));
  server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise(resolve => server.close(resolve)));

async function request(path, { method = 'GET', body, auth = token } = {}) {
  const response = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(auth ? { authToken: auth } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: response.status, data: await response.json() };
}

test('first signup and injected role fields cannot create an admin', async t => {
  t.mock.method(User, 'findOne', async () => null);
  const count = t.mock.method(User, 'countDocuments', async () => 0);
  const create = t.mock.method(User, 'create', async data => ({ ...data, id: userId }));
  const result = await request('/api/auth/createuser', { method: 'POST', auth: null, body: {
    name: 'Test Customer', email: 'customer@example.invalid', password: 'TestPassword123',
    phoneNumber: '9876543210', address: '123 Test Street', gender: 'male', city: 'Delhi',
    state: 'Delhi', zipCode: '110001', country: 'India', role: 'admin', isAdmin: true,
  } });
  assert.equal(result.status, 200);
  assert.equal(create.mock.calls[0].arguments[0].role, 'user');
  assert.equal(create.mock.calls[0].arguments[0].isAdmin, undefined);
  assert.equal(count.mock.callCount(), 0);
  const decoded = jwt.verify(result.data.authToken, process.env.JWT_SECRET);
  assert.deepEqual(decoded.user, { id: userId });
});

test('customer database role blocks every admin and product-write endpoint', async t => {
  t.mock.method(User, 'findById', () => ({ select: async () => ({ role: 'user' }) }));
  // A signed role claim is still ignored; only the database can authorize an admin.
  const forgedRole = sign({ user: { id: userId, role: 'admin' }, role: 'admin', isAdmin: true });
  for (const [path, method] of [
    ['/api/admin/stats', 'GET'], ['/api/admin/users', 'GET'], ['/api/admin/orders', 'GET'],
    [`/api/admin/orders/${userId}/status`, 'PATCH'], ['/api/products', 'POST'],
    [`/api/products/${userId}`, 'PUT'], [`/api/products/${userId}`, 'DELETE'],
  ]) assert.equal((await request(path, { method, body: method === 'GET' ? undefined : {}, auth: forgedRole })).status, 403, path);
});

test('database role changes take effect on the next request with the same token', async t => {
  let role = 'admin';
  t.mock.method(User, 'findById', () => ({ select: async () => ({ role }) }));
  t.mock.method(User, 'countDocuments', async () => 1);
  t.mock.method(Product, 'countDocuments', async () => 2);
  t.mock.method(Order, 'countDocuments', async () => 0);
  t.mock.method(Order, 'aggregate', async () => []);
  assert.equal((await request('/api/admin/stats')).status, 200);
  role = 'user';
  assert.equal((await request('/api/admin/stats')).status, 403);
  role = 'admin';
  assert.equal((await request('/api/admin/stats')).status, 200);
});

test('missing accounts and invalid tokens cannot access admin data', async t => {
  t.mock.method(User, 'findById', () => ({ select: async () => null }));
  assert.equal((await request('/api/admin/stats')).status, 401);
  assert.equal((await request('/api/auth/getuser', { method: 'POST', body: {} })).status, 401);
  for (const auth of [null, 'invalid', sign({ user: { id: 'invalid' } }), sign({ user: { role: 'admin' } }),
    jwt.sign({ user: { id: userId } }, 'wrong-secret')]) {
    assert.equal((await request('/api/admin/users', { auth })).status, 401);
  }
});
