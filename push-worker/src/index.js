// Bavard — relais de notifications (Cloudflare Worker)
//   POST /subscribe   {pk, sub}  -> enregistre un appareil
//   POST /unsubscribe {endpoint} -> le retire
//   POST /notify      {event}    -> vérifie l'événement Nostr signé puis envoie
//                                   une notification Web Push à tous les autres appareils
import { verifyEvent } from 'nostr-tools/pure';

const ROOM = 'bavard-global-chat-v1';
const KIND_MSG = 4269;
const SITE = 'https://luispvppro777.github.io/bavard/';
const ALLOWED_ORIGINS = ['https://luispvppro777.github.io', 'http://localhost:8080'];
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
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
  };
}
const json = (req, data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...cors(req) } });
const getSubs = async (env) => JSON.parse((await env.SUBS.get(SUBS_KEY)) || '{}');
const putSubs = (env, subs) => env.SUBS.put(SUBS_KEY, JSON.stringify(subs));
const isHex64 = (s) => typeof s === 'string' && /^[0-9a-f]{64}$/.test(s);
const seen = new Set();

export default {
  async fetch(req, env, ctx) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors(req) });
    const { pathname } = new URL(req.url);
    if (req.method !== 'POST') return json(req, { ok: true, service: 'bavard-push' });
    let body;
    try { body = await req.json(); } catch { return json(req, { error: 'json' }, 400); }

    if (pathname === '/subscribe') {
      const sub = body.sub;
      if (!isHex64(body.pk) || !sub || typeof sub.endpoint !== 'string' || !sub.endpoint.startsWith('https://')
        || typeof sub.keys?.p256dh !== 'string' || typeof sub.keys?.auth !== 'string') return json(req, { error: 'invalid' }, 400);
      const subs = await getSubs(env);
      subs[sub.endpoint] = { pk: body.pk, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth }, at: Date.now() };
      const entries = Object.entries(subs).sort((a, b) => b[1].at - a[1].at).slice(0, MAX_SUBS);
      await putSubs(env, Object.fromEntries(entries));
      return json(req, { ok: true });
    }

    if (pathname === '/unsubscribe') {
      const subs = await getSubs(env);
      if (typeof body.endpoint === 'string' && subs[body.endpoint]) { delete subs[body.endpoint]; await putSubs(env, subs); }
      return json(req, { ok: true });
    }

    if (pathname === '/notify') {
      const e = body.event;
      // Seuls de vrais messages du chat, signés et récents, déclenchent une notification
      if (!e || e.kind !== KIND_MSG || !e.tags?.some((t) => t[0] === 't' && t[1] === ROOM)) return json(req, { error: 'event' }, 400);
      if (Math.abs(Date.now() / 1000 - e.created_at) > 300) return json(req, { error: 'old' }, 400);
      if (seen.has(e.id)) return json(req, { ok: true, dup: true });
      if (!verifyEvent(e)) return json(req, { error: 'signature' }, 400);
      seen.add(e.id);
      if (seen.size > 500) seen.clear();

      let d = {};
      try { d = JSON.parse(e.content); } catch {}
      const nick = String(d.n || 'Quelqu\'un').slice(0, 24);
      const text = typeof d.m === 'string' && d.m.trim() ? d.m.trim() : '';
      const payload = JSON.stringify({
        title: nick,
        body: text ? (text.length > 140 ? text.slice(0, 139) + '…' : text) + (d.img ? ' 📷' : '') : d.img ? '📷 Image' : 'Nouveau message',
        url: SITE,
        id: e.id,
      });

      const subs = await getSubs(env);
      const targets = Object.entries(subs).filter(([, s]) => s.pk !== e.pubkey);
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
