const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const fallbackProducts = window.MIRAE_PRODUCTS || [];
const artTypes = new Set(["serum", "lipstick", "foundation", "concealer", "cream", "facewash", "palette", "bag", "backpack", "tote-bag", "shoulder-bag", "perfume", "sunnies", "top", "tshirt", "halter", "sleeveless", "tank-top", "long-sleeve-top", "fitted-top", "crop-top", "mascara", "mascara-brown", "mascara-dark-brown", "mascara-grey", "makeup", "kurta", "short-kurta", "anarkali", "dress", "jeans", "skirt", "coord", "saree"]);
const categoryLabels = { skincare: "Skin care", makeup: "Makeup", fashion: "Fashion", accessories: "Accessories", fragrance: "Fragrance" };
const tryOnCatalog = {
  lipstick: {
    title: "Pick a lip shade",
    shades: [
      { name: "Rosewood", color: "#a95367" }, { name: "Soft berry", color: "#873d59" },
      { name: "Peach tea", color: "#c87369" }, { name: "Cocoa rose", color: "#78464b" },
      { name: "Petal pink", color: "#d27f91" }, { name: "Brick muse", color: "#a54b42" }
    ]
  },
  foundation: {
    title: "Explore foundation",
    shades: [
      { name: "Porcelain", color: "#efd5be" }, { name: "Light sand", color: "#dfbd9c" },
      { name: "Warm beige", color: "#cda17b" }, { name: "Golden tan", color: "#ae7d55" },
      { name: "Caramel", color: "#8d5e40" }, { name: "Deep cocoa", color: "#684533" }
    ]
  },
  concealer: {
    title: "Find a concealer tone",
    shades: [
      { name: "Fair neutral", color: "#f0d9c5" }, { name: "Light peach", color: "#e4c09f" },
      { name: "Medium warm", color: "#d2a47f" }, { name: "Honey tan", color: "#b9855d" },
      { name: "Rich caramel", color: "#996745" }, { name: "Deep sienna", color: "#765039" }
    ]
  }
};
const state = {
  products: [],
  category: "all",
  query: "",
  sort: "featured",
  fashionFilters: {},
  drawer: null,
  wishlist: readStorage("mirae-wishlist", []),
  bag: readStorage("mirae-bag", []),
  options: {},
  tryOn: { type: "lipstick", productId: null, shadeIndex: 0, stream: null, landmarker: null, animationFrame: 0, lastVideoTime: -1, busy: false, generation: 0, hasFace: false, returnFocus: null },
  integrations: { aiAvailable: false, supportAvailable: false, trackingAvailable: false },
  assistant: { busy: false, history: [], orderLookupBusy: false },
  customerCenterReturnFocus: null
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

function readStorage(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}

function saveStorage() {
  localStorage.setItem("mirae-wishlist", JSON.stringify(state.wishlist));
  localStorage.setItem("mirae-bag", JSON.stringify(state.bag));
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
}

function safeImageUrl(value) {
  if (!value || typeof value !== "string") return "";
  try {
    const url = new URL(value, window.location.origin);
    return url.protocol === "https:" || (url.origin === window.location.origin && /^\/catalog-images\/[a-z0-9-]+\.svg$/.test(url.pathname)) ? url.href : "";
  } catch { return ""; }
}

function safeExternalUrl(value) {
  try { const url = new URL(value); return url.protocol === "https:" ? url.href : ""; }
  catch { return ""; }
}

function loadIntegrations() {
  fetch("/api/config", { headers: { Accept: "application/json" } }).then(response => {
    if (!response.ok) throw new Error("Store services unavailable");
    return response.json();
  }).then(config => {
    state.integrations = { ...state.integrations, ...config };
    $("#supportSubmit").disabled = !config.supportAvailable;
    $("#trackingSubmit").disabled = !config.trackingAvailable;
    $("#assistantOrderSubmit").disabled = !config.trackingAvailable;
    $("#assistantOrderStatus").textContent = config.trackingAvailable
      ? "Order number and email go only to the store’s order service, not the AI chat."
      : "Live order lookup needs the store’s order service connected. Contact customer care for help.";
    $("#supportStatus").textContent = config.supportAvailable
      ? "Your request is sent to the store’s configured customer-care service."
      : "Customer care inbox is not connected yet; your message will not be sent.";
    $("#trackingStatus").textContent = config.trackingAvailable
      ? "Your order number and checkout email are sent to the store’s configured order service."
      : "Live tracking is not connected yet. Your order details won’t be sent.";
    $("#assistantModeLabel").textContent = config.aiAvailable
      ? "AI style guide · catalog-aware recommendations"
      : "Preference guide · AI connection not configured";
  }).catch(() => {
    $("#supportSubmit").disabled = true;
    $("#trackingSubmit").disabled = true;
    $("#assistantOrderSubmit").disabled = true;
    $("#assistantOrderStatus").textContent = "Live order lookup needs the store server and an order service connection.";
    $("#supportStatus").textContent = "Start the store server and connect a help desk service to send requests.";
    $("#trackingStatus").textContent = "Live order tracking needs the store server and an order service connection.";
    $("#assistantModeLabel").textContent = "Preference guide · local demo mode";
  });
}

function visualMarkup(product) {
  const visual = artTypes.has(product.visual) ? product.visual : product.category === "fashion" ? "top" : "serum";
  const label = product.shortLabel || product.brand || "Drape & Dew";
  const colour = String(product.colour || "").toLowerCase();
  const tone = colour.includes("pink") ? "#c98798" : colour.includes("green") ? "#6b9687" : colour.includes("blue") ? "#6786ad" : colour.includes("black") ? "#41414b" : colour.includes("red") ? "#b85d64" : colour.includes("beige") ? "#c3aa88" : colour.includes("white") ? "#e0ddd5" : "";
  return `<div class="product-art product-art--${visual}" ${tone ? `style="--fabric-tone:${tone}"` : ""} role="img" aria-label="3D-style ${escapeHtml(categoryLabels[product.category] || "beauty")} product illustration">
    <span class="art-stage"></span><span class="art-model art-model--${visual}"></span>
    <span class="art-label">${escapeHtml(label)}<small>${escapeHtml(product.name.split(" ").slice(0, 2).join(" "))}</small></span>
  </div>`;
}

function photoCaption(product) {
  if (product.imageKind === "illustration") return "DESIGN ILLUSTRATION";
  if (product.imageKind === "shade") return "SHADE REFERENCE";
  if (product.imageKind === "style") return "MYNTRA STYLE REFERENCE";
  if (product.imageKind === "product") return "PRODUCT PHOTO";
  return product.illustrationOnly ? "STYLE ILLUSTRATION" : "VISUAL INSPIRATION";
}

function productPhotoClass(product) {
  return product.imageKind ? (product.category === "fashion" ? " product-photo--fashion" : " product-photo--packshot") : "";
}

function productCard(product) {
  const saved = state.wishlist.includes(product.id);
  const image = safeImageUrl(product.imageUrl);
  const marketLink = safeExternalUrl(product.marketLink);
  const discount = product.originalPrice > product.price ? Math.round((1 - product.price / product.originalPrice) * 100) : 0;
  return `<article class="product-card" data-card="${escapeHtml(product.id)}">
    <div class="product-art-wrap" data-open-product="${escapeHtml(product.id)}">
      ${product.badge ? `<span class="product-badge">${escapeHtml(product.badge)}</span>` : ""}
      ${visualMarkup(product)}
      <img class="product-photo${productPhotoClass(product)}" src="${escapeHtml(image)}" alt="Illustrative ${escapeHtml(categoryLabels[product.category] || "product")} photo" ${image ? "" : "hidden"} loading="lazy" decoding="async" />
      ${image || product.illustrationOnly ? `<span class="product-image-caption">${photoCaption(product)}</span>` : ""}
      <button class="favorite-button ${saved ? "is-saved" : ""}" data-favorite="${escapeHtml(product.id)}" aria-label="${saved ? "Remove from" : "Save to"} your edit" aria-pressed="${saved}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 8.5c0 5.1-8.5 10.1-8.5 10.1S3.5 13.6 3.5 8.5A4.3 4.3 0 0 1 12 6a4.3 4.3 0 0 1 8.5 2.5Z"></path></svg></button>
    </div>
    <div class="product-info">
      <span class="product-brand">${escapeHtml(product.brand || "Drape & Dew Edit")}</span>
      <button class="product-name name-button" data-open-product="${escapeHtml(product.id)}">${escapeHtml(product.name)}</button>
      <span class="product-category">${escapeHtml(product.colour ? `Women’s clothing · ${product.colour}` : categoryLabels[product.category] || "The Drape & Dew edit")}</span>
      ${product.category === "fashion" && product.sleeveLength ? `<span class="product-style-details">${escapeHtml([product.sleeveLength, product.sleeveStyle, product.neckline, product.pattern].filter(Boolean).join(" · "))}</span>` : ""}
      ${Number(product.rating) > 0 ? `<div class="product-rating"><span class="stars" aria-label="Rated ${Number(product.rating).toFixed(1)} out of 5">★★★★★</span><span>${Number(product.rating).toFixed(1)}</span>${Number(product.reviews) > 0 ? `<span>(${Number(product.reviews)})</span>` : ""}</div>` : ""}
      <div class="product-price-row"><span class="product-price">${money.format(Number(product.price || 0))}</span>${product.originalPrice > product.price ? `<span class="product-original">${money.format(Number(product.originalPrice))}</span><span class="product-discount">${discount}% off</span>` : ""}</div>
      ${marketLink ? `<a class="market-link" href="${escapeHtml(marketLink)}" target="_blank" rel="noopener noreferrer">Check retailer price <span aria-hidden="true">↗</span></a>` : ""}
      ${product.shades?.length || product.sizes?.length
        ? `<button class="add-button" data-open-product="${escapeHtml(product.id)}">${product.shades?.length ? `Choose from ${product.shades.length} shades` : "Choose size"} <span aria-hidden="true">↗</span></button>`
        : `<button class="add-button" data-add="${escapeHtml(product.id)}">Add to bag <span aria-hidden="true">＋</span></button>`}
      ${["lipstick", "foundation", "concealer"].includes(product.visual) ? `<button class="tryon-card-link" data-action="open-tryon" data-tryon-product="${escapeHtml(product.visual)}" data-tryon-id="${escapeHtml(product.id)}">${product.shades?.length ? "Try a shade live" : "Explore sample shades"} <span aria-hidden="true">↗</span></button>` : ""}
    </div>
  </article>`;
}

function categoryMatches(product, filter) {
  if (filter === "all") return true;
  if (filter === "new") return /NEW|JUST|DROPPED|IN|RITUAL/i.test(product.badge || "");
  if (filter === "beauty") return ["skincare", "makeup", "fragrance"].includes(product.category);
  return product.category === filter;
}

function fashionFilterMatches(product, filters) {
  return Object.entries(filters).every(([key, value]) => !value || product[key] === value);
}

function renderFashionFilters() {
  const panel = $("#fashionFilters");
  panel.hidden = state.category !== "fashion";
  if (panel.hidden) return;
  $$("[data-fashion-filter]", panel).forEach(select => {
    const key = select.dataset.fashionFilter;
    const values = [...new Set(state.products.filter(p => p.category === "fashion")
      .map(p => p[key]).filter(value => value && value !== "Not specified"))].sort((a, b) => a.localeCompare(b));
    const signature = JSON.stringify(values);
    if (select.dataset.values !== signature) {
      while (select.options.length > 1) select.remove(1);
      values.forEach(value => select.add(new Option(value, value)));
      select.dataset.values = signature;
    }
    select.value = state.fashionFilters[key] || "";
  });
}

function visibleProducts() {
  let results = state.products.filter(product => categoryMatches(product, state.category));
  if (state.category === "fashion") results = results.filter(product => fashionFilterMatches(product, state.fashionFilters));
  const term = state.query.trim().toLowerCase();
  if (term) results = results.filter(product => [product.name, product.brand, product.category, product.colour, product.bagStyle && "bag bags", product.sleeveLength, product.sleeveStyle, product.silhouette, product.neckline, product.pattern].filter(Boolean).join(" ").toLowerCase().includes(term));
  if (state.sort === "price-low") results.sort((a, b) => a.price - b.price);
  if (state.sort === "price-high") results.sort((a, b) => b.price - a.price);
  if (state.sort === "rating") results.sort((a, b) => b.rating - a.rating);
  return results;
}

function renderProducts() {
  renderFashionFilters();
  const products = visibleProducts();
  $("#productGrid").innerHTML = products.map(productCard).join("");
  $("#emptyState").hidden = products.length > 0;
  $("#productGrid").hidden = products.length === 0;
  $("#resultCount").textContent = `${products.length} ${products.length === 1 ? "pick" : "picks"}`;
  $$("[data-category]").forEach(button => {
    const active = button.dataset.category === state.category;
    if (button.classList.contains("filter-chip") || button.classList.contains("mood-pill") || button.classList.contains("rail-link") || button.closest(".mobile-nav")) {
      button.classList.toggle(button.classList.contains("rail-link") ? "is-active" : "is-selected", active);
      button.setAttribute("aria-pressed", String(active));
    }
  });
  $$("[data-quick-filter]").forEach(button => {
    const active = state.query === button.dataset.quickFilter;
    button.classList.toggle("is-selected", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

function renderCounts() {
  const bagCount = state.bag.reduce((total, item) => total + item.quantity, 0);
  $("#bagCount").textContent = bagCount ? String(bagCount) : "";
  $("#wishlistCount").textContent = state.wishlist.length ? String(state.wishlist.length) : "";
}

function productById(id) { return state.products.find(product => product.id === id); }
function productOptions(product) {
  if (!state.options[product.id]) state.options[product.id] = { shade: 0, size: "" };
  return state.options[product.id];
}
function bagKey(item) { return item.key || item.id; }

function toast(message) {
  const element = $("#toast");
  element.textContent = message;
  element.classList.add("is-visible");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => element.classList.remove("is-visible"), 2300);
}

function addToBag(id) {
  const product = productById(id);
  if (!product) return;
  const options = state.options[id];
  if ((product.shades?.length && !options) || (product.sizes?.length && !options?.size)) {
    showProduct(id);
    toast(product.sizes?.length ? "Choose a size first" : "Choose a shade first");
    return;
  }
  const shade = product.shades?.[options?.shade ?? 0];
  const size = options?.size || "";
  const key = shade || size ? `${id}::${shade ? options.shade : ""}::${size}` : id;
  const optionLabel = [shade?.name, size && `Size ${size}`].filter(Boolean).join(" · ");
  const existing = state.bag.find(item => bagKey(item) === key);
  if (existing) existing.quantity += 1;
  else state.bag.push({ id, key, optionLabel, quantity: 1 });
  saveStorage();
  renderCounts();
  toast(`${product.name} added to your bag`);
  if (state.drawer === "bag") renderDrawer();
}

function toggleFavorite(id) {
  const product = productById(id);
  if (!product) return;
  if (state.wishlist.includes(id)) {
    state.wishlist = state.wishlist.filter(item => item !== id);
    toast("Removed from your saved edit");
  } else {
    state.wishlist.push(id);
    toast("Saved for your next look");
  }
  saveStorage();
  renderCounts();
  renderProducts();
  if (state.drawer === "wishlist") renderDrawer();
}

function drawerItem(product, quantity = 1, showQuantity = true, itemKey = product.id, optionLabel = "") {
  const image = safeImageUrl(product.imageUrl);
  const lineTotal = Number(product.price || 0) * quantity;
  return `<article class="drawer-item">
    <div class="product-art-wrap">${visualMarkup(product)}<img class="product-photo${productPhotoClass(product)}" src="${escapeHtml(image)}" alt="" ${image ? "" : "hidden"} loading="lazy" decoding="async" /></div>
    <div><span class="drawer-item-brand">${escapeHtml(product.brand || "Drape & Dew Edit")}</span><div class="drawer-item-name">${escapeHtml(product.name)}</div>${optionLabel ? `<span class="drawer-item-brand">${escapeHtml(optionLabel)}</span>` : ""}<span class="drawer-item-price">${money.format(product.price)} each${quantity > 1 ? ` · ${money.format(lineTotal)} total` : ""}</span>
    ${showQuantity ? `<div class="quantity-control"><button aria-label="Decrease quantity" data-quantity="${escapeHtml(itemKey)}" data-delta="-1">−</button><span>${quantity}</span><button aria-label="Increase quantity" data-quantity="${escapeHtml(itemKey)}" data-delta="1">＋</button></div>` : `<button class="wishlist-quick-add" data-add="${escapeHtml(product.id)}">Add to bag ＋</button>`}</div>
    <button class="remove-button" data-remove="${escapeHtml(itemKey)}" data-list="${showQuantity ? "bag" : "wishlist"}">Remove</button>
  </article>`;
}

function renderDrawer() {
  const isWishlist = state.drawer === "wishlist";
  const title = isWishlist ? "Your saved edit" : "Your bag";
  $("#drawerTitle").textContent = title;
  $("#drawerEyebrow").textContent = isWishlist ? "THE THINGS YOU LOVE" : "YOUR DRAPE & DEW EDIT";
  const entries = isWishlist
    ? state.wishlist.map(id => productById(id)).filter(Boolean)
    : state.bag.map(item => ({ product: productById(item.id), quantity: item.quantity, key: bagKey(item), optionLabel: item.optionLabel })).filter(item => item.product);
  if (!entries.length) {
    $("#drawerContent").innerHTML = `<div class="drawer-empty"><span>${isWishlist ? "♡" : "✦"}</span><strong>${isWishlist ? "A space for your favourites." : "Your bag is taking a breather."}</strong><p>${isWishlist ? "Tap a heart on anything that feels like you." : "Add a feel-good pick and it will show up here."}</p></div>`;
    $("#drawerFooter").innerHTML = `<button class="checkout-button" data-close>Explore the edit</button>`;
    return;
  }
  $("#drawerContent").innerHTML = isWishlist
    ? entries.map(product => drawerItem(product, 1, false)).join("")
    : entries.map(item => drawerItem(item.product, item.quantity, true, item.key, item.optionLabel)).join("");
  if (isWishlist) {
    $("#drawerFooter").innerHTML = `<div class="shipping-note">${entries.length} saved pick${entries.length === 1 ? "" : "s"} in your edit.</div><button class="checkout-button" data-close>Keep exploring</button>`;
  } else {
    const total = entries.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
    const taxTotals = new Map();
    for (const item of entries) {
      const rate = item.product.category === "fashion" && item.product.price <= 2500 ? 5 : 18;
      const gross = item.product.price * item.quantity;
      taxTotals.set(rate, (taxTotals.get(rate) || 0) + gross * rate / (100 + rate));
    }
    const delivery = total >= 1499 ? 0 : 49;
    const gstLines = [...taxTotals.entries()].sort(([rateA], [rateB]) => rateA - rateB).map(([rate, tax]) => `<div class="charge-row charge-row--tax"><span>GST included · ${rate}% <small>${rate === 5 ? "apparel up to ₹2,500/piece" : "beauty and listed goods"}</small></span><span>${money.format(Math.round(tax))}</span></div>`).join("");
    $("#drawerFooter").innerHTML = `<div class="bag-summary"><div class="charge-row"><span>Items subtotal <small>GST included</small></span><span>${money.format(total)}</span></div>${gstLines}<div class="charge-row"><span>Delivery charge <small>Demo rate · taxes included</small></span><span>${delivery ? money.format(delivery) : "Complimentary"}</span></div><div class="subtotal-row"><span>Order total</span><span>${money.format(total + delivery)}</span></div></div><p class="tax-note">GST is estimated within item prices, not added again: 18% for beauty items and 5% apparel up to ₹2,500 per piece. Final rates depend on product classification and seller invoice.</p><div class="shipping-note">${total < 1499 ? `Add ${money.format(1499 - total)} for complimentary delivery.` : "Complimentary delivery is on us."}</div><button class="checkout-button" data-action="checkout">Continue to checkout <span>↗</span></button>`;
  }
}

function openDrawer(type) {
  state.drawer = type;
  renderDrawer();
  $("#overlay").hidden = false;
  $("#drawer").hidden = false;
  document.body.classList.add("has-overlay");
  $("[data-close]", $("#drawer")).focus();
}

function closeLayers() {
  closeTryOn();
  closeCustomerCenter();
  state.drawer = null;
  $("#overlay").hidden = true;
  $("#drawer").hidden = true;
  $("#modalBackdrop").hidden = true;
  document.body.classList.remove("has-overlay");
}

function currentTryOnShades() {
  const product = productById(state.tryOn.productId);
  return product?.shades?.length ? product.shades : tryOnCatalog[state.tryOn.type].shades;
}

function renderTryOnControls() {
  const group = tryOnCatalog[state.tryOn.type];
  const shades = currentTryOnShades();
  const shade = shades[state.tryOn.shadeIndex] || shades[0];
  const product = productById(state.tryOn.productId);
  $("#tryOnShadeTitle").textContent = product?.shades?.length ? product.name : group.title;
  $("#tryOnShadeName").textContent = shade.name;
  $("#tryOnShades").innerHTML = shades.map((item, index) => `<button type="button" class="tryon-swatch ${index === state.tryOn.shadeIndex ? "is-selected" : ""}" data-tryon-shade="${index}" aria-label="${escapeHtml(item.name)}" aria-pressed="${index === state.tryOn.shadeIndex}" title="${escapeHtml(item.name)}"><span style="--swatch:${escapeHtml(item.color)}"></span></button>`).join("");
  $$('[data-tryon-type]').forEach(button => button.setAttribute("aria-selected", String(button.dataset.tryonType === state.tryOn.type)));
}

function openTryOn() {
  state.tryOn.returnFocus = document.activeElement;
  renderTryOnControls();
  $("#tryOnBackdrop").hidden = false;
  document.body.classList.add("has-overlay");
  $("[data-close-tryon]").focus();
}

function openCustomerCenter(tab = "help") {
  state.customerCenterReturnFocus = document.activeElement;
  switchCustomerTab(tab);
  $("#customerCenterBackdrop").hidden = false;
  document.body.classList.add("has-overlay");
  $($("#customerCenterBackdrop").querySelector("[data-close-customer-center]")).focus();
}

function switchCustomerTab(tab) {
  const selected = tab === "tracking" ? "tracking" : "help";
  $$('[data-customer-tab]').forEach(button => button.setAttribute("aria-selected", String(button.dataset.customerTab === selected)));
  $$('[data-customer-pane]').forEach(pane => { pane.hidden = pane.dataset.customerPane !== selected; });
}

function closeCustomerCenter() {
  const backdrop = $("#customerCenterBackdrop");
  if (backdrop.hidden) return;
  backdrop.hidden = true;
  if ($("#modalBackdrop").hidden && $("#tryOnBackdrop").hidden && $("#drawer").hidden) document.body.classList.remove("has-overlay");
  if (state.customerCenterReturnFocus?.isConnected) state.customerCenterReturnFocus.focus();
  state.customerCenterReturnFocus = null;
}

function toggleAssistant(forceOpen) {
  const panel = $("#assistantPanel");
  const open = typeof forceOpen === "boolean" ? forceOpen : panel.hidden;
  panel.hidden = !open;
  $(".assistant-launch").setAttribute("aria-expanded", String(open));
  if (open) $("#assistantInput").focus();
}

function appendAssistantBubble(text, kind = "guide") {
  const bubble = document.createElement("p");
  bubble.className = `assistant-bubble ${kind === "shopper" ? "assistant-bubble--shopper" : "assistant-bubble--guide"}`;
  bubble.textContent = text;
  $("#assistantMessages").append(bubble);
  $("#assistantMessages").scrollTop = $("#assistantMessages").scrollHeight;
}

function appendAssistantAction(text, label, action) {
  const wrap = document.createElement("div");
  wrap.className = "assistant-bubble assistant-bubble--guide assistant-bubble--action";
  const copy = document.createElement("p");
  copy.textContent = text;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "assistant-action-button";
  button.dataset.action = action;
  button.textContent = label;
  wrap.append(copy, button);
  $("#assistantMessages").append(wrap);
  $("#assistantMessages").scrollTop = $("#assistantMessages").scrollHeight;
}

function localProductMatches(message) {
  const query = `${state.assistant.history.filter(item => item.role === "user").map(item => item.content).join(" ")} ${message}`.toLowerCase();
  const budgetMatch = query.match(/(?:under|below|less than|within|budget(?: of)?|₹|rs\.?\s*)\s*₹?\s*([\d,]+)/i);
  const budget = budgetMatch ? Number(budgetMatch[1].replaceAll(",", "")) : Infinity;
  let category = null;
  if (/lip|lipstick|gloss|tint/.test(query)) category = "lip";
  else if (/beauty|routine/.test(query)) category = "beauty";
  else if (/foundation|concealer|makeup|mascara|kajal/.test(query)) category = "makeup";
  else if (/skin care|skincare|cleanser|face wash|moistur|sunscreen|toner|serum|under eye|de.tan|skin type/.test(query)) category = "skincare";
  else if (/kurta|dress|outfit|fashion|clothes|wear/.test(query)) category = "fashion";
  else if (/sling|bag|accessor/.test(query)) category = "accessories";
  else if (/perfume|fragrance|scent/.test(query)) category = "fragrance";
  let candidates = state.products.filter(product => !category || (category === "lip" ? /lip|gloss|tint/i.test(product.name) : category === "beauty" ? ["makeup", "skincare", "fragrance"].includes(product.category) : category === "makeup" ? product.category === "makeup" : product.category === category));
  const skinType = /\bsensitive\b/.test(query) ? "sensitive" : /\bcombination\b/.test(query) ? "combination" : /\boily\b/.test(query) ? "oily" : /\bdry\b/.test(query) ? "dry" : /\bnormal\b/.test(query) ? "normal" : "";
  if (category === "skincare" && skinType) {
    const matchingType = candidates.filter(product => !product.skinTypes?.length || product.skinTypes.includes("all") || product.skinTypes.includes(skinType));
    if (matchingType.length) candidates = matchingType;
  }
  const affordable = candidates.filter(product => Number(product.price) <= budget);
  if (affordable.length) candidates = affordable;
  const terms = query.split(/[^a-z0-9]+/).filter(term => term.length > 2 && !["under", "below", "with", "from", "help", "find", "want", "looking", "suggest", "please"].includes(term));
  candidates.sort((a, b) => {
    const score = product => {
      const details = `${product.name} ${product.brand} ${product.description} ${(product.skinTypes || []).join(" ")} ${(product.concerns || []).join(" ")}`.toLowerCase();
      return terms.reduce((total, term) => total + (details.includes(term) ? 1 : 0), 0) + (skinType && product.skinTypes?.includes(skinType) ? 2 : 0);
    };
    return score(b) - score(a) || a.price - b.price;
  });
  return candidates.slice(0, 3);
}

function showAssistantRecommendations(products) {
  const holder = $("#assistantRecommendations");
  holder.replaceChildren();
  if (!products.length) { holder.hidden = true; return; }
  holder.hidden = false;
  const heading = document.createElement("span");
  heading.className = "section-overline";
  heading.textContent = "A FEW PICKS TO START";
  holder.append(heading);
  products.forEach(product => {
    const card = document.createElement("article");
    card.className = "assistant-pick";
    const info = document.createElement("div");
    const brand = document.createElement("small");
    brand.textContent = product.brand || "Drape & Dew edit";
    const name = document.createElement("button");
    name.type = "button";
    name.className = "assistant-pick-name";
    name.dataset.openProduct = product.id;
    name.textContent = product.name;
    info.append(brand, name);
    const price = document.createElement("strong");
    price.textContent = money.format(Number(product.price || 0));
    const add = document.createElement("button");
    add.type = "button";
    add.className = "assistant-add-button";
    add.dataset.add = product.id;
    add.setAttribute("aria-label", `Add ${product.name} to bag`);
    add.textContent = "Add";
    card.append(info, price, add);
    holder.append(card);
  });
  $("#assistantMessages").scrollTop = $("#assistantMessages").scrollHeight;
}

function isAssistantOrderQuestion(message) {
  return /\b(order status|track(?:ing)? (?:my )?(?:order|package|parcel)|where(?:'s| is) (?:my )?(?:order|package|parcel)|(?:is|was) my order (?:confirmed|shipped|dispatched|delivered|delayed|late)|did my order (?:go through|ship|arrive)|(?:order|package|parcel|delivery|shipment).{0,28}\b(status|track(?:ing)?|late|delayed|arriv(?:e|ed)|deliver(?:y|ed)|shipped|dispatched|confirm(?:ed|ation)|update|location)\b|\b(delivery|shipment) status|order lookup|order update|my package|my parcel|late delivery|hasn.t arrived|not arrived|out for delivery)\b/i.test(message);
}

function isAssistantOrderSupportQuestion(message) {
  return /\b(return|exchange|refund|cancel(?:lation)?|payment|charged|billing|damaged|wrong item|missing item|not received|complaint|return status|refund status)\b/i.test(message);
}

function showAssistantOrderLookup(show = true) {
  const form = $("#assistantOrderForm");
  form.hidden = !show;
  if (!show) return;
  const available = state.integrations.trackingAvailable;
  $("#assistantOrderSubmit").disabled = !available;
  $("#assistantOrderStatus").textContent = available
    ? "Order number and email go only to the store’s order service, not the AI chat."
    : "Live order lookup needs the store’s order service connected. Contact customer care for help.";
  if (available) $("#assistantOrderId").focus();
}

async function askAssistant(message) {
  const cleanMessage = message.trim().slice(0, 500);
  if (!cleanMessage || state.assistant.busy) return;
  state.assistant.busy = true;
  $("#assistantInput").value = "";
  $(".assistant-suggestions").hidden = true;
  const orderQuestion = isAssistantOrderQuestion(cleanMessage);
  const orderSupportQuestion = !orderQuestion && isAssistantOrderSupportQuestion(cleanMessage);
  appendAssistantBubble(orderQuestion || orderSupportQuestion ? "I have a question for customer care." : cleanMessage, "shopper");
  showAssistantRecommendations([]);
  if (orderQuestion) {
    appendAssistantBubble("I can check that through the store’s order service. For privacy, enter your order number and checkout email in this secure form; I won’t send them to the AI chat.");
    showAssistantOrderLookup(true);
    state.assistant.busy = false;
    $("#assistantInput").focus();
    return;
  }
  if (orderSupportQuestion) {
    showAssistantOrderLookup(false);
    appendAssistantAction("I can’t verify returns, refunds, cancellations, payment issues, or item problems from the chat. Customer care can check the policy and your order.", "Open Help Centre", "open-customer-center");
    state.assistant.busy = false;
    $("#assistantInput").focus();
    return;
  }
  showAssistantOrderLookup(false);
  state.assistant.history.push({ role: "user", content: cleanMessage });
  const wait = document.createElement("p");
  wait.className = "assistant-bubble assistant-bubble--guide assistant-bubble--pending";
  wait.textContent = "Putting together a little edit…";
  $("#assistantMessages").append(wait);
  let answer = "";
  let serverRecommendations = null;
  try {
    const response = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ message: cleanMessage, history: state.assistant.history.slice(-8) }) });
    const result = await response.json();
    if (response.ok && result.answer) answer = result.answer;
    if (response.ok && Array.isArray(result.productIds)) serverRecommendations = result.productIds.map(id => state.products.find(product => product.id === id)).filter(Boolean);
    if (response.ok && result.shadeIndices) applySuggestedShades(result.shadeIndices);
    if (!response.ok && state.integrations.aiAvailable) $("#assistantModeLabel").textContent = "AI offline · using preference guide";
  } catch {
    if (state.integrations.aiAvailable) $("#assistantModeLabel").textContent = "AI offline · using preference guide";
  }
  wait.remove();
  if (!answer) {
    const marketReply = window.DrapeMarketGuide?.matchMarketProducts(cleanMessage, state.products, state.assistant.history);
    if (marketReply) {
      answer = marketReply.answer;
      serverRecommendations = marketReply.productIds.map(id => productById(id)).filter(Boolean);
      applySuggestedShades(marketReply.shadeIndices);
    }
  }
  const recommendations = localProductMatches(cleanMessage);
  if (!answer) {
    const skincareQuestion = /skin care|skincare|cleanser|face wash|moistur|sunscreen|toner|serum|under eye|de.tan|skin type/i.test(cleanMessage);
    const historyText = state.assistant.history.filter(item => item.role === "user").map(item => item.content).join(" ");
    const hasSkinType = /\b(oily|dry|combination|sensitive|normal)\b/i.test(historyText);
    const hasSkinConcern = /\b(acne|breakouts?|dryness|oiliness|dark circles?|puffiness|dull(?:ness)?|tan|pigmentation|redness)\b/i.test(historyText);
    answer = skincareQuestion && (!hasSkinType || !hasSkinConcern)
      ? !hasSkinType
        ? "I can tailor these to you. What’s your skin type—oily, dry, combination, sensitive, or normal—and what’s your main concern? I’ll use only the preferences you share, not diagnose your skin."
        : "What’s your main concern—dryness, oiliness, breakouts, dark circles, dullness, or tan?"
      : recommendations.length
        ? "Based on what you shared, these catalog picks may fit. Prices are retailer snapshots, so check the linked store for current offers and availability."
        : "I couldn’t find a close match in this edit yet. Try a category such as lipstick, skincare, kurta, or a budget like ₹500.";
  }
  appendAssistantBubble(answer);
  showAssistantRecommendations(serverRecommendations ?? recommendations);
  state.assistant.history.push({ role: "assistant", content: answer });
  state.assistant.history = state.assistant.history.slice(-8);
  state.assistant.busy = false;
  $("#assistantInput").focus();
}

function applySuggestedShades(indices) {
  for (const [id, index] of Object.entries(indices || {})) {
    const product = productById(id);
    if (product?.shades?.[index]) productOptions(product).shade = index;
  }
}

function showTrackingResult(result, failed = false) {
  $("#trackingResultTitle").textContent = failed ? "We couldn’t find an update" : result.status || "Order update";
  const detail = [result.message, result.carrier && `Carrier: ${result.carrier}`, result.trackingNumber && `Tracking: ${result.trackingNumber}`, result.estimatedDelivery && `Estimated delivery: ${result.estimatedDelivery}`].filter(Boolean).join(" · ");
  $("#trackingResultMessage").textContent = detail || "Your order service did not return a delivery note.";
  const timeline = $("#trackingTimeline");
  timeline.replaceChildren();
  (result.events || []).forEach(event => {
    const item = document.createElement("li");
    item.classList.toggle("is-complete", Boolean(event.complete));
    const label = document.createElement("strong");
    label.textContent = event.label || "Update";
    const timestamp = document.createElement("span");
    timestamp.textContent = event.timestamp || "";
    item.append(label, timestamp);
    timeline.append(item);
  });
}

function setTryOnStatus(message) {
  $("#tryOnFaceStatus").textContent = message;
}

function stopTryOnCamera() {
  const tryOn = state.tryOn;
  tryOn.generation += 1;
  tryOn.busy = false;
  tryOn.hasFace = false;
  cancelAnimationFrame(tryOn.animationFrame);
  tryOn.animationFrame = 0;
  if (tryOn.stream) tryOn.stream.getTracks().forEach(track => track.stop());
  tryOn.stream = null;
  const video = $("#tryOnVideo");
  video.pause();
  video.srcObject = null;
  video.classList.remove("is-live");
  const canvas = $("#tryOnCanvas");
  const context = canvas.getContext("2d");
  context.clearRect(0, 0, canvas.width, canvas.height);
  $("#tryOnPlaceholder").hidden = false;
  $("#tryOnCameraButton").textContent = "Start camera ↗";
  $("#tryOnCameraButton").disabled = false;
  setTryOnStatus("Camera is off. Start it when you’re ready.");
}

function closeTryOn() {
  if (!$("#tryOnBackdrop") || $("#tryOnBackdrop").hidden) return;
  stopTryOnCamera();
  $("#tryOnBackdrop").hidden = true;
  if ($("#modalBackdrop").hidden && $("#drawer").hidden) document.body.classList.remove("has-overlay");
  if (state.tryOn.returnFocus?.isConnected) state.tryOn.returnFocus.focus();
  state.tryOn.returnFocus = null;
}

async function loadFaceLandmarker() {
  if (state.tryOn.landmarker) return state.tryOn.landmarker;
  const version = "1.4.0";
  const vision = await import(`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${version}/vision_bundle.mjs`);
  const files = await vision.FilesetResolver.forVisionTasks(`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${version}/wasm`);
  const modelAssetPath = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
  const options = delegate => ({ baseOptions: { modelAssetPath, delegate }, runningMode: "VIDEO", numFaces: 1 });
  try {
    state.tryOn.landmarker = await vision.FaceLandmarker.createFromOptions(files, options("GPU"));
  } catch {
    state.tryOn.landmarker = await vision.FaceLandmarker.createFromOptions(files, options("CPU"));
  }
  return state.tryOn.landmarker;
}

async function startTryOnCamera() {
  const tryOn = state.tryOn;
  const button = $("#tryOnCameraButton");
  if (tryOn.stream || tryOn.busy) return;
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    setTryOnStatus("Camera preview needs a secure page. Open the shop on HTTPS or localhost.");
    return;
  }
  const generation = ++tryOn.generation;
  tryOn.busy = true;
  button.disabled = true;
  button.textContent = "Preparing your preview…";
  setTryOnStatus("Requesting camera access… Your camera will only start for this preview.");
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } } });
    if (generation !== tryOn.generation) { stream.getTracks().forEach(track => track.stop()); return; }
    tryOn.stream = stream;
    const video = $("#tryOnVideo");
    video.srcObject = tryOn.stream;
    await video.play();
    setTryOnStatus("Loading live face tracking…");
    await loadFaceLandmarker();
    if (generation !== tryOn.generation || !tryOn.stream) return;
    tryOn.busy = false;
    tryOn.lastVideoTime = -1;
    $("#tryOnPlaceholder").hidden = true;
    video.classList.add("is-live");
    button.disabled = false;
    button.innerHTML = "Stop camera <span aria-hidden=\"true\">×</span>";
    setTryOnStatus("Center your face in the frame to preview a shade.");
    drawTryOnFrame();
  } catch (error) {
    if (generation !== tryOn.generation) return;
    tryOn.busy = false;
    if (tryOn.stream) tryOn.stream.getTracks().forEach(track => track.stop());
    tryOn.stream = null;
    $("#tryOnVideo").srcObject = null;
    button.disabled = false;
    button.textContent = "Start camera ↗";
    const denied = error?.name === "NotAllowedError" || error?.name === "PermissionDeniedError";
    setTryOnStatus(denied ? "Camera permission wasn’t granted. You can allow it in your browser settings and try again." : "The live preview couldn’t start. Check your connection and camera, then try again.");
  }
}

