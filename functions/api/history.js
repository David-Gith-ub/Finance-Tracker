// Cloudflare Pages Function / Worker handler: /api/history?symbol=NVDA&interval=1wk&range=10y
// Fetches true high-resolution OHLCV candles (1d up to 5y, 1wk up to 10y, 1mo max) from Yahoo Finance.
export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const symbol = (url.searchParams.get('symbol') || '').trim();
  const interval = url.searchParams.get('interval') || '1wk';
  // Use Yahoo-safe range per interval so Yahoo doesn't silently coarsen 1wk into 1mo!
  let range = url.searchParams.get('range');
  if (!range) {
    if (interval === '1d') range = '5y';
    else if (interval === '1wk') range = '10y';
    else range = 'max';
  }

  if (!symbol) {
    return jsonResp({ error: 'Missing symbol parameter' }, 400);
  }

  const hosts = ['query1.finance.yahoo.com', 'query2.finance.yahoo.com'];
  let raw = null;
  const nowSec = Math.floor(Date.now() / 1000);

  // Use period1/period2 for 1wk and 1mo so Yahoo returns TRUE full-history weekly candles back to inception
  // without silently coarsening 1wk into 1mo, and 10y for 1d so scrolling left on daily stays crisp!
  let queryStr;
  if (interval === '1d') {
    queryStr = `range=10y&interval=1d&includePrePost=false`;
  } else if (interval === '1wk') {
    queryStr = `period1=0&period2=${nowSec}&interval=1wk&includePrePost=false`;
  } else {
    queryStr = `period1=0&period2=${nowSec}&interval=1mo&includePrePost=false`;
  }

  for (const host of hosts) {
    try {
      const endpoint = `https://${host}/v8/finance/chart/${encodeURIComponent(symbol)}?${queryStr}`;
      const resp = await fetch(endpoint, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'Accept': 'application/json'
        }
      });
      if (resp.ok) {
        const parsed = await resp.json();
        if (parsed?.chart?.result?.[0]) {
          raw = parsed.chart.result[0];
          break;
        }
      }
    } catch (_) {}
  }

  if (!raw) {
    return jsonResp({ error: `Unable to fetch history for ${symbol}` }, 502);
  }

  const meta = raw.meta || {};
  const timestamps = raw.timestamp || [];
  const quote = raw.indicators?.quote?.[0] || {};
  const opens = quote.open || [];
  const highs = quote.high || [];
  const lows = quote.low || [];
  const closes = quote.close || [];
  const volumes = quote.volume || [];

  const candles = [];
  let ath = 0;
  let athTimestamp = null;

  for (let i = 0; i < timestamps.length; i++) {
    const o = opens[i];
    const h = highs[i];
    const l = lows[i];
    const c = closes[i];
    if (o == null || h == null || l == null || c == null || isNaN(c)) continue;
    const t = timestamps[i];
    const v = volumes[i] || 0;
    if (h > ath) {
      ath = h;
      athTimestamp = t;
    }
    candles.push({
      t,
      open: Number(o.toFixed(4)),
      high: Number(h.toFixed(4)),
      low: Number(l.toFixed(4)),
      close: Number(c.toFixed(4)),
      volume: v
    });
  }

  const regularPrice = meta.regularMarketPrice ?? (candles.length ? candles[candles.length - 1].close : null);
  if (regularPrice && regularPrice > ath) {
    ath = regularPrice;
    athTimestamp = Math.floor(Date.now() / 1000);
  }

  const prevClose = meta.chartPreviousClose || meta.previousClose || (candles.length > 1 ? candles[candles.length - 2].close : regularPrice);
  const changePct = (regularPrice && prevClose) ? ((regularPrice - prevClose) / prevClose) * 100 : 0;

  return jsonResp({
    symbol,
    interval,
    range,
    name: meta.longName || meta.shortName || symbol,
    currency: meta.currency || 'USD',
    price: regularPrice,
    changePct: Number(changePct.toFixed(2)),
    ath: Number(ath.toFixed(4)),
    athTimestamp,
    firstTradeDate: meta.firstTradeDate || (candles.length ? candles[0].t : null),
    fiftyTwoWeekHigh: meta.fiftyTwoWeekHigh || null,
    fiftyTwoWeekLow: meta.fiftyTwoWeekLow || null,
    candles
  }, 200, 180);
}

function jsonResp(body, status = 200, maxAge = 60) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': `public, max-age=${maxAge}`,
      'Access-Control-Allow-Origin': '*'
    }
  });
}
