/**
 * @file assign2.js
 * @description Client's logic for the Polaris Store - this handles fetching 
 *              for catalog, caching for local Storage, filtering/sorting for
 *              browse, single product view, user cart total calculations, and more.
 * @author Mike Jabour, Vince Perrino
 */

/* Configuration */
const PRODUCTS_API_URL = "https://dummyjson.com/products?limit=100";
const SINGLE_PRODUCT_API_URL = "https://dummyjson.com/products/";
const PRODUCTS_STORAGE_KEY = "polaris_products_cache";
const CART_STORAGE_KEY = "polaris_shopping_cart";

let allProducts = [];
let cart = [];
let currentProduct = null;
let snackbarTimer = null;

// Tracks active Browse filters and current sort order without resetting on sort changes
const filterState = {
   name: "",
   categories: new Set(),
   minRating: null,
   priceRange: null,
   sortBy: "name"
};

document.addEventListener("DOMContentLoaded", () => { // runs only after HTML DOM is completely built
   loadCartFromStorage();
   updateHeaderCartCount();
   setupNavigationEvents();
   setupDialogEvents();
   setupBrowseEvents();
   setupSingleProductEvents();
   setupCartEvents();
   initializeCatalogData();
});

/* localStorage & Fetch (for caching, data) */

// Check to ensure the request (API) will only run the single time
function initializeCatalogData() {
   const loadingEl = document.querySelector("#loadingIndicator");
   const cachedJson = localStorage.getItem(PRODUCTS_STORAGE_KEY);

   if (cachedJson) {
      allProducts = JSON.parse(cachedJson);
      loadingEl.classList.add("hidden");
      onCatalogReady();
      return;
   }

   fetch(PRODUCTS_API_URL)
      .then((response) => {
         if (response.ok) {
            return response.json();
         }
         return Promise.reject({
            status: response.status,
            statusText: response.statusText
         });
      })
      .then((data) => {
         allProducts = Array.isArray(data) ? data : data.products;
         localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(allProducts));
         loadingEl.classList.add("hidden");
         onCatalogReady();
      })
      .catch((err) => {
         loadingEl.textContent = `Unable to load product catalog (${err.status || "Network Error"}). Please refresh.`;
      });
}

// For the views after data for products is readily available
function onCatalogReady() {
   populateCategoryFilters();
   renderHomeView();
   applyFiltersAndRenderBrowse();
}

/* View State/Navigation Logic */

// Handles data-view navigation through body click delegation; scrolls on hero call to action click
function setupNavigationEvents() {
   document.body.addEventListener("click", (e) => {
      const viewTrigger = e.target.closest("[data-view]");
      if (!viewTrigger) return;

      e.preventDefault();
      const targetView = viewTrigger.dataset.view;
      showView(targetView);
   });

   const heroFeaturedBtn = document.querySelector("#heroFeaturedBtn");
   heroFeaturedBtn.addEventListener("click", () => {
      document.querySelector("#featuredSection").scrollIntoView({ behavior: "smooth" });
   });
}

// Shows requested viewId section, hide the other .view-section elements
function showView(viewId) {
   const views = document.querySelectorAll(".view-section");
   for (const section of views) {
      if (section.id === viewId) {
         section.classList.remove("hidden");
      } else {
         section.classList.add("hidden");
      }
   }

   // Highlight the nav button within the header
   const navButtons = document.querySelectorAll(".nav-btn[data-view]");
   for (const btn of navButtons) {
      btn.classList.toggle("active", btn.dataset.view === viewId);
   }

   // Refreshes total/products for the user's cart when they switch to Cart view
   if (viewId === "cart") {
      renderCartView();
   }

   window.scrollTo({ top: 0, behavior: "smooth" });
}

/* Modal dialogs: About Us and Img */

