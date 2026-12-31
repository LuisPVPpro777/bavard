// Bavard — relais de notifications (Cloudflare Worker)
//   POST /subscribe   {pk, sub}  -> enregistre un appareil
//   POST /unsubscribe {endpoint} -> le retire
//   POST /notify      {event}    -> vérifie l'événement Nostr signé puis envoie
//                                   une notification Web Push à tous les autres appareils
import { verifyEvent } from 'nostr-tools/pure';

const MAIN_ROOM = 'bavard-global-chat-v2';
const ROOMS = [MAIN_ROOM, 'bavard-c-99273622e1df71d1ce39', 'bavard-c-ffae2cec24e82ebf4b26'];
const KIND_MSG = 4269;
const KIND_ACTION = 4272;
const SITE = 'https://luispvppro777.github.io/bavard/';
const ALLOWED_ORIGINS = ['https://luispvppro777.github.io', 'http://localhost:8080', 'http://localhost:8081', 'http://127.0.0.1:8081'];
const SUBS_KEY = 'subs';
const MAX_SUBS = 50;

// ---------- utilitaires ----------
const enc = new TextEncoder();
const b64u = {
  encode(buf) {
    const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  decode(str) {
    const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4));
    return Uint8Array.from(s, (c) => c.charCodeAt(0));
  },
};
const concat = (...arrs) => {
  const out = new Uint8Array(arrs.reduce((n, a) => n + a.length, 0));
  let o = 0;
  for (const a of arrs) { out.set(a, o); o += a.length; }
  return out;
};
async function hmac(key, data) {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data));
}

// ---------- VAPID (RFC 8292) ----------
let vapidKey = null;
async function vapidHeader(endpoint, env) {
  if (!vapidKey) {
    vapidKey = await crypto.subtle.importKey('jwk', JSON.parse(env.VAPID_PRIVATE_JWK), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  }
  const aud = new URL(endpoint).origin;
  const header = b64u.encode(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64u.encode(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SITE })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, vapidKey, enc.encode(`${header}.${claims}`));
  return `vapid t=${header}.${claims}.${b64u.encode(sig)}, k=${env.VAPID_PUBLIC}`;
}

// ---------- chiffrement du message (RFC 8291, aes128gcm) ----------
async function encryptPayload(sub, payload) {
  const uaPublic = b64u.decode(sub.keys.p256dh);
  const authSecret = b64u.decode(sub.keys.auth);
  const local = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', local.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, local.privateKey, 256));
  const salt = crypto.getRandomValues(new Uint8Array(16));

  const prkKey = await hmac(authSecret, shared);
  const keyInfo = concat(enc.encode('WebPush: info\0'), uaPublic, asPublic, new Uint8Array([1]));
  const ikm = (await hmac(prkKey, keyInfo)).slice(0, 32);
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, concat(enc.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, concat(enc.encode('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12);

  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const plaintext = concat(enc.encode(payload), new Uint8Array([2]));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, plaintext));

  const rs = new Uint8Array([0, 0, 16, 0]); // 4096
  return concat(salt, rs, new Uint8Array([asPublic.length]), asPublic, cipher);
}

async function sendPush(sub, payload, env) {
  const body = await encryptPayload(sub, payload);
  const res = await fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      Authorization: await vapidHeader(sub.endpoint, env),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '86400',
      Urgency: 'high',
      Topic: 'bavard',
    },
    body,
  });
  return res.status;
}

// ---------- HTTP ----------
function cors(req) {
  const origin = req.headers.get('Origin') || '';
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
  };
}
const json = (req, data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...cors(req) } });
const getSubs = async (env) => JSON.parse((await env.SUBS.get(SUBS_KEY)) || '{}');
const putSubs = (env, subs) => env.SUBS.put(SUBS_KEY, JSON.stringify(subs));
const isHex64 = (s) => typeof s === 'string' && /^[0-9a-f]{64}$/.test(s);
const seen = new Set();

