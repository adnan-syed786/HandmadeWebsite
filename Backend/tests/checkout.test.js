const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

process.env.JWT_SECRET = 'checkout-test-secret-not-used-by-the-app';
const Product = require('../Models/Product');
const Order = require('../Models/Order');
const { normalizeEmail, emailFilter } = require('../utils/email');
const productId = '000000000000000000000001';
const secondId = '000000000000000000000002';
const token = jwt.sign({ user: { id: '000000000000000000000003' } }, process.env.JWT_SECRET);
const shippingAddress = { name: 'Test Customer', address: '123 Test Street', city: 'Delhi', zipCode: '110001', phoneNumber: '9876543210' };
let server, base;

before(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/orders', require('../routes/orders'));
  app.use('/api/products', require('../routes/products'));
  server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise(resolve => server.close(resolve)));

// A transactional test double lets checkout requests run without touching Atlas.
// Mutations are rolled back on failure, as the MongoDB transaction must do.
function database(t, overrides = {}) {
  const state = {
    products: {
      [productId]: { _id: productId, name: 'Test Bowl', price: 45.25, stock: 5, sizes: [], ...overrides },
      [secondId]: { _id: secondId, name: 'Test Scarf', price: 10.1, stock: 1, sizes: [] },
    },
    orders: [],
    failOrder: false,
    sessionEnded: false,
  };
  const session = {
    async withTransaction(callback) {
      const snapshot = structuredClone({ products: state.products, orders: state.orders });
      try { return await callback(); }
      catch (error) { Object.assign(state, snapshot); throw error; }
    },
    async endSession() { state.sessionEnded = true; },
  };
  t.mock.method(mongoose, 'startSession', async () => session);
  t.mock.method(Product, 'findById', id => ({ session: async () => structuredClone(state.products[id] || null) }));
  t.mock.method(Product, 'findOneAndUpdate', async (filter, update, options) => {
    assert.equal(options.session, session);
    const product = state.products[filter._id];
    if (!product || product.stock < filter.stock.$gte) return null;
    product.stock += update.$inc.stock;
    return structuredClone(product);
  });
  t.mock.method(Order, 'create', async (orders, options) => {
    assert.equal(options.session, session);
    if (state.failOrder) throw new Error('Simulated order write failure');
    state.orders.push(...structuredClone(orders));
    return orders;
  });
  return state;
}

async function checkout(body, authenticated = true) {
  const response = await fetch(`${base}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(authenticated ? { authToken: token } : {}) },
    body: JSON.stringify({ shippingAddress, paymentMethod: 'cod', ...body }),
  });
  return { status: response.status, data: await response.json() };
}
const line = (quantity = 1, extra = {}) => ({ product: productId, quantity, ...extra });

test('checkout uses database prices and ignores forged totals and payment IDs', async t => {
  const db = database(t);
  const response = await checkout({ products: [line(2, { price: 0.01 })], totalAmount: 0.02, paymentId: 'forged' });
  assert.equal(response.status, 201);
  assert.equal(response.data.totalAmount, 90.5);
  assert.equal(response.data.products[0].price, 45.25);
  assert.equal(response.data.paymentId, undefined);
  assert.equal(db.products[productId].stock, 3);
  assert.equal(db.orders.length, 1);
  assert.equal(db.sessionEnded, true);
});

test('checkout calculates mixed line totals using integer cents', async t => {
  database(t, { price: 0.1 });
  const response = await checkout({ products: [line(3), { product: secondId, quantity: 1 }] });
  assert.equal(response.status, 201);
  assert.equal(response.data.totalAmount, 10.4);
});

test('empty carts, invalid quantities and malformed IDs are rejected before stock changes', async t => {
  const db = database(t);
  for (const products of [[], [line(0)], [line(-1)], [line(1.5)], [line('2')], [line(1, { product: 'invalid' })]]) {
    assert.equal((await checkout({ products })).status, 400);
  }
  assert.equal(db.orders.length, 0);
  assert.equal(db.products[productId].stock, 5);
});

test('missing or invalid shipping fields are rejected', async t => {
  const db = database(t);
  for (const [key, value] of Object.entries({ name: ' ', address: '', city: ' ', zipCode: '123', phoneNumber: 'abc' })) {
    const response = await checkout({ products: [line()], shippingAddress: { ...shippingAddress, [key]: value } });
    assert.equal(response.status, 400, key);
  }
  assert.equal((await checkout({ products: [line()], shippingAddress: {} })).status, 400);
  assert.equal(db.orders.length, 0);
});

test('checkout requires authentication and rejects payment methods other than COD', async t => {
  const db = database(t);
  assert.equal((await checkout({ products: [line()] }, false)).status, 401);
  assert.equal((await checkout({ products: [line()], paymentMethod: 'card' })).status, 400);
  assert.equal(db.orders.length, 0);
});

test('duplicate product lines cannot exceed available stock', async t => {
  const db = database(t);
  assert.equal((await checkout({ products: [line(3), line(3)] })).status, 409);
  assert.equal(db.products[productId].stock, 5);
  assert.equal(db.orders.length, 0);
  assert.equal(db.sessionEnded, true);
});

test('a stock failure rolls back reservations for earlier products', async t => {
  const db = database(t);
  assert.equal((await checkout({ products: [line(2), { product: secondId, quantity: 2 }] })).status, 409);
  assert.equal(db.products[productId].stock, 5);
  assert.equal(db.products[secondId].stock, 1);
  assert.equal(db.orders.length, 0);
});

test('order write failure rolls back stock', async t => {
  const db = database(t);
  const logged = t.mock.method(console, 'error', () => {});
  db.failOrder = true;
  assert.equal((await checkout({ products: [line(2)] })).status, 500);
  assert.equal(db.products[productId].stock, 5);
  assert.equal(db.orders.length, 0);
  assert.equal(db.sessionEnded, true);
  assert.equal(logged.mock.callCount(), 1);
});

test('invalid or unavailable sizes are rejected', async t => {
  const db = database(t, { sizes: ['S', 'M'], unavailableSizes: ['M'] });
  for (const size of ['', 'L', 'M']) assert.equal((await checkout({ products: [line(1, { size })] })).status, 400);
  assert.equal(db.orders.length, 0);
  assert.equal((await checkout({ products: [line(1, { size: 'S' })] })).status, 201);
});

test('malformed product IDs return validation errors', async () => {
  assert.equal((await fetch(`${base}/api/products/invalid-id`)).status, 400);
});

test('email normalization preserves provider-specific addresses and supports legacy case', () => {
  assert.equal(normalizeEmail('  Customer.Name+shop@Example.com '), 'customer.name+shop@example.com');
  const filter = emailFilter('customer.name+shop@example.com');
  const pattern = new RegExp(filter.email.$regex, filter.email.$options);
  assert.ok(pattern.test('Customer.Name+shop@Example.com'));
  assert.equal(pattern.test('customerXnameeeeshop@example.com'), false);
});
