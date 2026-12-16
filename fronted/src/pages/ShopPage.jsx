import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";

import "./ShopPage.css";

import Header from "../components/Header";
import ProductCard from "../components/ProductCard";

import { apiUrl } from "../config/api";
import { imageUrl } from "../config/image";

const categories = [
  "Bags",
  "Pottery",
  "Home Decor",
  "Jewelry",
  "Wooden Crafts",
  "Textiles",
];

function matchesCategory(value = "", selected) {
  const normalize = (name) => name.toLowerCase().replace(/[\s_-]+/g, "");
  const actual = normalize(value || "");
  return actual === normalize(selected) || (normalize(selected) === "woodencrafts" && actual === "woodwork");
}

const featuredNames = [
  "Woven Seagrass Storage Basket",
  "Block-Print Cotton Scarf",
  "Artisanal Charcoal Soap Bar",
];

function featuredRank(product) {
  const index = featuredNames.indexOf(product.name);
  return index < 0 ? featuredNames.length : index;
}

const materials = ["Cotton", "Jute", "Wood", "Clay", "Ceramic", "Metal"];

const sortOptions = [
  {
    value: "recommended",
    label: "Recommended",
  },
  {
    value: "created_desc",
    label: "Newest",
  },
  {
    value: "price_asc",
    label: "Price: Low to High",
  },
  {
    value: "price_desc",
    label: "Price: High to Low",
  },
  {
    value: "rating_desc",
    label: "Highest Rated",
  },
  {
    value: "best_selling",
    label: "Best Selling",
  },
];

