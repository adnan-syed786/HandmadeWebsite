import React, { useEffect, useState } from 'react';
import { WishlistContext } from './useWishlist';

const STORAGE_KEY = 'orion-wishlist';

function readWishlist() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    const parsed = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed) ? parsed.filter(product => product?._id) : [];
  } catch {
    return [];
  }
}

export function WishlistProvider({ children }) {
  const [items, setItems] = useState(readWishlist);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); }
    catch { /* Keep the wishlist usable when browser storage is unavailable. */ }
  }, [items]);

  function isWishlisted(productId) {
    return items.some((product) => product._id === productId);
  }

  function toggleWishlist(product) {
    if (!product?._id) return;
    setItems((current) => current.some((item) => item._id === product._id)
      ? current.filter((item) => item._id !== product._id)
      : [...current, product]);
  }

  function removeFromWishlist(productId) {
    setItems((current) => current.filter((product) => product._id !== productId));
  }

  const value = {
    items,
    count: items.length,
    isWishlisted,
    toggleWishlist,
    removeFromWishlist,
  };

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}