// Binds open, close, & backdrop dimiss handlers for dialog
function setupDialogEvents() {
   const aboutDialog = document.querySelector("#about");
   const openAboutBtn = document.querySelector("#openAboutBtn");
   const closeAboutTopBtn = document.querySelector("#closeAboutTopBtn");
   const closeAboutBottomBtn = document.querySelector("#closeAboutBottomBtn");

   openAboutBtn.addEventListener("click", () => {
      aboutDialog.showModal();
   });

   closeAboutTopBtn.addEventListener("click", () => aboutDialog.close());
   closeAboutBottomBtn.addEventListener("click", () => aboutDialog.close());

   aboutDialog.addEventListener("click", (e) => {
      if (e.target === aboutDialog) {
         aboutDialog.close(); // closes the modal
      }
   });

   const imageDialog = document.querySelector("#imageDialog");
   const closeImageDialogBtn = document.querySelector("#closeImageDialogBtn");

   closeImageDialogBtn.addEventListener("click", () => imageDialog.close());

   imageDialog.addEventListener("click", (e) => {
      if (e.target === imageDialog) {
         imageDialog.close();
      }
   });
}

/* The Home View */

function renderHomeView() {
   // For category shortcuts from the unique product categories
   const categoryGrid = document.querySelector("#homeCategoryGrid");
   categoryGrid.textContent = "";

   const uniqueCategories = new Set();
   for (const product of allProducts) {
      if (product.category) {
         uniqueCategories.add(product.category);
      }
   }

   // Select a specific dept., and arrive at browsing with specific category selected
   const topCategories = Array.from(uniqueCategories).slice(0, 8);
   for (const category of topCategories) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "department-card";
      btn.textContent = formatCategoryLabel(category);
      btn.addEventListener("click", () => {
         resetAllFilters();
         filterState.categories.add(category);
         syncFilterControlsUI();
         applyFiltersAndRenderBrowse();
         showView("browse");
      });
      categoryGrid.appendChild(btn);
   }

   // For selecting highest rating products in Home featured area
   const featuredGrid = document.querySelector("#featuredGrid");
   featuredGrid.textContent = "";

   const featuredItems = [...allProducts]
      .sort((a, b) => b.rating - a.rating)
      .slice(0, 4); // Four different products

   for (const product of featuredItems) {
      featuredGrid.appendChild(createFeaturedCard(product));
   }
}

// One largescale "feature" card; for the Home View
function createFeaturedCard(product) {
   const card = document.createElement("div");
   card.className = "featured-card";

   const img = document.createElement("img");
   img.src = product.thumbnail;
   img.alt = product.title;
   img.addEventListener("click", () => openSingleProductView(product.id));

   const body = document.createElement("div");
   body.className = "featured-card-body";

   const title = document.createElement("h3");
   title.className = "featured-card-title";
   title.textContent = product.title;
   title.addEventListener("click", () => openSingleProductView(product.id));

   const desc = document.createElement("p");
   desc.className = "featured-card-desc";
   desc.textContent = product.description;

   const footer = document.createElement("div");
   footer.className = "featured-card-footer";

   const price = document.createElement("span");
   price.className = "product-price";
   price.textContent = formatCurrency(product.price);

   const addBtn = document.createElement("button");
   addBtn.type = "button";
   addBtn.className = "primary-btn";
   addBtn.textContent = "+ Add";
   addBtn.addEventListener("click", () => {
      addItemToCart(product, 1, "Medium", "Black");
   });

   footer.appendChild(price);
   footer.appendChild(addBtn);

   body.appendChild(title);
   body.appendChild(desc);
   body.appendChild(footer);

   card.appendChild(img);
   card.appendChild(body);
   return card;
}

/* The Browse View */

