// PulseATH Real Market Data Engine (Cloudflare /api/history + /api/quote + Binance Klines + Offline Fallback)
const STORAGE_ASSETS_KEY = 'pulseath_custom_assets_v1';

const DEFAULT_ASSETS = [
  {
    symbol: 'NVDA', yahooSymbol: 'NVDA', name: 'NVIDIA Corp.', type: 'Stock',
    price: 134.20, change: 0, ath: 152.89, athTimestamp: null, timeAth: '—', rvol: 1.0,
    inceptionYear: 1999, maxYears: 27, compactKey: ['EPS', 'Track'],
    specificTitle: 'Fundamental & Range Stats',
    specific: [
      ['EPS (TTM)', '$2.94 (Ref)', 'up'],
      ['Trailing P/E', '45.6x (Ref)', ''],
      ['52W High / Low', 'Loading...', ''],
      ['Data Source', 'Yahoo Finance', 'accent']
    ]
  },
  {
    symbol: 'AAPL', yahooSymbol: 'AAPL', name: 'Apple Inc.', type: 'Stock',
    price: 248.10, change: 0, ath: 260.10, athTimestamp: null, timeAth: '—', rvol: 1.0,
    inceptionYear: 1980, maxYears: 46, compactKey: ['EPS', 'Track'],
    specificTitle: 'Fundamental & Range Stats',
    specific: [
      ['EPS (TTM)', '$6.72 (Ref)', 'up'],
      ['Trailing P/E', '36.9x (Ref)', ''],
      ['52W High / Low', 'Loading...', ''],
      ['Data Source', 'Yahoo Finance', 'accent']
    ]
  },
  {
    symbol: 'MSFT', yahooSymbol: 'MSFT', name: 'Microsoft Corp.', type: 'Stock',
    price: 438.50, change: 0, ath: 468.35, athTimestamp: null, timeAth: '—', rvol: 1.0,
    inceptionYear: 1986, maxYears: 40, compactKey: ['EPS', 'Track'],
    specificTitle: 'Fundamental & Range Stats',
    specific: [
      ['EPS (TTM)', '$12.11 (Ref)', 'up'],
      ['Trailing P/E', '36.2x (Ref)', ''],
      ['52W High / Low', 'Loading...', ''],
      ['Data Source', 'Yahoo Finance', 'accent']
    ]
  },
  {
    symbol: 'SPY', yahooSymbol: 'SPY', name: 'SPDR S&P 500 ETF', type: 'ETF',
    price: 604.10, change: 0, ath: 609.07, athTimestamp: null, timeAth: '—', rvol: 1.0,
    inceptionYear: 1993, maxYears: 33, compactKey: ['ETF', 'S&P500'],
    specificTitle: 'ETF & Range Stats',
    specific: [
      ['Expense Ratio', '0.09%', ''],
      ['52W High / Low', 'Loading...', ''],
      ['Dividend Yield', '1.21% (Ref)', ''],
      ['Data Source', 'Yahoo Finance', 'accent']
    ]
  },
  {
    symbol: 'QQQ', yahooSymbol: 'QQQ', name: 'Invesco QQQ Trust', type: 'ETF',
    price: 521.40, change: 0, ath: 539.15, athTimestamp: null, timeAth: '—', rvol: 1.0,
    inceptionYear: 1999, maxYears: 27, compactKey: ['ETF', 'NDX100'],
    specificTitle: 'ETF & Range Stats',
    specific: [
      ['Expense Ratio', '0.20%', ''],
      ['52W High / Low', 'Loading...', ''],
      ['Dividend Yield', '0.58% (Ref)', ''],
      ['Data Source', 'Yahoo Finance', 'accent']
    ]
  },
  {
    symbol: 'XAU', yahooSymbol: 'GC=F', name: 'Gold Futures (USD/oz)', type: 'Commodity',
    price: 2684.50, change: 0, ath: 2790.10, athTimestamp: null, timeAth: '—', rvol: 1.0,
    inceptionYear: 2000, maxYears: 26, compactKey: ['Cmdty', 'Gold'],
    specificTitle: 'Commodity Range Stats',
    specific: [
      ['Contract', 'COMEX Gold (GC=F)', ''],
      ['52W High / Low', 'Loading...', ''],
      ['Data Source', 'Yahoo Finance', 'accent']
    ]
  },
  {
    symbol: 'WTI', yahooSymbol: 'CL=F', name: 'Crude Oil WTI', type: 'Commodity',
    price: 70.45, change: 0, ath: 147.27, athTimestamp: null, timeAth: '—', rvol: 1.0,
    inceptionYear: 2000, maxYears: 26, compactKey: ['Cmdty', 'Oil'],
    specificTitle: 'Commodity Range Stats',
    specific: [
      ['Contract', 'NYMEX WTI (CL=F)', ''],
      ['52W High / Low', 'Loading...', ''],
      ['Data Source', 'Yahoo Finance', 'accent']
    ]
  },
  {
    symbol: 'BTC', yahooSymbol: 'BTC-USD', binanceSymbol: 'BTCUSDT', name: 'Bitcoin (USD)', type: 'Crypto',
    price: 101420, change: 0, ath: 108200, athTimestamp: null, timeAth: '—', rvol: 1.0,
    inceptionYear: 2014, maxYears: 12, compactKey: ['Crypto', 'BTC'],
    specificTitle: 'Crypto Range Stats',
    specific: [
      ['Supply Cap', '21,000,000 BTC', ''],
      ['52W High / Low', 'Loading...', ''],
      ['Data Source', 'Yahoo / Binance', 'accent']
    ]
  },
  {
    symbol: 'ETH', yahooSymbol: 'ETH-USD', binanceSymbol: 'ETHUSDT', name: 'Ethereum (USD)', type: 'Crypto',
    price: 3480, change: 0, ath: 4878, athTimestamp: null, timeAth: '—', rvol: 1.0,
    inceptionYear: 2017, maxYears: 9, compactKey: ['Crypto', 'ETH'],
    specificTitle: 'Crypto Range Stats',
    specific: [
      ['Pair', 'ETH-USD', ''],
      ['52W High / Low', 'Loading...', ''],
      ['Data Source', 'Yahoo / Binance', 'accent']
    ]
  }
];

