// Bavard — un seul chat, 100 % statique (GitHub Pages).
// Temps réel : relais publics Nostr. Archive permanente : le bot GitHub Actions
// (scripts/archive.mjs) copie tout dans le dépôt (chat.txt + archive/*).
import { SimplePool, generateSecretKey, getPublicKey, finalizeEvent } from 'https://cdn.jsdelivr.net/npm/nostr-tools@2.7.2/+esm';

const RELAYS = ['wss://relay.damus.io', 'wss://nos.lol', 'wss://relay.primal.net', 'wss://offchain.pub'];
const ROOM = 'bavard-global-chat-v1';
const REPO = 'LuisPVPpro777/bavard';
const KIND_MSG = 4269;        // message
const KIND_REACT = 4270;      // réaction
const KIND_EDIT = 4271;       // modification d'un message
const KIND_PROFILE = 34269;   // profil (remplaçable : nom, couleur, emoji, photo)
const KIND_PRESENCE = 24269;  // présence / "écrit…" (éphémère)
const HISTORY = 300;
const ONLINE_TTL = 60;
const PAGE = 300;
const PASS_HASH = 'def3dbde4335b90fe4064ab7885d125e11024affc93d92c0788a0c3257e26cb4';
const ADMIN_HASH = '6b3115fa375e5296362e570cbb33f670f4b4335572cc6ebd2daf96ea459e1975';

const COLORS = ['#a66cff', '#7c5cff', '#ff5fa2', '#ff7a59', '#f5a623', '#3ddc84', '#22c3c3', '#4a9dff', '#9aa0b4'];
const AVATAR_EMOJIS = ['🦊', '🐱', '🐼', '🐸', '🦄', '🐙', '👾', '🤖', '🔥', '⭐', '🍕', '🎮', '🌈', '💀', '😎', '🐧', '🍓', '🌙'];
const QUICK = ['👍', '❤️', '😂'];

const ICON = {
  reply: '<svg viewBox="0 0 24 24"><path d="M9 17 4 12l5-5"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/></svg>',
  react: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01M15 9h.01" stroke-width="3"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  join: '<svg viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/></svg>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
};