function setupBrowseEvents() {
   // Accordions; toggle filter sections open/closed when header btn clicked
   const filterSidebar = document.querySelector("#filter");
   filterSidebar.addEventListener("click", (e) => {
      const headerBtn = e.target.closest(".accordion-header");
      if (!headerBtn) return;

      const item = headerBtn.parentElement;
      const isOpen = item.classList.toggle("open");
      headerBtn.setAttribute("aria-expanded", String(isOpen));
   });

   // Filters; text search on product title
   const searchInput = document.querySelector("#searchNameInput");
   searchInput.addEventListener("input", () => {
      filterState.name = searchInput.value.trim();
      applyFiltersAndRenderBrowse();
   });

   // Update select categories (show matching items from selected) and refresh
   const categoryList = document.querySelector("#categoryFilterList");
   categoryList.addEventListener("change", (e) => {
      if (e.target.type !== "checkbox") return;
      const category = e.target.value;

      if (e.target.checked) {
         filterState.categories.add(category);
      } else {
         filterState.categories.delete(category);
      }

      e.target.parentElement.classList.toggle("selected", e.target.checked);
      applyFiltersAndRenderBrowse();
   });

   // Min product rating (in stars) filter
   const ratingList = document.querySelector("#ratingFilterList");
   ratingList.addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-choice-btn");
      if (!btn) return;

      const selectedRating = Number(btn.dataset.rating);
      filterState.minRating = filterState.minRating === selectedRating ? null : selectedRating;
      syncFilterControlsUI();
      applyFiltersAndRenderBrowse();
   });

   // Toggles filter for price range
   const priceList = document.querySelector("#priceFilterList");
   priceList.addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-choice-btn");
      if (!btn) return;

      const selectedPrice = btn.dataset.price;
      filterState.priceRange = filterState.priceRange === selectedPrice ? null : selectedPrice;
      syncFilterControlsUI();
      applyFiltersAndRenderBrowse();
   });

   // Sorting; update sort-order and re-render current results (without resetting filters active)
   const sortSelect = document.querySelector("#sortSelect");
   sortSelect.addEventListener("change", () => {
      filterState.sortBy = sortSelect.value;
      applyFiltersAndRenderBrowse();
   });

   document.querySelector("#clearAllFiltersBtn").addEventListener("click", handleClearAllFilters); // Reset active filters across the clear buttons
   document.querySelector("#sidebarClearBtn").addEventListener("click", handleClearAllFilters);
   document.querySelector("#emptyResetFiltersBtn").addEventListener("click", handleClearAllFilters);

   // Product grid; handles the quick add-to-cart and single product navigating through click delegation
   const cardList = document.querySelector("#cardList");
   cardList.addEventListener("click", (e) => {
      const card = e.target.closest(".product-card");
      if (!card) return;

      const productId = Number(card.dataset.id);
      const product = allProducts.find((item) => item.id === productId);
      if (!product) return;

      if (e.target.closest(".add-btn")) {
         addItemToCart(product, 1, "Medium", "Black");
      } else if (e.target.classList.contains("product-image") || e.target.classList.contains("product-title")) {
         openSingleProductView(productId);
      }
   });
}

// Sorted sidebar filter (checkboxes) from product categories
function populateCategoryFilters() {
   const categoryList = document.querySelector("#categoryFilterList");
   categoryList.textContent = "";

   const categoriesSet = new Set();
   for (const product of allProducts) {
      if (product.category) {
         categoriesSet.add(product.category);
      }
   }

   const sortedCategories = Array.from(categoriesSet).sort();
   for (const category of sortedCategories) {
      const li = document.createElement("li");
      const label = document.createElement("label");
      label.className = "category-checkbox-label";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.value = category;

      const text = document.createTextNode(formatCategoryLabel(category));
      label.appendChild(checkbox);
      label.appendChild(text);
      li.appendChild(label);
      categoryList.appendChild(li);
   }
}

function handleClearAllFilters() {
   resetAllFilters();
   syncFilterControlsUI();
   applyFiltersAndRenderBrowse();
}

function resetAllFilters() {
   filterState.name = "";
   filterState.categories.clear();
   filterState.minRating = null;
   filterState.priceRange = null;
}

// For syncing sidebar inputs and btns with filterState
function syncFilterControlsUI() {
   document.querySelector("#searchNameInput").value = filterState.name;

   const categoryCheckboxes = document.querySelectorAll("#categoryFilterList input[type='checkbox']");
   for (const cb of categoryCheckboxes) {
      const isChecked = filterState.categories.has(cb.value);
      cb.checked = isChecked;
      cb.parentElement.classList.toggle("selected", isChecked);
   }

   const ratingButtons = document.querySelectorAll("#ratingFilterList .filter-choice-btn");
   for (const btn of ratingButtons) {
      btn.classList.toggle("selected", Number(btn.dataset.rating) === filterState.minRating);
   }

   const priceButtons = document.querySelectorAll("#priceFilterList .filter-choice-btn");
   for (const btn of priceButtons) {
      btn.classList.toggle("selected", btn.dataset.price === filterState.priceRange);
   }
}