function formatDurationSince(unixSeconds) {
  if (!unixSeconds) return '—';
  const diffDays = Math.max(0, Math.floor((Date.now() / 1000 - unixSeconds) / 86400));
  if (diffDays === 0) return 'Today';
  if (diffDays < 60) return `${diffDays}d`;
  if (diffDays < 365) return `${Math.round(diffDays / 30.4)}mo`;
  const yrs = Math.floor(diffDays / 365.25);
  const remMo = Math.round((diffDays % 365.25) / 30.4);
  return remMo > 0 ? `${yrs}y ${remMo}m` : `${yrs}y`;
}

function formatDateLabel(unixSeconds, spanYears) {
  const d = new Date(unixSeconds * 1000);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  if (spanYears <= 0.35) return `${months[d.getUTCMonth()]} ${d.getUTCDate()}`;
  if (spanYears <= 7.5) return `${months[d.getUTCMonth()]} '${String(d.getUTCFullYear()).slice(-2)}`;
  return `${months[d.getUTCMonth()]} '${String(d.getUTCFullYear()).slice(-2)}`;
}

window.PulseData = {
  assets: [],
  historyCache: {}, // key: `${symbol}_daily` or `${symbol}_weekly` -> { candles, interval, fetchedAt }
  liveMode: 'LOADING',

  init() {
    let saved = [];
    try {
      saved = JSON.parse(localStorage.getItem(STORAGE_ASSETS_KEY) || '[]');
    } catch (_) {}
    const merged = DEFAULT_ASSETS.map(a => ({ ...a, specific: a.specific.map(r => [...r]) }));
    saved.forEach(custom => {
      if (!merged.some(m => m.symbol === custom.symbol)) merged.push(custom);
    });
    // Restore user's custom drag-reordered ticker sequence
    try {
      const savedOrder = JSON.parse(localStorage.getItem('pulseath_ticker_order_v1') || 'null');
      if (Array.isArray(savedOrder) && savedOrder.length) {
        merged.sort((a, b) => {
          const ia = savedOrder.indexOf(a.symbol);
          const ib = savedOrder.indexOf(b.symbol);
          if (ia === -1 && ib === -1) return 0;
          if (ia === -1) return 1;
          if (ib === -1) return -1;
          return ia - ib;
        });
      }
    } catch (_) {}
    this.assets = merged;
  },

  reorderAssets(symbolOrder) {
    if (!Array.isArray(symbolOrder) || !symbolOrder.length) return;
    this.assets.sort((a, b) => {
      const ia = symbolOrder.indexOf(a.symbol);
      const ib = symbolOrder.indexOf(b.symbol);
      if (ia === -1 && ib === -1) return 0;
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
    try { localStorage.setItem('pulseath_ticker_order_v1', JSON.stringify(this.assets.map(a => a.symbol))); } catch (_) {}
  },

  addAsset({ symbol, name, type, price, ath }) {
    const cleanSym = symbol.trim().toUpperCase();
    if (!cleanSym) return null;
    const p = (!isNaN(price) && price > 0) ? price : 100;
    const validAth = (!isNaN(ath) && ath >= p) ? ath : p;
    const asset = {
      symbol: cleanSym,
      yahooSymbol: type === 'Crypto' ? `${cleanSym}-USD` : cleanSym,
      binanceSymbol: type === 'Crypto' ? `${cleanSym}USDT` : null,
      name: name.trim() || cleanSym,
      type,
      price: p,
      change: 0,
      ath: validAth,
      athTimestamp: null,
      timeAth: '—',
      rvol: 1.0,
      inceptionYear: 2015,
      maxYears: 11,
      compactKey: [type.slice(0, 4), cleanSym],
      specificTitle: `${type} Range Stats`,
      specific: [
        ['Asset Class', type, ''],
        ['52W High / Low', 'Loading...', ''],
        ['Data Source', 'Yahoo Finance', 'accent']
      ]
    };
    this.assets.unshift(asset);
    const customOnly = this.assets.filter(a => !DEFAULT_ASSETS.some(d => d.symbol === a.symbol));
    try { localStorage.setItem(STORAGE_ASSETS_KEY, JSON.stringify(customOnly)); } catch (_) {}
    return asset;
  },

  // Fetch real historical OHLCV for a specific candle interval ('1d' = 5y daily, '1wk' = 10y weekly, '1mo' = max monthly)
  async fetchHistory(asset, interval = '1wk') {
    const cacheKey = `${asset.symbol}_${interval}`;
    const existing = this.historyCache[cacheKey];
    if (existing && (Date.now() - existing.fetchedAt) < 180000) {
      return existing;
    }

    // 1. Try Cloudflare Worker /api/history (full inception history for every candle interval)
    if (location.protocol.startsWith('http')) {
      try {
        const res = await fetch(`/api/history?symbol=${encodeURIComponent(asset.yahooSymbol)}&range=full&interval=${interval}&v=2`);
        if (res.ok) {
          const data = await res.json();
          if (data && Array.isArray(data.candles) && data.candles.length > 5) {
            this.applyHistoryMeta(asset, data, interval);
            const entry = { candles: data.candles, interval, fetchedAt: Date.now(), source: 'LIVE YAHOO' };
            this.historyCache[cacheKey] = entry;
            this.liveMode = 'LIVE YAHOO';
            return entry;
          }
        }
      } catch (_) {}
    }

    // 2. Fallback for Crypto via public Binance Klines API
    if (asset.binanceSymbol) {
      try {
        const bInt = interval === '1d' ? '1d' : (interval === '1wk' ? '1w' : '1M');
        const res = await fetch(`https://api.binance.com/api/v3/klines?symbol=${asset.binanceSymbol}&interval=${bInt}&limit=1000`);
        if (res.ok) {
          const rows = await res.json();
          if (Array.isArray(rows) && rows.length > 5) {
            const candles = rows.map(r => ({
              t: Math.floor(r[0] / 1000),
              open: parseFloat(r[1]),
              high: parseFloat(r[2]),
              low: parseFloat(r[3]),
              close: parseFloat(r[4]),
              volume: parseFloat(r[5])
            }));
            let ath = 0, athTimestamp = null;
            candles.forEach(c => {
              if (c.high > ath) { ath = c.high; athTimestamp = c.t; }
            });
            const last = candles[candles.length - 1];
            const prev = candles[candles.length - 2] || last;
            this.applyHistoryMeta(asset, {
              price: last.close,
              changePct: ((last.close - prev.close) / prev.close) * 100,
              ath,
              athTimestamp,
              firstTradeDate: candles[0].t,
              candles
            }, interval);
            const entry = { candles, interval, fetchedAt: Date.now(), source: 'LIVE BINANCE' };
            this.historyCache[cacheKey] = entry;
            this.liveMode = 'LIVE BINANCE';
            return entry;
          }
        }
      } catch (_) {}
    }

    return existing || null;
  },

  applyHistoryMeta(asset, data, interval) {
    if (data.price) asset.price = Number(data.price.toFixed(2));
    if (typeof data.changePct === 'number') asset.change = Number(data.changePct.toFixed(2));
    if (data.name && asset.name === asset.symbol) asset.name = data.name;

    if (interval === '1mo' && data.ath) {
      asset.ath = Number(data.ath.toFixed(2));
      asset.athTimestamp = data.athTimestamp;
      asset.timeAth = formatDurationSince(data.athTimestamp);
      if (data.firstTradeDate) {
        const startYr = new Date(data.firstTradeDate * 1000).getUTCFullYear();
        const curYr = new Date().getUTCFullYear();
        asset.inceptionYear = startYr;
        asset.maxYears = Math.max(1, curYr - startYr + 1);
      }
    } else if (data.ath && data.ath > asset.ath) {
      asset.ath = Number(data.ath.toFixed(2));
      asset.athTimestamp = data.athTimestamp;
      asset.timeAth = formatDurationSince(data.athTimestamp);
    }

    if (Array.isArray(data.candles) && data.candles.length > 20) {
      const recent = data.candles.slice(-21, -1).map(c => c.volume).filter(v => v > 0);
      const lastVol = data.candles[data.candles.length - 1].volume;
      if (recent.length && lastVol > 0) {
        const avgVol = recent.reduce((a, b) => a + b, 0) / recent.length;
        asset.rvol = Number((lastVol / avgVol).toFixed(2));
      }
    }

    if (data.fiftyTwoWeekHigh && data.fiftyTwoWeekLow) {
      const rangeStr = `$${Number(data.fiftyTwoWeekLow).toLocaleString(undefined, { maximumFractionDigits: 2 })} – $${Number(data.fiftyTwoWeekHigh).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
      const row = asset.specific.find(r => r[0] === '52W High / Low');
      if (row) row[1] = rangeStr;
    }
  },

  // Choose best interval when candleDuration === 'auto'
  resolveInterval(spanYears, candleDuration = 'auto') {
    if (candleDuration && candleDuration !== 'auto') return candleDuration;
    if (spanYears <= 1.2) return '1d';
    if (spanYears <= 9.5) return '1wk';
    return '1mo';
  },

  // Return available timestamp bounds [minT, maxT] for the active candle interval so scrolling left stays consistent
  getFullTimeBounds(asset, preferredInterval = null) {
    if (preferredInterval) {
      const exact = this.historyCache[`${asset.symbol}_${preferredInterval}`];
      if (exact && exact.candles.length > 3) {
        return { minT: exact.candles[0].t, maxT: exact.candles[exact.candles.length - 1].t };
      }
    }
    const entries = ['1wk', '1mo', '1d'].map(k => this.historyCache[`${asset.symbol}_${k}`]).filter(e => e && e.candles.length);
    if (!entries.length) return null;
    const minT = Math.min(...entries.map(e => e.candles[0].t));
    const maxT = Math.max(...entries.map(e => e.candles[e.candles.length - 1].t));
    return { minT, maxT };
  },

  // Get crisp high-resolution candles for [startT, endT] keeping consistent candle duration while scrolling left/right
  getVisibleWindow(asset, startT, endT, candleDuration = 'auto') {
    const spanYears = Math.max(0.02, (endT - startT) / (365.25 * 86400));
    const preferred = this.resolveInterval(spanYears, candleDuration);

    // Always prefer the exact resolved interval so scrolling left NEVER downgrades 1wk -> 1mo or 1d -> 1wk!
    const order = preferred === '1d' ? ['1d', '1wk', '1mo'] : (preferred === '1wk' ? ['1wk', '1mo', '1d'] : ['1mo', '1wk', '1d']);
    let entry = null;
    for (const k of order) {
      const cand = this.historyCache[`${asset.symbol}_${k}`];
      if (cand && cand.candles.length > 3) {
        entry = cand;
        break;
      }
    }
    if (!entry || !entry.candles.length) return null;

    const full = entry.candles;
    const isDaily = entry.interval === '1d';
    const isWeekly = entry.interval === '1wk';
    const p50 = isDaily ? 50 : (isWeekly ? 10 : 3);
    const p200 = isDaily ? 200 : (isWeekly ? 40 : 10);

    const closes = full.map(c => c.close);
    const sma50Full = this.calcSMA(closes, p50);
    const sma200Full = this.calcSMA(closes, p200);
    const rsiFull = this.calcWilderRSI(closes, 14);

    let startIdx = full.findIndex(c => c.t >= startT);
    if (startIdx < 0) startIdx = 0;
    let endIdx = full.length - 1;
    const padSec = isDaily ? 86400 : (isWeekly ? 7 * 86400 : 31 * 86400);
    for (let i = full.length - 1; i >= startIdx; i--) {
      if (full[i].t <= endT + padSec) {
        endIdx = i;
        break;
      }
    }
    if (endIdx - startIdx < 3) {
      startIdx = Math.max(0, endIdx - 12);
    }

    let sliced = [];
    for (let i = startIdx; i <= endIdx; i++) {
      sliced.push({
        ...full[i],
        sma50: sma50Full[i],
        sma200: sma200Full[i],
        rsi: rsiFull[i]
      });
    }

    // Keep up to 340 high-resolution candles (just like My Stocks Portfolio!)
    const maxBars = 340;
    if (sliced.length > maxBars) {
      const bucketSize = Math.ceil(sliced.length / maxBars);
      const merged = [];
      for (let i = 0; i < sliced.length; i += bucketSize) {
        const chunk = sliced.slice(i, i + bucketSize);
        const last = chunk[chunk.length - 1];
        merged.push({
          t: last.t,
          open: chunk[0].open,
          high: Math.max(...chunk.map(x => x.high)),
          low: Math.min(...chunk.map(x => x.low)),
          close: last.close,
          volume: chunk.reduce((s, x) => s + (x.volume || 0), 0),
          sma50: last.sma50,
          sma200: last.sma200,
          rsi: last.rsi
        });
      }
      sliced = merged;
    }

    return {
      interval: entry.interval,
      candles: sliced.map(c => ({
        ...c,
        label: formatDateLabel(c.t, spanYears),
        fullDate: new Date(c.t * 1000).toISOString().slice(0, 10)
      }))
    };
  },

  calcSMA(values, period) {
    const out = new Array(values.length).fill(null);
    let sum = 0;
    for (let i = 0; i < values.length; i++) {
      sum += values[i];
      if (i >= period) sum -= values[i - period];
      if (i >= period - 1) out[i] = sum / period;
    }
    return out;
  },

  calcWilderRSI(closes, period = 14) {
    const out = new Array(closes.length).fill(null);
    if (closes.length <= period) return out;
    let avgGain = 0, avgLoss = 0;
    for (let i = 1; i <= period; i++) {
      const diff = closes[i] - closes[i - 1];
      if (diff > 0) avgGain += diff;
      else avgLoss -= diff;
    }
    avgGain /= period;
    avgLoss /= period;
    out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

    for (let i = period + 1; i < closes.length; i++) {
      const diff = closes[i] - closes[i - 1];
      const gain = diff > 0 ? diff : 0;
      const loss = diff < 0 ? -diff : 0;
      avgGain = (avgGain * (period - 1) + gain) / period;
      avgLoss = (avgLoss * (period - 1) + loss) / period;
      out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    }
    return out;
  },

  // Batch quote refresh for watchlist live prices
  async fetchLiveQuotes() {
    let anyLive = false;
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
                target.price = Number(q.price.toFixed(2));
                if (typeof q.changePct === 'number') target.change = Number(q.changePct.toFixed(2));
                if (target.price > target.ath) {
                  target.ath = target.price;
                  target.timeAth = 'Today';
                }
                anyLive = true;
              }
            });
          }
        }
      } catch (_) {}
    }

    if (anyLive) this.liveMode = 'LIVE YAHOO';
    return anyLive;
  }
};