// Recherche GIF (GIPHY) — la clé reste secrète côté relais, résultats mis en cache 10 min
async function gifs(req, env, ctx, url) {
  if (!env.GIPHY_KEY) return json(req, { error: 'nokey' }, 503);
  const q = (url.searchParams.get('q') || '').trim().slice(0, 50);
  const cacheKey = new Request('https://cache.bavard-push/gifs?q=' + encodeURIComponent(q.toLowerCase()));
  const cache = caches.default;
  let res = await cache.match(cacheKey);
  if (!res) {
    const api = q
      ? `https://api.giphy.com/v1/gifs/search?api_key=${env.GIPHY_KEY}&q=${encodeURIComponent(q)}&limit=30&rating=pg-13&lang=fr`
      : `https://api.giphy.com/v1/gifs/trending?api_key=${env.GIPHY_KEY}&limit=30&rating=pg-13`;
    const r = await fetch(api);
    if (!r.ok) return json(req, { error: 'giphy', status: r.status }, 502);
    const data = await r.json();
    const results = (data.data || []).map((g) => {
      const im = g.images || {};
      const prev = im.fixed_width || im.fixed_width_small || {};
      return { id: g.id, title: g.title || '', url: (im.downsized_medium || im.downsized || im.original || {}).url, preview: prev.url, w: +prev.width || 200, h: +prev.height || 150 };
    }).filter((g) => g.url && g.preview).map((g) => ({ ...g, url: g.url.split('?')[0], preview: g.preview.split('?')[0] }));
    res = new Response(JSON.stringify({ results }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'max-age=600' } });
    ctx.waitUntil(cache.put(cacheKey, res.clone()));
  }
  return new Response(await res.text(), { headers: { 'Content-Type': 'application/json', ...cors(req) } });
}

// ---------- YouTube : recherche et vidéos « à suivre » (interface publique du site, sans clé) ----------
const YT_CLIENT = { clientName: 'WEB', clientVersion: '2.20251120.01.00', hl: 'fr', gl: 'FR' };
async function ytApi(path, body) {
  const r = await fetch(`https://www.youtube.com/youtubei/v1/${path}?prettyPrint=false`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept-Language': 'fr-FR,fr;q=0.9', 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' },
    body: JSON.stringify({ context: { client: YT_CLIENT }, ...body }),
  });
  if (!r.ok) throw new Error('youtube ' + r.status);
  return r.json();
}
const ytText = (t) => (t ? t.simpleText ?? (t.runs || []).map((x) => x.text).join('') : '') || '';
function ytItems(data) {
  const out = [];
  const seen = new Set();
  const walk = (o) => {
    if (!o || typeof o !== 'object' || out.length >= 40) return;
    if (Array.isArray(o)) { for (const x of o) walk(x); return; }
    const v = o.videoRenderer || o.compactVideoRenderer;
    if (v && v.videoId) {
      if (!seen.has(v.videoId)) {
        seen.add(v.videoId);
        const live = !v.lengthText && (v.badges || []).some((b) => /LIVE/.test(b.metadataBadgeRenderer?.style || ''));
        out.push({ id: v.videoId, title: ytText(v.title), ch: ytText(v.ownerText || v.longBylineText || v.shortBylineText),
          len: ytText(v.lengthText), views: ytText(v.shortViewCountText) || ytText(v.viewCountText), ago: ytText(v.publishedTimeText), live });
      }
      return;
    }
    const l = o.lockupViewModel;
    if (l && l.contentId) {
      if (l.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO' && !seen.has(l.contentId)) {
        seen.add(l.contentId);
        const md = l.metadata?.lockupMetadataViewModel;
        const rows = md?.metadata?.contentMetadataViewModel?.metadataRows || [];
        const parts = (i) => (rows[i]?.metadataParts || []).map((p) => p.text?.content).filter(Boolean);
        let len = '';
        JSON.stringify(l.contentImage || {}, (k, val) => { if (!len && k === 'text' && typeof val === 'string' && /^\d+(:\d\d)+$/.test(val)) len = val; return val; });
        out.push({ id: l.contentId, title: md?.title?.content || '', ch: parts(0)[0] || '', len, views: parts(1)[0] || '', ago: parts(1)[1] || '', live: false });
      }
      return;
    }
    for (const k in o) walk(o[k]);
  };
  walk(data);
  return out.filter((x) => /^[\w-]{11}$/.test(x.id) && x.title).map((x) => {
    const c = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
    return { id: x.id, title: c(x.title, 150), ch: c(x.ch, 60), len: c(x.len, 10), views: c(x.views, 30), ago: c(x.ago, 30), live: !!x.live };
  });
}
async function yt(req, env, ctx, url) {
  const q = (url.searchParams.get('q') || '').trim().slice(0, 100);
  const next = url.searchParams.get('next') || '';
  if (!q && !/^[\w-]{11}$/.test(next)) return json(req, { error: 'params' }, 400);
  const cacheKey = new Request('https://cache.bavard-push/yt?' + (q ? 'q=' + encodeURIComponent(q.toLowerCase()) : 'next=' + next));
  const cache = caches.default;
  let res = await cache.match(cacheKey);
  if (!res) {
    let results;
    try {
      const data = q ? await ytApi('search', { query: q, params: 'EgIQAQ%3D%3D' }) : await ytApi('next', { videoId: next });
      results = ytItems(data).filter((x) => x.id !== next).slice(0, 30);
    } catch { return json(req, { error: 'youtube' }, 502); }
    res = new Response(JSON.stringify({ results }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'max-age=900' } });
    if (results.length) ctx.waitUntil(cache.put(cacheKey, res.clone()));
  }
  return new Response(await res.text(), { headers: { 'Content-Type': 'application/json', ...cors(req) } });
}

