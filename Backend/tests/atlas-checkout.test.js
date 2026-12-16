const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const path = require('node:path');

test('Atlas checkout integration in an isolated temporary database', {
  skip: process.env.RUN_ATLAS_TESTS !== '1',
  timeout: 90000,
}, async t => {
  require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
  const mongoose = require('mongoose');
  const express = require('express');
  const bcrypt = require('bcryptjs');
  const User = require('../Models/User');
  const Product = require('../Models/Product');
  const Order = require('../Models/Order');
  const dbName = `crafio_qa_${crypto.randomBytes(12).toString('hex')}`;
  let server;
  try {
    await mongoose.connect(process.env.MONGO_URI, { dbName, serverSelectionTimeoutMS: 15000 });
    assert.equal(mongoose.connection.name, dbName);
    const details = { name: 'QA Customer', phoneNumber: '9876543210', address: '123 Test Street', city: 'Delhi', state: 'Delhi', zipCode: '110001', country: 'India', gender: 'male' };
    const password = crypto.randomBytes(18).toString('hex');
    await User.create({ ...details, email: 'qa-admin@example.invalid', password: await bcrypt.hash(password, 10), role: 'admin' });
    const [product, scarce] = await Product.create([
      { name: 'QA bowl', description: 'Temporary QA fixture', price: 45.25, category: 'pottery', stock: 5 },
      { name: 'QA scarf', description: 'Temporary QA fixture', price: 10.1, category: 'textiles', stock: 1 },
    ]);
    const app = express();
    app.use(express.json());
    app.use('/api/auth', require('../routes/auth'));
    app.use('/api/orders', require('../routes/orders'));
    app.use('/api/products', require('../routes/products'));
    app.use('/api/admin', require('../routes/admin'));
    server = app.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    let token;
    const request = async (url, body, method = 'POST') => {
      const response = await fetch(base + url, {
        method,
        headers: { 'Content-Type': 'application/json', ...(token ? { authToken: token } : {}) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      return { status: response.status, data: await response.json() };
    };
    const products = [{ product: String(product._id), quantity: 2, price: 0.01 }];
    const orderBody = { products, shippingAddress: details, paymentMethod: 'cod', totalAmount: 0.02 };

    await t.test('signup, mixed-case login, and duplicate email protection', async () => {
      const signup = await request('/api/auth/createuser', { ...details, email: 'QA.Customer@example.invalid', password });
      assert.equal(signup.status, 200);
      const login = await request('/api/auth/login', { email: '  QA.CUSTOMER@EXAMPLE.INVALID  ', password });
      assert.equal(login.status, 200);
      token = login.data.authToken;
      const profile = await request('/api/auth/getuser', {});
      assert.equal(profile.data.role, 'user');
      assert.equal(profile.data.email, 'qa.customer@example.invalid');
      assert.equal('password' in profile.data, false);
      assert.equal((await request('/api/auth/createuser', { ...details, email: 'QA.CUSTOMER@EXAMPLE.INVALID', password })).status, 400);
      assert.equal((await request('/api/admin/stats', undefined, 'GET')).status, 403);
    });
    await t.test('invalid shipping and empty cart leave the database untouched', async () => {
      assert.equal((await request('/api/orders', { ...orderBody, shippingAddress: {} })).status, 400);
      assert.equal((await request('/api/orders', { ...orderBody, products: [] })).status, 400);
      assert.equal(await Order.countDocuments(), 0);
      assert.equal((await Product.findById(product._id)).stock, 5);
    });
    await t.test('successful COD order stores server prices and decrements stock', async () => {
      const order = await request('/api/orders', orderBody);
      assert.equal(order.status, 201);
      assert.equal(order.data.totalAmount, 90.5);
      assert.equal(order.data.products[0].price, 45.25);
      assert.equal((await Product.findById(product._id)).stock, 3);
      const history = await request('/api/orders/my', undefined, 'GET');
      assert.equal(history.status, 200);
      assert.equal(history.data.length, 1);
      assert.equal(history.data[0].products[0].product.name, 'QA bowl');
    });
    await t.test('insufficient stock rolls back earlier reservations in MongoDB', async () => {
      const response = await request('/api/orders', { ...orderBody, products: [
        { product: String(product._id), quantity: 1 }, { product: String(scarce._id), quantity: 2 },
      ] });
      assert.equal(response.status, 409);
      assert.equal((await Product.findById(product._id)).stock, 3);
      assert.equal((await Product.findById(scarce._id)).stock, 1);
      assert.equal(await Order.countDocuments(), 1);
    });
    await t.test('concurrent checkouts cannot oversell', async () => {
      const payload = { ...orderBody, products: [{ product: String(product._id), quantity: 3 }] };
      const responses = await Promise.all([request('/api/orders', payload), request('/api/orders', payload)]);
      assert.deepEqual(responses.map(r => r.status).sort(), [201, 409]);
      assert.equal((await Product.findById(product._id)).stock, 0);
      assert.equal(await Order.countDocuments(), 2);
    });
    await t.test('review submission persists and duplicate review is rejected', async () => {
      const url = `/api/products/${product._id}/reviews`;
      assert.equal((await request(url, { rating: 4, comment: 'Temporary QA review' })).status, 201);
      assert.equal((await Product.findById(product._id)).averageRating, 4);
      assert.equal((await request(url, { rating: 5, comment: 'Duplicate QA review' })).status, 400);
    });
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    // Only remove the exact random QA database selected by this test.
    try {
      if (mongoose.connection.readyState === 1 && mongoose.connection.name === dbName && /^crafio_qa_[a-f\d]{24}$/.test(dbName)) {
        await mongoose.connection.dropDatabase();
      }
    } finally {
      await mongoose.disconnect();
    }
  }
});