// ---------- utilitaires ----------
const $ = (id) => document.getElementById(id);
const now = () => Math.floor(Date.now() / 1000);
const toHex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const fromHex = (h) => new Uint8Array(h.match(/.{2}/g).map((x) => parseInt(x, 16)));
const cookie = {
  get(k) { const m = document.cookie.match(new RegExp('(?:^|; )' + k.replace(/\./g, '\\.') + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : null; },
  set(k, v) { try { document.cookie = `${k}=${encodeURIComponent(v)}; max-age=31536000; path=/; SameSite=Lax; Secure`; } catch {} },
};
const store = {
  get(k) { let v = null; try { v = localStorage.getItem(k); } catch {} return v ?? cookie.get(k); },
  set(k, v, alsoCookie = false) { try { localStorage.setItem(k, v); } catch {} if (alsoCookie) cookie.set(k, v); },
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const linkify = (s) => esc(s).replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)"']/g, (u) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
const hue = (pk) => parseInt(pk.slice(0, 6), 16) % 360;
const cleanNick = (n) => String(n || '').replace(/\s+/g, ' ').trim().slice(0, 24);
const validColor = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
const cleanEmoji = (e) => (typeof e === 'string' && e.length <= 16 && !/[\s<>"']/.test(e) ? e : '');
const validImg = (s) => typeof s === 'string' && /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(s) && s.length < 150000;
const isId = (id) => typeof id === 'string' && /^[0-9a-f]{64}$/.test(id);
const truncate = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const onlyEmoji = (s) => s.length <= 24 && /^(\p{Extended_Pictographic}|\p{Emoji_Component}|‍|️|\s)+$/u.test(s) && !/^[\d#*\s]+$/.test(s);
const timeFmt = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const dayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const hm = (s) => timeFmt.format(s * 1000);
function parseJson(s) { try { const d = JSON.parse(s); return d && typeof d === 'object' ? d : null; } catch { return null; } }
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 1800);
}

// ---------- identité + profil (enregistrés sur l'appareil) ----------
let skHex = store.get('bavard.sk');
if (!skHex || !/^[0-9a-f]{64}$/.test(skHex)) { skHex = toHex(generateSecretKey()); }
store.set('bavard.sk', skHex, true);
const sk = fromHex(skHex);
const pk = getPublicKey(sk);

let profile = { nick: '', color: COLORS[0], emoji: '', img: '' };
Object.assign(profile, parseJson(store.get('bavard.profile') || '') || {});
if (!profile.nick) profile.nick = cleanNick(store.get('bavard.nick'));
if (!validColor(profile.color)) profile.color = COLORS[0];
profile.emoji = cleanEmoji(profile.emoji);
if (!validImg(profile.img)) profile.img = '';
let isAdmin = false;

// ---------- état ----------
const pool = new SimplePool();
const messages = new Map();   // id -> {id, pk, n, m, c, e, a, r, rq, at, status}
const reactions = new Map();  // `${msg}|${pk}|${x}` -> {msg, pk, x, on, at}
const edits = new Map();      // msgId -> {msg, pk, m, at}
const profiles = new Map();   // pk -> {n, c, e, img, a, at}
const online = new Map();     // pk -> {last, typingUntil}
const systems = [];           // {id, at, pk, kind:'join'}
let loaded = false;
let joinsReady = false;
let unread = 0;
let showLimit = PAGE;
let mode = null;              // {type:'reply'|'edit', msg}
const lastJoin = new Map();

// Qui est cette personne ? (profil le plus récent, sinon infos du message)
function who(p, snap) {
  if (p === pk) return { n: profile.nick || 'moi', c: profile.color, e: profile.emoji, img: profile.img, a: isAdmin };
  const pr = profiles.get(p);
  const c = validColor(pr?.c) ? pr.c : validColor(snap?.c) ? snap.c : `hsl(${hue(p)} 65% 62%)`;
  return { n: pr?.n || snap?.n || 'anonyme', c, e: pr ? pr.e : snap?.e || '', img: pr?.img || '', a: !!(pr ? pr.a : snap?.a) };
}
function avatarHtml(u, size = '') {
  if (u.img) return `<img class="avatar ${size}" src="${u.img}" alt="">`;
  const e = u.e;
  return `<div class="avatar ${size}${e ? ' emoji' : ''}" style="background:${u.c}">${esc(e || (u.n || '?')[0])}</div>`;
}
// Couleur de nom lisible : éclaircit (thème sombre) ou fonce (thème clair) si besoin
function nameColor(c) {
  if (!validColor(c)) return c;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const light = document.documentElement.dataset.theme === 'light';
  if (!light && lum < 0.35) return `color-mix(in srgb, ${c} 45%, white)`;
  if (light && lum > 0.7) return `color-mix(in srgb, ${c} 55%, black)`;
  return c;
}
const crown = (u) => (u.a ? '<span class="crown" title="Admin">👑</span>' : '');
function textOf(m) {
  const ed = edits.get(m.id);
  return ed && ed.pk === m.pk ? ed.m : m.m;
}

// ---------- ajout de données ----------
function upsertProfile(p, d, at, withImg) {
  const prev = profiles.get(p);
  const next = prev ? { ...prev } : { n: 'anonyme', c: '', e: '', img: '', a: false, at: -1, imgAt: -1 };
  if (at >= next.at) {
    Object.assign(next, { n: cleanNick(d.n) || next.n, c: validColor(d.c) ? d.c : next.c, e: cleanEmoji(d.e), a: !!d.a, at });
  }
  if (withImg && at >= next.imgAt) { next.img = validImg(d.img) ? d.img : ''; next.imgAt = at; }
  profiles.set(p, next);
  queueRender(); renderMembers();
}
function addMessage(o, status = '') {
  if (!isId(o.id) || typeof o.m !== 'string' || !o.m.trim()) return false;
  const known = messages.get(o.id);
  if (known) { if (known.status && !status) { known.status = ''; queueRender(); } return false; }
  messages.set(o.id, {
    id: o.id, pk: o.pk, n: cleanNick(o.n) || 'anonyme', m: o.m.slice(0, 500), c: validColor(o.c) ? o.c : '',
    e: cleanEmoji(o.e), a: !!o.a, r: isId(o.r) ? o.r : '', rq: typeof o.rq === 'string' ? o.rq.slice(0, 140) : '',
    at: Math.min(o.at, now() + 60), status,
  });
  if (!profiles.has(o.pk) && o.pk !== pk) upsertProfile(o.pk, o, 0, false);
  queueRender();
  return true;
}
function addReaction(o) {
  if (!isId(o.msg) || !cleanEmoji(o.x)) return;
  const key = `${o.msg}|${o.pk}|${o.x}`;
  const prev = reactions.get(key);
  if (prev && prev.at > o.at) return;
  reactions.set(key, { msg: o.msg, pk: o.pk, x: o.x, on: o.on !== false, at: o.at });
  queueRender();
}
function addEdit(o) {
  if (!isId(o.msg) || typeof o.m !== 'string' || !o.m.trim()) return;
  const prev = edits.get(o.msg);
  if (prev && prev.at >= o.at) return;
  edits.set(o.msg, { msg: o.msg, pk: o.pk, m: o.m.slice(0, 500), at: o.at });
  queueRender();
}
function reactionsByMsg() {
  const out = new Map();
  for (const r of reactions.values()) {
    if (!r.on) continue;
    if (!out.has(r.msg)) out.set(r.msg, new Map());
    const m = out.get(r.msg);
    if (!m.has(r.x)) m.set(r.x, []);
    m.get(r.x).push(r.pk);
  }
  return out;
}

// ---------- rendu des messages ----------
const list = $('messages');
let renderQueued = false;
function queueRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => { renderQueued = false; render(); });
}
const nearBottom = () => list.scrollHeight - list.scrollTop - list.clientHeight < 140;
const sortedMessages = () => [...messages.values()].sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));

