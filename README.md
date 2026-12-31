# Drape & Dew

<div align="center">
  <img src="docs/visuals/drape-dew-logo.svg" alt="Drape & Dew logo with a flowing hanger and dew drop" width="360" />
</div>

**A considered edit for beauty, skincare and everyday style.**

[Open the live Render demo](https://drape-dew-store.onrender.com) · [Open the Vercel preview](https://drape-and-dew.vercel.app) · [MIT License](LICENSE)

![Drape & Dew concept visual: scattered beauty and fashion shopping needs connected to discovery, shade preview, personal guidance and support](docs/visuals/shopping-journey.svg)

*This original visual explains the design opportunity explored by the prototype. It is not an app screenshot, product research, or a claim that every shopper has the same needs.*

## Dewdrop Dash — in motion

![Animated preview of Dewdrop Dash: a dewdrop snake moving around a star charm](docs/visuals/dewdrop-dash-loop.svg)

*This looping preview shows the game running. The controls and live score are in the storefront version.*

## The problem this prototype explores

People shopping for beauty and everyday fashion may have to move between separate product pages to explore skincare, makeup, clothing and accessories. It can be difficult to find relevant options, compare sample shades, and narrow a large catalogue around personal preferences. Those extra steps can make a simple shopping choice feel uncertain.

**Design question:** How might one thoughtful shopping experience help someone discover relevant products, preview example shades and find a personal edit across beauty and fashion?

This is a design hypothesis for a prototype, not a validated research finding. Drape & Dew explores the question through a searchable catalogue, camera-based shade previews and a preference-led guide.

## What the prototype demonstrates

- **Discover:** Search products and browse by category, mood and product type across makeup, skincare, fashion, fragrance and accessories.
- **Preview:** Compare sample lipstick, foundation and concealer shades in a camera preview. The preview starts only after the visitor chooses to enable the camera; lighting and screens affect how shades appear.
- **Personalise:** Ask the shopping guide for product ideas based on preferences and budget. Without an AI key, the local preference guide remains available.
- **Keep context:** Save products, review bag totals with estimated GST, and explore help and order-tracking flows.

This is a storefront prototype. It does not process payments or connect to retailer checkout. The catalogue includes demo items; retailer links are the place to confirm a product’s current price and availability. Live AI, customer-care and order lookup require their respective service credentials and endpoints.

## Live deployment

The primary public demo is hosted on Render: [drape-dew-store.onrender.com](https://drape-dew-store.onrender.com). The Render web service is linked to this GitHub repository’s `main` branch and is configured to auto-deploy new commits. Its Node service starts with `npm start`; `render.yaml` contains the service setup and `/healthz` health-check path.

A static preview is also available on Vercel: [drape-and-dew.vercel.app](https://drape-and-dew.vercel.app).

## GitHub Releases and Packages

A **Release** is a named, versioned snapshot of a project, usually with notes about what changed and sometimes downloadable source or build files. Drape & Dew has no numbered release yet. That is fine for a prototype that is updated continuously from `main`; a release is useful when there is a stable milestone to share.

A **Package** is a built or reusable software artifact published to a registry, such as an npm library or a container image. This storefront is run directly as a Render web service, so it does not need a published package. The empty Releases and Packages areas in GitHub are expected and do not indicate a deployment problem.

## Play Dewdrop Dash

Open the Render demo and scroll to **Dewdrop Dash** for a free Snake-style mini game. Guide the dewdrop trail to collect star charms, avoid the walls and your own trail, and try to beat the best score saved in that browser. Play with the arrow keys or WASD, use the on-screen arrows on touch devices, or swipe across the board. No sign-in or download is needed.

The browser game is written in JavaScript. An optional desktop version is also written in Python with Tkinter, included as `games/dewdrop_dash.py`. GitHub detects the repository’s language panel from source files automatically; it is not a manual setting.

## Run locally

The storefront requires Node.js 20 or newer and has no npm package dependencies.

```sh
npm start
```

Open [http://localhost:4173](http://localhost:4173). The Python desktop game is optional; run it with Python 3 and Tkinter:

```sh
python3 games/dewdrop_dash.py
```

## Optional service connections

Copy `.env.example` to `.env` and add credentials only for services you have configured. Keep secrets in the server environment; never put them in browser code or commit them.

- `OPENAI_API_KEY` enables AI-backed shopping guidance.
- `CATALOG_API_URL` and `CATALOG_API_KEY` optionally connect an external product catalogue.
- `ORDER_TRACKING_API_URL` and `ORDER_TRACKING_API_KEY` optionally connect order lookup.
- `SUPPORT_API_URL` and `SUPPORT_API_KEY` optionally connect a customer-care service.

Without these connections, the app labels the relevant actions as demo or unavailable instead of claiming a live service is connected. Camera permission is requested only when a visitor starts the shade preview.

## License and imagery

The original project code and documentation are released under the [MIT License](LICENSE). Product photos, fonts and other third-party assets remain subject to their own licenses and provider terms.
