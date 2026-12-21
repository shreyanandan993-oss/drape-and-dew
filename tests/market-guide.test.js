const test = require("node:test");
const assert = require("node:assert/strict");
const products = require("../data/products.js");
const { matchMarketProducts } = require("../data/market-guide.js");

test("India edit has unique IDs and linked clothing listings", () => {
  assert.equal(new Set(products.map(product => product.id)).size, products.length);
  for (const type of ["tshirt", "dress", "kurta", "kurti", "kurta-set", "jeans", "skirt", "saree", "co-ord"]) {
    const product = products.find(item => (item.styleType || item.visual) === type && item.sizes?.length);
    assert.ok(product, `Missing sized listing for ${type}`);
    assert.match(product.marketLink, /^https:\/\/www\.(myntra|ajio)\.com\//);
  }
});

test("guide respects clothing type, colour, size and budget", () => {
  const reply = matchMarketProducts("blue jeans size 28 under ₹900", products);
  assert.deepEqual(reply.productIds, ["roadster-straight-jeans"]);
  assert.deepEqual(matchMarketProducts("pink kurta set size M under ₹700", products).productIds, ["vimcott-straight-kurta-set"]);
  assert.deepEqual(matchMarketProducts("dress under ₹100", products).productIds, []);
});

test("guide selects named shade options and supports follow-up preferences", () => {
  const reply = matchMarketProducts("deep neutral concealer", products);
  const product = products.find(item => item.id === reply.productIds[0]);
  assert.equal(product.shades[reply.shadeIndices[product.id]].name, "50 Cafe");
  const followUp = matchMarketProducts("medium warm", products, [{ role: "user", content: "Find a foundation" }]);
  assert.equal(followUp.productIds[0], "maybelline-fitme-foundation");
  assert.equal(followUp.shadeIndices["maybelline-fitme-foundation"], 2);
});