function msgHtml(m, first, reacts) {
  const u = who(m.pk, m);
  const text = textOf(m);
  const edited = text !== m.m || (edits.get(m.id)?.pk === m.pk);
  let ref = '';
  if (m.r) {
    const q = messages.get(m.r);
    const qu = q ? who(q.pk, q) : null;
    ref = `<button class="ref" data-jump="${m.r}"><span class="ref-curve"></span>${qu ? avatarHtml(qu, 'xs') : ''}
      <b style="color:${qu ? nameColor(qu.c) : 'inherit'}">${esc(qu ? '@' + qu.n : '↩')}</b><span>${esc(truncate(q ? textOf(q) : m.rq || 'message', 110))}</span></button>`;
  }
  let chips = '';
  const rs = reacts.get(m.id);
  if (rs && rs.size) {
    chips = '<div class="reacts">' + [...rs.entries()].map(([x, pks]) => {
      const names = pks.map((p) => (p === pk ? 'toi' : who(p).n)).join(', ');
      return `<button class="chip${pks.includes(pk) ? ' mine' : ''}" data-react="${esc(x)}" title="${esc(names)}">${esc(x)}<b>${pks.length}</b></button>`;
    }).join('') + '</div>';
  }
  const mine = m.pk === pk;
  const big = onlyEmoji(text) ? ' big-emoji' : '';
  return `<div class="msg ${first ? 'first' : 'cont'}" data-id="${m.id}">${ref}
    <div class="row">
      <div class="gutter">${first ? avatarHtml(u) : `<time class="ht">${hm(m.at)}</time>`}</div>
      <div class="content">
        ${first ? `<div class="head"><b class="name" style="color:${nameColor(u.c)}">${esc(u.n)}</b>${crown(u)}<time title="${dayFmt.format(m.at * 1000)}">${hm(m.at)}</time></div>` : ''}
        <div class="text${big} ${m.status}">${linkify(text)}${edited ? '<span class="edited">(modifié)</span>' : ''}</div>
        ${chips}
      </div>
    </div>
    <div class="actions">
      ${QUICK.map((x) => `<button class="quick" data-quick="${x}" title="Réagir ${x}">${x}</button>`).join('')}
      <button data-act="react" title="Ajouter une réaction">${ICON.react}</button>
      <button data-act="reply" title="Répondre">${ICON.reply}</button>
      ${mine ? `<button data-act="edit" title="Modifier">${ICON.edit}</button>` : ''}
    </div>
  </div>`;
}

function render(keepFromBottom = null) {
  const stick = keepFromBottom === null && nearBottom();
  const items = [
    ...sortedMessages().map((m) => ({ t: 'm', at: m.at, id: m.id, m })),
    ...systems.map((s) => ({ t: 's', at: s.at, id: s.id, s })),
  ].sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
  if (!items.length) {
    list.innerHTML = `<div class="empty"><div class="empty-emoji">👋</div><p>${loaded ? 'Aucun message pour l\'instant. Lance la discussion !' : 'Chargement des messages…'}</p></div>`;
    return;
  }
  const hidden = Math.max(0, items.length - showLimit);
  const reacts = reactionsByMsg();
  let html = hidden ? `<button class="older" data-act="older">Afficher ${Math.min(hidden, PAGE)} messages plus anciens</button>` : '';
  let lastDay = '';
  let prev = null;
  for (const it of items.slice(hidden)) {
    const d = new Date(it.at * 1000).toDateString();
    if (d !== lastDay) {
      lastDay = d;
      prev = null;
      html += `<div class="day">${d === new Date().toDateString() ? "Aujourd'hui" : dayFmt.format(it.at * 1000)}</div>`;
    }
    if (it.t === 's') {
      const u = who(it.s.pk);
      html += `<div class="sys"><span>${ICON.join}<b style="color:${nameColor(u.c)}">${esc(u.n)}</b> a rejoint le salon.</span><time>${hm(it.at)}</time></div>`;
      prev = null;
      continue;
    }
    const m = it.m;
    const first = !prev || prev.pk !== m.pk || m.r || m.at - prev.at > 420;
    html += msgHtml(m, first, reacts);
    prev = m;
  }
  const prevTop = list.scrollTop;
  list.innerHTML = html;
  if (keepFromBottom !== null) list.scrollTop = list.scrollHeight - keepFromBottom;
  else if (stick) { list.scrollTop = list.scrollHeight; $('jumpBtn').hidden = true; }
  else { list.scrollTop = prevTop; }
}