function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [products, setProducts] = useState([]);

  const search = searchParams.get("search") || searchParams.get("q") || "";
  const category = searchParams.get("category") || "";
  const sort = searchParams.get("sort") || "recommended";
  const minPrice = searchParams.get("minPrice") || "";
  const maxPrice = searchParams.get("maxPrice") || "";
  const rating = searchParams.get("rating") || "";
  const availability = searchParams.get("availability") || "";
  const material = searchParams.get("material") || "";

  function setFilter(key, value) {
    setSearchParams(previous => {
      const next = new URLSearchParams(previous);
      if (key === "search") next.delete("q");
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    }, { replace: true });
  }
  const setSearch = value => setFilter("search", value);
  const setCategory = value => setFilter("category", value);
  const setSort = value => setFilter("sort", value);
  const setMinPrice = value => setFilter("minPrice", value);
  const setMaxPrice = value => setFilter("maxPrice", value);
  const setRating = value => setFilter("rating", value);
  const setAvailability = value => setFilter("availability", value);
  const setMaterial = value => setFilter("material", value);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [filtersOpen, setFiltersOpen] = useState(false);

  /*
   * Load products
   */
  async function load() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(apiUrl("/api/products"));
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to load products");
      }

      setProducts(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Shop products error:", err);
      setError(err.message || "Failed to load products");
    } finally {
      setLoading(false);
    }
  }

  /*
   * Initial load
   */
  useEffect(() => {
    load();

  }, []);

  /*
   * Best sellers
   *
   * Uses soldCount when available.
   *
   * Only the top 3 products are considered Best Sellers.
   */
  const bestSellerIds = useMemo(() => {
    const sortedBySales = [...products].sort(
      (a, b) => Number(b.soldCount || 0) - Number(a.soldCount || 0),
    );

    return new Set(
      sortedBySales
        .filter((product) => Number(product.soldCount || 0) > 0)
        .slice(0, 3)
        .map((product) => product._id),
    );
  }, [products]);

  /*
   * Filter products
   */
  const priceLimit = Math.max(5000, ...products.map((p) => Number(p.price) || 0), Number(minPrice), Number(maxPrice));
  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const productRating = Number(
        product.averageRating || product.rating || 0,
      );

      const stock = Number(product.stock || 0);

      const inStock = stock > 0;

      const matchesRating = !rating || productRating >= Number(rating);

      const matchesAvailability =
        !availability || (availability === "in_stock" ? inStock : !inStock);

      const matchesMaterial =
        !material || product.material?.toLowerCase() === material.toLowerCase();

      return matchesRating && matchesAvailability && matchesMaterial
        && product.name?.toLowerCase().includes(search.trim().toLowerCase())
        && (!category || matchesCategory(product.category, category))
        && (!minPrice || product.price >= Number(minPrice))
        && (!maxPrice || product.price <= Number(maxPrice));
    });
  }, [products, rating, availability, material, search, category, minPrice, maxPrice]);

  /*
   * Sort products
   */
  const visibleProducts = useMemo(() => {
    const sorted = [...filteredProducts];

    switch (sort) {
      case "price_asc":
        return sorted.sort(
          (a, b) => Number(a.price || 0) - Number(b.price || 0),
        );

      case "price_desc":
        return sorted.sort(
          (a, b) => Number(b.price || 0) - Number(a.price || 0),
        );

      case "rating_desc":
        return sorted.sort(
          (a, b) =>
            Number(b.averageRating || b.rating || 0) -
            Number(a.averageRating || a.rating || 0),
        );

      case "best_selling":
        return sorted.sort(
          (a, b) => Number(b.soldCount || 0) - Number(a.soldCount || 0),
        );

      case "created_desc":
        return sorted.sort((a, b) => {
          const dateA = new Date(a.createdAt || 0).getTime();

          const dateB = new Date(b.createdAt || 0).getTime();

          return dateB - dateA;
        });

      case "recommended":
      default:
        /*
         * Recommended:
         * Best Sellers first,
         * then higher rated products.
         */
        return sorted.sort((a, b) => {
          const featuredDifference = featuredRank(a) - featuredRank(b);
          if (featuredDifference) return featuredDifference;

          const bestA = bestSellerIds.has(a._id) ? 1 : 0;

          const bestB = bestSellerIds.has(b._id) ? 1 : 0;

          if (bestA !== bestB) {
            return bestB - bestA;
          }

          return (
            Number(b.averageRating || b.rating || 0) -
            Number(a.averageRating || a.rating || 0)
          );
        });
    }
  }, [filteredProducts, sort, bestSellerIds]);

  /*
   * Clear all filters
   */
  function clearFilters() {
    setSearchParams({}, { replace: true });

    setFiltersOpen(false);


  }

  /*
   * Apply filters
   */
  function applyFilters(event) {
    event?.preventDefault();

    setFiltersOpen(false);
  }

  /*
   * Sort change
   *
   * IMPORTANT:
   * We don't call load() here.
   * Sorting is handled instantly by useMemo.
   */
  function updateSort(event) {
    setSort(event.target.value);
  }

  /*
   * Product click
   */
  function handleProductClick(product) {
    if (!product?._id) return;

    navigate(`/product/${product._id}`);
  }

  /*
   * Render filter sidebar
   */
  function renderFilters() {
    return (
      <form className="shop-filters" onSubmit={applyFilters}>
        <div className="filter-heading">
          <span>Filters</span>
          <button type="button" className="filter-reset" onClick={clearFilters}>Clear All</button>

          <button
            type="button"
            onClick={() => setFiltersOpen(false)}
            aria-label="Close filters"
          >
            <i className="bx bx-x" />
          </button>
        </div>

        {/* Search */}
        <label className="filter-search">
          <span className="sr-only">Search products</span>

          <i className="bx bx-search" />

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search products..."
          />
        </label>

        {/* Categories */}
        <fieldset className="catalog-pills">
          <legend>Categories</legend>

          <label>
            <input
              type="radio"
              name="category"
              checked={!category}
              onChange={() => setCategory("")}
            />
            All Products
          </label>

          {categories.map((item) => (
            <label key={item}>
              <input
                type="radio"
                name="category"
                checked={category.toLowerCase() === item.toLowerCase()}
                onChange={() => setCategory(item.toLowerCase())}
              />

              {item}
            </label>
          ))}
        </fieldset>

        {/* Price */}
        <fieldset>
          <legend>Price Range</legend>

          <div className="price-inputs">
            <label>
              <span className="sr-only">Minimum price in rupees</span>
              <b aria-hidden="true">&#8377;</b>

              <input
                type="number"
                min="0"
                value={minPrice}
                onChange={(event) => setMinPrice(event.target.value)}
                placeholder="0"
              />
            </label>
            <label>
              <span className="sr-only">Maximum price in rupees</span>
              <b aria-hidden="true">&#8377;</b>

              <input
                type="number"
                min="0"
                value={maxPrice}
                onChange={(event) => setMaxPrice(event.target.value)}
                placeholder={priceLimit.toLocaleString("en-IN")}
              />
            </label>
          </div>
          <div className="shop-range" style={{
            "--start": (Number(minPrice || 0) / priceLimit) * 100 + "%",
            "--end": (Number(maxPrice || priceLimit) / priceLimit) * 100 + "%",
          }}>
            <input type="range" aria-label="Minimum price" min="0" max={priceLimit} value={minPrice || 0} onChange={e => setMinPrice(String(Math.min(+e.target.value, Number(maxPrice || priceLimit))))} />
            <input type="range" aria-label="Maximum price" min="0" max={priceLimit} value={maxPrice || priceLimit} onChange={e => setMaxPrice(String(Math.max(+e.target.value, Number(minPrice))))} />
          </div>
          <small>Min: ₹{Number(minPrice || 0).toLocaleString("en-IN")} — Max: ₹{Number(maxPrice || priceLimit).toLocaleString("en-IN")}</small>
        </fieldset>

        {/* Rating */}
        <fieldset>
          <legend>Rating</legend>

          {[4, 3, 2].map((value) => (
            <label key={value}>
              <input
                type="checkbox"
                name="rating"
                checked={rating === String(value)}
                onChange={e => setRating(e.target.checked ? String(value) : "")}
              />
              <span className="filter-stars">
                {"★".repeat(value)}

                <span>{"☆".repeat(5 - value)}</span>
              </span>
              {value}.0 &amp; up
            </label>
          ))}
        </fieldset>

        {/* Availability */}
        <fieldset>
          <legend>Availability</legend>

          <label>
            <input
              type="radio"
              name="availability"
              checked={!availability}
              onChange={() => setAvailability("")}
            />
            All Products
          </label>

          <label>
            <input
              type="radio"
              name="availability"
              checked={availability === "in_stock"}
              onChange={() => setAvailability("in_stock")}
            />
            In Stock
          </label>

          <label>
            <input
              type="radio"
              name="availability"
              checked={availability === "out_of_stock"}
              onChange={() => setAvailability("out_of_stock")}
            />
            Out of Stock
          </label>
        </fieldset>

        {/* Material */}
        <fieldset>
          <legend>Material</legend>

          {materials.map((item) => (
            <label key={item}>
              <input
                type="radio"
                name="material"
                checked={material === item}
                onChange={() => setMaterial(item)}
              />

              {item}
            </label>
          ))}
        </fieldset>

        {/* Buttons */}
        <div className="filter-actions">
          <button type="submit" className="apply-button">
            Apply Filters
          </button>


        </div>
      </form>
    );
  }

  return (
    <>
      <Header />

      <main className="shop-page">
        {/* =========================
            SHOP INTRO
        ========================== */}
        <div className="shop-intro">


          <h1>
            Explore Our <span>Crafts</span>
          </h1>

          <p>
            Discover handmade pieces crafted with care, character and
            creativity.
          </p>
        </div>

        {/* =========================
            MOBILE CONTROLS
        ========================== */}
        <div className="mobile-shop-controls">
          <button
            type="button"
            className="shop-filter-link"
            onClick={() => setFiltersOpen(true)}
          >
            <i className="bx bx-filter-alt" />
            Filter
          </button>

          <label>
            <span>Sort</span>

            <select value={sort} onChange={updateSort}>
              {sortOptions.map((option) => (
                <option value={option.value} key={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* =========================
            SHOP LAYOUT
        ========================== */}
        <div className="shop-layout">
          <aside className={`shop-sidebar ${filtersOpen ? "is-open" : ""}`}>
            <div
              className="mobile-filter-backdrop"
              onClick={() => setFiltersOpen(false)}
              aria-hidden="true"
            />
            {renderFilters()}
          </aside>

          {/* RESULTS */}
          <section className="shop-results" aria-live="polite">
            {/* =========================
                RESULTS TOOLBAR
            ========================== */}
            <div className="results-toolbar">
              <span>
                {loading
                  ? "Finding your crafts..."
                  : `Showing ${visibleProducts.length} ${
                      visibleProducts.length === 1 ? "product" : "products"
                    }`}
              </span>

              <div className="results-toolbar-actions">

                <label>
                  Sort by:
                  <select value={sort} onChange={updateSort}>
                    {sortOptions.map((option) => (
                      <option value={option.value} key={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            {/* =========================
                LOADING
            ========================== */}
            {loading && (
              <div className="shop-products">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((item) => (
                  <div className="product-skeleton" key={item}>
                    <div />

                    <span />

                    <span />

                    <b />
                  </div>
                ))}
              </div>
            )}

            {/* =========================
                ERROR
            ========================== */}
            {!loading && error && (
              <div className="shop-message error-message">
                <i className="bx bx-error-circle" />

                <h2>Something went wrong</h2>

                <p>{error}</p>

                <button type="button" onClick={load}>
                  Try Again
                </button>
              </div>
            )}

            {/* =========================
                NO PRODUCTS
            ========================== */}
            {!loading && !error && !visibleProducts.length && (
              <div className="shop-message">
                <i className="bx bx-search-alt" />

                <h2>No crafts found</h2>

                <p>Try changing your filters or search term.</p>

                <button type="button" onClick={clearFilters}>
                  Clear Filters
                </button>
              </div>
            )}

            {/* =========================
                PRODUCTS
            ========================== */}
            {!loading && !error && visibleProducts.length > 0 && (
              <div className="shop-products">
                {visibleProducts.map((product) => {
                  const isBestSeller = bestSellerIds.has(product._id);

                  const productRating = Number(
                    product.averageRating || product.rating || 0,
                  );

                  const reviewCount = Number(
                    product.reviewCount ||
                      product.reviewsCount ||
                      product.reviews?.length ||
                      0,
                  );

                  const stock = Number(product.stock || 0);

                  return (
                    <div
                      className="shop-product-item"
                      key={product._id}
                      onClick={() => handleProductClick(product)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(event) => {
                        if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
                          event.preventDefault();
                          handleProductClick(product);
                        }
                      }}
                    >
                      <ProductCard
                        catalog
                        product={product}
                        img={imageUrl(product.imageUrl || product.images?.[0])}
                        title={product.name}
                        price={product.price}
                        rating={productRating}
                        reviewCount={reviewCount}
                        tag={
                          product.tag || (isBestSeller ? "Best Seller" : null)
                        }
                        stock={stock}
                      />
                    </div>
                  );
                })}
              </div>
            )}


          </section>
        </div>
      </main>
    </>
  );
}

export default ShopPage;
