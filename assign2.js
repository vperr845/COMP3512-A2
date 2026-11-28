/**
 * @file assign2.js
 * @description Client's logic for the Polaris Store - this handles fetching 
 *              for catalog, caching for local Storage, filtering/sorting for
 *              browse, single product view, and user cart total calculations.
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

