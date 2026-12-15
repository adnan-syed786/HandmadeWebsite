import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiUrl } from '../config/api';
import { imageUrl } from '../config/image';
import { useCart } from '../context/CartContext';
import ProductCard from './ProductCard';
import '../pages/ShopPage.css';
import './TrendingProducts.css';

function ProductPreview({ product, onClose }) {
  const [quantity, setQuantity] = useState(1);
  const { addToCart } = useCart();
  const image = imageUrl(product.imageUrl || product.images?.[0] || product.img);
  const price = Number(product.price) || 0;

  useEffect(() => {
    const onKeyDown = (event) => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className="preview-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="preview-modal" role="dialog" aria-modal="true" aria-labelledby="preview-title">
        <button className="preview-close" type="button" onClick={onClose} aria-label="Close preview">×</button>
        <img src={image} alt={product.name} />
        <div className="preview-content">
          <span className="preview-category">{product.category || 'Handcrafted'}</span>
          <h2 id="preview-title">{product.name}</h2>
          <p className="preview-rating">★ {Number(product.averageRating || product.rating || 4.8).toFixed(1)} <span>Handmade with care</span></p>
          <p className="preview-price">₹{price.toLocaleString('en-IN')}</p>
          <p className="preview-description">{product.description || 'A thoughtfully handcrafted piece, made by skilled artisans using traditional techniques. Each item is unique and brings a warm, personal touch to your home.'}</p>
          <div className="preview-buy-row">
            <label className="preview-quantity">Qty <input type="number" min="1" max={product.stock || 99} value={quantity} onChange={(event) => setQuantity(Math.max(1, Number(event.target.value) || 1))} /></label>
            <button type="button" className="preview-add" disabled={product.stock === 0} onClick={() => { addToCart(product, quantity); onClose(); }}>Add to Cart</button>
          </div>
        </div>
      </section>
    </div>
  );
}

function TrendingProducts() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);

    async function loadProducts() {
      try {
        const response = await fetch(apiUrl('/api/products?sort=best_selling&limit=6'), { signal: controller.signal });
        if (!response.ok) throw new Error('Product request failed');
        const data = await response.json();
        setItems(Array.isArray(data) ? data.slice(0, 6) : []);
      } catch {
        setItems([]);
      } finally {
        clearTimeout(timer);
        setLoading(false);
      }
    }

    loadProducts();
    return () => { clearTimeout(timer); controller.abort(); };
  }, []);

  return (
    <section className="trending-product" id="trending">
      <div className="trending-header">
        <div className="trending-heading">
          <p className="section-kicker">CUSTOMER FAVORITES</p>
          <h2>Trending <span>Bestsellers</span></h2>
          <p className="section-subtitle">Discover the handmade pieces everyone is loving right now.</p>
        </div>
        <button className="view-all-btn" onClick={() => navigate('/shop')} type="button">View All Products <span>→</span></button>
      </div>

      <div className="shop-products bestseller-products" aria-busy={loading}>
        {loading ? Array.from({ length: 3 }, (_, index) => (
          <div className="product-skeleton" key={index}><div /><span /><span /><b /></div>
        )) : items.map((product) => (
          <div className="shop-product-item" key={product._id || product.name}>
            <ProductCard
              catalog
              showBadge
              tag="Best Seller"
              product={product}
              title={product.name || product.title}
              img={product.imageUrl || product.images?.[0] || product.img}
              price={product.price}
              onPreview={() => setSelected(product)}
            />
          </div>
        ))}
      </div>
      {selected && <ProductPreview product={selected} onClose={() => setSelected(null)} />}
    </section>
  );
}

export default TrendingProducts;
