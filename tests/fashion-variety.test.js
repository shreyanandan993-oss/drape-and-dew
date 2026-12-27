const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const products = require("../data/products.js");
const root = path.join(__dirname, "..");
const added = products.filter(p => /^myntra-\d+$/.test(p.id));

test("expanded clothing has ten distinct listings per type", () => {
  for (const type of ["dress", "top", "tshirt"]) {
    const group = added.filter(p => p.styleType === type);
    assert.equal(group.length, 10);
    assert.ok(new Set(group.map(p => p.colour)).size >= 4);
    assert.ok(new Set(group.map(p => p.sleeveLength)).size >= 3);
  }
  assert.equal(new Set(added.map(p => p.id)).size, 30);
});

test("each new listing has a bundled photo, retailer link and size details", () => {
  const images = new Set();
  for (const p of added) {
    assert.match(p.marketLink, /^https:\/\/www\.myntra\.com\//);
    assert.equal(p.imageKind, "product");
    assert.equal(p.imageSource, p.marketLink);
    assert.ok(p.sizes.length && p.sleeveLength && p.neckline && p.pattern);
    const svg = fs.readFileSync(path.join(root, p.imageUrl), "utf8");
    assert.match(svg, /data:image\/jpeg;base64,[A-Za-z0-9+/=]+/);
    images.add(svg);
  }
  assert.equal(images.size, added.length);
});

test("clothing refinements combine and clear independently", () => {
  const app = fs.readFileSync(path.join(root, "app.js"), "utf8");
  const start = app.indexOf("function fashionFilterMatches(");
  const end = app.indexOf("function renderFashionFilters(", start);
  assert.ok(start >= 0 && end > start);
  const matches = vm.runInNewContext(app.slice(start, end) + "\nfashionFilterMatches");
  assert.equal(matches({ colour: "Pink", sleeveLength: "Sleeveless" }, { colour: "Pink", sleeveLength: "Sleeveless" }), true);
  assert.equal(matches({ colour: "Pink", sleeveLength: "Long sleeve" }, { colour: "Pink", sleeveLength: "Sleeveless" }), false);
  assert.equal(matches({}, { colour: "" }), true);
});