function landmarkPoint(landmarks, index, width, height) {
  const point = landmarks[index];
  return point ? { x: point.x * width, y: point.y * height, z: point.z || 0 } : null;
}

function traceLandmarkPath(context, landmarks, indices, width, height, close = true) {
  const points = indices.map(index => landmarkPoint(landmarks, index, width, height)).filter(Boolean);
  if (points.length < 3) return false;
  context.beginPath();
  context.moveTo(points[0].x, points[0].y);
  for (let index = 1; index < points.length; index += 1) context.lineTo(points[index].x, points[index].y);
  if (close) context.closePath();
  return true;
}

function drawTryOn(landmarks, context, width, height) {
  const group = state.tryOn.type;
  const shade = currentTryOnShades()[state.tryOn.shadeIndex];
  const strength = Number($("#tryOnIntensity").value) / 100;
  context.clearRect(0, 0, width, height);
  context.save();
  context.globalAlpha = strength;
  context.fillStyle = shade.color;
  if (group === "lipstick") {
    const outerLip = [61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146];
    const innerLip = [78,191,80,81,82,13,312,311,310,415,308,324,318,402,317,14,87,178,88,95];
    if (traceLandmarkPath(context, landmarks, outerLip, width, height)) context.fill();
    context.globalCompositeOperation = "destination-out";
    context.globalAlpha = 1;
    if (traceLandmarkPath(context, landmarks, innerLip, width, height)) context.fill();
  } else if (group === "foundation") {
    const faceOval = [10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];
    context.globalAlpha = Math.min(.27, strength * .7);
    context.globalCompositeOperation = "multiply";
    if (traceLandmarkPath(context, landmarks, faceOval, width, height)) context.fill();
  } else {
    context.globalAlpha = Math.min(.42, strength * 1.12);
    context.globalCompositeOperation = "soft-light";
    [[33,133],[362,263]].forEach(([outer, inner]) => {
      const first = landmarkPoint(landmarks, outer, width, height);
      const second = landmarkPoint(landmarks, inner, width, height);
      if (!first || !second) return;
      const dx = second.x - first.x;
      const dy = second.y - first.y;
      const eyeWidth = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      const centerX = (first.x + second.x) / 2;
      const centerY = (first.y + second.y) / 2 + eyeWidth * .24;
      const gradient = context.createRadialGradient(centerX, centerY, eyeWidth * .025, centerX, centerY, eyeWidth * .31);
      gradient.addColorStop(0, shade.color);
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      context.fillStyle = gradient;
      context.beginPath();
      context.ellipse(centerX, centerY, eyeWidth * .3, eyeWidth * .11, angle, 0, Math.PI * 2);
      context.fill();
    });
  }
  context.restore();
}