// Filter & sort; filter products using && across filter groups, sort the matches, refresh UI/DOM
function applyFiltersAndRenderBrowse() {
   const filtered = allProducts.filter((product) => {
      if (filterState.name) {
         const query = filterState.name.toLowerCase();
         if (!product.title.toLowerCase().includes(query)) {
            return false;
         }
      }

      if (filterState.categories.size > 0) {
         if (!filterState.categories.has(product.category)) {
            return false;
         }
      }

      if (filterState.minRating !== null) {
         if (Number(product.rating) < filterState.minRating) {
            return false;
         }
      }

      if (filterState.priceRange) {
         const price = Number(product.price);
         if (filterState.priceRange === "under-25" && price >= 25) return false;
         if (filterState.priceRange === "under-50" && price >= 50) return false;
         if (filterState.priceRange === "under-100" && price >= 100) return false;
         if (filterState.priceRange === "over-100" && price <= 100) return false;
         if (filterState.priceRange === "over-500" && price <= 500) return false;
      }

      return true;
   });

   const sorted = sortProductList(filtered, filterState.sortBy);
   renderActiveFilterPills();
   renderBrowseResults(sorted);
}

// Sort; return sorted products by: name and category (A to Z), and cost (lowest to highest)
function sortProductList(products, sortBy) {
   const copy = [...products];
   copy.sort((a, b) => {
      if (sortBy === "price") {
         return Number(a.price) - Number(b.price);
      }
      if (sortBy === "category") {
         const catCompare = a.category.localeCompare(b.category);
         return catCompare !== 0 ? catCompare : a.title.localeCompare(b.title);
      }
      return a.title.localeCompare(b.title);
   });
   return copy;
}

// Filter; so users can remove individual filters through removable pills above product grid
function renderActiveFilterPills() {
   const bar = document.querySelector("#activeFiltersBar");
   const pillsContainer = document.querySelector("#activeFilterPills");
   pillsContainer.textContent = "";

   const activeItems = [];

   if (filterState.name) {
      activeItems.push({
         label: `Name: "${filterState.name}"`,
         onRemove: () => {
            filterState.name = "";
         }
      });
   }

   for (const cat of filterState.categories) {
      activeItems.push({
         label: `Category: ${formatCategoryLabel(cat)}`,
         onRemove: () => {
            filterState.categories.delete(cat);
         }
      });
   }

   if (filterState.minRating !== null) {
      activeItems.push({
         label: `Rating: ${filterState.minRating}+ Stars`,
         onRemove: () => {
            filterState.minRating = null;
         }
      });
   }

   if (filterState.priceRange) {
      const priceLabels = {
         "under-25": "Under $25",
         "under-50": "Under $50",
         "under-100": "Under $100",
         "over-100": "Over $100",
         "over-500": "Over $500"
      };
      activeItems.push({
         label: `Price: ${priceLabels[filterState.priceRange]}`,
         onRemove: () => {
            filterState.priceRange = null;
         }
      });
   }

   if (activeItems.length === 0) {
      bar.classList.add("hidden");
      return;
   }

   bar.classList.remove("hidden");

   for (const item of activeItems) {
      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = "filter-pill";
      pill.textContent = `${item.label} \u00D7`;
      pill.addEventListener("click", () => {
         item.onRemove();
         syncFilterControlsUI();
         applyFiltersAndRenderBrowse();
      });
      pillsContainer.appendChild(pill);
   }
}