// ---------- membres, en-tête ----------
function renderMembers() {
  const t = now();
  for (const [k, u] of online) if (t - u.last > ONLINE_TTL) online.delete(k);
  if (profile.nick) online.set(pk, { ...(online.get(pk) || {}), last: t });
  const all = new Set([...profiles.keys(), ...online.keys()]);
  if (profile.nick) all.add(pk);
  const rows = [...all].map((p) => ({ p, u: who(p), on: online.has(p) }))
    .filter((r) => r.u.n && r.u.n !== 'anonyme' || r.on)
    .sort((a, b) => (b.on - a.on) || (a.p === pk ? -1 : b.p === pk ? 1 : a.u.n.localeCompare(b.u.n)));
  const nOn = rows.filter((r) => r.on).length;
  $('onlineCount').textContent = nOn;
  $('memberCount').textContent = rows.length;
  const li = (r) => `<li class="${r.on ? '' : 'off'}">${avatarHtml(r.u, 'sm')}<span class="m-name" style="color:${nameColor(r.u.c)}">${esc(r.u.n)} ${crown(r.u)}${r.p === pk ? ' <span class="you">(toi)</span>' : ''}</span><i class="st"></i></li>`;
  const on = rows.filter((r) => r.on), off = rows.filter((r) => !r.on);
  $('memberList').innerHTML = `<li class="sep">En ligne — ${on.length}</li>${on.map(li).join('')}`
    + (off.length ? `<li class="sep">Hors ligne — ${off.length}</li>${off.slice(0, 50).map(li).join('')}` : '');
  const typers = [...online.entries()].filter(([k, u]) => k !== pk && u.typingUntil > Date.now()).map(([k]) => who(k).n);
  $('typing').textContent = typers.length === 0 ? '' : typers.length === 1 ? `${typers[0]} est en train d'écrire…`
    : typers.length < 4 ? `${typers.join(', ')} écrivent…` : 'Plusieurs personnes écrivent…';
}
function updateStatus() {
  let up = 0;
  try { for (const ok of pool.listConnectionStatus().values()) if (ok) up++; } catch {}
  $('statusDot').className = 'dot ' + (up > 0 ? 'ok' : loaded ? 'bad' : '');
  $('statusText').textContent = up > 0 ? `Connecté · ${up}/${RELAYS.length} relais` : loaded ? 'Hors ligne' : 'Connexion…';
}
const updateTitle = () => { document.title = (unread ? `(${unread}) ` : '') + 'Bavard — chat'; };

// ---------- réseau ----------
const tagValue = (e, name) => (e.tags.find((t) => t[0] === name) || [])[1];
function onEvent(e) {
  const d = parseJson(e.content);
  if (!d) return;
  switch (e.kind) {
    case KIND_MSG: {
      const isNew = addMessage({ id: e.id, pk: e.pubkey, at: e.created_at, ...d });
      const u = online.get(e.pubkey);
      if (u) u.typingUntil = 0;
      if (isNew && loaded && e.pubkey !== pk && document.hidden) { unread++; updateTitle(); }
      break;
    }
    case KIND_REACT: addReaction({ msg: tagValue(e, 'e'), pk: e.pubkey, x: d.x, on: d.on, at: e.created_at }); break;
    case KIND_EDIT: addEdit({ msg: tagValue(e, 'e'), pk: e.pubkey, m: d.m, at: e.created_at }); break;
    case KIND_PROFILE: if (e.pubkey !== pk) upsertProfile(e.pubkey, d, e.created_at, true); break;
    case KIND_PRESENCE: {
      if (now() - e.created_at > ONLINE_TTL) return;
      const wasOnline = online.has(e.pubkey);
      online.set(e.pubkey, { last: Math.max(online.get(e.pubkey)?.last || 0, e.created_at), typingUntil: d.typing ? Date.now() + 5000 : 0 });
      if (e.pubkey !== pk) {
        const pr = profiles.get(e.pubkey);
        upsertProfile(e.pubkey, d, e.created_at, false);
        if (!wasOnline && joinsReady && now() - (lastJoin.get(e.pubkey) || 0) > 300) {
          lastJoin.set(e.pubkey, now());
          systems.push({ id: 'sys' + e.id, at: e.created_at, pk: e.pubkey });
          queueRender();
        }
      }
      renderMembers();
      break;
    }
  }
}

