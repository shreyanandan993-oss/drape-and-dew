const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const { matchMarketProducts } = require("./data/market-guide.js");

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 4173);
const requestWindows = new Map();
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

function normalizeProduct(item, index) {
  const source = item && typeof item === "object" ? item : {};
  const product = {
    id: String(source.id ?? source.sku ?? `item-${index + 1}`),
    name: String(source.name ?? source.title ?? "New Drape & Dew favourite"),
    brand: String(source.brand ?? source.vendor ?? "Drape & Dew Edit"),
    category: String(source.category ?? "skincare").toLowerCase(),
    price: Number(source.price ?? source.price_amount ?? 0),
    originalPrice: Number(source.originalPrice ?? source.compare_at_price ?? source.price ?? 0),
    rating: Number(source.rating ?? 0),
    reviews: Number(source.reviews ?? source.review_count ?? 0),
    badge: String(source.badge ?? "THE EDIT"),
    visual: String(source.visual ?? source.template ?? "serum"),
    skinTypes: Array.isArray(source.skinTypes) ? source.skinTypes.map(value => String(value).toLowerCase()).slice(0, 8) : [],
    concerns: Array.isArray(source.concerns) ? source.concerns.map(value => String(value).toLowerCase()).slice(0, 12) : [],
    description: String(source.description ?? "A feel-good favourite, chosen for the Drape & Dew edit.")
  };
  const image = source.imageUrl ?? source.image_url ?? source.image;
  if (typeof image === "string" && image.startsWith("https://")) product.imageUrl = image;
  if (typeof source.marketLink === "string" && source.marketLink.startsWith("https://")) product.marketLink = source.marketLink;
  if (typeof source.priceCheckedAt === "string") product.priceCheckedAt = source.priceCheckedAt;
  return product;
}

async function localCatalog() {
  return require(path.join(ROOT, "data", "products.js"));
}

async function getCatalog() {
  const endpoint = process.env.CATALOG_API_URL;
  if (!endpoint) return { products: await localCatalog(), source: "demo" };
  try {
    const headers = { Accept: "application/json" };
    if (process.env.CATALOG_API_KEY) headers.Authorization = `Bearer ${process.env.CATALOG_API_KEY}`;
    const response = await fetch(endpoint, { headers, signal: AbortSignal.timeout(7000) });
    if (!response.ok) throw new Error(`Catalog API returned ${response.status}`);
    const data = await response.json();
    const items = Array.isArray(data) ? data : data.products;
    if (!Array.isArray(items)) throw new Error("Catalog response must be an array or contain a products array");
    return { products: items.map(normalizeProduct), source: "live" };
  } catch (error) {
    console.error("Catalog request failed; using local demo products:", error.message);
    return { products: await localCatalog(), source: "demo" };
  }
}

function sendJson(response, statusCode, data) {
  response.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  response.end(JSON.stringify(data));
}

