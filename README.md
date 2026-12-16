# Drape & Dew

A fashion and beauty storefront demo for exploring makeup, skincare, fragrance, clothing and accessories. It pairs an editorial shopping experience with interactive 3D-style visuals, camera-based shade previews and a personal shopping guide.

**Live storefronts:** [Render](https://drape-dew-store.onrender.com) · [Vercel](https://drape-and-dew.vercel.app)
**License:** [MIT](LICENSE)

## Features

- Browse and search a curated catalog across beauty, skincare, fashion, fragrance and accessories.
- Explore interactive, pointer-movable 3D-style product visuals and product details.
- Preview lipstick, foundation and concealer shades with the camera after choosing to start the preview.
- Save products and use a shopping bag with item totals, delivery and estimated GST breakdowns.
- Ask the style guide for product suggestions based on preferences and a stated budget.
- Find help and order tracking flows that can connect to a real support desk and order service.
- Use sample catalog entries with retailer links for current price and availability checks.

This is a storefront prototype. It does not process payments or connect to retailer checkout. Catalog prices are snapshots; items marked “sample price” are illustrative. Live AI, support and order tracking require the corresponding service credentials and endpoints.

## Run locally

Requires Node.js 20 or newer. The app has no npm package dependencies.

```sh
npm start
```

Then open [http://localhost:4173](http://localhost:4173).

## Configuration

Copy `.env.example` to `.env` and add only the credentials for services you have configured. Keep secrets in the server environment; never put them in browser code or commit them.

- `OPENAI_API_KEY` enables AI-backed shopping guidance. Without it, the local preference guide is available.
- `CATALOG_API_URL` and `CATALOG_API_KEY` optionally connect a product catalog.
- `ORDER_TRACKING_API_URL` and `ORDER_TRACKING_API_KEY` optionally connect order lookup.
- `SUPPORT_API_URL` and `SUPPORT_API_KEY` optionally connect customer support.

The expected request and response shapes are documented in [server.js](server.js) and `.env.example`. Camera access is requested only when a shopper starts a shade preview. Chat prompts are sent to OpenAI when the AI integration is configured; order lookup details are sent only to the configured tracking service.

## Deploy on Render

The repo includes a Render Blueprint at [render.yaml](render.yaml). It describes the Node web service, `npm start` command, `/healthz` health check and optional OpenAI secret.

The Drape & Dew service is available at [drape-dew-store.onrender.com](https://drape-dew-store.onrender.com). The Render service is linked to this GitHub project; pushes to its configured branch can publish updates automatically. Add private integration values in the Render Dashboard under the service’s environment settings.

## License

The original project code and documentation are released under the MIT License. Third-party product photos, fonts and other assets remain subject to their own licenses and provider terms.