function drawTryOnFrame() {
  const tryOn = state.tryOn;
  if (!tryOn.stream || !tryOn.landmarker) return;
  const video = $("#tryOnVideo");
  const canvas = $("#tryOnCanvas");
  if (video.readyState >= 2 && video.currentTime !== tryOn.lastVideoTime) {
    tryOn.lastVideoTime = video.currentTime;
    const width = video.videoWidth;
    const height = video.videoHeight;
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    const context = canvas.getContext("2d");
    const result = tryOn.landmarker.detectForVideo(video, performance.now());
    const landmarks = result.faceLandmarks?.[0];
    if (landmarks) {
      drawTryOn(landmarks, context, width, height);
      if (!tryOn.hasFace) setTryOnStatus("Face found. Choose any shade to compare your preview.");
      tryOn.hasFace = true;
    } else {
      context.clearRect(0, 0, width, height);
      if (tryOn.hasFace) setTryOnStatus("Move your face into the frame to bring the shade preview back.");
      tryOn.hasFace = false;
    }
  }
  tryOn.animationFrame = requestAnimationFrame(drawTryOnFrame);
}

function showProduct(id) {
  const product = productById(id);
  if (!product) return;
  const options = productOptions(product);
  const image = safeImageUrl(product.imageUrl);
  const photoSource = safeExternalUrl(product.imageSource);
  const supportsTryOn = ["lipstick", "foundation", "concealer"].includes(product.visual);
  $("#modalBody").innerHTML = `<div class="modal-product-layout">
    <div class="product-art-wrap">${visualMarkup(product)}<img class="product-photo${productPhotoClass(product)}" src="${escapeHtml(image)}" alt="Illustrative product photo" ${image ? "" : "hidden"} />${image ? `<span class="product-image-caption">${photoCaption(product)}</span>` : ""}</div>
    <div class="modal-product-copy"><span class="section-overline">${escapeHtml(product.brand || "Drape & Dew Edit")} · ${escapeHtml(categoryLabels[product.category] || "Curated pick")}</span><h2 id="modalTitle">${escapeHtml(product.name)}</h2>${photoSource ? `<p class="photo-source"><a href="${escapeHtml(photoSource)}" target="_blank" rel="noopener noreferrer">${product.imageKind === "shade" ? "View shade reference" : product.imageKind === "style" ? "View Myntra style reference" : "View photo source"} ↗</a> · ${escapeHtml(product.imageReferenceName || product.name)}. Packaging, size or shade may vary.</p>` : ""}${Number(product.rating) > 0 ? `<div class="product-rating"><span class="stars">★★★★★</span><span>${Number(product.rating).toFixed(1)}${Number(product.reviews) > 0 ? ` · ${Number(product.reviews)} reviews` : ""}</span></div>` : ""}<div class="modal-price">${money.format(product.price)}${product.originalPrice > product.price ? ` <span class="product-original">${money.format(product.originalPrice)}</span>` : ""}</div><p>${escapeHtml(product.description || "A feel-good favourite, chosen for the Drape & Dew edit.")}</p>${safeExternalUrl(product.marketLink) ? `<a class="market-link modal-market-link" href="${escapeHtml(safeExternalUrl(product.marketLink))}" target="_blank" rel="noopener noreferrer">Check live price and stock at retailer <span aria-hidden="true">↗</span></a>` : ""}${supportsTryOn ? `<button class="tryon-card-link modal-tryon-link" data-action="open-tryon" data-tryon-product="${escapeHtml(product.visual)}">Try this shade live <span aria-hidden="true">↗</span></button>` : ""}<button class="add-button" data-add="${escapeHtml(product.id)}">Add to bag <span>＋</span></button><button class="text-button modal-save" data-favorite="${escapeHtml(product.id)}">${state.wishlist.includes(product.id) ? "♥ Saved to your edit" : "♡ Save for later"}</button></div>
  </div>`;
  const optionMarkup = [
    product.shades?.length ? `<label class="product-option">Shade <span class="product-option-swatch" style="--swatch:${escapeHtml(product.shades[options.shade]?.color || "#888")}"></span><select data-product-shade="${escapeHtml(id)}">${product.shades.map((shade, index) => `<option value="${index}" ${index === options.shade ? "selected" : ""}>${escapeHtml(shade.name)}</option>`).join("")}</select></label><small class="product-option-note">Approximate swatch colours. Check shade availability at the retailer.</small>` : "",
    product.sizes?.length ? `<label class="product-option">Size <select data-product-size="${escapeHtml(id)}"><option value="">Choose a size</option>${product.sizes.map(size => `<option value="${escapeHtml(size)}" ${size === options.size ? "selected" : ""}>${escapeHtml(size)}</option>`).join("")}</select></label><small class="product-option-note">Colour: ${escapeHtml(product.colour || "See retailer")} · Check the retailer’s size chart.</small>` : ""
  ].join("");
  if (optionMarkup) $(".modal-product-copy > p", $("#modalBody")).insertAdjacentHTML("afterend", `<div class="product-options">${optionMarkup}</div>`);
  const previewButton = $(".modal-tryon-link", $("#modalBody"));
  if (previewButton) previewButton.dataset.tryonId = id;
  $("#modalBackdrop").hidden = false;
  document.body.classList.add("has-overlay");
}

