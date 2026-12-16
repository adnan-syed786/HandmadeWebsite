const mongoose = require('mongoose');
const Product = require('../Models/Product');
const Order = require('../Models/Order');

class CheckoutError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

async function createOrder({ userId, products, shippingAddress }) {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const lines = [];
      const requested = new Map();
      let totalCents = 0;

      for (const item of products) {
        const product = await Product.findById(item.product).session(session);
        if (!product) throw new CheckoutError('A product in your cart is no longer available.');
        if (product.sizes?.length && (!product.sizes.includes(item.size) || product.unavailableSizes?.includes(item.size))) {
          throw new CheckoutError('Selected size unavailable');
        }
        const cents = Math.round(Number(product.price) * 100);
        if (!Number.isSafeInteger(cents) || cents <= 0) {
          throw new CheckoutError('A product price is unavailable. Please contact the store.');
        }
        totalCents += cents * item.quantity;
        if (!Number.isSafeInteger(totalCents)) throw new CheckoutError('Order total is too large.');
        lines.push({ product: product._id, size: item.size || '', quantity: item.quantity, price: cents / 100 });
        const key = String(product._id);
        const previous = requested.get(key);
        requested.set(key, { product, quantity: (previous?.quantity || 0) + item.quantity });
      }

      // The transaction rolls back every reservation if a product is short or order creation fails.
      for (const { product, quantity } of requested.values()) {
        const reserved = await Product.findOneAndUpdate(
          { _id: product._id, stock: { $gte: quantity } },
          { $inc: { stock: -quantity } },
          { session, new: true }
        );
        if (!reserved) throw new CheckoutError(`Insufficient stock for ${product.name}`, 409);
      }

      const [order] = await Order.create([{
        user: userId,
        products: lines,
        totalAmount: totalCents / 100,
        shippingAddress,
        paymentMethod: 'cod',
      }], { session });
      return order;
    });
  } finally {
    await session.endSession();
  }
}

module.exports = { createOrder, CheckoutError };
