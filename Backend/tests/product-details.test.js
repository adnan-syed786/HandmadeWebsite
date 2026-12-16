const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const express = require('express');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'product-details-test-secret';
const Product = require('../Models/Product');
const User = require('../Models/User');
const id = '000000000000000000000001';
const token = jwt.sign({ user: { id } }, process.env.JWT_SECRET);
let server, base;

before(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/products', require('../routes/products'));
  server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api/products`;
});
after(() => new Promise(resolve => server.close(resolve)));

const details = {
  name: 'Handmade cotton scarf', description: 'Handwoven cotton scarf with natural dyes.',
  category: 'Textiles', price: '499', stock: '10', originalPrice: '699', material: 'Cotton',
  careInstructions: 'Hand wash cold.', sizeGuide: 'Small: 100 cm; Large: 150 cm.',
  features: ['Handwoven', 'Natural dyes'], sizes: ['Small', 'Large'], unavailableSizes: ['Large'],
};

function admin(t) {
  t.mock.method(User, 'findById', () => ({ select: async () => ({ role: 'admin' }) }));
}

function multipart(values, image = false) {
  const form = new FormData();
  for (const [key, value] of Object.entries(values)) form.set(key, Array.isArray(value) ? JSON.stringify(value) : value);
  if (image) form.set('images', new Blob([new Uint8Array([255, 216, 255, 217])], { type: 'image/jpeg' }), 'test.jpg');
  return form;
}

test('admin multipart creation stores all preview fields and public reads return them', async t => {
  admin(t);
  let saved;
  t.mock.method(Product, 'create', async data => {
    const product = new Product(data);
    await product.validate();
    saved = product.toObject();
    return saved;
  });
  t.after(async () => {
    for (const image of saved?.images || []) await fs.rm(path.join(__dirname, '..', image), { force: true });
  });
  const response = await fetch(base, { method: 'POST', headers: { authToken: token }, body: multipart({ ...details, averageRating: '5' }, true) });
  assert.equal(response.status, 201);
  const created = await response.json();
  for (const [key, value] of Object.entries(details)) assert.deepEqual(created[key], ['price', 'stock', 'originalPrice'].includes(key) ? Number(value) : value, key);
  assert.equal(created.averageRating, 0, 'admin product fields cannot forge customer ratings');
  assert.equal(created.images.length, 1);
  assert.equal(created.imageUrl, created.images[0]);
  t.mock.method(Product, 'findById', () => ({ populate: async () => saved }));
  const publicProduct = await (await fetch(`${base}/${created._id}`)).json();
  assert.deepEqual(publicProduct.features, details.features);
  assert.equal(publicProduct.careInstructions, details.careInstructions);
});

test('editing restores and persists details, supports clearing optional values, and preserves images', async t => {
  admin(t);
  const existing = new Product({ ...details, imageUrl: '/Images/scarf.jpg', images: ['/Images/scarf.jpg'] }).toObject();
  t.mock.method(Product, 'findById', async () => ({ ...existing, toObject: () => existing }));
  const update = t.mock.method(Product, 'findByIdAndUpdate', async (_id, data) => ({ ...existing, ...data }));
  const response = await fetch(`${base}/${id}`, { method: 'PUT', headers: { authToken: token }, body: multipart({
    ...details, material: 'Organic cotton', originalPrice: '', features: [], unavailableSizes: [], keepImages: existing.images,
  }) });
  assert.equal(response.status, 200);
  const updated = await response.json();
  assert.equal(updated.material, 'Organic cotton');
  assert.equal(updated.originalPrice, null);
  assert.deepEqual(updated.features, []);
  assert.deepEqual(updated.images, existing.images);
  assert.equal(update.mock.calls[0].arguments[2].runValidators, true);
});

test('partial JSON updates preserve omitted details and reject invalid data before writing', async t => {
  admin(t);
  const existing = new Product(details).toObject();
  t.mock.method(Product, 'findById', async () => ({ ...existing, toObject: () => existing }));
  const update = t.mock.method(Product, 'findByIdAndUpdate', async (_id, data) => ({ ...existing, ...data }));
  const request = body => fetch(`${base}/${id}`, { method: 'PUT', headers: { authToken: token, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const response = await request({ material: 'Silk' });
  assert.equal(response.status, 200);
  const updated = await response.json();
  assert.equal(updated.price, 499);
  assert.deepEqual(updated.features, details.features);
  for (const body of [{ sizes: '{bad json' }, { unavailableSizes: ['Unknown'] }, { price: -1 }, { originalPrice: 1 }, { stock: 1.5 }, { features: [123] }]) {
    assert.equal((await request(body)).status, 400, JSON.stringify(body));
  }
  assert.equal(update.mock.callCount(), 1);
});