function setCategory(category) {
  state.category = category;
  state.fashionFilters = {};
  state.query = "";
  $("#searchInput").value = "";
  $("#catalogSearchInput").value = "";
  $("#catalogSearchClear").hidden = true;
  const labels = { all: "Little things, big mood.", new: "Fresh in, just for you.", beauty: "Good skin, happy rituals.", makeup: "A little colour, a lot of you.", skincare: "Skin care, without the fuss.", fashion: "Easy pieces, excellent days.", accessories: "The finishing touches.", fragrance: "A scent of your own." };
  $("#productsHeading").innerHTML = `${escapeHtml(labels[category] || "Little things, big mood.").replace(/, /g, ", <em>").replace(/\.$/, "</em>")}`;
  $("#productsSubtitle").textContent = category === "all" ? "Your fresh picks for feeling like yourself." : `A considered edit of ${categoryLabels[category] || category} favourites.`;
  renderProducts();
  $("#productSection").scrollIntoView({ behavior: "smooth", block: "start" });
}

function setSearchQuery(value, source) {
  state.query = value;
  for (const input of [$("#searchInput"), $("#catalogSearchInput")]) {
    if (input !== source) input.value = value;
  }
  $("#catalogSearchClear").hidden = !value;
  renderProducts();
}

document.addEventListener("click", event => {
  if (event.target.closest("[data-reset-fashion]")) {
    state.fashionFilters = {};
    renderProducts();
    return;
  }
  const quickFilter = event.target.closest("[data-quick-filter]");
  if (quickFilter) {
    setCategory(quickFilter.dataset.quickCategory);
    setSearchQuery(quickFilter.dataset.quickFilter, $("#catalogSearchInput"));
    return;
  }
  const categoryButton = event.target.closest("[data-category]");
  if (categoryButton) { setCategory(categoryButton.dataset.category); return; }
  const addButton = event.target.closest("[data-add]");
  if (addButton) { addToBag(addButton.dataset.add); return; }
  const favoriteButton = event.target.closest("[data-favorite]");
  if (favoriteButton) { event.stopPropagation(); toggleFavorite(favoriteButton.dataset.favorite); return; }
  const opener = event.target.closest("[data-open-product]");
  if (opener) { showProduct(opener.dataset.openProduct); return; }
  const drawerButton = event.target.closest("[data-open-drawer]");
  if (drawerButton) { openDrawer(drawerButton.dataset.openDrawer); return; }
  const quantityButton = event.target.closest("[data-quantity]");
  if (quantityButton) {
    const item = state.bag.find(row => bagKey(row) === quantityButton.dataset.quantity);
    if (item) {
      item.quantity += Number(quantityButton.dataset.delta);
      if (item.quantity < 1) state.bag = state.bag.filter(row => bagKey(row) !== bagKey(item));
      saveStorage(); renderCounts(); renderDrawer();
    }
    return;
  }
  const removeButton = event.target.closest("[data-remove]");
  if (removeButton) {
    if (removeButton.dataset.list === "wishlist") state.wishlist = state.wishlist.filter(id => id !== removeButton.dataset.remove);
    else state.bag = state.bag.filter(item => bagKey(item) !== removeButton.dataset.remove);
    saveStorage(); renderCounts(); renderDrawer(); renderProducts(); return;
  }
  const action = event.target.closest("[data-action]")?.dataset.action;
  const customerTabButton = event.target.closest("[data-customer-tab]");
  if (customerTabButton) { switchCustomerTab(customerTabButton.dataset.customerTab); return; }
  if (event.target.closest("[data-close-customer-center]") || event.target.id === "customerCenterBackdrop") { closeCustomerCenter(); return; }
  const assistantPrompt = event.target.closest("[data-assistant-prompt]");
  if (assistantPrompt) { toggleAssistant(true); askAssistant(assistantPrompt.dataset.assistantPrompt); return; }
  const tryOnTypeButton = event.target.closest("[data-tryon-type]");
  if (tryOnTypeButton) {
    state.tryOn.type = tryOnTypeButton.dataset.tryonType;
    state.tryOn.productId = null;
    state.tryOn.shadeIndex = 0;
    renderTryOnControls();
    return;
  }
  const tryOnShadeButton = event.target.closest("[data-tryon-shade]");
  if (tryOnShadeButton) {
    state.tryOn.shadeIndex = Number(tryOnShadeButton.dataset.tryonShade);
    const product = productById(state.tryOn.productId);
    if (product?.shades?.length) {
      productOptions(product).shade = state.tryOn.shadeIndex;
      const select = $("[data-product-shade]");
      if (select?.dataset.productShade === product.id) {
        select.value = String(state.tryOn.shadeIndex);
        $(".product-option-swatch").style.setProperty("--swatch", product.shades[state.tryOn.shadeIndex].color);
      }
    }
    renderTryOnControls();
    return;
  }
  if (event.target.closest("[data-tryon-camera]")) {
    if (state.tryOn.stream) stopTryOnCamera();
    else startTryOnCamera();
    return;
  }
  if (event.target.closest("[data-close-tryon]") || event.target.id === "tryOnBackdrop") { closeTryOn(); return; }
  if (action === "shop-beauty") { setCategory("beauty"); return; }
  if (action === "open-tryon") {
    const tryOnProduct = event.target.closest("[data-tryon-product]");
    state.tryOn.productId = tryOnProduct?.dataset.tryonId || null;
    if (tryOnProduct) {
      state.tryOn.type = tryOnProduct.dataset.tryonProduct;
      const product = productById(state.tryOn.productId);
      state.tryOn.shadeIndex = product ? productOptions(product).shade : 0;
    } else state.tryOn.shadeIndex = 0;
    openTryOn();
    return;
  }
  if (action === "open-customer-center") {
    openCustomerCenter(event.target.closest("[data-customer-tab-start]")?.dataset.customerTabStart || "help");
    return;
  }
  if (action === "toggle-assistant") { toggleAssistant(); return; }
  if (action === "close-assistant") { toggleAssistant(false); $(".assistant-launch").focus(); return; }
  if (action === "beauty-finder") { toast("Your mini edit is coming soon. Tell us your mood and we’ll make it yours."); return; }
  if (action === "profile") { toast("Your personal style shelf is coming soon."); return; }
  if (action === "newsletter") { $("#emailInput").focus(); $("#newsletter").scrollIntoView({ behavior: "smooth", block: "center" }); return; }
  if (action === "checkout") { toast("Checkout will be ready when you connect your payment provider."); return; }
  if (event.target.closest("[data-close]") || event.target.id === "overlay" || event.target.id === "modalBackdrop") closeLayers();
});

