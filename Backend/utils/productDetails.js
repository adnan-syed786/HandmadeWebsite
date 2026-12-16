class ProductDetailsError extends Error {}

function productDetails(body, existing = {}) {
  const result = {};
  const fail = message => { throw new ProductDetailsError(message); };
  for (const [key, minimum] of Object.entries({ name: 2, description: 5, category: 1, material: 0, careInstructions: 0, sizeGuide: 0 })) {
    if (body[key] === undefined) continue;
    if (typeof body[key] !== 'string' || body[key].trim().length < minimum) fail(`Invalid ${key}.`);
    result[key] = body[key].trim();
  }
  for (const key of ['price', 'stock', 'originalPrice']) {
    if (body[key] === undefined) continue;
    if (key === 'originalPrice' && (body[key] === '' || body[key] === null)) {
      result[key] = null;
      continue;
    }
    const value = Number(body[key]);
    if (!['string', 'number'].includes(typeof body[key]) || String(body[key]).trim() === '' || !Number.isFinite(value)
      || (key === 'stock' ? !Number.isInteger(value) || value < 0 : value <= 0)) fail(`Invalid ${key}.`);
    result[key] = value;
  }
  for (const key of ['sizes', 'unavailableSizes', 'features']) {
    if (body[key] === undefined) continue;
    let value = body[key];
    if (typeof value === 'string') {
      try { value = JSON.parse(value); } catch { fail(`Invalid ${key}: expected a list.`); }
    }
    if (!Array.isArray(value) || value.length > 100 || value.some(item => typeof item !== 'string' || !item.trim() || item.length > 1000)) fail(`Invalid ${key}: expected a list of text values.`);
    result[key] = [...new Set(value.map(item => item.trim()))];
  }
  const merged = { ...existing, ...result };
  if (merged.originalPrice != null && merged.originalPrice < merged.price) fail('Original price cannot be lower than the selling price.');
  if (merged.unavailableSizes?.some(size => !merged.sizes?.includes(size))) fail('Unavailable sizes must belong to the product sizes.');
  return result;
}

module.exports = { productDetails, ProductDetailsError };
