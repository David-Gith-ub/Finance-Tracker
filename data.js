// PulseATH Market Data Store + Live Fetcher (Cloudflare Pages Function + Crypto API + Offline Sim Fallback)
const STORAGE_ASSETS_KEY = 'pulseath_custom_assets_v1';

const DEFAULT_ASSETS = [
  {
    symbol: 'NVDA', yahooSymbol: 'NVDA', name: 'NVIDIA Corp.', type: 'Stock',
    price: 134.20, change: 2.45, ath: 152.89, timeAth: '41d', rvol: 1.84,
    inceptionYear: 1999, maxYears: 26, compactKey: ['EPS', 'ATH ✓'],
    specificTitle: 'Fundamental ATHs',
    fundamentals: { eps: 2.94, epsAth: true, pe: 45.6, peAth: 98.4, pePct: 62, revenueB: 113.3 },
    specific: [
      ['EPS (TTM)', '$2.94 (AT ATH ✓)', 'up'],
      ['Trailing P/E', '45.6x (ATH 98.4x)', ''],
      ['Revenue (TTM)', '$113.3B (AT ATH ✓)', 'up'],
      ['5Y P/E Percentile', '62nd pct', 'warn']
    ],
    seedSeries: [54, 61, 68, 65, 74, 83, 91, 98, 108, 118, 129, 141, 152.89, 146, 138, 142, 135, 137, 134.2]
  },
  {
    symbol: 'AAPL', yahooSymbol: 'AAPL', name: 'Apple Inc.', type: 'Stock',
    price: 248.10, change: 1.12, ath: 260.10, timeAth: '19d', rvol: 1.18,
    inceptionYear: 1980, maxYears: 45, compactKey: ['EPS', 'ATH ✓'],
    specificTitle: 'Fundamental ATHs',
    fundamentals: { eps: 6.72, epsAth: true, pe: 36.9, peAth: 41.2, pePct: 89, revenueB: 391.0 },
    specific: [
      ['EPS (TTM)', '$6.72 (AT ATH ✓)', 'up'],
      ['Trailing P/E', '36.9x (ATH 41.2x)', ''],
      ['Revenue (TTM)', '$391.0B (-1.1%)', ''],
      ['5Y P/E Percentile', '89th pct', 'warn']
    ],
    seedSeries: [162, 171, 178, 185, 181, 194, 206, 214, 226, 234, 249, 260.10, 254, 246, 251, 244, 247, 249, 248.1]
  },
  {
    symbol: 'MSFT', yahooSymbol: 'MSFT', name: 'Microsoft Corp.', type: 'Stock',
    price: 438.50, change: 0.78, ath: 468.35, timeAth: '84d', rvol: 0.96,
    inceptionYear: 1986, maxYears: 40, compactKey: ['Rev', 'ATH ✓'],
    specificTitle: 'Fundamental ATHs',
    fundamentals: { eps: 12.11, epsAth: true, pe: 36.2, peAth: 42.5, pePct: 74, revenueB: 254.2 },
    specific: [
      ['EPS (TTM)', '$12.11 (AT ATH ✓)', 'up'],
      ['Trailing P/E', '36.2x (ATH 42.5x)', ''],
      ['Revenue (TTM)', '$254.2B (AT ATH ✓)', 'up'],
      ['5Y P/E Percentile', '74th pct', 'warn']
    ],
    seedSeries: [312, 326, 338, 352, 368, 381, 402, 419, 434, 452, 468.35, 455, 442, 449, 435, 429, 434, 436, 438.5]
  },
  {
    symbol: 'SPY', yahooSymbol: 'SPY', name: 'SPDR S&P 500 ETF', type: 'ETF',
    price: 604.10, change: 0.62, ath: 609.07, timeAth: '6d', rvol: 1.05,
    inceptionYear: 1993, maxYears: 33, compactKey: ['AUM', 'ATH ✓'],
    specificTitle: 'ETF & Valuation Stats',
    fundamentals: { eps: 24.8, epsAth: true, pe: 24.4, peAth: 29.1, pePct: 88, revenueB: 632.4 },
    specific: [
      ['Expense Ratio', '0.09%', ''],
      ['AUM', '$632.4B (AT ATH ✓)', 'up'],
      ['Dividend Yield', '1.21%', ''],
      ['Forward P/E', '22.4x (88th pct)', 'warn']
    ],
    seedSeries: [410, 425, 442, 438, 460, 488, 512, 540, 558, 575, 594, 609.07, 601, 595, 598, 602, 599, 603, 604.1]
  },
  {
    symbol: 'QQQ', yahooSymbol: 'QQQ', name: 'Invesco QQQ Trust', type: 'ETF',
    price: 521.40, change: 1.05, ath: 539.15, timeAth: '14d', rvol: 1.24,
    inceptionYear: 1999, maxYears: 27, compactKey: ['AUM', 'ATH ✓'],
    specificTitle: 'ETF & Valuation Stats',
    fundamentals: { eps: 16.2, epsAth: true, pe: 32.1, peAth: 39.4, pePct: 81, revenueB: 318.0 },
    specific: [
      ['Expense Ratio', '0.20%', ''],
      ['AUM', '$318.0B (AT ATH ✓)', 'up'],
      ['Dividend Yield', '0.58%', ''],
      ['Forward P/E', '27.8x (81st pct)', 'warn']
    ],
    seedSeries: [345, 362, 378, 392, 412, 436, 455, 474, 492, 512, 528, 539.15, 531, 518, 524, 515, 519, 520, 521.4]
  },
  {
    symbol: 'XAU', yahooSymbol: 'GC=F', name: 'Gold Spot (USD/oz)', type: 'Commodity',
    price: 2684.50, change: -0.38, ath: 2790.10, timeAth: '34d', rvol: 1.22,
    inceptionYear: 1975, maxYears: 51, compactKey: ['Spread', '+1.0%'],
    specificTitle: 'Commodity Futures & Spread',
    fundamentals: { eps: 0, epsAth: false, pe: 0, peAth: 0, pePct: 50, revenueB: 0 },
    specific: [
      ['3M Futures', '$2,712.00', ''],
      ['Contango Spread', '+1.02%', 'accent'],
      ['52W Range', '$1,984 - $2,790', ''],
      ['30d Volatility', '15.4% Ann.', '']
    ],
    seedSeries: [1850, 1920, 1980, 2040, 2110, 2190, 2320, 2410, 2530, 2640, 2720, 2790.1, 2730, 2650, 2695, 2620, 2665, 2678, 2684.5]
  },
  {
    symbol: 'WTI', yahooSymbol: 'CL=F', name: 'Crude Oil WTI', type: 'Commodity',
    price: 70.45, change: -0.94, ath: 147.27, timeAth: '18y', rvol: 1.35,
    inceptionYear: 1983, maxYears: 43, compactKey: ['Spread', '-0.4%'],
    specificTitle: 'Commodity Futures & Spread',
    fundamentals: { eps: 0, epsAth: false, pe: 0, peAth: 0, pePct: 35, revenueB: 0 },
    specific: [
      ['Front Month', '$70.45', ''],
      ['Backwardation', '-0.42%', 'up'],
      ['52W Range', '$65.27 - $87.67', ''],
      ['30d Volatility', '31.2% Ann.', 'warn']
    ],
    seedSeries: [82, 86, 91, 95, 112, 124, 147.27, 118, 94, 88, 84, 79, 82, 76, 73, 69, 71, 70.9, 70.45]
  },
  {
    symbol: 'BTC', yahooSymbol: 'BTC-USD', binanceSymbol: 'BTCUSDT', name: 'Bitcoin (USD)', type: 'Crypto',
    price: 101420, change: 3.18, ath: 108200, timeAth: '12d', rvol: 2.15,
    inceptionYear: 2010, maxYears: 16, compactKey: ['Fund', '+0.01%'],
    specificTitle: 'Crypto On-Chain & Perps',
    fundamentals: { eps: 0, epsAth: false, pe: 0, peAth: 0, pePct: 78, revenueB: 0 },
    specific: [
      ['Circulating Supply', '19.8M / 21M (94.3%)', ''],
      ['8h Funding Rate', '+0.014%', 'up'],
      ['BTC Dominance', '57.8%', 'accent'],
      ['24h Volume', '$54.2B', '']
    ],
    seedSeries: [29000, 34000, 38000, 44000, 52000, 59000, 64000, 72000, 82000, 91000, 99000, 108200, 103000, 97500, 99800, 96200, 99100, 100400, 101420]
  },
  {
    symbol: 'ETH', yahooSymbol: 'ETH-USD', binanceSymbol: 'ETHUSDT', name: 'Ethereum (USD)', type: 'Crypto',
    price: 3480, change: 1.92, ath: 4878, timeAth: '4y', rvol: 1.62,
    inceptionYear: 2015, maxYears: 11, compactKey: ['Fund', '+0.01%'],
    specificTitle: 'Crypto On-Chain & Perps',
    fundamentals: { eps: 0, epsAth: false, pe: 0, peAth: 0, pePct: 60, revenueB: 0 },
    specific: [
      ['Staked ETH', '34.2M ETH (28.4%)', 'up'],
      ['8h Funding Rate', '+0.011%', 'up'],
      ['ETH/BTC Ratio', '0.0343', ''],
      ['24h Volume', '$22.8B', '']
    ],
    seedSeries: [1650, 1890, 2240, 2680, 3120, 3840, 4420, 4878, 4120, 3650, 3380, 3710, 3920, 3540, 3290, 3410, 3360, 3450, 3480]
  }
];

