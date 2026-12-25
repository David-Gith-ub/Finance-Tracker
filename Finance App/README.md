# PulseATH — Live Market & ATH Terminal

A zero-build multi-asset market tracker for **Stocks, ETFs, Commodities, and Crypto** designed for instant local use and one-step deployment to **Cloudflare Pages**.

## Project Files
- `index.html` — 3-panel responsive app shell (Watchlist, Main Chart, Stats & Categorized Alerts).
- `styles.css` — Dark/Light themes + container-query narrow-screen squeezing (Panels 1 & 3 squeeze into slim side rails while Panel 2 stays centered).
- `data.js` — Multi-asset store, `localStorage` persistence, and live price fetcher (`/api/quote` + Binance public ticker + offline simulator fallback).
- `chart.js` — Interactive SVG chart with Candlesticks, Heikin-Ashi, Line, Area, peak-anchored red **ATH Drawdown** line, SMA 50/200, Log scale, `+Cmp` overlay, integrated bottom **RSI(14)** with its own Y-axis, and hover crosshair tooltip.
- `alerts.js` — Categorized Alert Builder (`SMA/EMA`, `ATH`, `EPS/P/E`, `RSI`, `Volume`) with live preview, `localStorage` persistence, and toast notifications.
- `app.js` — Main UI controller.
- `functions/api/quote.js` — **Cloudflare Pages Function** that proxies live quotes for Stocks, ETFs, Commodities, and Crypto with CORS headers.

## Run Locally
Double-click `index.html` to open it directly in your browser—no build step or web domain required.

## Deploy to Cloudflare Pages
1. In your **Cloudflare Dashboard**, go to **Workers & Pages → Create → Pages**.
2. Choose **Direct Upload** (drag and drop the entire `Finance App` folder) or connect a Git repository containing this folder.
3. Leave the **Build command** empty and set **Build output directory** to `/`.
4. Cloudflare will automatically deploy the static app **and** activate `functions/api/quote.js` at `/api/quote` for live market quotes on your free `*.pages.dev` URL.