// Product grid; matching item cards into #cardList
function renderBrowseResults(products) {
   const cardList = document.querySelector("#cardList");
   const resultsCountText = document.querySelector("#resultsCountText");
   const noMatchesEl = document.querySelector("#noMatchesMessage"); // Alternatively display empty message if no matches

   cardList.textContent = "";
   resultsCountText.textContent = `Showing ${products.length} product${products.length === 1 ? "" : "s"}`;

   if (products.length === 0) {
      noMatchesEl.classList.remove("hidden");
      return;
   }

   noMatchesEl.classList.add("hidden");

   for (const product of products) {
      cardList.appendChild(createProductCardFromTemplate(product));
   }
}

// For cloning #productCardTemplate; fills it with data for a product
function createProductCardFromTemplate(product) {
   const template = document.querySelector("#productCardTemplate");
   const clone = template.content.cloneNode(true);

   const li = clone.querySelector(".product-card");
   li.dataset.id = product.id;

   const img = clone.querySelector(".product-image");
   img.src = product.thumbnail;
   img.alt = product.title;

   const title = clone.querySelector(".product-title");
   title.textContent = product.title;

   const catLabel = clone.querySelector(".product-category-label");
   catLabel.textContent = formatCategoryLabel(product.category);

   const price = clone.querySelector(".product-price");
   price.textContent = formatCurrency(product.price);

   return clone;
}

/* Single Product View */

// Full size image dialog
function setupSingleProductEvents() {
   const spImage = document.querySelector("#spImage");
   spImage.addEventListener("click", () => {
      if (!currentProduct) return;
      const modalImg = document.querySelector("#modalFullImage");
      const modalTitle = document.querySelector("#modalImageTitle");
      modalImg.src = spImage.src;
      modalImg.alt = currentProduct.title;
      modalTitle.textContent = currentProduct.title;
      document.querySelector("#imageDialog").showModal();
   });

   //Add to Cart functionality with product count/variety
   const spAddBtn = document.querySelector("#spAddToCartBtn");
   spAddBtn.addEventListener("click", () => {
      if (!currentProduct) return;
      const qtyInput = document.querySelector("#spQuantityInput");
      const qty = Math.max(1, parseInt(qtyInput.value, 10) || 1);
      const selectedSize = document.querySelector("#spSizeSelect").value;
      const selectedColor = document.querySelector("#spColorSelect").value;

      addItemToCart(currentProduct, qty, selectedSize, selectedColor);
   });

   // Specifications + reviews tabs
   const tabButtons = document.querySelectorAll(".tab-btn");
   for (const btn of tabButtons) {
      btn.addEventListener("click", () => {
         const targetTabId = btn.dataset.tab;
         for (const b of tabButtons) {
            const isActive = b === btn;
            b.classList.toggle("active", isActive);
            b.setAttribute("aria-selected", String(isActive));
         }

         document.querySelector("#specsTab").classList.toggle("hidden", targetTabId !== "specsTab");
         document.querySelector("#reviewsTab").classList.toggle("hidden", targetTabId !== "reviewsTab");
      });
   }
}

// Fetching details for a product ID
function openSingleProductView(productId) {
   showView("singleproduct");

   const loadingEl = document.querySelector("#singleProductLoading");
   const contentEl = document.querySelector("#singleProductContent");
   loadingEl.classList.remove("hidden");
   contentEl.classList.add("hidden");

   fetch(`${SINGLE_PRODUCT_API_URL}${productId}`)
      .then((response) => {
         if (response.ok) {
            return response.json();
         }
         return Promise.reject({ status: response.status });
      })
      .then((product) => {
         currentProduct = product;
         loadingEl.classList.add("hidden");
         contentEl.classList.remove("hidden");
         populateSingleProductDetails(product);
      })
      .catch(() => {
         const fallback = allProducts.find((item) => item.id === Number(productId));
         if (fallback) {
            currentProduct = fallback;
            loadingEl.classList.add("hidden");
            contentEl.classList.remove("hidden");
            populateSingleProductDetails(fallback); // Cached fallback
         } else {
            loadingEl.textContent = "Unable to load product details.";
         }
      });
}