window.PulseData = {
  assets: [],
  liveMode: 'SIM',

  init() {
    let saved = [];
    try {
      saved = JSON.parse(localStorage.getItem(STORAGE_ASSETS_KEY) || '[]');
    } catch (_) {}
    const merged = DEFAULT_ASSETS.map(a => ({ ...a, seedSeries: [...a.seedSeries] }));
    saved.forEach(custom => {
      if (!merged.some(m => m.symbol === custom.symbol)) merged.push(custom);
    });
    this.assets = merged;
  },

  addAsset({ symbol, name, type, price, ath }) {
    const cleanSym = symbol.trim().toUpperCase();
    if (!cleanSym || isNaN(price) || price <= 0) return null;
    const validAth = (!isNaN(ath) && ath >= price) ? ath : price;
    const base = [];
    for (let i = 0; i < 19; i++) {
      if (i === 11) base.push(validAth);
      else if (i === 18) base.push(price);
      else base.push(Number((price * (0.68 + (i / 18) * 0.35 + Math.sin(i) * 0.04)).toFixed(2)));
    }
    const asset = {
      symbol: cleanSym,
      yahooSymbol: type === 'Crypto' ? `${cleanSym}-USD` : cleanSym,
      binanceSymbol: type === 'Crypto' ? `${cleanSym}USDT` : null,
      name: name.trim() || cleanSym,
      type,
      price,
      change: 0.45,
      ath: validAth,
      timeAth: validAth === price ? '0d' : '30d',
      rvol: 1.12,
      inceptionYear: 2015,
      maxYears: 11,
      compactKey: ['ATH', validAth === price ? 'NEW ✓' : 'TRACK'],
      specificTitle: `${type} Metrics`,
      fundamentals: { eps: 0, epsAth: false, pe: 0, peAth: 0, pePct: 50, revenueB: 0 },
      specific: [
        ['Asset Class', type, ''],
        ['Status', 'Custom Watchlist', 'accent']
      ],
      seedSeries: base
    };
    this.assets.unshift(asset);
    const customOnly = this.assets.filter(a => !DEFAULT_ASSETS.some(d => d.symbol === a.symbol));
    try { localStorage.setItem(STORAGE_ASSETS_KEY, JSON.stringify(customOnly)); } catch (_) {}
    return asset;
  },

  // Generate OHLC candles scaled to the user's custom timeline (1M up to asset inception)
  getCandlesForYears(asset, years) {
    const factor = Math.min(1, Math.max(0.12, years / asset.maxYears));
    const base = asset.seedSeries;
    const closes = base.map((v, idx) => {
      if (idx === base.length - 1) return asset.price;
      if (v === asset.ath) return asset.ath;
      const progress = idx / (base.length - 1);
      const scale = 1 - factor * 0.52 * (1 - progress);
      return Number((v * scale).toFixed(asset.price > 1000 ? 0 : 2));
    });

    const nowYear = new Date().getFullYear();
    const startYear = nowYear - years;

    return closes.map((close, i) => {
      const open = i > 0 ? closes[i - 1] : Number((close * 0.975).toFixed(2));
      const bodyHigh = Math.max(open, close);
      const bodyLow = Math.min(open, close);
      const wickPct = 0.015 + ((i * 7) % 5) * 0.004;
      const high = close === asset.ath ? asset.ath : Number((bodyHigh * (1 + wickPct)).toFixed(2));
      const low = Number((bodyLow * (1 - wickPct)).toFixed(2));
      const yr = startYear + (i / (closes.length - 1)) * years;
      const label = years < 1 ? `P${i + 1}` : `${Math.floor(yr)}`;
      return { open, high, low, close, label };
    });
  },

  // Attempt live market data refresh (Cloudflare Pages Function /api/quote + Binance public API)
  async fetchLivePrices() {
    let anyLive = false;

    // 1. Try Cloudflare Pages Function for all assets when hosted on HTTP(S)
    if (location.protocol.startsWith('http')) {
      try {
        const syms = this.assets.map(a => a.yahooSymbol).join(',');
        const res = await fetch(`/api/quote?symbols=${encodeURIComponent(syms)}`);
        if (res.ok) {
          const data = await res.json();
          if (data && Array.isArray(data.quotes)) {
            data.quotes.forEach(q => {
              const target = this.assets.find(a => a.yahooSymbol === q.symbol);
              if (target && q.price) {
                target.price = Number(q.price);
                if (typeof q.changePct === 'number') target.change = Number(q.changePct.toFixed(2));
                if (target.price > target.ath) {
                  target.ath = target.price;
                  target.timeAth = '0d';
                }
                anyLive = true;
              }
            });
          }
        }
      } catch (_) {}
    }

    // 2. Direct public Binance ticker for Crypto (works even from localhost/static)
    try {
      const cryptoAssets = this.assets.filter(a => a.binanceSymbol);
      for (const a of cryptoAssets) {
        const r = await fetch(`https://api.binance.com/api/v3/ticker/24hr?symbol=${a.binanceSymbol}`);
        if (r.ok) {
          const j = await r.json();
          if (j && j.lastPrice) {
            a.price = Number(parseFloat(j.lastPrice).toFixed(2));
            a.change = Number(parseFloat(j.priceChangePercent).toFixed(2));
            if (a.price > a.ath) {
              a.ath = a.price;
              a.timeAth = '0d';
            }
            anyLive = true;
          }
        }
      }
    } catch (_) {}

    this.liveMode = anyLive ? 'LIVE API' : 'LIVE SIM';
    return anyLive;
  },

  // Gentle simulated tick for offline / non-market hours responsiveness
  simulateTick() {
    this.assets.forEach(a => {
      const delta = (Math.random() - 0.485) * 0.0025;
      const next = a.price * (1 + delta);
      a.price = Number(next.toFixed(a.price > 1000 ? 0 : 2));
      a.change = Number((a.change + delta * 100).toFixed(2));
      if (a.price > a.ath) {
        a.ath = a.price;
        a.timeAth = '0d';
      }
    });
  }
};
