const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const products = require("../data/products.js");

test("catalog photos are bundled photos with source attribution", () => {
  const photos = products.filter(product => product.imageKind);
  assert.ok(photos.length >= 50);
  for (const product of photos) {
    assert.match(product.imageUrl, /^\/catalog-images\/[a-z0-9-]+\.svg$/);
    assert.match(product.imageSource, /^https:\/\//);
    const image = fs.readFileSync(path.join(__dirname, "..", product.imageUrl));
    const encoded = image.toString("utf8").match(/data:image\/jpeg;base64,([A-Za-z0-9+/=]+)/);
    assert.ok(encoded, product.id);
    const jpeg = Buffer.from(encoded[1], "base64");
    assert.equal(jpeg[0], 0xff, product.id);
    assert.equal(jpeg[1], 0xd8, product.id);
  }
});

test("featured women’s garments and makeup have matching product photos", () => {
  for (const id of ["roadster-white-cotton-tee", "vishudh-floral-midi", "anouk-floral-straight-kurta", "dmp-anarkali-kurti", "maybelline-creamy-matte", "maybelline-fitme-foundation", "maybelline-fitme-concealer", "minimalist-vitamin-c-serum"]) {
    assert.equal(products.find(product => product.id === id)?.imageKind, "product", id);
  }
});