$("#searchInput").addEventListener("input", event => setSearchQuery(event.target.value, event.target));
$("#catalogSearchInput").addEventListener("input", event => setSearchQuery(event.target.value, event.target));
$("#catalogSearchForm").addEventListener("submit", event => {
  event.preventDefault();
  $("#productSection").scrollIntoView({ behavior: "smooth", block: "start" });
});
$("#catalogSearchClear").addEventListener("click", () => {
  $("#catalogSearchInput").value = "";
  setSearchQuery("", $("#catalogSearchInput"));
  $("#catalogSearchInput").focus();
});
document.addEventListener("error", event => {
  if (event.target instanceof HTMLImageElement && event.target.classList.contains("product-photo")) {
    event.target.hidden = true;
    if (event.target.nextElementSibling?.classList.contains("product-image-caption")) event.target.nextElementSibling.hidden = true;
  }
}, true);
$("#sortSelect").addEventListener("change", event => { state.sort = event.target.value; renderProducts(); });
document.addEventListener("change", event => {
  const fashionSelect = event.target.closest("[data-fashion-filter]");
  if (fashionSelect) {
    state.fashionFilters[fashionSelect.dataset.fashionFilter] = fashionSelect.value;
    renderProducts();
    return;
  }
  const shadeSelect = event.target.closest("[data-product-shade]");
  const sizeSelect = event.target.closest("[data-product-size]");
  if (shadeSelect) {
    const product = productById(shadeSelect.dataset.productShade);
    const index = Number(shadeSelect.value);
    if (product?.shades?.[index]) {
      productOptions(product).shade = index;
      $(".product-option-swatch").style.setProperty("--swatch", product.shades[index].color);
    }
  }
  if (sizeSelect) {
    const product = productById(sizeSelect.dataset.productSize);
    if (product && (!sizeSelect.value || product.sizes.includes(sizeSelect.value))) productOptions(product).size = sizeSelect.value;
  }
});
$("#overlay").addEventListener("click", closeLayers);
$("#modalBackdrop").addEventListener("click", event => { if (event.target === event.currentTarget) closeLayers(); });
$("#tryOnBackdrop").addEventListener("click", event => { if (event.target === event.currentTarget) closeTryOn(); });
$("#customerCenterBackdrop").addEventListener("click", event => { if (event.target === event.currentTarget) closeCustomerCenter(); });
$("#supportForm").addEventListener("submit", async event => {
  event.preventDefault();
  if (!state.integrations.supportAvailable) { $("#supportStatus").textContent = "Customer care is not connected, so your message was not sent."; return; }
  const button = $("#supportSubmit");
  button.disabled = true;
  $("#supportStatus").textContent = "Sending your request…";
  try {
    const fields = Object.fromEntries(new FormData(event.currentTarget).entries());
    const response = await fetch("/api/support/requests", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(fields) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Support request could not be sent.");
    event.currentTarget.reset();
    $("#supportStatus").textContent = `${result.message}${result.reference ? ` Reference: ${result.reference}` : ""}`;
  } catch (error) { $("#supportStatus").textContent = error.message || "We couldn’t send that request."; }
  button.disabled = !state.integrations.supportAvailable;
});
$("#orderLookupForm").addEventListener("submit", async event => {
  event.preventDefault();
  if (!state.integrations.trackingAvailable) { showTrackingResult({ status: "Tracking not connected", message: "This store has not connected its order service yet." }, true); return; }
  const button = $("#trackingSubmit");
  button.disabled = true;
  $("#trackingResultTitle").textContent = "Looking up your order…";
  $("#trackingResultMessage").textContent = "Checking the configured order service.";
  $("#trackingTimeline").replaceChildren();
  try {
    const fields = Object.fromEntries(new FormData(event.currentTarget).entries());
    const response = await fetch("/api/orders/lookup", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(fields) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "We couldn’t find an order update.");
    showTrackingResult(result);
  } catch (error) { showTrackingResult({ status: "Order lookup unavailable", message: error.message || "Please try again shortly." }, true); }
  button.disabled = !state.integrations.trackingAvailable;
});
$("#assistantOrderForm").addEventListener("submit", async event => {
  event.preventDefault();
  if (!state.integrations.trackingAvailable || state.assistant.orderLookupBusy) {
    $("#assistantOrderStatus").textContent = "Live order lookup isn’t connected yet. Contact customer care for help.";
    return;
  }
  state.assistant.orderLookupBusy = true;
  const button = $("#assistantOrderSubmit");
  button.disabled = true;
  $("#assistantOrderStatus").textContent = "Checking the store’s order service…";
  try {
    const fields = Object.fromEntries(new FormData(event.currentTarget).entries());
    const response = await fetch("/api/orders/lookup", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(fields) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "The order service didn’t return an update.");
    const details = [result.message, result.carrier && `Carrier: ${result.carrier}`, result.trackingNumber && `Tracking: ${result.trackingNumber}`, result.estimatedDelivery && `Estimated delivery: ${result.estimatedDelivery}`].filter(Boolean).join(" · ");
    appendAssistantBubble(`The store’s order service reports: ${result.status || "Order update"}.${details ? ` ${details}` : ""}`);
    $("#assistantOrderStatus").textContent = "Lookup complete. Your order number and email were not added to the AI chat.";
  } catch (error) {
    appendAssistantBubble(error.message || "I couldn’t get an order update. Please check the details and try again.");
    $("#assistantOrderStatus").textContent = "The lookup failed. Your details were not added to the AI chat.";
  } finally {
    event.currentTarget.reset();
    state.assistant.orderLookupBusy = false;
    button.disabled = !state.integrations.trackingAvailable;
  }
});
$("#assistantForm").addEventListener("submit", event => {
  event.preventDefault();
  askAssistant($("#assistantInput").value);
});
$("#tryOnIntensity").addEventListener("input", event => {
  $("#tryOnIntensityValue").value = `${event.target.value}%`;
  $("#tryOnIntensityValue").textContent = `${event.target.value}%`;
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && !$("#tryOnBackdrop").hidden && (state.tryOn.stream || state.tryOn.busy)) {
    stopTryOnCamera();
    setTryOnStatus("Camera stopped when you left the page. Start it again when you return.");
  }
});
document.addEventListener("keydown", event => {
  if (event.key === "Tab" && !$("#tryOnBackdrop").hidden) {
    const focusable = $$('button:not(:disabled), input:not(:disabled), [href], [tabindex]:not([tabindex="-1"])', $("#tryOnBackdrop")).filter(element => !element.hidden);
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
  if (event.key === "Tab" && !$("#customerCenterBackdrop").hidden) {
    const focusable = $$('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [href], [tabindex]:not([tabindex="-1"])', $("#customerCenterBackdrop")).filter(element => !element.hidden && element.getClientRects().length);
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); $("#catalogSearchInput").focus(); }
  if (event.key === "Escape") closeLayers();
});

