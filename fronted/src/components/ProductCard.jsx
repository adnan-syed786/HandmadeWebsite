import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./ProductCard.css";
import { useWishlist } from "../context/WishlistContext";
import { useCart } from "../context/CartContext";
import { imageUrl } from "../config/image";

function getImages(product, img) {
  const suppliedImages =
    product?.images || product?.imageUrls || product?.gallery;
  const imageList = Array.isArray(suppliedImages)
    ? suppliedImages
    : typeof suppliedImages === "string"
      ? suppliedImages.split(",").map((image) => image.trim())
      : [];
  const images = [img, ...imageList].filter(Boolean).map(imageUrl);
  const uniqueImages = [...new Set(images)];
  return uniqueImages.slice(0, 5);
}

function formatPrice(value) {
  if (value === null || value === undefined || value === "") {
    return "₹0";
  }

  const text = String(value).trim();
  if (text.includes("₹")) {
    return text;
  }

  const numericValue = Number(text);
  return Number.isFinite(numericValue)
    ? `₹${numericValue.toFixed(0)}`
    : `₹${text}`;
}

function ProductCard({ img, title, price, tag, product, catalog = false, showBadge = !catalog, onPreview }) {
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { addToCart } = useCart();
  const navigate = useNavigate();
  const images = getImages(product, img);
  const [activeImage, setActiveImage] = useState(images[0]);
  const saved = product?._id ? isWishlisted(product._id) : false;
  const rating = Number(product?.averageRating || product?.rating || 0);
  const reviewCount = product?.reviewCount ?? product?.reviewsCount ?? product?.reviews?.length ?? 0;
  const originalPrice = product?.originalPrice || product?.compareAtPrice;
  const discount =
    originalPrice && product?.price
      ? Math.round((1 - product.price / originalPrice) * 100)
      : null;
  const badge = tag || product?.tag;
  const badgeClass = badge?.toLowerCase().includes("best")
    ? "best-seller"
    : "new-arrival";

  function handleWishlistClick(event) {
    event.stopPropagation();
    if (product) toggleWishlist(product);
  }

  function handleAddToCart(event) {
    event.stopPropagation();
    if (product) addToCart(product);
  }

  function handleBuyNow(event) {
    event.stopPropagation();
    if (product && product.stock !== 0) {
      addToCart(product);
      navigate("/checkout");
    }
  }

  return (
    <article className="product-card">
      <div className="product-gallery" data-single={images.length < 2}>
        <img
          className="product-main-image"
          src={activeImage}
          alt={title}
        />
        {showBadge && badge && <div className={`product-badge ${badgeClass}`}>{badge}</div>}
        <button
          type="button"
          className={`heart-icon ${saved ? "saved" : ""}`}
          onClick={handleWishlistClick}
          aria-label={
            saved ? `Remove ${title} from wishlist` : `Add ${title} to wishlist`
          }
        >
          <i className={saved ? "bx bxs-heart" : "bx bx-heart"}></i>
        </button>
        <button
          type="button"
          className="gallery-arrow gallery-arrow-left"
          onClick={(event) => {
            event.stopPropagation();
            setActiveImage(
              images[
                (images.indexOf(activeImage) - 1 + images.length) %
                  images.length
              ],
            );
          }}
          aria-label="Previous product image"
        >
          <i className="bx bx-chevron-left"></i>
        </button>
        <button
          type="button"
          className="gallery-arrow gallery-arrow-right"
          onClick={(event) => {
            event.stopPropagation();
            setActiveImage(
              images[(images.indexOf(activeImage) + 1) % images.length],
            );
          }}
          aria-label="Next product image"
        >
          <i className="bx bx-chevron-right"></i>
        </button>
        <span className="image-count">
          {images.indexOf(activeImage) + 1} / {images.length}
        </span>
      </div>
      <div hidden={images.length < 2} className="product-thumbnails" aria-label="Product images">
        {images.map((image, index) => (
          <button
            type="button"
            key={`${image}-${index}`}
            className={`product-thumbnail ${activeImage === image ? "active" : ""}`}
            onClick={(event) => {
              event.stopPropagation();
              setActiveImage(image);
            }}
            aria-pressed={activeImage === image}
            aria-label={`View product image ${index + 1}`}
          >
            <img src={image} alt="" />
          </button>
        ))}
      </div>
      <div className="product-details">
        <p className="catalog-category">{catalog ? product?.category : [product?.material, product?.category].filter(Boolean).join(" • ")}</p>
        <h3>{onPreview ? (
          <button className="product-preview-title" type="button" onClick={onPreview} aria-label={`Quick preview of ${title}`}>
            {title}
          </button>
        ) : title}</h3>
        <div
          className="product-rating"
          aria-label={rating ? `${rating} out of 5 stars` : "No reviews yet"}
        >
          {rating ? (
            <>
              {catalog && <span>{rating.toFixed(1)}</span>}
              <span className="stars">
                {[0, 1, 2, 3, 4].map((star) => (
                  <i
                    key={star}
                    className={
                      star + 0.5 < rating
                        ? "bx bxs-star"
                        : star < rating
                          ? "bx bxs-star-half"
                          : "bx bx-star"
                    }
                  ></i>
                ))}
              </span>
              <span>
                {!catalog && rating.toFixed(1)}{" "}
                {reviewCount ? `(${reviewCount} ${reviewCount === 1 ? "review" : "reviews"})` : ""}
              </span>
            </>
          ) : (
            <span>No reviews yet{catalog && " • New"}</span>
          )}
        </div>
        <div className="product-price">
          <strong>
            {formatPrice(price)}
          </strong>
          {originalPrice && <del>₹{Number(originalPrice).toFixed(0)}</del>}
          {discount > 0 && <span>{discount}% OFF</span>}
        </div>
        <p className="product-description">
          {product?.description ||
            "Beautifully crafted for your home. Designed to add a thoughtful touch to everyday living."}
        </p>
        <div className="product-actions">
          <button
            type="button"
            className="add-cart-button"
            onClick={handleAddToCart}
            disabled={!product || product.stock === 0}
          >
            <i className="bx bx-cart-add"></i> Add to Cart
          </button>
          <button
            type="button"
            className="buy-now-button"
            onClick={handleBuyNow}
            disabled={!product || product.stock === 0}
          >
            <i className="bx bxs-bolt"></i> Buy Now
          </button>
        </div>
      </div>
    </article>
  );
}

export default ProductCard;
