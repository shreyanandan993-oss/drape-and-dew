const test = require("node:test");
const assert = require("node:assert/strict");
const products = require("../data/products.js");

test("sample mascara shades have distinct attributed photo references", () => {
  for (const id of ["mascara-brown", "mascara-dark-brown", "mascara-grey"]) {
    const product = products.find(item => item.id === id);
    assert.equal(product.imageKind, "shade");
    assert.equal(product.imageUrl, `/catalog-images/${id}.svg`);
    assert.match(product.imageSource, /^https:\/\//);
    assert.ok(product.imageReferenceName);
  }
});