// Fill breadcrumb, image, stock, tags, tabs, and so on
function populateSingleProductDetails(product) {
   const breadcrumb = document.querySelector("#productBreadcrumb");
   breadcrumb.textContent = "";

   const homeLink = document.createElement("button");
   homeLink.type = "button";
   homeLink.className = "breadcrumb-link";
   homeLink.textContent = "Home";
   homeLink.addEventListener("click", () => showView("home"));

   const sep1 = document.createTextNode(" > ");

   const catLink = document.createElement("button");
   catLink.type = "button";
   catLink.className = "breadcrumb-link";
   catLink.textContent = formatCategoryLabel(product.category);
   catLink.addEventListener("click", () => {
      resetAllFilters();
      filterState.categories.add(product.category);
      syncFilterControlsUI();
      applyFiltersAndRenderBrowse();
      showView("browse");
   });

   const sep2 = document.createTextNode(` > ${product.title}`);

   breadcrumb.appendChild(homeLink);
   breadcrumb.appendChild(sep1);
   breadcrumb.appendChild(catLink);
   breadcrumb.appendChild(sep2);

   const mainImg = document.querySelector("#spImage");
   const firstImg = Array.isArray(product.images) && product.images.length > 0
      ? product.images[0]
      : product.thumbnail;
   mainImg.src = firstImg; // First full-res image in product.images is used when possible
   mainImg.alt = product.title;

   const stockBadge = document.querySelector("#spStockBadge");
   const inStock = Number(product.stock) > 0;
   stockBadge.textContent = inStock ? `In Stock (${product.stock} available)` : "Out of Stock";
   stockBadge.classList.toggle("out-of-stock", !inStock);

   document.querySelector("#spSku").textContent = `SKU: ${product.sku || `PRD-${product.id}`}`;
   document.querySelector("#spTitle").textContent = product.title;
   document.querySelector("#spRating").textContent = `${buildStarString(product.rating)} (${Number(product.rating).toFixed(1)} / 5)`;
   document.querySelector("#spPrice").textContent = formatCurrency(product.price);
   document.querySelector("#spDescription").textContent = product.description;
   document.querySelector("#spMaterial").textContent = product.brand || formatCategoryLabel(product.category);
   document.querySelector("#spQuantityInput").value = 1;

   // Tag pills
   const tagsContainer = document.querySelector("#spTags");
   tagsContainer.textContent = "";
   const tags = Array.isArray(product.tags) ? product.tags : [product.category];
   for (const tag of tags) {
      const pill = document.createElement("span");
      pill.className = "tag-pill";
      pill.textContent = tag;
      tagsContainer.appendChild(pill);
   }

   // Fill the 'specs' tab
   document.querySelector("#specWeight").textContent = product.weight ? `${product.weight} kg` : "1.2 kg";
   if (product.dimensions) {
      const d = product.dimensions;
      document.querySelector("#specDimensions").textContent = `${d.width} cm × ${d.height} cm × ${d.depth} cm`;
   } else {
      document.querySelector("#specDimensions").textContent = "Standard Packaging";
   }
   document.querySelector("#specWarranty").textContent = product.warrantyInformation || "1 Year Manufacturer Warranty";
   document.querySelector("#specShipping").textContent = product.shippingInformation || "Ships in 2–4 business days";
   document.querySelector("#specReturn").textContent = product.returnPolicy || "30-day return policy";

   renderProductReviews(product.reviews || []);
   renderRelatedProducts(product);
}

// Customer review-cards in the 'reviews' tab
function renderProductReviews(reviews) {
   const list = document.querySelector("#spReviewsList");
   list.textContent = "";

   if (reviews.length === 0) {
      const empty = document.createElement("p");
      empty.textContent = "No customer reviews yet for this product.";
      list.appendChild(empty);
      return;
   }

   for (const rev of reviews) {
      const card = document.createElement("div");
      card.className = "review-card";

      const header = document.createElement("div");
      header.className = "review-header";

      const author = document.createElement("span");
      author.className = "review-author";
      author.textContent = rev.reviewerName || "Verified Buyer";

      const dateSpan = document.createElement("span");
      dateSpan.className = "review-date";
      dateSpan.textContent = rev.date ? new Date(rev.date).toLocaleDateString() : "";

      header.appendChild(author);
      header.appendChild(dateSpan);

      const stars = document.createElement("div");
      stars.className = "review-stars";
      stars.textContent = buildStarString(rev.rating);

      const comment = document.createElement("p");
      comment.textContent = rev.comment;

      card.appendChild(header);
      card.appendChild(stars);
      card.appendChild(comment);
      list.appendChild(card);
   }
}