const sign = (kind, payload, tags = []) =>
  finalizeEvent({ kind, created_at: now(), tags: [['t', ROOM], ...tags], content: JSON.stringify(payload) }, sk);
const publish = (evt) => Promise.any(pool.publish(RELAYS, evt));
const me = () => ({ n: profile.nick, c: profile.color, e: profile.emoji, a: isAdmin ? 1 : 0 });

function sendPresence(typing = false) {
  if (profile.nick) publish(sign(KIND_PRESENCE, { ...me(), typing })).catch(() => {});
}
function sendProfile() {
  if (profile.nick) publish(sign(KIND_PROFILE, { ...me(), img: profile.img }, [['d', ROOM]])).catch(() => toast('Profil non envoyé (photo trop lourde ?)'));
}
async function sendMessage(text, reply) {
  const payload = { ...me(), m: text };
  const tags = [];
  if (reply) { payload.r = reply.id; payload.rq = truncate(textOf(reply), 140); tags.push(['e', reply.id]); }
  const evt = sign(KIND_MSG, payload, tags);
  addMessage({ id: evt.id, pk, ...payload, at: evt.created_at }, 'pending');
  render(0);
  const m = messages.get(evt.id);
  try { await publish(evt); m.status = ''; } catch { m.status = 'failed'; }
  queueRender();
}
function sendEdit(msg, text) {
  if (text === textOf(msg)) return;
  const evt = sign(KIND_EDIT, { m: text }, [['e', msg.id]]);
  addEdit({ msg: msg.id, pk, m: text, at: evt.created_at + 0.5 });
  publish(evt).catch(() => toast('Modification non envoyée'));
}
function toggleReaction(msgId, x) {
  const cur = reactions.get(`${msgId}|${pk}|${x}`);
  const on = !(cur && cur.on);
  const evt = sign(KIND_REACT, { x, on }, [['e', msgId]]);
  addReaction({ msg: msgId, pk, x, on, at: evt.created_at + 0.5 });
  publish(evt).catch(() => {});
}

async function loadArchive() {
  const base = `https://raw.githubusercontent.com/${REPO}/main/archive/`;
  const get = (f) => fetch(base + f, { cache: 'no-store' }).then((r) => (r.ok ? r.text() : '')).catch(() => '');
  const [msgs, reacts, eds, profs] = await Promise.all(['messages.jsonl', 'reactions.jsonl', 'edits.jsonl', 'profiles.json'].map(get));
  const lines = (s) => s.split('\n').map(parseJson).filter(Boolean);
  for (const o of lines(msgs)) addMessage(o);
  for (const o of lines(reacts)) addReaction(o);
  for (const o of lines(eds)) addEdit(o);
  for (const [p, d] of Object.entries(parseJson(profs) || {})) if (p !== pk) upsertProfile(p, d, d.at || 0, true);
}

function connect() {
  pool.subscribeMany(RELAYS, [
    { kinds: [KIND_MSG], '#t': [ROOM], limit: HISTORY },
    { kinds: [KIND_REACT, KIND_EDIT], '#t': [ROOM], limit: 2000 },
    { kinds: [KIND_PROFILE], '#t': [ROOM] },
    { kinds: [KIND_PRESENCE], '#t': [ROOM], since: now() - ONLINE_TTL },
  ], {
    onevent: onEvent,
    oneose() { loaded = true; queueRender(); updateStatus(); },
  });
  loadArchive();
  setTimeout(() => { loaded = true; queueRender(); }, 6000);
  setTimeout(() => { joinsReady = true; }, 8000);
  setInterval(() => sendPresence(), 20000);
  setInterval(() => { renderMembers(); updateStatus(); }, 2000);
}

