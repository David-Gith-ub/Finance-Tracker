// Cloudflare Pages Function: /api/quote?symbols=NVDA,SPY,GC=F,BTC-USD
// Proxies live market quotes cleanly from Yahoo Finance chart endpoints with CORS headers.
export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const symbolsParam = url.searchParams.get('symbols') || '';
  const symbols = symbolsParam.split(',').map(s => s.trim()).filter(Boolean).slice(0, 20);

  if (!symbols.length) {
    return new Response(JSON.stringify({ error: 'Missing symbols query parameter' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
    });
  }

  const results = await Promise.all(
    symbols.map(async (symbol) => {
      try {
        const hosts = ['query1.finance.yahoo.com', 'query2.finance.yahoo.com'];
        let meta = null;
        for (const host of hosts) {
          const endpoint = `https://${host}/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=5d`;
          const resp = await fetch(endpoint, {
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
              'Accept': 'application/json'
            }
          });
          if (resp.ok) {
            const json = await resp.json();
            if (json?.chart?.result?.[0]?.meta?.regularMarketPrice) {
              meta = json.chart.result[0].meta;
              break;
            }
          }
        }
        if (!meta) return null;

        const price = meta.regularMarketPrice;
        const prevClose = meta.chartPreviousClose || meta.previousClose || price;
        const changePct = prevClose ? ((price - prevClose) / prevClose) * 100 : 0;

        return {
          symbol,
          price,
          changePct,
          currency: meta.currency || 'USD',
          fiftyTwoWeekHigh: meta.fiftyTwoWeekHigh || null,
          fiftyTwoWeekLow: meta.fiftyTwoWeekLow || null
        };
      } catch {
        return null;
      }
    })
  );

  return new Response(JSON.stringify({
    updatedAt: new Date().toISOString(),
    quotes: results.filter(Boolean)
  }), {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=15',
      'Access-Control-Allow-Origin': '*'
    }
  });
}
