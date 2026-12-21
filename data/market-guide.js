// Shared by the storefront and the local shopping guide.
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) module.exports = factory();
  else root.DrapeMarketGuide = factory();
})(typeof window !== "undefined" ? window : globalThis, function () {
  function matchMarketProducts(text, products, history = []) {
    const query = String(text || "").toLowerCase();
    const types = [
      ["concealer", /\bconceal(?:er|or)s?\b/g], ["foundation", /\bfoundations?\b/g],
      ["lipstick", /\b(lipsticks?|lip colou?r|lip gloss|lip tint)\b/g],
      ["tshirt", /\b(t[ -]?shirts?|tees?)\b/g], ["dress", /\b(dresses|dress|gowns?)\b/g],
      ["kurta-set", /\bkurta\s+sets?\b/g], ["kurta", /\b(kurtas?|kurtas?\s+suits?)\b/g],
      ["kurti", /\b(kurtis?|kurti)\b/g], ["jeans", /\bjeans\b/g], ["skirt", /\bskirts?\b/g],
      ["saree", /\b(sarees?|saris?)\b/g], ["co-ord", /\b(co[ -]?ords?|coord sets?)\b/g]
    ];
    let kind = "", lastPosition = -1;
    for (const [type, pattern] of types) {
      for (const match of query.matchAll(pattern)) {
        if (match.index > lastPosition) { kind = type; lastPosition = match.index; }
      }
    }
    if (!kind) {
      if (/\b(fair|light|medium|tan|deep|warm|cool|neutral|nude|rose|pink|mauve|brown|red|wine|berry)\b/.test(query)) {
        const previous = [...history].reverse().find(item => item.role === "user" && item.content.toLowerCase() !== query && types.some(([, pattern]) => new RegExp(pattern.source).test(item.content.toLowerCase())));
        if (previous) return matchMarketProducts(`${previous.content} ${text}`, products);
      }
      return null;
    }
    const budgetMatch = query.match(/(?:under|below|less than|within|budget(?: of)?|₹|rs\.?\s*)\s*₹?\s*([\d,]+)/);
    const budget = budgetMatch ? Number(budgetMatch[1].replaceAll(",", "")) : Infinity;
    const complexion = query.match(/\b(fair|light|medium|tan|deep)\b/)?.[1] || "";
    const undertone = query.match(/\b(warm|cool|neutral)\b/)?.[1] || "";
    const lipFamily = query.match(/\b(nude|rose|pink|mauve|brown|red|wine|berry)\b/)?.[1] || "";
    const colour = query.match(/\b(white|pink|green|blue|black|red|purple|yellow)\b/)?.[1] || "";
    const size = query.match(/\bsize\s+(\d{2})\b/)?.[1] || query.match(/\b(xxl|3xl|4xl|xl|xs|small|medium|large|s|m|l)\b/)?.[1] || "";
    const normalizedSize = ({ small: "S", medium: "M", large: "L" })[size] || size.toUpperCase();
    const skinProduct = kind === "foundation" || kind === "concealer";
    const fashion = ["tshirt", "dress", "kurta-set", "kurta", "kurti", "jeans", "skirt", "saree", "co-ord"].includes(kind);
    const family = kind === "lipstick" ? ({ pink: "rose", berry: "wine" })[lipFamily] || lipFamily : "";
    const picks = products.filter(product => (product.styleType || product.visual) === kind && Number(product.price) <= budget)
      .filter(product => fashion || product.shades?.length)
      .filter(product => !fashion || !normalizedSize || !product.sizes?.length || product.sizes.includes(normalizedSize))
      .filter(product => !fashion || !colour || String(product.colour || "").toLowerCase().includes(colour))
      .filter(product => !family || product.shades?.some(option => option.family === family || option.name.toLowerCase().includes(query)))
      .map(product => {
        const shades = product.shades || [];
        const shade = shades.map(option => ({ option, score:
          (query.includes(option.name.toLowerCase()) ? 10 : 0) +
          (skinProduct && complexion && option.family === complexion ? 4 : 0) +
          (skinProduct && undertone && option.undertone === undertone ? 2 : 0) +
          (family && option.family === family ? 4 : 0)
        })).sort((a, b) => b.score - a.score)[0];
        return { product, shade: shade?.score ? shade.option : null, score: shade?.score || 0 };
      }).sort((a, b) => b.score - a.score || a.product.price - b.product.price).slice(0, 3);
    let answer;
    if (!picks.length) answer = "I couldn’t find a matching listing within those preferences. Try a different colour, size or budget.";
    else {
      const first = picks[0];
      const shadeNote = first.shade ? ` A starting swatch is ${first.shade.name} in ${first.product.name}.` : "";
      const ask = skinProduct && !complexion && !first.shade ? " Share your preferred depth (fair, light, medium, tan or deep) and undertone (warm, cool or neutral) to narrow the swatches." : "";
      answer = `Here are matching India-market catalog picks.${shadeNote}${ask} Swatches and prices are illustrative. Check the retailer for current shades, sizes and offers.`;
    }
    const shadeIndices = Object.fromEntries(picks.filter(pick => pick.shade).map(pick => [pick.product.id, pick.product.shades.indexOf(pick.shade)]));
    return { answer, productIds: picks.map(pick => pick.product.id), shadeIndices };
  }
  return { matchMarketProducts };
});