// ---------- sélecteur d'emojis ----------
const pop = $('pickerPop');
let picker = null;
let pickerTarget = null;   // {type:'input'} | {type:'react', id}
async function getPicker() {
  if (picker) return picker;
  await import('https://cdn.jsdelivr.net/npm/emoji-picker-element@1.26.3/index.js');
  const fr = (await import('https://cdn.jsdelivr.net/npm/emoji-picker-element@1.26.3/i18n/fr.js')).default;
  picker = document.createElement('emoji-picker');
  picker.i18n = fr;
  picker.locale = 'fr';
  picker.dataSource = 'https://cdn.jsdelivr.net/npm/emoji-picker-element-data@1.8.0/fr/emojibase/data.json';
  picker.addEventListener('emoji-click', (e) => {
    const x = e.detail.unicode;
    if (!x) return;
    if (pickerTarget?.type === 'react') { toggleReaction(pickerTarget.id, x); closePicker(); }
    else {
      const inp = $('input');
      const s = inp.selectionStart ?? inp.value.length, en = inp.selectionEnd ?? s;
      inp.setRangeText(x, s, en, 'end');
      inp.focus();
    }
  });
  pop.appendChild(picker);
  return picker;
}
async function openPicker(anchor, target) {
  pickerTarget = target;
  try { await getPicker(); } catch { toast('Impossible de charger les emojis'); return; }
  picker.className = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  pop.hidden = false;
  const r = anchor.getBoundingClientRect();
  const w = pop.offsetWidth, h = pop.offsetHeight;
  pop.style.left = Math.max(10, Math.min(window.innerWidth - w - 10, target.type === 'input' ? r.left : r.right - w)) + 'px';
  pop.style.top = (r.top - h - 8 > 10 ? r.top - h - 8 : Math.min(window.innerHeight - h - 10, r.bottom + 8)) + 'px';
}
function closePicker() { pop.hidden = true; pickerTarget = null; }
document.addEventListener('pointerdown', (e) => {
  if (!pop.hidden && e.target instanceof Element && !pop.contains(e.target) && !e.target.closest('#emojiBtn,[data-act="react"]')) closePicker();
});
window.addEventListener('resize', closePicker);
$('emojiBtn').addEventListener('click', (e) => (pop.hidden || pickerTarget?.type !== 'input' ? openPicker(e.currentTarget, { type: 'input' }) : closePicker()));

// ---------- réponse / modification ----------
function setMode(m) {
  mode = m;
  const bar = $('replyBar');
  bar.hidden = !m;
  if (!m) { if ($('input').dataset.editing) { $('input').value = ''; delete $('input').dataset.editing; } return; }
  if (m.type === 'reply') {
    const u = who(m.msg.pk, m.msg);
    $('replyBarText').innerHTML = `Répondre à <b style="color:${nameColor(u.c)}">@${esc(u.n)}</b> — ${esc(truncate(textOf(m.msg), 90))}`;
  } else {
    $('replyBarText').innerHTML = '✏️ <b>Modification du message</b> — Échap pour annuler';
    $('input').value = textOf(m.msg);
    $('input').dataset.editing = '1';
  }
  $('input').focus();
}
$('replyCancel').addEventListener('click', () => setMode(null));

function jumpTo(id) {
  const all = sortedMessages();
  const idx = all.findIndex((m) => m.id === id);
  if (idx < 0) return;
  showLimit = Math.max(showLimit, all.length - idx + systems.length + 20);
  render(list.scrollHeight - list.scrollTop);
  const el = list.querySelector(`.msg[data-id="${id}"]`);
  if (!el) return;
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  el.classList.add('flash');
  setTimeout(() => el.classList.remove('flash'), 1400);
}

list.addEventListener('click', (e) => {
  const msgEl = e.target.closest('.msg');
  const id = msgEl?.dataset.id;
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (act === 'older') { showLimit += PAGE; render(list.scrollHeight - list.scrollTop); return; }
  if (act === 'reply') { setMode({ type: 'reply', msg: messages.get(id) }); return; }
  if (act === 'edit') { setMode({ type: 'edit', msg: messages.get(id) }); return; }
  if (act === 'react') { openPicker(e.target.closest('[data-act]'), { type: 'react', id }); return; }
  const quick = e.target.closest('[data-quick]');
  if (quick) { toggleReaction(id, quick.dataset.quick); return; }
  const chip = e.target.closest('[data-react]');
  if (chip) { toggleReaction(id, chip.dataset.react); return; }
  const jump = e.target.closest('[data-jump]');
  if (jump) { jumpTo(jump.dataset.jump); return; }
  if (msgEl && !e.target.closest('a')) {
    list.querySelectorAll('.msg.sel').forEach((x) => x !== msgEl && x.classList.remove('sel'));
    msgEl.classList.toggle('sel');
  }
});
list.addEventListener('dblclick', (e) => {
  const msgEl = e.target.closest('.msg');
  if (msgEl && !e.target.closest('button,a')) toggleReaction(msgEl.dataset.id, '❤️');
});
list.addEventListener('scroll', () => { if (!pop.hidden && pickerTarget?.type === 'react') closePicker(); $('jumpBtn').hidden = nearBottom(); });
$('jumpBtn').addEventListener('click', () => { list.scrollTop = list.scrollHeight; });

