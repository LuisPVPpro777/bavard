// Relais de secours Bavard (Vercel) : simple passe-plat vers le relais Cloudflare.
// Utile quand un fournisseur d'accès bloque les adresses IP de Cloudflare (ex. Espagne pendant les matchs) :
// le navigateur parle à Vercel, et Vercel parle à Cloudflare depuis ses propres serveurs.
export const config = { runtime: 'edge' };

const UPSTREAMS = ['https://bavard-push.pages.dev', 'https://bavard-push.bavard-push.workers.dev'];
const ALLOWED_ORIGINS = ['https://luispvppro777.github.io', 'http://localhost:8080', 'http://localhost:8081', 'http://127.0.0.1:8081'];

function cors(origin) {
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
  };
}

export default async function handler(req) {
  const origin = req.headers.get('origin') || '';
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors(origin) });

  const url = new URL(req.url);
  const path = url.searchParams.get('p') || '/';
  if (!/^\/(gifs|subscribe|unsubscribe|notify|test|status|ice|yt|media|media-del)?$/.test(path)) {
    return new Response(JSON.stringify({ error: 'not found' }), { status: 404, headers: { 'Content-Type': 'application/json', ...cors(origin) } });
  }
  url.searchParams.delete('p');
  const qs = url.searchParams.toString();
  const body = req.method === 'POST' ? await req.arrayBuffer() : undefined;

  for (const base of UPSTREAMS) {
    try {
      const r = await fetch(base + path + (qs ? '?' + qs : ''), {
        method: req.method,
        headers: { 'Content-Type': req.headers.get('content-type') || 'application/json', Origin: origin || ALLOWED_ORIGINS[0] },
        body,
      });
      const data = await r.arrayBuffer();
      return new Response(data, { status: r.status, headers: { 'Content-Type': r.headers.get('content-type') || 'application/json', ...cors(origin) } });
    } catch {}
  }
  return new Response(JSON.stringify({ error: 'upstream' }), { status: 502, headers: { 'Content-Type': 'application/json', ...cors(origin) } });
}