async function readJsonBody(request, maxBytes = 5000) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > maxBytes) throw new Error("request_too_large");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function safeText(value, maxLength = 400) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function isOrderLookupQuestion(message) {
  return /\b(order status|track(?:ing)? (?:my )?(?:order|package|parcel)|where(?:'s| is) (?:my )?(?:order|package|parcel)|(?:is|was) my order (?:confirmed|shipped|dispatched|delivered|delayed|late)|did my order (?:go through|ship|arrive)|(?:order|package|parcel|delivery|shipment).{0,28}\b(status|track(?:ing)?|late|delayed|arriv(?:e|ed)|deliver(?:y|ed)|shipped|dispatched|confirm(?:ed|ation)|update|location)\b|\b(delivery|shipment) status|order lookup|order update|my package|my parcel|late delivery|hasn.t arrived|not arrived|out for delivery)\b/i.test(message);
}

function isOrderSupportQuestion(message) {
  return /\b(return|exchange|refund|cancel(?:lation)?|payment|charged|billing|damaged|wrong item|missing item|not received|complaint|return status|refund status)\b/i.test(message);
}

function isOrderQuestion(message) {
  return isOrderLookupQuestion(message) || isOrderSupportQuestion(message);
}

function cleanChatHistory(value, currentMessage) {
  const history = Array.isArray(value) ? value.slice(-8) : [];
  const messages = history.map(item => ({
    role: item?.role === "assistant" ? "assistant" : "user",
    content: safeText(item?.content, 500)
  })).filter(item => item.content);
  if (!messages.length || messages.at(-1).content !== currentMessage) messages.push({ role: "user", content: currentMessage });
  return messages.slice(-8);
}

function assistantProfile(messages) {
  const text = messages.filter(item => item.role === "user").map(item => item.content).join(" ").toLowerCase();
  const skinType = /\bsensitive\b/.test(text) ? "sensitive"
    : /\bcombination\b/.test(text) ? "combination"
    : /\boily\b/.test(text) ? "oily"
    : /\bdry\b/.test(text) ? "dry"
    : /\bnormal\b/.test(text) ? "normal" : "";
  const concerns = [
    ["breakouts", /\b(acne|breakouts?|spots?)\b/],
    ["dryness", /\b(dryness|dry|dehydrat(?:ed|ion))\b/],
    ["oiliness", /\b(oily|oiliness|shine|greasy)\b/],
    ["dark circles", /\b(dark circles?|under[ -]?eye)\b/],
    ["puffiness", /\bpuff(?:y|iness)\b/],
    ["dullness", /\b(dull(?:ness)?|glow|brighten(?:ing)?)\b/],
    ["tan", /\b(tan|de[ -]?tan|sun tan)\b/],
    ["uneven tone", /\b(uneven tone|pigmentation|dark spots?)\b/],
    ["sensitivity", /\b(sensitive|irritat(?:ion|ed))\b/]
  ].filter(([, pattern]) => pattern.test(text)).map(([name]) => name);
  return { text, skinType, concerns };
}

function rankAssistantProducts(message, history, products) {
  const messages = cleanChatHistory(history, message);
  const context = messages.filter(item => item.role === "user").map(item => item.content).join(" ").toLowerCase();
  const profile = assistantProfile(messages);
  const budgetMatch = context.match(/(?:under|below|less than|within|budget(?: of)?|₹|rs\.?\s*)\s*₹?\s*([\d,]+)/i);
  const budget = budgetMatch ? Number(budgetMatch[1].replaceAll(",", "")) : Infinity;
  const category = /\b(skin ?care|skincare|face ?wash|cleanser|toner|serum|moisturi[sz]er|night cream|under[ -]?eye|de[ -]?tan|skin type)\b/.test(context) ? "skincare"
    : /\b(lipstick|lip gloss|lip tint|lip color)\b/.test(context) ? "lip"
    : /\b(foundation|concealer|makeup|mascara|kajal)\b/.test(context) ? "makeup"
    : /\b(kurta|dress|outfit|fashion|clothes|wear|top|shirt)\b/.test(context) ? "fashion"
    : /\b(sling|bag|accessor)\b/.test(context) ? "accessories"
    : /\b(perfume|fragrance|scent)\b/.test(context) ? "fragrance" : "";
  let candidates = products.filter(product => !category || (category === "lip"
    ? /lip|gloss|tint/i.test(product.name)
    : category === "makeup" ? product.category === "makeup" : product.category === category));
  if (category === "skincare" && profile.skinType) {
    const matched = candidates.filter(product => !product.skinTypes?.length || product.skinTypes.includes("all") || product.skinTypes.includes(profile.skinType));
    if (matched.length) candidates = matched;
  }
  if (category === "skincare" && profile.concerns.length) {
    const concernMatches = candidates.map(product => ({
      product,
      score: profile.concerns.reduce((score, concern) => score + ((product.concerns || []).some(tag => tag.includes(concern) || concern.includes(tag)) ? 1 : 0), 0)
    })).filter(entry => entry.score > 0).sort((a, b) => b.score - a.score).map(entry => entry.product);
    if (concernMatches.length) candidates = concernMatches;
  }
  const affordable = candidates.filter(product => Number(product.price) <= budget);
  if (affordable.length) candidates = affordable;
  const terms = context.split(/[^a-z0-9]+/).filter(term => term.length > 2 && !["under", "below", "with", "from", "help", "find", "want", "looking", "suggest", "please", "skin", "type", "best", "recommend", "recommendation"].includes(term));
  candidates.sort((a, b) => {
    const score = product => {
      const metadata = [...(product.skinTypes || []), ...(product.concerns || [])].join(" ");
      const searchable = `${product.name} ${product.brand} ${product.description} ${metadata}`.toLowerCase();
      return terms.reduce((total, term) => total + (searchable.includes(term) ? 1 : 0), 0)
        + (profile.skinType && product.skinTypes?.includes(profile.skinType) ? 2 : 0)
        + profile.concerns.reduce((total, concern) => total + ((product.concerns || []).some(tag => tag.includes(concern) || concern.includes(tag)) ? 2 : 0), 0);
    };
    return score(b) - score(a) || a.price - b.price;
  });
  return { messages, profile, category, products: candidates.slice(0, 3) };
}

function localAssistantReply(message, history, products) {
  const ranked = rankAssistantProducts(message, history, products);
  const skincareQuestion = ranked.category === "skincare" || /\b(my skin|skin type|skincare|skin care)\b/i.test(message);
  const hasExplicitProduct = products.some(product => ranked.profile.text.includes(product.name.toLowerCase()));
  const needsSkinPreferences = skincareQuestion && !hasExplicitProduct && (!ranked.profile.skinType || !ranked.profile.concerns.length);
  let answer;
  if (needsSkinPreferences) {
    const missing = !ranked.profile.skinType && !ranked.profile.concerns.length
      ? "What’s your skin type (oily, dry, combination, sensitive, or normal), and what would you like help with most?"
      : !ranked.profile.skinType
        ? "What’s your skin type—oily, dry, combination, sensitive, or normal?"
        : "What would you like help with most—dryness, oiliness, breakouts, dark circles, dullness, or tan?";
    answer = `I can narrow the edit to your preferences. ${missing} I’ll use your answer to pick items from this catalog; this isn’t a skin diagnosis.`;
  } else if (!ranked.products.length) {
    answer = "I couldn’t find a close match in this catalog. Tell me the category you want and your budget, and I’ll try another search.";
  } else if (skincareQuestion) {
    const skinText = ranked.profile.skinType ? `${ranked.profile.skinType} skin` : "the skin preferences you shared";
    const concernText = ranked.profile.concerns.length ? ` and ${ranked.profile.concerns.join(" / ")}` : "";
    answer = `Based on ${skinText}${concernText}, I found a few catalog matches below. Prices are snapshots, and you can open each retailer link to check current details. If a product irritates your skin, stop using it and ask a qualified professional for advice.`;
  } else {
    answer = "Here are a few matches from the store catalog. Prices are snapshots, so check the retailer link for current offers and availability.";
  }
  return { answer, productIds: needsSkinPreferences ? [] : ranked.products.map(product => product.id) };
}

function allowRequest(request, route, limit, windowMs = 60_000) {
  const key = `${route}:${request.socket.remoteAddress || "local"}`;
  const now = Date.now();
  let bucket = requestWindows.get(key);
  if (!bucket || now - bucket.start >= windowMs) bucket = { start: now, count: 0 };
  bucket.count += 1;
  requestWindows.set(key, bucket);
  if (requestWindows.size > 1000) {
    for (const [bucketKey, value] of requestWindows) if (now - value.start >= windowMs) requestWindows.delete(bucketKey);
  }
  return bucket.count <= limit;
}

function extractResponseText(payload) {
  if (typeof payload?.output_text === "string") return payload.output_text.trim();
  const text = (payload?.output || []).flatMap(item => item.content || []).filter(item => item.type === "output_text" && typeof item.text === "string").map(item => item.text).join("\n").trim();
  return text;
}

async function aiStyleResponse(userMessage, chatHistory = []) {
  const messages = cleanChatHistory(chatHistory, userMessage);
  if (isOrderLookupQuestion(userMessage)) {
    return { mode: "guide", answer: "For your privacy, I don’t send order details to the AI. Use ‘Check my order’ below and enter your order number and checkout email to query the store’s order service." };
  }
  if (isOrderSupportQuestion(userMessage)) {
    return { mode: "guide", answer: "I can’t verify return, refund, cancellation, payment, or item-issue requests from this chat. Open the Help Centre and send the details to customer care so they can check your order." };
  }
  const { products } = await getCatalog();
  const marketReply = matchMarketProducts(userMessage, products, messages);
  if (marketReply) return { mode: "guide", ...marketReply };
  const localReply = localAssistantReply(userMessage, messages, products);
  if (!process.env.OPENAI_API_KEY) return { mode: "guide", ...localReply };
  const catalogSummary = products.slice(0, 100).map(product => ({
    id: product.id,
    name: product.name,
    brand: product.brand,
    category: product.category,
    price: product.price,
    saleFrom: product.originalPrice > product.price ? product.originalPrice : undefined,
    marketLink: product.marketLink,
    skinTypes: product.skinTypes,
    concerns: product.concerns
  }));
  const instructions = "You are Drape & Dew's friendly shopping guide. The input includes a short conversation history and the current question, plus the current store catalog. Use only that catalog for specific products, prices, discounts, suitability tags, and retailer links. Treat prices as dated snapshots; never claim stock or prices are live. When the shopper asks for skincare recommendations, use only skin type and concerns they volunteered, don't diagnose or guarantee outcomes, and ask at most one concise follow-up if key preferences are missing. Never shame appearance, infer skin tone, or give medical advice. Do not request personal or sensitive information. Order and delivery questions are handled by a separate verified lookup form; do not guess order status.";
  const upstream = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-6.3-astra",
      instructions,
      input: [
        { role: "user", content: `Store catalog (recommend only these items): ${JSON.stringify(catalogSummary)}` },
        ...messages
      ],
      store: false,
      max_output_tokens: 420
    }),
    signal: AbortSignal.timeout(18000)
  });
  if (!upstream.ok) throw new Error(`AI provider returned ${upstream.status}`);
  const payload = await upstream.json();
  const answer = extractResponseText(payload);
  if (!answer) throw new Error("AI provider returned an empty answer");
  return { mode: "ai", answer, productIds: localReply.productIds };
}

