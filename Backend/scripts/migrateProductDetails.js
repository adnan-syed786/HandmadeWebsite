const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
const mongoose = require('mongoose');

const defaults = {
  material: '', careInstructions: '', sizeGuide: '', originalPrice: null,
  features: [], sizes: [], unavailableSizes: [],
};

async function run() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is not configured.');
  const apply = process.argv.includes('--apply');
  const dbName = process.env.MONGO_DB_NAME || 'orion_crafts';
  try {
    await mongoose.connect(process.env.MONGO_URI, { dbName, serverSelectionTimeoutMS: 15000 });
    const products = mongoose.connection.collection('products');
    console.log(`Database: ${mongoose.connection.name}; products: ${await products.countDocuments()}; mode: ${apply ? 'apply' : 'preview'}`);
    for (const [field, value] of Object.entries(defaults)) {
      const filter = { [field]: { $exists: false } };
      const count = await products.countDocuments(filter);
      if (apply && count) await products.updateMany(filter, { $set: { [field]: value } });
      console.log(`${field}: ${count} missing fields${apply ? ' initialized' : ''}`);
    }
    const galleryFilter = { images: { $exists: false } };
    const count = await products.countDocuments(galleryFilter);
    if (apply && count) await products.updateMany(galleryFilter, [{ $set: { images: {
      $cond: [{ $and: [{ $eq: [{ $type: '$imageUrl' }, 'string'] }, { $ne: ['$imageUrl', ''] }] }, ['$imageUrl'], []],
    } } }]);
    console.log(`images: ${count} missing galleries${apply ? ' initialized from existing main images' : ''}`);
  } finally {
    await mongoose.disconnect();
  }
}

run().catch(error => {
  // Connection errors can contain credentials or infrastructure details.
  console.error(`Product details migration failed (${error.name}). Check database connectivity and configuration.`);
  process.exitCode = 1;
});