// ---------- saisie ----------
let lastTyping = 0;
$('input').addEventListener('input', () => {
  if (mode?.type !== 'edit' && Date.now() - lastTyping > 3000 && $('input').value.trim()) { lastTyping = Date.now(); sendPresence(true); }
});
$('input').addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { setMode(null); closePicker(); }
  if (e.key === 'ArrowUp' && !$('input').value) {
    const last = sortedMessages().reverse().find((m) => m.pk === pk);
    if (last) { e.preventDefault(); setMode({ type: 'edit', msg: last }); }
  }
});
$('composer').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('input').value.trim();
  if (!text) return;
  if (!profile.nick) { openProfile(); return; }
  $('input').value = '';
  lastTyping = 0;
  if (mode?.type === 'edit') sendEdit(mode.msg, text);
  else sendMessage(text, mode?.type === 'reply' ? mode.msg : null);
  delete $('input').dataset.editing;
  setMode(null);
  closePicker();
});

// ---------- profil (modale) ----------
let draft = { ...profile };
function renderDraft() {
  $('previewAvatar').innerHTML = avatarHtml({ n: cleanNick($('nickInput').value) || '?', c: draft.color, e: draft.emoji, img: draft.img }, 'xl');
  $('photoRemove').hidden = !draft.img;
  const custom = !COLORS.includes(draft.color);
  $('colorPicker').innerHTML = COLORS.map((c) => `<button type="button" class="swatch${c === draft.color ? ' on' : ''}" data-color="${c}" style="background:${c}" aria-label="Couleur ${c}"></button>`).join('')
    + `<label class="swatch custom${custom ? ' on' : ''}" title="Couleur perso"${custom ? ` style="background:${draft.color}"` : ''}><input type="color" id="customColor" value="${draft.color}"></label>`;
  $('emojiPicker').innerHTML = `<button type="button" class="emoji-opt none${!draft.emoji ? ' on' : ''}" data-emoji="">Aa</button>`
    + AVATAR_EMOJIS.map((x) => `<button type="button" class="emoji-opt${x === draft.emoji ? ' on' : ''}" data-emoji="${x}">${x}</button>`).join('');
}
function openProfile() {
  draft = { ...profile };
  $('nickInput').value = profile.nick;
  const editing = !!profile.nick;
  $('joinTitle').textContent = editing ? 'Ton profil' : 'Bienvenue sur Bavard';
  $('joinBtn').textContent = editing ? 'Enregistrer' : 'Rejoindre le chat';
  renderDraft();
  $('joinModal').hidden = false;
  closeDrawers();
  $('nickInput').focus();
}
$('colorPicker').addEventListener('click', (e) => { const b = e.target.closest('[data-color]'); if (b) { draft.color = b.dataset.color; renderDraft(); } });
$('colorPicker').addEventListener('input', (e) => {
  if (e.target.id !== 'customColor') return;
  draft.color = e.target.value;
  e.target.parentElement.style.background = draft.color;
  const a = $('previewAvatar').firstElementChild;
  if (a && !draft.img && !draft.emoji) a.style.background = draft.color;
});
$('colorPicker').addEventListener('change', (e) => { if (e.target.id === 'customColor') renderDraft(); });
$('emojiPicker').addEventListener('click', (e) => { const b = e.target.closest('[data-emoji]'); if (b) { draft.emoji = b.dataset.emoji; renderDraft(); } });
$('nickInput').addEventListener('input', renderDraft);
$('photoRemove').addEventListener('click', () => { draft.img = ''; renderDraft(); });
$('photoInput').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    const bmp = await createImageBitmap(f);
    const S = 128, side = Math.min(bmp.width, bmp.height);
    const cv = document.createElement('canvas');
    cv.width = cv.height = S;
    cv.getContext('2d').drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, S, S);
    let url = cv.toDataURL('image/webp', 0.8);
    if (!url.startsWith('data:image/webp')) url = cv.toDataURL('image/jpeg', 0.82);
    draft.img = url;
    renderDraft();
  } catch { toast('Image illisible'); }
});
$('joinForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const n = cleanNick($('nickInput').value);
  if (!n) return;
  const next = { nick: n, color: validColor(draft.color) ? draft.color : COLORS[0], emoji: cleanEmoji(draft.emoji), img: validImg(draft.img) ? draft.img : '' };
  const changed = JSON.stringify(profile) !== JSON.stringify(next);
  profile = next;
  store.set('bavard.profile', JSON.stringify(profile));
  $('joinModal').hidden = true;
  queueRender(); renderMembers();
  if (changed) sendProfile();
  sendPresence();
  $('input').focus();
});
$('joinModal').addEventListener('click', (e) => { if (e.target === $('joinModal') && profile.nick) $('joinModal').hidden = true; });
$('settingsBtn').addEventListener('click', openProfile);

