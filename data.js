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
  if (spanYears <= 2) return `${months[d.getUTCMonth()]} '${String(d.getUTCFullYear()).slice(-2)}`;
  return `${d.getUTCFullYear()}`;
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
    this.assets = merged;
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

  // Fetch real historical OHLCV from Cloudflare Worker (/api/history) or Binance fallback for Crypto
  async fetchHistory(asset, mode = 'weekly') {
    const cacheKey = `${asset.symbol}_${mode}`;
    const existing = this.historyCache[cacheKey];
    if (existing && (Date.now() - existing.fetchedAt) < 180000) {
      return existing;
    }

    const range = mode === 'daily' ? '2y' : 'max';
    const interval = mode === 'daily' ? '1d' : '1wk';

    // 1. Try Cloudflare Worker /api/history
    if (location.protocol.startsWith('http')) {
      try {
        const res = await fetch(`/api/history?symbol=${encodeURIComponent(asset.yahooSymbol)}&range=${range}&interval=${interval}`);
        if (res.ok) {
          const data = await res.json();
          if (data && Array.isArray(data.candles) && data.candles.length > 5) {
            this.applyHistoryMeta(asset, data, mode);
            const entry = { candles: data.candles, interval, fetchedAt: Date.now(), source: 'LIVE YAHOO' };
            this.historyCache[cacheKey] = entry;
            this.liveMode = 'LIVE YAHOO';
            return entry;
          }
        }
      } catch (_) {}
    }

    // 2. Fallback for Crypto via public Binance Klines API (works even locally!)
    if (asset.binanceSymbol) {
      try {
        const bInt = mode === 'daily' ? '1d' : '1w';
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
            }, mode);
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

  applyHistoryMeta(asset, data, mode) {
    if (data.price) asset.price = Number(data.price.toFixed(data.price > 1000 ? 2 : 2));
    if (typeof data.changePct === 'number') asset.change = Number(data.changePct.toFixed(2));
    if (data.name && asset.name === asset.symbol) asset.name = data.name;

    // Only overwrite true all-time high & inception from full 'max' weekly history
    if (mode === 'weekly' && data.ath) {
      asset.ath = Number(data.ath.toFixed(data.ath > 1000 ? 2 : 2));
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

    // Compute real RVOL from last candle vs 20-period average volume
    if (Array.isArray(data.candles) && data.candles.length > 20) {
      const recent = data.candles.slice(-21, -1).map(c => c.volume).filter(v => v > 0);
      const lastVol = data.candles[data.candles.length - 1].volume;
      if (recent.length && lastVol > 0) {
        const avgVol = recent.reduce((a, b) => a + b, 0) / recent.length;
        asset.rvol = Number((lastVol / avgVol).toFixed(2));
      }
    }

    // Update 52W High / Low row if present
    if (data.fiftyTwoWeekHigh && data.fiftyTwoWeekLow) {
      const rangeStr = `$${Number(data.fiftyTwoWeekLow).toLocaleString(undefined, { maximumFractionDigits: 2 })} – $${Number(data.fiftyTwoWeekHigh).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
      const row = asset.specific.find(r => r[0] === '52W High / Low');
      if (row) row[1] = rangeStr;
    }
  },

  // Return full available timestamp bounds [minT, maxT] for an asset
  getFullTimeBounds(asset) {
    const wk = this.historyCache[`${asset.symbol}_weekly`];
    const dy = this.historyCache[`${asset.symbol}_daily`];
    const primary = wk || dy;
    if (!primary || !primary.candles.length) return null;
    const minT = primary.candles[0].t;
    const maxT = Math.max(
      primary.candles[primary.candles.length - 1].t,
      dy && dy.candles.length ? dy.candles[dy.candles.length - 1].t : 0
    );
    return { minT, maxT };
  },

  // Get real candles for an arbitrary [startT, endT] zoom/pan window
  getVisibleWindow(asset, startT, endT) {
    const spanYears = Math.max(0.02, (endT - startT) / (365.25 * 86400));
    const dy = this.historyCache[`${asset.symbol}_daily`];
    const wk = this.historyCache[`${asset.symbol}_weekly`];

    // Prefer daily candles when zoomed into <= 1.6 years AND daily history covers startT
    let entry = wk || dy;
    if (spanYears <= 1.6 && dy && dy.candles.length > 5 && dy.candles[0].t <= startT + 7 * 86400) {
      entry = dy;
    }

    if (!entry || !entry.candles.length) return null;

    const full = entry.candles;
    const isDaily = entry.interval === '1d';
    const p50 = isDaily ? 50 : 10;
    const p200 = isDaily ? 200 : 40;

    const closes = full.map(c => c.close);
    const sma50Full = this.calcSMA(closes, p50);
    const sma200Full = this.calcSMA(closes, p200);
    const rsiFull = this.calcWilderRSI(closes, 14);

    let startIdx = full.findIndex(c => c.t >= startT);
    if (startIdx < 0) startIdx = 0;
    let endIdx = full.length - 1;
    for (let i = full.length - 1; i >= startIdx; i--) {
      if (full[i].t <= endT + (isDaily ? 86400 : 7 * 86400)) {
        endIdx = i;
        break;
      }
    }
    if (endIdx - startIdx < 4) {
      startIdx = Math.max(0, endIdx - 10);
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

    // Accurately merge OHLC buckets if > 150 bars so SVG stays crisp & fast
    const maxBars = 150;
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

    return sliced.map(c => ({
      ...c,
      label: formatDateLabel(c.t, spanYears),
      fullDate: new Date(c.t * 1000).toISOString().slice(0, 10)
    }));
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