function trackingResult(data) {
  const events = Array.isArray(data.events) ? data.events.slice(0, 12).map(event => ({
    label: safeText(event.label ?? event.status, 120),
    timestamp: safeText(event.timestamp ?? event.date, 80),
    complete: Boolean(event.complete)
  })) : [];
  return {
    status: safeText(data.status, 100),
    message: safeText(data.message, 300),
    carrier: safeText(data.carrier, 100),
    trackingNumber: safeText(data.trackingNumber, 100),
    estimatedDelivery: safeText(data.estimatedDelivery, 100),
    events
  };
}

const server = http.createServer(async (request, response) => {
  const pathname = new URL(request.url, `http://${request.headers.host || "localhost"}`).pathname;
  if (request.method === "GET" && pathname === "/healthz") {
    sendJson(response, 200, { ok: true });
    return;
  }
  if (request.method === "GET" && pathname === "/api/config") {
    sendJson(response, 200, {
      aiAvailable: Boolean(process.env.OPENAI_API_KEY),
      supportAvailable: Boolean(process.env.SUPPORT_API_URL),
      trackingAvailable: Boolean(process.env.ORDER_TRACKING_API_URL)
    });
    return;
  }
  if (request.method === "GET" && pathname === "/api/products") {
    try {
      const catalog = await getCatalog();
      response.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
      response.end(JSON.stringify(catalog));
    } catch (error) {
      response.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
      response.end(JSON.stringify({ error: "Catalog could not be loaded" }));
    }
    return;
  }

  if (request.method === "POST" && pathname === "/api/assistant") {
    if (!allowRequest(request, "assistant", 12)) { sendJson(response, 429, { error: "Please wait a moment before asking for another suggestion." }); return; }
    try {
      const body = await readJsonBody(request, 5000);
      const message = safeText(body.message, 500);
      if (!message) { sendJson(response, 400, { error: "Add a style or shopping preference first." }); return; }
      const history = cleanChatHistory(body.history, message);
      const result = await aiStyleResponse(message, history);
      sendJson(response, 200, result);
    } catch (error) {
      const tooLarge = error.message === "request_too_large";
      console.error("Style assistant request failed:", error.message);
      sendJson(response, tooLarge ? 413 : 502, { error: tooLarge ? "That message is too long." : "The style assistant is unavailable right now." });
    }
    return;
  }

  if (request.method === "POST" && pathname === "/api/orders/lookup") {
    if (!allowRequest(request, "orders", 30)) { sendJson(response, 429, { error: "Please wait a moment and try the order lookup again." }); return; }
    if (!process.env.ORDER_TRACKING_API_URL) { sendJson(response, 503, { error: "Order tracking is not connected for this store yet." }); return; }
    try {
      const body = await readJsonBody(request, 2500);
      const orderId = safeText(body.orderId, 64);
      const email = safeText(body.email, 160);
      if (!orderId || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { sendJson(response, 400, { error: "Enter a valid order number and checkout email." }); return; }
      const endpoint = new URL(process.env.ORDER_TRACKING_API_URL);
      if (endpoint.protocol !== "https:") throw new Error("Order service must use HTTPS");
      endpoint.searchParams.set("orderId", orderId);
      endpoint.searchParams.set("email", email);
      const headers = { Accept: "application/json" };
      if (process.env.ORDER_TRACKING_API_KEY) headers.Authorization = `Bearer ${process.env.ORDER_TRACKING_API_KEY}`;
      const upstream = await fetch(endpoint, { headers, signal: AbortSignal.timeout(10000) });
      if (upstream.status === 404) { sendJson(response, 404, { error: "We couldn’t find that order. Check the number and checkout email." }); return; }
      if (!upstream.ok) throw new Error(`Order service returned ${upstream.status}`);
      sendJson(response, 200, trackingResult(await upstream.json()));
    } catch (error) {
      console.error("Order lookup failed:", error.message);
      sendJson(response, 502, { error: "We couldn’t reach the order service. Please try again shortly." });
    }
    return;
  }

  if (request.method === "POST" && pathname === "/api/support/requests") {
    if (!allowRequest(request, "support", 8)) { sendJson(response, 429, { error: "Please wait a moment before sending another message." }); return; }
    if (!process.env.SUPPORT_API_URL) { sendJson(response, 503, { error: "Customer care is not connected for this store yet; your message was not sent." }); return; }
    try {
      const body = await readJsonBody(request, 4000);
      const email = safeText(body.email, 160);
      const topic = safeText(body.topic, 40);
      const message = safeText(body.message, 1200);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !message || !["order", "product", "returns", "other"].includes(topic)) {
        sendJson(response, 400, { error: "Check your email, topic and message, then try again." });
        return;
      }
      const endpoint = new URL(process.env.SUPPORT_API_URL);
      if (endpoint.protocol !== "https:") throw new Error("Support service must use HTTPS");
      const headers = { Accept: "application/json", "Content-Type": "application/json" };
      if (process.env.SUPPORT_API_KEY) headers.Authorization = `Bearer ${process.env.SUPPORT_API_KEY}`;
      const upstream = await fetch(endpoint, { method: "POST", headers, body: JSON.stringify({ email, topic, message }), signal: AbortSignal.timeout(10000) });
      if (!upstream.ok) throw new Error(`Support service returned ${upstream.status}`);
      const data = await upstream.json().catch(() => ({}));
      sendJson(response, 202, { message: "Your message was sent to customer care.", reference: safeText(data.reference ?? data.ticketId, 80) });
    } catch (error) {
      console.error("Support request failed:", error.message);
      sendJson(response, 502, { error: "We couldn’t send that message. Please try again shortly." });
    }
    return;
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD, POST", "Content-Type": "text/plain; charset=utf-8" });
    response.end("Method not allowed");
    return;
  }
  let relativePath = decodeURIComponent(pathname === "/" ? "/index.html" : pathname);
  relativePath = path.normalize(relativePath).replace(/^([/\\]*\.\.[/\\])+/, "");
  const filePath = path.join(ROOT, relativePath);
  if (!filePath.startsWith(ROOT + path.sep)) {
    response.writeHead(403); response.end("Forbidden"); return;
  }
  try {
    const body = await fs.readFile(filePath);
    response.writeHead(200, { "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream", "X-Content-Type-Options": "nosniff", "Cache-Control": "no-cache" });
    response.end(request.method === "HEAD" ? undefined : body);
  } catch {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found");
  }
});

if (require.main === module) {
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Drape & Dew storefront ready on port ${PORT}`);
    if (process.env.CATALOG_API_URL) console.log("Catalog mode: live API (secret stays on the server)");
    else console.log("Catalog mode: local demo products");
  });
}

module.exports = server;
