// Cloudflare Worker entrypoint for PulseATH (serves /api/quote, /api/history + static assets)
import { onRequestGet as handleQuote } from './functions/api/quote.js';
import { onRequestGet as handleHistory } from './functions/api/history.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === '/api/quote') {
      return handleQuote({ request, env, ctx });
    }
    if (url.pathname === '/api/history') {
      return handleHistory({ request, env, ctx });
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Static assets binding not configured.', { status: 404 });
  }
};
