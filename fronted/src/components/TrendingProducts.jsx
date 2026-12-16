import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiUrl } from '../config/api';
import ProductCard from './ProductCard';
import '../pages/ShopPage.css';
import './TrendingProducts.css';

function TrendingProducts() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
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
          <div
            className="shop-product-item"
            key={product._id}
            role="button"
            tabIndex={0}
            aria-label={`View ${product.name || product.title}`}
            onClick={() => navigate(`/product/${product._id}`)}
            onKeyDown={event => {
              if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
                event.preventDefault();
                navigate(`/product/${product._id}`);
              }
            }}
          >
            <ProductCard
              catalog
              showBadge
              tag="Best Seller"
              product={product}
              title={product.name || product.title}
              img={product.imageUrl || product.images?.[0] || product.img}
              price={product.price}
            />
          </div>
        ))}
      </div>
    </section>
  );
}

export default TrendingProducts;
