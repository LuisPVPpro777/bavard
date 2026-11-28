// Bavard — un seul chat global, 100 % statique (GitHub Pages).
// Le temps réel passe par des relais publics Nostr : pas de serveur à héberger,
// l'historique est conservé par les relais.
import { SimplePool, generateSecretKey, getPublicKey, finalizeEvent } from 'https://cdn.jsdelivr.net/npm/nostr-tools@2.7.2/+esm';

const RELAYS = [
  'wss://relay.damus.io',
  'wss://nos.lol',
  'wss://relay.primal.net',
  'wss://offchain.pub',
];
const ROOM = 'bavard-global-chat-v1';   // l'unique salon
const KIND_MSG = 4269;                   // événement stocké (messages)
const KIND_PRESENCE = 24269;             // événement éphémère (présence / "écrit…")
const HISTORY = 200;
const ONLINE_TTL = 60;                   // secondes

// ---------- utilitaires ----------
const $ = (id) => document.getElementById(id);
const now = () => Math.floor(Date.now() / 1000);
const toHex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const fromHex = (h) => new Uint8Array(h.match(/.{2}/g).map((x) => parseInt(x, 16)));
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
};
const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const linkify = (s) => escapeHtml(s).replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)"']/g, (u) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
const hue = (pk) => parseInt(pk.slice(0, 6), 16) % 360;
const avatarStyle = (pk) => `background: linear-gradient(135deg, hsl(${hue(pk)} 70% 55%), hsl(${(hue(pk) + 40) % 360} 70% 45%))`;
const cleanNick = (n) => String(n || '').replace(/\s+/g, ' ').trim().slice(0, 24);
const timeFmt = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const dayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

// ---------- identité ----------
let skHex = store.get('bavard.sk');
if (!skHex || skHex.length !== 64) { skHex = toHex(generateSecretKey()); store.set('bavard.sk', skHex); }
const sk = fromHex(skHex);
const pk = getPublicKey(sk);
let nick = cleanNick(store.get('bavard.nick'));

// ---------- état ----------
const pool = new SimplePool();
const messages = new Map();   // id -> {id, pk, nick, text, at, status}
const online = new Map();     // pk -> {nick, last, typingUntil}
let loaded = false;
let unread = 0;

// ---------- rendu ----------
const list = $('messages');
let renderQueued = false;
function queueRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => { renderQueued = false; render(); });
}

function nearBottom() { return list.scrollHeight - list.scrollTop - list.clientHeight < 120; }

function render() {
  const stick = nearBottom();
  const sorted = [...messages.values()].sort((a, b) => a.at - b.at || a.id.localeCompare(b.id)).slice(-HISTORY * 2);
  if (!sorted.length) {
    list.innerHTML = `<div class="empty"><div class="empty-emoji">👋</div><p>${loaded ? 'Aucun message pour l\'instant. Lance la discussion !' : 'Chargement des messages…'}</p></div>`;
    return;
  }
  let html = '';
  let lastDay = '';
  let group = null;
  const flush = () => {
    if (!group) return;
    const me = group.pk === pk;
    html += `<div class="group${me ? ' me' : ''}">
      <div class="avatar" style="${avatarStyle(group.pk)}">${escapeHtml(group.nick[0] || '?')}</div>
      <div class="body"><div class="meta"><b>${escapeHtml(group.nick)}${me ? ' (toi)' : ''}</b><span>${timeFmt.format(group.at * 1000)}</span></div>
      ${group.items.map((m) => `<div class="bubble ${m.status || ''}" title="${timeFmt.format(m.at * 1000)}">${linkify(m.text)}</div>`).join('')}
      </div></div>`;
    group = null;
  };
  for (const m of sorted) {
    const d = new Date(m.at * 1000).toDateString();
    if (d !== lastDay) {
      flush();
      lastDay = d;
      const label = d === new Date().toDateString() ? "Aujourd'hui" : dayFmt.format(m.at * 1000);
      html += `<div class="day"><span>${label}</span></div>`;
    }
    if (group && group.pk === m.pk && group.nick === m.nick && m.at - group.lastAt < 300) {
      group.items.push(m);
      group.lastAt = m.at;
    } else {
      flush();
      group = { pk: m.pk, nick: m.nick, at: m.at, lastAt: m.at, items: [m] };
    }
  }
  flush();
  list.innerHTML = html;
  if (stick) { list.scrollTop = list.scrollHeight; $('jumpBtn').hidden = true; }
  else $('jumpBtn').hidden = false;
}

function renderUsers() {
  const t = now();
  for (const [k, u] of online) if (t - u.last > ONLINE_TTL) online.delete(k);
  if (nick) online.set(pk, { ...(online.get(pk) || {}), nick, last: t });
  const users = [...online.entries()].sort((a, b) => (a[0] === pk ? -1 : b[0] === pk ? 1 : a[1].nick.localeCompare(b[1].nick)));
  $('onlineCount').textContent = users.length;
  $('userList').innerHTML = users.map(([k, u]) => `<li><div class="avatar" style="${avatarStyle(k)}">${escapeHtml(u.nick[0] || '?')}</div>
    <span>${escapeHtml(u.nick)}</span>${k === pk ? '<em>toi</em>' : ''}</li>`).join('');
  const typers = users.filter(([k, u]) => k !== pk && u.typingUntil > Date.now()).map(([, u]) => u.nick);
  $('typing').textContent = typers.length === 0 ? '' : typers.length === 1 ? `${typers[0]} est en train d'écrire…`
    : typers.length < 4 ? `${typers.join(', ')} écrivent…` : 'Plusieurs personnes écrivent…';
}