function renderRelatedProducts(product) {
   const grid = document.querySelector("#relatedProductsGrid"); 
   grid.textContent = "";

   // Display related products in the store (up to 4), i.e., in the same category

   const related = allProducts
      .filter((item) => item.category === product.category && item.id !== product.id)
      .slice(0, 4);

   for (const rel of related) {
      const card = createProductCardFromTemplate(rel);
      const li = card.querySelector(".product-card");
      li.addEventListener("click", (e) => {
         if (e.target.closest(".add-btn")) {
            addItemToCart(rel, 1, "Medium", "Black");
         } else {
            openSingleProductView(rel.id);
         }
      });
      grid.appendChild(card);
   }
}

/* Shopping Cart View / Checkout */

// Event listeners for shipping choices/destination, checkout flow
function setupCartEvents() {
   const shippingSelect = document.querySelector("#shippingSelect");
   const destinationSelect = document.querySelector("#destinationSelect");
   const checkoutBtn = document.querySelector("#checkoutBtn");

   shippingSelect.addEventListener("change", updateCartSummary);
   destinationSelect.addEventListener("change", updateCartSummary);

   checkoutBtn.addEventListener("click", () => {
      if (cart.length === 0) return;

      cart = [];
      saveCartToStorage();
      updateHeaderCartCount();
      renderCartView();
      snackBarHandler("Order placed! Thank you for shopping with Polaris.");
      showView("home");
   });
}

// Add products to shopping cart or increment quantity (if variant is already existing)
function addItemToCart(product, quantity, size, color) {
   const existing = cart.find(
      (item) => item.id === product.id && item.size === size && item.color === color
   );

   if (existing) {
      existing.quantity += quantity;
   } else {
      cart.push({
         id: product.id,
         title: product.title,
         price: Number(product.price),
         thumbnail: product.thumbnail,
         size: size,
         color: color,
         quantity: quantity
      });
   }

   saveCartToStorage();
   updateHeaderCartCount();
   snackBarHandler(`Added ${quantity} × ${product.title} to cart`);
}

function loadCartFromStorage() {
   const saved = localStorage.getItem(CART_STORAGE_KEY);
   if (saved) {
      cart = JSON.parse(saved);
   }
}

function saveCartToStorage() {
   localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
}

function updateHeaderCartCount() {
   let totalItems = 0;
   for (const item of cart) {
      totalItems += item.quantity;
   }
   document.querySelector("#headerCartCount").textContent = totalItems;
}

