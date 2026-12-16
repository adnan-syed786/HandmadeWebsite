const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const path = require('node:path');
const fs = require('node:fs/promises');

test('Atlas persists admin product details through create, read and edit', {
  skip: process.env.RUN_ATLAS_TESTS !== '1', timeout: 60000,
}, async () => {
  require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
  const mongoose = require('mongoose');
  const express = require('express');
  const jwt = require('jsonwebtoken');
  const Product = require('../Models/Product');
  const User = require('../Models/User');
  const dbName = `crafio_pqa_${crypto.randomBytes(12).toString('hex')}`;
  let server;
  const uploadedImages = [];
  try {
    await mongoose.connect(process.env.MONGO_URI, { dbName, serverSelectionTimeoutMS: 15000 });
    assert.equal(mongoose.connection.name, dbName);
    const admin = await User.create({
      name: 'Product QA admin', email: 'product-qa@example.invalid', password: 'unused-test-password', role: 'admin',
      phoneNumber: '9876543210', address: '123 Test Street', city: 'Delhi', state: 'Delhi', zipCode: '110001', gender: 'male',
    });
    const token = jwt.sign({ user: { id: String(admin._id) } }, process.env.JWT_SECRET);
    const app = express();
    app.use(express.json());
    app.use('/api/products', require('../routes/products'));
    server = app.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    const base = `http://127.0.0.1:${server.address().port}/api/products`;
    const form = new FormData();
    const values = {
      name: 'QA handwoven scarf', description: 'Temporary integration test product.',
      category: 'Textiles', price: '499', originalPrice: '699', stock: '5', material: 'Cotton',
      sizeGuide: 'Small: 100 cm', careInstructions: 'Hand wash.', sizes: JSON.stringify(['Small', 'Large']),
      unavailableSizes: JSON.stringify(['Large']), features: JSON.stringify(['Handwoven', 'Natural dyes']),
    };
    Object.entries(values).forEach(([key, value]) => form.set(key, value));
    form.set('images', new Blob([new Uint8Array([255, 216, 255, 217])], { type: 'image/jpeg' }), 'qa.jpg');
    const created = await fetch(base, { method: 'POST', headers: { authToken: token }, body: form });
    const product = await created.json();
    uploadedImages.push(...(product.images || []));
    assert.equal(created.status, 201, JSON.stringify(product));
    const stored = await Product.findById(product._id).lean();
    for (const [key, value] of Object.entries(values)) {
      assert.deepEqual(stored[key], ['price', 'originalPrice', 'stock'].includes(key) ? Number(value)
        : ['sizes', 'unavailableSizes', 'features'].includes(key) ? JSON.parse(value) : value, key);
    }
    const edit = new FormData();
    edit.set('material', 'Organic cotton');
    edit.set('features', JSON.stringify(['Handwoven', 'Soft finish']));
    edit.set('unavailableSizes', '[]');
    edit.set('keepImages', JSON.stringify(product.images));
    assert.equal((await fetch(`${base}/${product._id}`, { method: 'PUT', headers: { authToken: token }, body: edit })).status, 200);
    const updated = await Product.findById(product._id).lean();
    assert.equal(updated.material, 'Organic cotton');
    assert.equal(updated.originalPrice, 699);
    assert.deepEqual(updated.features, ['Handwoven', 'Soft finish']);
    assert.deepEqual(updated.images, product.images);
    const publicProduct = await (await fetch(`${base}/${product._id}`)).json();
    assert.equal(publicProduct.material, updated.material);
    assert.deepEqual(publicProduct.features, updated.features);
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    for (const image of uploadedImages) await fs.rm(path.join(__dirname, '..', image), { force: true });
    try {
      if (mongoose.connection.readyState === 1 && mongoose.connection.name === dbName && /^crafio_pqa_[a-f\d]{24}$/.test(dbName)) await mongoose.connection.dropDatabase();
    } finally {
      await mongoose.disconnect();
    }
  }
});
