# Drape & Dew — fashion & beauty storefront

An original shopping storefront concept with beauty, skincare, fragrance, fashion and accessories.

## Run locally

Requires Node.js 20 or newer. The project has no package dependencies.

```sh
npm start
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173).

## Store features

- A prominent catalogue search synced with the header search, category filters, product details, saved items, bag and responsive 3D-style product art.
- Editorial product photography across makeup, skincare, fragrance, fashion and accessories. Product-card photos are illustrative; retailer links remain the source for the exact listed product.
- A larger sample catalog with Maybelline and Lakmé lip colors, base makeup, fragrance, kurta sets, dresses and bags.
- Expanded skincare: multiple cleansers, under-eye creams, de-tan cream, niacinamide and vitamin C serums, toner, moisturizers and night creams. Shop-by-type chips filter each skincare range.
- Expanded Myntra-inspired dress and tops edits, including maxi, midi, ethnic, halter and bodycon dresses, plus halter, fitted, embroidered, tank, crop and jersey tops. Product photos rotate through varied editorial images rather than repeating the earlier dress and mascara thumbnails.
- New sample range: brown, dark-brown and grey mascara; women’s T-shirts and varied top silhouettes; backpacks, totes and shoulder bags; short kurtas and Anarkali kurtas. New entries use “Brand to be specified” and clearly marked sample prices until the brands are chosen.
- Retail price snapshots linked to Nykaa or Myntra. The latest additions were checked between 13 and 15 Dec 2026; retailer prices, offers, sizes and stock can change. The links open each retailer for current details. This demo is not connected to their inventory, checkout or affiliate program.
- The bag shows each item's unit and line total, a ₹49 demo delivery fee (waived at ₹1,499), and an estimated GST split included in the listed item prices. The demo uses 18% for beauty and other listed goods and 5% for readymade apparel up to ₹2,500 per piece; it does not add GST a second time. Rates follow the [CBIC goods rate table](https://cbic-gst.gov.in/hindi/gst-goods-services-rates.html), the [Ministry of Textiles summary](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/sep/doc2025917639401.pdf) and 56th GST Council rate changes effective 22 Sep 2025. Exact HSN classification and invoice tax belong to the seller.
- Face-tracked lipstick, foundation and concealer previews. Camera access begins only after a shopper taps **Start camera**; it stops when the preview closes, the shopper stops it, or the page is left. The browser loads MediaPipe and its face-landmark model on first use. Try-on is a shade preview, not a live stock match.
- An interactive style guide with short-lived chat context, arbitrary shopper questions, catalog-grounded product picks, and skin type/concern follow-ups. It uses skincare suitability tags and the shopper’s stated budget; it does not diagnose skin. Without an AI key, a local preference guide still works. With `OPENAI_API_KEY`, the server uses the OpenAI Responses API and local catalog. Chat context stays in the current browser tab and the prompt/history are sent to OpenAI for replies.
- Order status questions open a private order lookup form. Order number and checkout email go to the configured tracking service, never to the AI. Return, refund, cancellation, payment and item-issue questions route to the Help Centre instead of receiving guessed policy or account information.
- A help desk with FAQs, a support form and order lookup. Real support submission and order tracking require the store’s support and order-service connectors. The demo never fabricates tracking results; it says when those services are not connected.
- Private integration keys are read by `server.js`; they are never sent to browser JavaScript.

### Product imagery

The image URLs are listed in `data/products.js`. Product card photos are editorial references except where a branded product image is explicitly sourced; use each Nykaa or Myntra link for the exact product image, listing and current availability. The revised mascara images show Maybelline Colossal and Sky High packaging. Fashion images illustrate different silhouettes, colors and styling; they are not a promise that a marketplace listing will match the photo. The project combines licensed-source editorial images and publicly served product photos, such as [Unsplash fashion photos](https://unsplash.com/s/photos/women-dresses) and [Nykaa skincare product images](https://www.nykaa.com/skin/cleansers/cleanser/c/8380).

## Configuration

Copy `.env.example` to `.env` and configure only the services you have access to. Start with:

```sh
node --env-file=.env server.js
```

### Retail catalog

`CATALOG_API_URL` may return a JSON array or an object with a `products` array. Add `CATALOG_API_KEY` if the provider requires a Bearer token. Local sample products live in `data/products.js` and are shared by the browser and server.

### AI style guide

Set `OPENAI_API_KEY` and, if needed, `OPENAI_MODEL`. The server sends the preference prompt and a compact product catalog to the OpenAI Responses API. The frontend never receives the key. Without a key, the local preference guide still works.

### Deploy on Render

`render.yaml` defines the Node web service, `/healthz` health check, automatic deploys and a private OpenAI key prompt. Create the service from a Git repository in Render, then enter the OpenAI key in Render’s secure setup flow. The source repository must be pushed to a Git provider first; the current checkout has no remote attached. Render does not include an order database, help-desk inbox or tracking adapter. Add `ORDER_TRACKING_API_URL`, `ORDER_TRACKING_API_KEY`, `SUPPORT_API_URL` and `SUPPORT_API_KEY` to the Render service only after you have the real service endpoints and keys; without them, the app reports that live tracking or support submission is unavailable.

The server listens on Render’s assigned `PORT` and binds to `0.0.0.0`. See Render’s [Blueprint reference](https://render.com/docs/blueprint-spec) and [Node/Express deploy guide](https://render.com/docs/deploy-node-express-app) for the dashboard flow.

### Help desk and order tracking

- `SUPPORT_API_URL` accepts a JSON `POST` with `email`, `topic` and `message`; `SUPPORT_API_KEY` is optional.
- `ORDER_TRACKING_API_URL` accepts a `GET` with `orderId` and `email` query parameters; `ORDER_TRACKING_API_KEY` is optional. The response can include `status`, `carrier`, `trackingNumber`, `estimatedDelivery`, and `events` with `label`, `timestamp` and `complete` fields.

All integration URLs must use HTTPS. Support messages and order lookup details are sent only to the corresponding service when configured. No payment processor, live retailer checkout, order database or support inbox is bundled with this demo.