// Cart rows, disable checkout control ability once cart's empty
function renderCartView() {
   const emptyMsg = document.querySelector("#emptyCartMessage");
   const tableWrapper = document.querySelector("#cartTableWrapper");
   const listContainer = document.querySelector("#cartItemsList");
   const shippingSelect = document.querySelector("#shippingSelect");
   const destinationSelect = document.querySelector("#destinationSelect");
   const checkoutBtn = document.querySelector("#checkoutBtn");

   listContainer.textContent = "";

   const isEmpty = cart.length === 0;
   emptyMsg.classList.toggle("hidden", !isEmpty);
   tableWrapper.classList.toggle("hidden", isEmpty);

   shippingSelect.disabled = isEmpty;
   destinationSelect.disabled = isEmpty;
   checkoutBtn.disabled = isEmpty;

   for (let i = 0; i < cart.length; i++) {
      const item = cart[i];
      const row = document.createElement("div");
      row.className = "cart-row";

      const infoDiv = document.createElement("div");
      infoDiv.className = "cart-item-info";

      const img = document.createElement("img");
      img.className = "cart-item-thumb";
      img.src = item.thumbnail;
      img.alt = item.title;

      const textBox = document.createElement("div");
      const titleEl = document.createElement("p");
      titleEl.className = "cart-item-title";
      titleEl.textContent = item.title;

      const variantEl = document.createElement("p");
      variantEl.className = "cart-item-variant";
      variantEl.textContent = `Color: ${item.color} | Size: ${item.size}`;

      textBox.appendChild(titleEl);
      textBox.appendChild(variantEl);
      infoDiv.appendChild(img);
      infoDiv.appendChild(textBox);

      const priceEl = document.createElement("span");
      priceEl.textContent = formatCurrency(item.price);

      const qtyInput = document.createElement("input");
      qtyInput.type = "number";
      qtyInput.className = "cart-qty-input";
      qtyInput.min = "1";
      qtyInput.max = "99";
      qtyInput.value = item.quantity;
      qtyInput.addEventListener("change", () => {
         const updatedQty = Math.max(1, parseInt(qtyInput.value, 10) || 1);
         item.quantity = updatedQty;
         saveCartToStorage();
         updateHeaderCartCount();
         renderCartView();
      });

      const subtotalEl = document.createElement("span");
      subtotalEl.textContent = formatCurrency(item.price * item.quantity);

      // Removals button
      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "remove-item-btn";
      removeBtn.textContent = "Remove";
      removeBtn.addEventListener("click", () => {
         cart.splice(i, 1);
         saveCartToStorage();
         updateHeaderCartCount();
         renderCartView();
         snackBarHandler(`Removed ${item.title} from cart`);
      });

      row.appendChild(infoDiv);
      row.appendChild(priceEl);
      row.appendChild(qtyInput);
      row.appendChild(subtotalEl);
      row.appendChild(removeBtn);
      listContainer.appendChild(row);
   }

   updateCartSummary();
}

// Calculate items and display the subtotal
function updateCartSummary() {
   let merchandise = 0;
   for (const item of cart) {
      merchandise += item.price * item.quantity;
   }

   const shippingMethod = document.querySelector("#shippingSelect").value;
   const destination = document.querySelector("#destinationSelect").value;

   const shippingCost = calculateShippingCost(merchandise, shippingMethod, destination); // Shipping based on destination
   const taxAmount = destination === "canada" ? merchandise * 0.05 : 0; // 5% Canada only tax
   const total = merchandise + shippingCost + taxAmount;

   document.querySelector("#summaryMerchandise").textContent = formatCurrency(merchandise);
   document.querySelector("#summaryShipping").textContent = formatCurrency(shippingCost);
   document.querySelector("#summaryTax").textContent = formatCurrency(taxAmount);
   document.querySelector("#summaryTotal").textContent = formatCurrency(total);
}

// If cart is not filled at all, or items go beyond 500 dollars, free/no cost
function calculateShippingCost(merchandiseTotal, method, destination) {
   if (merchandiseTotal === 0 || merchandiseTotal > 500) {
      return 0;
   }

   const rateTable = {
      standard: { canada: 10, us: 15, international: 20 },
      express: { canada: 25, us: 25, international: 30 },
      priority: { canada: 35, us: 50, international: 50 }
   };

   return rateTable[method][destination];
}

/* Snackbar Notifications / Formatting */

// Temporary notification on the bottom of screen
function snackBarHandler(message) {
   const bar = document.querySelector("#snackbar");
   bar.textContent = message;
   bar.className = "show";

   if (snackbarTimer) {
      clearTimeout(snackbarTimer);
   }

   snackbarTimer = setTimeout(() => {
      bar.className = "";
   }, 3500); // For 3 and a half seconds
}

function formatCurrency(value) {
   return `$${Number(value).toFixed(2)}`;
}

function formatCategoryLabel(category) {
   return String(category).replace(/-/g, " ");
}

function buildStarString(rating) {
   const rounded = Math.round(Number(rating) || 0);
   const filled = "\u2605".repeat(Math.min(5, Math.max(0, rounded)));
   const empty = "\u2606".repeat(5 - filled.length);
   return filled + empty;
}
