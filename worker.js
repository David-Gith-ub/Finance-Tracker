// Cloudflare Worker entrypoint for PulseATH (serves /api/quote + static assets)
import { onRequestGet } from './functions/api/quote.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === '/api/quote') {
      return onRequestGet({ request, env, ctx });
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Static assets binding not configured.', { status: 404 });
  }
};
