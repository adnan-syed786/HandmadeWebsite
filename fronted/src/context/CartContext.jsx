import React, { useEffect, useMemo, useState } from 'react';
import { CartContext } from './useCart';

const STORAGE_KEY = 'crafio-cart';

function readCart() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(stored) ? stored.filter(item =>
      item?.product?._id && Number.isFinite(item.product.price)
      && Number.isInteger(item.quantity) && item.quantity > 0
    ) : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(readCart);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); }
    catch { /* Keep the cart usable when browser storage is unavailable. */ }
  }, [items]);

  function addToCart(product, quantity = 1, size = product.sizes?.find(option => !product.unavailableSizes?.includes(option)) || '') {
    if (!product?._id || !Number.isInteger(quantity) || quantity < 1 || product.stock <= 0) return;
    if (product.sizes?.length && (!size || product.unavailableSizes?.includes(size))) return;
    setItems(prev => {
      const idx = prev.findIndex(i => i.product._id === product._id && i.size === size);
      if (idx >= 0) {
        const copy = [...prev];
        const alreadyAdded = prev.reduce((sum, item) => sum + (item.product._id === product._id ? item.quantity : 0), 0);
        copy[idx] = { ...copy[idx], product, quantity: copy[idx].quantity + Math.max(0, Math.min(quantity, product.stock - alreadyAdded)) };
        return copy;
      }
      const alreadyAdded = prev.reduce((sum, item) => sum + (item.product._id === product._id ? item.quantity : 0), 0);
      const available = Math.min(quantity, product.stock - alreadyAdded);
      return available > 0 ? [...prev, { product, quantity: available, size }] : prev;
    });
  }

  function removeFromCart(productId, size = '') {
    setItems(prev => prev.filter(i => i.product._id !== productId || i.size !== size));
  }

  function updateQuantity(productId, quantity, size = '') {
    if (!Number.isInteger(quantity) || quantity < 1) return;
    setItems(prev => prev.map(item => {
      if (item.product._id !== productId || item.size !== size) return item;
      const otherSizes = prev.reduce((sum, other) => sum + (other.product._id === productId && other.size !== size ? other.quantity : 0), 0);
      return { ...item, quantity: Math.max(1, Math.min(quantity, item.product.stock - otherSizes)) };
    }));
  }

  function clearCart() { setItems([]); }

  const subtotal = useMemo(() => items.reduce((sum, i) => sum + i.product.price * i.quantity, 0), [items]);
  const count = useMemo(() => items.reduce((sum, i) => sum + i.quantity, 0), [items]);

  const value = { items, addToCart, removeFromCart, updateQuantity, clearCart, subtotal, count };
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
