import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { apiUrl } from '../config/api';
import { imageUrl } from '../config/image';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import Header from '../components/Header';
import Footer from '../components/Footer';
import ReviewForm from '../components/ReviewForm';
import './SingleProductPage.css';

export default function SingleProductPage() {
  const { id } = useParams();
  const { items, addToCart } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const navigate = useNavigate();
  
  const [product, setProduct] = useState(null);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [size, setSize] = useState('');
  const [qty, setQty] = useState(1);
  const [selectedImage, setSelectedImage] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    setQty(1);
    setSelectedImage('');
    setRelatedProducts([]);
    window.scrollTo(0, 0);
    (async () => {
      try {
        setLoading(true);
        // Fetch current product
        const res = await fetch(apiUrl(`/api/products/${id}`), { signal: controller.signal });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to fetch product');
        
        if (controller.signal.aborted) return;
        setSize(data.sizes?.find(option => !data.unavailableSizes?.includes(option)) || '');
        setProduct(data);
        setLoading(false);
        
        const initialImages = [
          data.imageUrl,
          ...(Array.isArray(data.images) ? data.images : []),
        ].filter(Boolean).map(imageUrl);
        
        if (initialImages.length > 0) {
          setSelectedImage(initialImages[0]);
        }

        // Fetch related products for the bottom grid
        try {
        const allRes = await fetch(apiUrl('/api/products'), { signal: controller.signal });
        if (allRes.ok) {
          const allData = await allRes.json();
          const list = Array.isArray(allData) ? allData : allData.products || [];
          const alternatives = list.filter(p => p._id !== id);
          alternatives.sort((a, b) => Number(b.category === data.category) - Number(a.category === data.category));
          if (!controller.signal.aborted) setRelatedProducts(alternatives.slice(0, 4));
        }
        } catch { /* Related products are optional. */ }
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error('Error fetching product:', err);
        setError(err.message);

      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [id]);

  function onReviewSubmitted(updated) {
    setProduct(updated);
  }

  const productImages = product
    ? [...new Set([
        product.imageUrl,
        ...(Array.isArray(product.images) ? product.images : []),
      ].filter(Boolean).map(imageUrl))]
    : [];

  if (loading) return (
    <div className="single-product-page">
      <Header />
      <div className="single-product-loading">Loading product...</div>
      <Footer />
    </div>
  );
  
  if (error || !product) return (
    <div className="single-product-page">
      <Header />
      <div className="single-product-error-container">
        <h1>Product not found</h1>
        <p>{error || 'The product you are looking for does not exist or has been removed.'}</p>
        <button onClick={() => navigate('/shop')} className="single-product-shop-btn">
          Go to Shop
        </button>
      </div>
      <Footer />
    </div>
  );

  const saved = isWishlisted(product._id);
  const sizes = product.sizes || [];
  const imageIndex = Math.max(0, productImages.indexOf(selectedImage));
  function stepImage(direction) {
    setSelectedImage(productImages[(imageIndex + direction + productImages.length) % productImages.length]);
  }
  const inCart = items.reduce((sum, item) => item.product._id === product._id ? sum + item.quantity : sum, 0);
  const remaining = Math.max(0, product.stock - inCart);
  const quantity = Math.min(qty, remaining);
  const unavailable = quantity < 1 || (sizes.length > 0 && !size);
  const original = Number(product.originalPrice || product.compareAtPrice);
  const money = value => Number(value).toLocaleString('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0 });
  const delivery = new Date();
  delivery.setDate(delivery.getDate() + 7);
  const deliveryDate = delivery.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

  return (
    <div className="single-product-page">
      <Header />
      <main className="single-product-container">
        <Link className="product-back-link" to="/shop">&larr; Back to shop</Link>
        <section className="single-product-main">
          <div className="single-product-gallery">
            <div className="single-product-image-frame">
              <img
                key={selectedImage}
                src={selectedImage || productImages[0] || '/Images/placeholder.png'}
                alt={product.name}
                className="single-product-image"

              />
              {productImages.length > 1 && (
                <div className="pdp-photo-nav">
                  <button type="button" aria-label="Previous photo" onClick={() => stepImage(-1)}>&lsaquo;</button>
                  <span aria-live="polite">{imageIndex + 1} / {productImages.length}</span>
                  <button type="button" aria-label="Next photo" onClick={() => stepImage(1)}>&rsaquo;</button>
                </div>
              )}
              <button type="button" className="pdp-heart" aria-label="Wishlist" aria-pressed={saved} onClick={() => toggleWishlist(product)}>
                <i className={saved ? 'bx bxs-heart' : 'bx bx-heart'} />
              </button>
            </div>
            {productImages.length > 1 && (
              <div className="single-product-thumbnails">
                {productImages.map((image, index) => (
                  <button
                    key={image}
                    type="button"
                    aria-label={`View ${product.name}, photo ${index + 1}`}
                    aria-pressed={selectedImage === image}
                    onClick={() => setSelectedImage(image)}
                  >
                    <img src={image} alt="" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="single-product-details">
            <p className="single-product-kicker">{product.category}</p>
            <h1>{product.name}</h1>
            <div className="single-product-rating">
              <a href="#product-reviews" onClick={() => { document.getElementById("product-reviews").open = true; }}>
                {product.reviews?.length
                  ? `\u2605 ${Number(product.averageRating || 0).toFixed(1)} (${product.reviews.length} ${product.reviews.length === 1 ? 'review' : 'reviews'})`
                  : 'No reviews yet'}
              </a>
            </div>
            <div className="single-product-price">{money(product.price)}
              {original > product.price && <><del>{money(original)}</del><small>{Math.round(100 * (1 - product.price / original))}% off</small></>}
            </div>
            <p className="single-product-description">{product.description}</p>
            {product.features?.length > 0 && (
              <ul className="pdp-feature-list" aria-label="Key features">
                {product.features.map(feature => <li key={feature}>{feature}</li>)}
              </ul>
            )}

            <div className={`single-product-stock ${product.stock > 0 ? 'in-stock' : 'out-of-stock'}`}>
              {product.stock > 0 ? `✓ In Stock (${product.stock} available)` : '✕ Out of stock'}
            </div>

            {sizes.length > 0 && <fieldset className="pdp-sizes">
              <legend>Size</legend>
              {sizes.map(option => <button type="button" key={option}
                disabled={product.stock <= 0 || product.unavailableSizes?.includes(option)}
                aria-pressed={option === size}
                onClick={() => { setSize(option); setQty(1); }}>{option}</button>)}
            </fieldset>}
            <details className="pdp-guide"><summary>Size guide</summary>
              <p>{product.sizeGuide || (product.sizes?.length ? 'Available sizes: ' + sizes.join(', ') : 'This item is made in one standard size.')}</p>
            </details>
            <div className="single-product-actions">
              <div className="quantity-wrapper">
                <span>Quantity</span>
                <div className="pdp-stepper">
                  <button aria-label="Decrease quantity" disabled={quantity <= 1 || unavailable} onClick={() => setQty(quantity - 1)}>&minus;</button>
                  <output aria-label="Quantity">{quantity}</output>
                  <button aria-label="Increase quantity" disabled={quantity >= remaining || unavailable} onClick={() => setQty(quantity + 1)}>+</button>
                </div>
              </div>
              <button
                disabled={unavailable}
                onClick={() => addToCart(product, quantity, size)}
                className="single-product-cart"
              >
                <i className="bx bx-cart" aria-hidden="true" /> Add to Cart
              </button>
              <button
                disabled={unavailable}
                onClick={() => {
                  addToCart(product, quantity, size);
                  navigate('/checkout');
                }}
                className="single-product-buy"
              >
                <i className="bx bxs-bolt" aria-hidden="true" /> Buy Now{quantity > 1 && ` · ${money(product.price * quantity)}`}
              </button>
              <button
                type="button"
                onClick={() => toggleWishlist(product)}
                aria-pressed={saved}
                className={`single-product-wishlist ${isWishlisted(product._id) ? 'saved' : ''}`}
              >
                <i className={isWishlisted(product._id) ? 'bx bxs-heart' : 'bx bx-heart'}></i>
                <span>{isWishlisted(product._id) ? 'Wishlisted' : 'Add to Wishlist'}</span>
              </button>
            </div>
            <div role="status" className="pdp-cart-status">
              {inCart > 0 && <>{inCart} in your cart{remaining === 0 && ' · Stock limit reached'} <Link to="/cart">View cart</Link></>}
            </div>
            <ul className="pdp-trust">
              <li><i className="bx bx-package" />Estimated delivery by {deliveryDate}</li>
              <li><i className="bx bx-wallet" />Cash on delivery</li>
              <li><i className="bx bx-revision" />7-day returns &amp; exchanges</li>
              <li><i className="bx bx-lock-alt" />Secure checkout</li>
            </ul>
          </div>
        </section>

        <div className="pdp-accordions">
          <details open><summary>Product details &amp; care</summary>
            <p>{product.description}</p>
            <dl className="pdp-specifications">
              <dt>Category</dt><dd>{product.category}</dd>
              {product.material && <><dt>Material</dt><dd>{product.material}</dd></>}
              {product.sizeGuide && <><dt>Size &amp; fit</dt><dd>{product.sizeGuide}</dd></>}
              {product.careInstructions && <><dt>Care</dt><dd>{product.careInstructions}</dd></>}
            </dl>
          </details>
          <details><summary>Returns, refunds &amp; shipping</summary>
            <p>Estimated delivery by {deliveryDate}. Delivery timing depends on your address. Cash on delivery is available.</p>
            <p>Request a return or exchange within seven days of delivery. Contact the store with your order number for return instructions and refund details.</p>
          </details>
        <details id="product-reviews"><summary>Customer reviews &amp; ratings ({product.reviews?.length || 0})</summary>
          <div className="single-product-reviews-grid">
            <div className="reviews-list-wrapper">
              {product.reviews?.length ? (
                <div className="review-list">
                  {product.reviews.map(r => (
                    <div key={r._id} className="review-item">
                      <div className="review-header">
                        <strong>{r.user?.name || 'Verified Buyer'}</strong>
                        <span className="review-stars">★ {r.rating}.0</span>
                      </div>
                      <p>{r.comment}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-reviews">
                  <p>No reviews yet for this item. Be the first to share your experience!</p>
                </div>
              )}
            </div>

            <div className="review-form-wrapper">
              <div className="review-form-card">
                <h3>Write a Review</h3>
                <ReviewForm productId={product._id} onSubmitted={onReviewSubmitted} />
              </div>
            </div>
          </div>
        </details>
        </div>

        {/* You May Also Like / More Products */}
        {relatedProducts.length > 0 && (
          <section className="related-products-section">
            <h2>You May Also Like</h2>
            <div className="related-products-grid">
              {relatedProducts.map((item) => (
                <Link to={`/product/${item._id}`} key={item._id} className="related-product-card">
                  <div className="related-image-wrap">
                    <img
                      src={imageUrl(item.imageUrl) || '/Images/placeholder.png'}
                      alt={item.name}
                      onError={(e) => { e.currentTarget.src = '/Images/placeholder.png'; }}
                    />
                  </div>
                  <div className="related-info">
                    <h4>{item.name}</h4>
                    <span className="related-price">₹{Number(item.price || 0).toFixed(2)}</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}