// ---------- photos et vocaux en qualité d'origine ----------
// Le fichier passe ici en morceaux, le temps que chaque appareil le récupère ; il s'efface tout seul ensuite.
//   POST   /media?id&i&k   (k : secret de l'expéditeur, id = début de son SHA-256)
//   GET    /media?id&i
//   POST   /media-del?id&n&k
const MEDIA_TTL = 14 * 86400;
const MEDIA_CHUNK = 3 * 1024 * 1024;
const MEDIA_PARTS = 40;
async function media(req, env, url, pathname) {
  const id = url.searchParams.get('id') || '', i = Number(url.searchParams.get('i') || 0);
  if (!/^[0-9a-f]{32}$/.test(id) || !Number.isInteger(i) || i < 0 || i >= MEDIA_PARTS) return json(req, { error: 'id' }, 400);
  if (req.method === 'GET') {
    const buf = await env.SUBS.get(`m:${id}:${i}`, 'arrayBuffer');
    if (!buf) return json(req, { error: 'missing' }, 404);
    return new Response(buf, { headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff', ...cors(req) } });
  }
  const k = url.searchParams.get('k') || '';
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(k)));
  if (!/^[0-9a-f]{32}$/.test(k) || Array.from(h, (x) => x.toString(16).padStart(2, '0')).join('').slice(0, 32) !== id) return json(req, { error: 'key' }, 403);
  if (pathname === '/media-del') {
    const n = Math.min(MEDIA_PARTS, Math.max(1, Number(url.searchParams.get('n')) || 1));
    await Promise.all(Array.from({ length: n }, (_, j) => env.SUBS.delete(`m:${id}:${j}`)));
    return json(req, { ok: true });
  }
  if (Number(req.headers.get('Content-Length') || 0) > MEDIA_CHUNK) return json(req, { error: 'size' }, 413);
  const buf = await req.arrayBuffer();
  if (!buf.byteLength || buf.byteLength > MEDIA_CHUNK) return json(req, { error: 'size' }, 413);
  try { await env.SUBS.put(`m:${id}:${i}`, buf, { expirationTtl: MEDIA_TTL }); } catch { return json(req, { error: 'full' }, 507); }
  return json(req, { ok: true });
}