$("#newsletterForm").addEventListener("submit", event => {
  event.preventDefault();
  const email = $("#emailInput").value.trim();
  if (!email) return;
  $("#newsletterForm").reset();
  toast("You’re on the list. Good things are on their way.");
});

$("#productGrid").addEventListener("pointermove", event => {
  const wrap = event.target.closest(".product-art-wrap");
  if (!wrap) return;
  const rect = wrap.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width - .5;
  const y = (event.clientY - rect.top) / rect.height - .5;
  const art = $(".product-art", wrap);
  if (art) { art.style.setProperty("--rx", `${x * 18}deg`); art.style.setProperty("--ry", `${y * -14}deg`); }
});
$("#productGrid").addEventListener("pointerleave", event => {
  const art = event.target.querySelector?.(".product-art");
  if (art) { art.style.setProperty("--rx", "0deg"); art.style.setProperty("--ry", "0deg"); }
});

function setup3DBackground() {
  const root = document.documentElement;
  const hero = $(".hero");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reduceMotion.matches) return;

  const setAmbient = (x, y) => {
    root.style.setProperty("--ambient-front-x", `${(x * -30).toFixed(1)}px`);
    root.style.setProperty("--ambient-front-y", `${(y * -24).toFixed(1)}px`);
    root.style.setProperty("--ambient-back-x", `${(x * 16).toFixed(1)}px`);
    root.style.setProperty("--ambient-back-y", `${(y * 13).toFixed(1)}px`);
    root.style.setProperty("--ambient-front-tilt-x", `${(x * 7).toFixed(1)}deg`);
    root.style.setProperty("--ambient-front-tilt-y", `${(y * -5).toFixed(1)}deg`);
    root.style.setProperty("--ambient-back-tilt-x", `${(x * -4).toFixed(1)}deg`);
    root.style.setProperty("--ambient-back-tilt-y", `${(y * 3).toFixed(1)}deg`);
  };
  const resetAmbient = () => setAmbient(0, 0);
  const setScene = event => {
    const rect = hero.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - .5;
    const y = (event.clientY - rect.top) / rect.height - .5;
    hero.style.setProperty("--scene-shift-x", `${(x * -7).toFixed(1)}px`);
    hero.style.setProperty("--scene-shift-y", `${(y * -5).toFixed(1)}px`);
    hero.style.setProperty("--scene-rotate-x", `${(x * 5).toFixed(1)}deg`);
    hero.style.setProperty("--scene-rotate-y", `${(y * -4).toFixed(1)}deg`);
  };
  const resetScene = () => {
    ["--scene-shift-x", "--scene-shift-y", "--scene-rotate-x", "--scene-rotate-y"].forEach(name => hero.style.removeProperty(name));
  };

  window.addEventListener("pointermove", event => {
    setAmbient(event.clientX / window.innerWidth - .5, event.clientY / window.innerHeight - .5);
  }, { passive: true });
  window.addEventListener("pointerleave", resetAmbient, { passive: true });
  window.addEventListener("pointerup", event => { if (event.pointerType !== "mouse") { resetAmbient(); resetScene(); } }, { passive: true });
  hero.addEventListener("pointermove", setScene, { passive: true });
  hero.addEventListener("pointerleave", resetScene, { passive: true });
  hero.addEventListener("pointercancel", resetScene, { passive: true });
}

async function loadProducts() {
  try {
    const response = await fetch("/api/products", { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error("Catalog endpoint unavailable");
    const data = await response.json();
    state.products = Array.isArray(data.products) ? data.products : Array.isArray(data) ? data : [];
  } catch {
    state.products = fallbackProducts;
    if (!state.products.length) toast("We couldn’t load the edit just now. Please refresh in a moment.");
  }
  renderProducts();
  renderCounts();
}

renderCounts();
setup3DBackground();
loadIntegrations();
loadProducts();