// ---------- thème, lien, stats, tiroirs mobiles ----------
function applyThemeIcon() {
  const light = document.documentElement.dataset.theme === 'light';
  $('themeIcon').innerHTML = light ? ICON.moon : ICON.sun;
  if (picker) picker.className = light ? 'light' : 'dark';
}
$('themeBtn').addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  const swap = () => {
    document.documentElement.dataset.theme = next;
    applyThemeIcon();
    render(); renderMembers();
  };
  store.set('bavard.theme', next, true);
  closePicker();
  // Fondu doux entre les deux thèmes (View Transitions si dispo, sinon transitions CSS)
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(swap);
  else {
    document.documentElement.classList.add('theme-anim');
    swap();
    setTimeout(() => document.documentElement.classList.remove('theme-anim'), 700);
  }
});
applyThemeIcon();

$('copyBtn').addEventListener('click', async () => {
  const url = location.origin + location.pathname;
  try { await navigator.clipboard.writeText(url); toast('Lien copié !'); } catch { prompt('Copie ce lien :', url); }
});

$('statsBtn').addEventListener('click', () => {
  const all = sortedMessages();
  const mine = all.filter((m) => m.pk === pk).length;
  const nReacts = [...reactions.values()].filter((r) => r.on).length;
  const authors = new Set(all.map((m) => m.pk)).size;
  const first = all[0] ? new Date(all[0].at * 1000).toLocaleDateString('fr-FR') : '—';
  $('statsBody').innerHTML = [[all.length, 'messages'], [mine, 'envoyés par toi'], [authors, 'participants'], [nReacts, 'réactions'], [first, 'premier message'], [online.size, 'en ligne']]
    .map(([v, l]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join('');
  $('statsModal').hidden = false;
  closeDrawers();
});
$('statsClose').addEventListener('click', () => { $('statsModal').hidden = true; });
$('statsModal').addEventListener('click', (e) => { if (e.target === $('statsModal')) $('statsModal').hidden = true; });

function closeDrawers() { $('members').classList.remove('open'); $('scrim').classList.remove('show'); }
$('membersBtn').addEventListener('click', () => {
  const open = !$('members').classList.contains('open');
  closeDrawers();
  if (open) { $('members').classList.add('open'); $('scrim').classList.add('show'); }
});
$('scrim').addEventListener('click', closeDrawers);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { unread = 0; updateTitle(); } });

// ---------- mot de passe (redemandé à chaque ouverture / rechargement) ----------
async function sha256(s) { return toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))); }
function startChat(h) {
  isAdmin = h === ADMIN_HASH;
  $('adminBadge').hidden = !isAdmin;
  connect();
  if (profile.nick) { sendPresence(); sendProfile(); } else openProfile();
  renderMembers();
}
{
  $('gate').hidden = false;
  $('gateInput').focus();
  $('gateForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if ($('gateInput').disabled) return;
    const h = await sha256($('gateInput').value.toLowerCase().replace(/\s+/g, ''));
    if (h === PASS_HASH || h === ADMIN_HASH) {
      $('gate').hidden = true;
      startChat(h);
      return;
    }
    const card = $('gateForm');
    card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
    $('gateInput').value = '';
    $('gateInput').disabled = $('gateBtn').disabled = true;
    let left = 5;
    const msg = $('gateMsg');
    msg.className = 'bad';
    const tick = () => {
      if (left <= 0) {
        msg.className = ''; msg.innerHTML = '&nbsp;';
        $('gateInput').disabled = $('gateBtn').disabled = false;
        $('gateBtn').textContent = 'Entrer';
        $('gateInput').focus();
        return;
      }
      msg.textContent = `Mauvais mot de passe. Réessaie dans ${left}s…`;
      $('gateBtn').textContent = `${left}s`;
      left--;
      setTimeout(tick, 1000);
    };
    tick();
  });
}