export default {
  async fetch(req, env, ctx) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors(req) });
    const url = new URL(req.url);
    const { pathname } = url;
    if (pathname === '/media' || (pathname === '/media-del' && req.method === 'POST')) return media(req, env, url, pathname);
    if (req.method === 'GET' && pathname === '/gifs') return gifs(req, env, ctx, url);
    if (req.method === 'GET' && pathname === '/yt') return yt(req, env, ctx, url);
    if (req.method === 'GET' && pathname === '/ice') {
      // Serveurs réseau pour les appels vocaux. STUN gratuits ; TURN Cloudflare si une clé est configurée.
      const stun = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
      if (env.TURN_KEY_ID && env.TURN_KEY_TOKEN) {
        try {
          const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
            method: 'POST', headers: { Authorization: `Bearer ${env.TURN_KEY_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl: 86400 }),
          });
          const d = await r.json();
          if (r.ok && Array.isArray(d.iceServers)) return json(req, { iceServers: d.iceServers, turn: true });
        } catch {}
      }
      return json(req, { iceServers: stun, turn: false });
    }
    if (req.method === 'GET' && pathname === '/status') {
      // Diagnostic : quels services de notification sont inscrits (sans aucune donnée secrète)
      const subs = await getSubs(env);
      return json(req, { ok: true, devices: Object.entries(subs).map(([e, s]) => ({ service: new URL(e).host, pk: s.pk.slice(0, 8), minutes: Math.round((Date.now() - s.at) / 60000) })) });
    }
    if (req.method !== 'POST') return json(req, { ok: true, service: 'bavard-push' });
    let body;
    try { body = await req.json(); } catch { return json(req, { error: 'json' }, 400); }

    if (pathname === '/subscribe') {
      const sub = body.sub;
      if (!isHex64(body.pk) || !sub || typeof sub.endpoint !== 'string' || !sub.endpoint.startsWith('https://')
        || typeof sub.keys?.p256dh !== 'string' || typeof sub.keys?.auth !== 'string') return json(req, { error: 'invalid' }, 400);
      const subs = await getSubs(env);
      subs[sub.endpoint] = { pk: body.pk, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth }, at: Date.now(),
        rooms: Array.isArray(body.rooms) ? ROOMS.filter((r) => body.rooms.includes(r)) : [MAIN_ROOM] };
      const entries = Object.entries(subs).sort((a, b) => b[1].at - a[1].at).slice(0, MAX_SUBS);
      await putSubs(env, Object.fromEntries(entries));
      return json(req, { ok: true });
    }

    if (pathname === '/test') {
      // Envoie une notification de test à UN appareil (celui qui vient de s'inscrire)
      const subs = await getSubs(env);
      const s = typeof body.endpoint === 'string' ? subs[body.endpoint] : null;
      if (!s) return json(req, { error: 'unknown' }, 404);
      const payload = JSON.stringify({ title: 'Bavard', body: '✅ Les notifications fonctionnent sur cet appareil !', url: SITE, force: true });
      let status = 0, detail = '';
      try {
        const res = await fetch(body.endpoint, {
          method: 'POST',
          headers: { Authorization: await vapidHeader(body.endpoint, env), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '600', Urgency: 'high' },
          body: await encryptPayload({ endpoint: body.endpoint, ...s }, payload),
        });
        status = res.status;
        if (status >= 300) detail = (await res.text()).slice(0, 200);
      } catch (err) { detail = String(err).slice(0, 200); }
      return json(req, { ok: status >= 200 && status < 300, status, detail, service: new URL(body.endpoint).host });
    }

    if (pathname === '/unsubscribe') {
      const subs = await getSubs(env);
      if (typeof body.endpoint === 'string' && subs[body.endpoint]) { delete subs[body.endpoint]; await putSubs(env, subs); }
      return json(req, { ok: true });
    }

    if (pathname === '/notify') {
      const e = body.event;
      // Seuls de vrais messages du chat, signés et récents, déclenchent une notification
      const room = Array.isArray(e?.tags) ? e.tags.find((t) => t[0] === 't')?.[1] : null;
      if (!e || (e.kind !== KIND_MSG && e.kind !== KIND_ACTION) || !ROOMS.includes(room)) return json(req, { error: 'event' }, 400);
      if (Math.abs(Date.now() / 1000 - e.created_at) > 300) return json(req, { error: 'old' }, 400);
      if (seen.has(e.id)) return json(req, { ok: true, dup: true });
      if (!verifyEvent(e)) return json(req, { error: 'signature' }, 400);
      seen.add(e.id);
      if (seen.size > 500) seen.clear();

      let d = {};
      try { d = JSON.parse(e.content); } catch {}
      const nick = String(d.n || 'Quelqu\'un').slice(0, 24);
      const text = typeof d.m === 'string' && d.m.trim() ? d.m.trim() : '';
      const isAction = e.kind === KIND_ACTION;
      const ACTIONS = {
        kiss: { title: '💋 Bisou !', body: `${nick} t'a fait un bisou` },
        gift: { title: '🎁 Un cadeau t\'attend !', body: `${nick} t'a envoyé un cadeau. Viens l'ouvrir !` },
        call: d.v ? { title: '📹 Appel vidéo', body: `${nick} t'appelle en vidéo… Ouvre Bavard pour répondre`, call: true }
          : { title: '📞 Appel vocal', body: `${nick} t'appelle… Ouvre Bavard pour répondre`, call: true },
        callend: { title: d.v ? '📵 Appel vidéo manqué' : '📵 Appel manqué', body: `Appel manqué de ${nick}` },
        panic: { title: '🚨 Urgence', body: `${nick} a déclenché le bouton d'urgence` },
        party: { title: d.yt ? '📺 YouTube ensemble' : '🎬 Soirée film', body: `${nick} lance « ${String(d.title || (d.yt ? 'une vidéo' : 'un film')).slice(0, 80)} » — viens regarder !` },
      };
      if (isAction && (!ACTIONS[d.type] || (d.type === 'callend' && d.st !== 'missed'))) return json(req, { error: 'action' }, 400);
      const payload = isAction ? JSON.stringify({ ...ACTIONS[d.type], url: SITE, id: e.id }) : JSON.stringify({
        title: nick,
        body: text ? (text.length > 140 ? text.slice(0, 139) + '…' : text) + (d.img ? ' 📷' : '') : d.aud || String(d.mi?.t || '').startsWith('audio/') ? '🎤 Message vocal' : d.img ? '📷 Image' : d.gif ? '🎞️ GIF' : 'Nouveau message',
        url: SITE,
        id: e.id,
      });

      const subs = await getSubs(env);
      // Bisou / cadeau : seulement la personne visée. Message : tout le monde sauf l'auteur.
      // Soirée film : tout le monde est prévenu
      const targets = Object.entries(subs).filter(([, s]) => (s.rooms || [MAIN_ROOM]).includes(room) && s.pk !== e.pubkey && (!isAction || d.type === 'party' || d.type === 'panic' || s.pk === d.to));
      const results = await Promise.all(targets.map(async ([endpoint, s]) => {
        try { return [endpoint, await sendPush({ endpoint, ...s }, payload, env)]; } catch { return [endpoint, 0]; }
      }));
      let changed = false;
      for (const [endpoint, status] of results) {
        if (status === 404 || status === 410) { delete subs[endpoint]; changed = true; }
      }
      if (changed) ctx.waitUntil(putSubs(env, subs));
      return json(req, { ok: true, sent: results.filter(([, st]) => st >= 200 && st < 300).length, total: results.length });
    }

    return json(req, { error: 'not found' }, 404);
  },
};