function updateStatus() {
  let up = 0;
  try { for (const ok of pool.listConnectionStatus().values()) if (ok) up++; } catch {}
  const dot = $('statusDot');
  dot.className = 'dot ' + (up > 0 ? 'ok' : loaded ? 'bad' : '');
  $('statusText').textContent = up > 0 ? `Connecté · ${up}/${RELAYS.length} relais` : loaded ? 'Hors ligne' : 'Connexion…';
}

function updateTitle() {
  document.title = (unread ? `(${unread}) ` : '') + 'Bavard — chat global';
}

// ---------- réseau ----------
function parse(content) {
  try {
    const d = JSON.parse(content);
    return { n: cleanNick(d.n) || 'anonyme', m: typeof d.m === 'string' ? d.m.slice(0, 500) : '', typing: !!d.typing };
  } catch { return null; }
}

function onEvent(e) {
  const d = parse(e.content);
  if (!d) return;
  if (e.kind === KIND_MSG) {
    const known = messages.get(e.id);
    if (known) { if (known.status) { known.status = ''; queueRender(); } return; }
    if (!d.m.trim()) return;
    messages.set(e.id, { id: e.id, pk: e.pubkey, nick: d.n, text: d.m, at: Math.min(e.created_at, now() + 60), status: '' });
    const u = online.get(e.pubkey);
    if (u) u.typingUntil = 0;
    if (loaded && e.pubkey !== pk && document.hidden) { unread++; updateTitle(); }
    queueRender();
  } else if (e.kind === KIND_PRESENCE) {
    if (now() - e.created_at > ONLINE_TTL) return;
    const prev = online.get(e.pubkey) || {};
    online.set(e.pubkey, { nick: d.n, last: Math.max(prev.last || 0, e.created_at), typingUntil: d.typing ? Date.now() + 5000 : 0 });
    renderUsers();
  }
}

function sign(kind, payload) {
  return finalizeEvent({ kind, created_at: now(), tags: [['t', ROOM]], content: JSON.stringify(payload) }, sk);
}

async function publish(evt) {
  return Promise.any(pool.publish(RELAYS, evt));
}

function sendPresence(typing = false) {
  if (!nick) return;
  publish(sign(KIND_PRESENCE, { n: nick, typing })).catch(() => {});
}

async function sendMessage(text) {
  const evt = sign(KIND_MSG, { n: nick, m: text });
  const m = { id: evt.id, pk, nick, text, at: evt.created_at, status: 'pending' };
  messages.set(evt.id, m);
  list.scrollTop = list.scrollHeight;
  render();
  try { await publish(evt); m.status = ''; }
  catch { m.status = 'failed'; }
  render();
}

pool.subscribeMany(RELAYS, [
  { kinds: [KIND_MSG], '#t': [ROOM], limit: HISTORY },
  { kinds: [KIND_PRESENCE], '#t': [ROOM], since: now() - ONLINE_TTL },
], {
  onevent: onEvent,
  oneose() { loaded = true; queueRender(); updateStatus(); },
});
setTimeout(() => { loaded = true; queueRender(); }, 6000);

// ---------- UI ----------
function setNick(n) {
  nick = cleanNick(n);
  store.set('bavard.nick', nick);
  $('nickLabel').textContent = nick;
  renderUsers();
  sendPresence();
}

$('joinForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const n = cleanNick($('nickInput').value);
  if (!n) return;
  setNick(n);
  $('joinModal').hidden = true;
  $('input').focus();
});

$('nickBtn').addEventListener('click', () => {
  $('nickInput').value = nick;
  $('joinModal').hidden = false;
  $('nickInput').select();
});

$('usersToggle').addEventListener('click', () => $('users').classList.toggle('open'));
$('jumpBtn').addEventListener('click', () => { list.scrollTop = list.scrollHeight; $('jumpBtn').hidden = true; });
list.addEventListener('scroll', () => { if (nearBottom()) $('jumpBtn').hidden = true; });

let lastTyping = 0;
$('input').addEventListener('input', () => {
  if (Date.now() - lastTyping > 3000 && $('input').value.trim() && !$('input').value.startsWith('/')) {
    lastTyping = Date.now();
    sendPresence(true);
  }
});

$('composer').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('input').value.trim();
  if (!text) return;
  if (!nick) { $('joinModal').hidden = false; return; }
  $('input').value = '';
  lastTyping = 0;
  const cmd = text.match(/^\/nick\s+(.+)/i);
  if (cmd) { setNick(cmd[1]); return; }
  if (/^\/\S+$/.test(text)) { $('input').value = text; $('input').placeholder = 'Commande inconnue — essaie /nick pseudo'; return; }
  sendMessage(text);
});

document.addEventListener('visibilitychange', () => { if (!document.hidden) { unread = 0; updateTitle(); } });

if (nick) {
  $('joinModal').hidden = true;
  $('nickLabel').textContent = nick;
  sendPresence();
}

setInterval(() => sendPresence(), 20000);
setInterval(() => { renderUsers(); updateStatus(); }, 2000);
renderUsers();
