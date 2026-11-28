// Bavard — un seul chat global, 100 % statique (GitHub Pages).
// Temps réel : relais publics Nostr. Archive permanente : le bot GitHub Actions
// (scripts/archive.mjs) copie tout dans le dépôt (chat.txt + archive/*.jsonl).
import { SimplePool, generateSecretKey, getPublicKey, finalizeEvent } from 'https://cdn.jsdelivr.net/npm/nostr-tools@2.7.2/+esm';

const RELAYS = [
  'wss://relay.damus.io',
  'wss://nos.lol',
  'wss://relay.primal.net',
  'wss://offchain.pub',
];
const ROOM = 'bavard-global-chat-v1';    // l'unique salon
const REPO = 'LuisPVPpro777/bavard';      // où le bot range l'archive
const KIND_MSG = 4269;                    // message (stocké)
const KIND_REACT = 4270;                  // réaction (stockée)
const KIND_PRESENCE = 24269;              // présence / "écrit…" (éphémère)
const HISTORY = 200;
const ONLINE_TTL = 60;
const PAGE = 300;

const COLORS = ['#6c5ce7', '#a66cff', '#e84393', '#e17055', '#f39c12', '#00b894', '#00cec9', '#0984e3', '#636e72'];
const AVATAR_EMOJIS = ['🦊', '🐱', '🐼', '🐸', '🦄', '🐙', '👾', '🤖', '🔥', '⭐', '🍕', '🎮', '🌈', '💀', '😎', '🐧'];
const QUICK_REACTS = ['👍', '❤️', '😂', '😮', '😢', '🔥', '👀', '🎉', '💯', '🙏', '😡', '🤔', '👏', '💀', '🤣', '😍'];

// ---------- utilitaires ----------
const $ = (id) => document.getElementById(id);
const now = () => Math.floor(Date.now() / 1000);
const toHex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const fromHex = (h) => new Uint8Array(h.match(/.{2}/g).map((x) => parseInt(x, 16)));
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
};
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const linkify = (s) => escapeHtml(s).replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)"']/g, (u) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
const hue = (pk) => parseInt(pk.slice(0, 6), 16) % 360;
const cleanNick = (n) => String(n || '').replace(/\s+/g, ' ').trim().slice(0, 24);
const validColor = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
const cleanEmoji = (e) => (typeof e === 'string' && e.length <= 16 && !/[\s<>]/.test(e) ? e : '');
const isId = (id) => typeof id === 'string' && /^[0-9a-f]{64}$/.test(id);
const truncate = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const timeFmt = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const dayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

function avatarHtml(pk, c, e, n, extra = '') {
  const bg = validColor(c) ? c : `hsl(${hue(pk)} 65% 52%)`;
  return `<div class="avatar ${extra}" style="background:${bg}">${escapeHtml(e || (n || '?')[0])}</div>`;
}

// ---------- identité + profil (enregistrés sur l'appareil) ----------
let skHex = store.get('bavard.sk');
if (!skHex || skHex.length !== 64) { skHex = toHex(generateSecretKey()); store.set('bavard.sk', skHex); }
const sk = fromHex(skHex);
const pk = getPublicKey(sk);

let profile = { nick: '', color: COLORS[0], emoji: '' };
try { Object.assign(profile, JSON.parse(store.get('bavard.profile') || '{}')); } catch {}
if (!profile.nick) profile.nick = cleanNick(store.get('bavard.nick'));
if (!validColor(profile.color)) profile.color = COLORS[0];
profile.emoji = cleanEmoji(profile.emoji);

// ---------- état ----------
const pool = new SimplePool();
const messages = new Map();   // id -> {id, pk, n, m, c, e, r, rq, at, status}
const reactions = new Map();  // `${msg}|${pk}|${x}` -> {msg, pk, x, on, at}
const online = new Map();     // pk -> {n, c, e, last, typingUntil}
const nickOf = new Map();     // pk -> pseudo connu le plus récent
let loaded = false;
let unread = 0;
let showLimit = PAGE;
let replyTo = null;

// ---------- ajout de données ----------
function addMessage(o, status = '') {
  if (!isId(o.id) || typeof o.m !== 'string' || !o.m.trim()) return;
  const known = messages.get(o.id);
  if (known) { if (known.status) { known.status = ''; queueRender(); } return; }
  messages.set(o.id, {
    id: o.id, pk: o.pk, n: cleanNick(o.n) || 'anonyme', m: o.m.slice(0, 500),
    c: validColor(o.c) ? o.c : '', e: cleanEmoji(o.e),
    r: isId(o.r) ? o.r : '', rq: typeof o.rq === 'string' ? o.rq.slice(0, 140) : '',
    at: Math.min(o.at, now() + 60), status,
  });
  nickOf.set(o.pk, cleanNick(o.n) || 'anonyme');
  queueRender();
}

function addReaction(o) {
  if (!isId(o.msg) || !cleanEmoji(o.x)) return;
  const key = `${o.msg}|${o.pk}|${o.x}`;
  const prev = reactions.get(key);
  if (prev && prev.at > o.at) return;
  reactions.set(key, { msg: o.msg, pk: o.pk, x: o.x, on: o.on !== false, at: o.at });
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

// ---------- rendu ----------
const list = $('messages');
let renderQueued = false;
function queueRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => { renderQueued = false; render(); });
}
const nearBottom = () => list.scrollHeight - list.scrollTop - list.clientHeight < 120;

function msgHtml(m, reacts) {
  let quote = '';
  if (m.r) {
    const q = messages.get(m.r);
    quote = `<button class="quote" data-jump="${m.r}"><b>${escapeHtml(q ? q.n : '↩')}</b>${escapeHtml(truncate(q ? q.m : (m.rq || 'message'), 120))}</button>`;
  }
  let chips = '';
  const rs = reacts.get(m.id);
  if (rs && rs.size) {
    chips = '<div class="reacts">' + [...rs.entries()].map(([x, pks]) => {
      const names = pks.map((p) => (p === pk ? 'toi' : nickOf.get(p) || 'anonyme')).join(', ');
      return `<button class="chip${pks.includes(pk) ? ' mine' : ''}" data-react="${escapeHtml(x)}" title="${escapeHtml(names)}">${escapeHtml(x)}<b>${pks.length}</b></button>`;
    }).join('') + '</div>';
  }
  return `<div class="msg" data-id="${m.id}">${quote}
    <div class="row"><div class="bubble ${m.status}" title="${timeFmt.format(m.at * 1000)}">${linkify(m.m)}</div>
      <div class="actions"><button data-act="reply" title="Répondre">↩</button><button data-act="react" title="Réagir">☺</button></div></div>
    ${chips}</div>`;
}

function render(keepFromBottom = null) {
  const stick = keepFromBottom === null && nearBottom();
  const sorted = [...messages.values()].sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
  if (!sorted.length) {
    list.innerHTML = `<div class="empty"><div class="empty-emoji">👋</div><p>${loaded ? 'Aucun message pour l\'instant. Lance la discussion !' : 'Chargement des messages…'}</p></div>`;
    return;
  }
  const hidden = Math.max(0, sorted.length - showLimit);
  const reacts = reactionsByMsg();
  let html = hidden ? `<button class="older" data-act="older">Afficher ${Math.min(hidden, PAGE)} messages plus anciens</button>` : '';
  let lastDay = '';
  let group = null;
  const flush = () => {
    if (!group) return;
    const me = group.pk === pk;
    html += `<div class="group${me ? ' me' : ''}">
      ${avatarHtml(group.pk, group.c, group.e, group.n)}
      <div class="body"><div class="meta"><b>${escapeHtml(group.n)}${me ? ' (toi)' : ''}</b><span>${timeFmt.format(group.at * 1000)}</span></div>
      ${group.items.map((m) => msgHtml(m, reacts)).join('')}
      </div></div>`;
    group = null;
  };
  for (const m of sorted.slice(hidden)) {
    const d = new Date(m.at * 1000).toDateString();
    if (d !== lastDay) {
      flush();
      lastDay = d;
      const label = d === new Date().toDateString() ? "Aujourd'hui" : dayFmt.format(m.at * 1000);
      html += `<div class="day"><span>${label}</span></div>`;
    }
    if (group && group.pk === m.pk && group.n === m.n && group.c === m.c && group.e === m.e && m.at - group.lastAt < 300) {
      group.items.push(m);
      group.lastAt = m.at;
    } else {
      flush();
      group = { pk: m.pk, n: m.n, c: m.c, e: m.e, at: m.at, lastAt: m.at, items: [m] };
    }
  }
  flush();
  const prevTop = list.scrollTop;
  list.innerHTML = html;
  if (keepFromBottom !== null) list.scrollTop = list.scrollHeight - keepFromBottom;
  else if (stick) { list.scrollTop = list.scrollHeight; $('jumpBtn').hidden = true; }
  else { list.scrollTop = prevTop; $('jumpBtn').hidden = false; }
}

function renderUsers() {
  const t = now();
  for (const [k, u] of online) if (t - u.last > ONLINE_TTL) online.delete(k);
  if (profile.nick) online.set(pk, { ...(online.get(pk) || {}), n: profile.nick, c: profile.color, e: profile.emoji, last: t });
  const users = [...online.entries()].sort((a, b) => (a[0] === pk ? -1 : b[0] === pk ? 1 : a[1].n.localeCompare(b[1].n)));
  $('onlineCount').textContent = users.length;
  $('userList').innerHTML = users.map(([k, u]) => `<li>${avatarHtml(k, u.c, u.e, u.n)}
    <span>${escapeHtml(u.n)}</span>${k === pk ? '<em>toi</em>' : ''}</li>`).join('');
  const typers = users.filter(([k, u]) => k !== pk && u.typingUntil > Date.now()).map(([, u]) => u.n);
  $('typing').textContent = typers.length === 0 ? '' : typers.length === 1 ? `${typers[0]} est en train d'écrire…`
    : typers.length < 4 ? `${typers.join(', ')} écrivent…` : 'Plusieurs personnes écrivent…';
}

function renderMe() {
  const a = $('meAvatar');
  a.style.background = profile.color;
  a.textContent = profile.emoji || (profile.nick || '?')[0];
  $('nickLabel').textContent = profile.nick || '…';
}

function updateStatus() {
  let up = 0;
  try { for (const ok of pool.listConnectionStatus().values()) if (ok) up++; } catch {}
  $('statusDot').className = 'dot ' + (up > 0 ? 'ok' : loaded ? 'bad' : '');
  $('statusText').textContent = up > 0 ? `Connecté · ${up}/${RELAYS.length} relais` : loaded ? 'Hors ligne' : 'Connexion…';
}
const updateTitle = () => { document.title = (unread ? `(${unread}) ` : '') + 'Bavard — chat global'; };

// ---------- réseau ----------
function parseJson(s) { try { const d = JSON.parse(s); return d && typeof d === 'object' ? d : null; } catch { return null; } }
const tagValue = (e, name) => (e.tags.find((t) => t[0] === name) || [])[1];

function onEvent(e) {
  const d = parseJson(e.content);
  if (!d) return;
  if (e.kind === KIND_MSG) {
    const isNew = !messages.has(e.id);
    addMessage({ id: e.id, pk: e.pubkey, n: d.n, m: d.m, c: d.c, e: d.e, r: d.r, rq: d.rq, at: e.created_at });
    const u = online.get(e.pubkey);
    if (u) u.typingUntil = 0;
    if (isNew && loaded && e.pubkey !== pk && document.hidden) { unread++; updateTitle(); }
  } else if (e.kind === KIND_REACT) {
    addReaction({ msg: tagValue(e, 'e'), pk: e.pubkey, x: d.x, on: d.on, at: e.created_at });
  } else if (e.kind === KIND_PRESENCE) {
    if (now() - e.created_at > ONLINE_TTL) return;
    const prev = online.get(e.pubkey) || {};
    online.set(e.pubkey, {
      n: cleanNick(d.n) || 'anonyme', c: validColor(d.c) ? d.c : '', e: cleanEmoji(d.e),
      last: Math.max(prev.last || 0, e.created_at), typingUntil: d.typing ? Date.now() + 5000 : 0,
    });
    nickOf.set(e.pubkey, cleanNick(d.n) || 'anonyme');
    renderUsers();
  }
}

const sign = (kind, payload, tags = []) =>
  finalizeEvent({ kind, created_at: now(), tags: [['t', ROOM], ...tags], content: JSON.stringify(payload) }, sk);
const publish = (evt) => Promise.any(pool.publish(RELAYS, evt));

function sendPresence(typing = false) {
  if (!profile.nick) return;
  publish(sign(KIND_PRESENCE, { n: profile.nick, c: profile.color, e: profile.emoji, typing })).catch(() => {});
}

async function sendMessage(text, reply) {
  const payload = { n: profile.nick, m: text, c: profile.color, e: profile.emoji };
  const tags = [];
  if (reply) { payload.r = reply.id; payload.rq = truncate(reply.m, 140); tags.push(['e', reply.id]); }
  const evt = sign(KIND_MSG, payload, tags);
  addMessage({ id: evt.id, pk, ...payload, at: evt.created_at }, 'pending');
  render(0);
  const m = messages.get(evt.id);
  try { await publish(evt); m.status = ''; } catch { m.status = 'failed'; }
  queueRender();
}

function toggleReaction(msgId, x) {
  if (!profile.nick) { openProfile(); return; }
  const cur = reactions.get(`${msgId}|${pk}|${x}`);
  const on = !(cur && cur.on);
  const evt = sign(KIND_REACT, { x, on }, [['e', msgId]]);
  addReaction({ msg: msgId, pk, x, on, at: evt.created_at + 0.5 });
  publish(evt).catch(() => {});
}

async function loadArchive() {
  const base = `https://raw.githubusercontent.com/${REPO}/main/archive/`;
  const get = (f) => fetch(base + f, { cache: 'no-store' }).then((r) => (r.ok ? r.text() : '')).catch(() => '');
  const [msgs, reacts] = await Promise.all([get('messages.jsonl'), get('reactions.jsonl')]);
  for (const line of msgs.split('\n')) { const o = parseJson(line); if (o) addMessage(o); }
  for (const line of reacts.split('\n')) { const o = parseJson(line); if (o) addReaction(o); }
}

pool.subscribeMany(RELAYS, [
  { kinds: [KIND_MSG], '#t': [ROOM], limit: HISTORY },
  { kinds: [KIND_REACT], '#t': [ROOM], limit: 1000 },
  { kinds: [KIND_PRESENCE], '#t': [ROOM], since: now() - ONLINE_TTL },
], {
  onevent: onEvent,
  oneose() { loaded = true; queueRender(); updateStatus(); },
});
loadArchive();
setTimeout(() => { loaded = true; queueRender(); }, 6000);

// ---------- profil (modale) ----------
let draft = { ...profile };
function renderDraft() {
  const a = $('previewAvatar');
  a.style.background = draft.color;
  a.textContent = draft.emoji || (cleanNick($('nickInput').value) || '?')[0];
  const custom = !COLORS.includes(draft.color);
  $('colorPicker').innerHTML = COLORS.map((c) => `<button type="button" class="swatch${c === draft.color ? ' on' : ''}" data-color="${c}" style="background:${c}" aria-label="Couleur ${c}"></button>`).join('')
    + `<label class="swatch custom${custom ? ' on' : ''}" title="Couleur perso"><input type="color" id="customColor" value="${draft.color}"></label>`;
  $('emojiPicker').innerHTML = `<button type="button" class="emoji-opt none${!draft.emoji ? ' on' : ''}" data-emoji="">Aa</button>`
    + AVATAR_EMOJIS.map((e) => `<button type="button" class="emoji-opt${e === draft.emoji ? ' on' : ''}" data-emoji="${e}">${e}</button>`).join('');
}
function openProfile() {
  draft = { ...profile };
  $('nickInput').value = profile.nick;
  const editing = !!profile.nick;
  $('joinTitle').textContent = editing ? 'Ton profil' : 'Bienvenue sur Bavard';
  $('joinBtn').textContent = editing ? 'Enregistrer' : 'Rejoindre le chat';
  renderDraft();
  $('joinModal').hidden = false;
  $('nickInput').focus();
}
$('colorPicker').addEventListener('click', (e) => {
  const b = e.target.closest('[data-color]');
  if (b) { draft.color = b.dataset.color; renderDraft(); }
});
$('colorPicker').addEventListener('input', (e) => {
  if (e.target.id === 'customColor') {
    draft.color = e.target.value;
    $('previewAvatar').style.background = draft.color;
    e.target.parentElement.style.background = draft.color;
  }
});
$('colorPicker').addEventListener('change', (e) => { if (e.target.id === 'customColor') renderDraft(); });
$('emojiPicker').addEventListener('click', (e) => {
  const b = e.target.closest('[data-emoji]');
  if (b) { draft.emoji = b.dataset.emoji; renderDraft(); }
});
$('nickInput').addEventListener('input', () => { if (!draft.emoji) $('previewAvatar').textContent = (cleanNick($('nickInput').value) || '?')[0]; });
$('joinForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const n = cleanNick($('nickInput').value);
  if (!n) return;
  profile = { nick: n, color: validColor(draft.color) ? draft.color : COLORS[0], emoji: cleanEmoji(draft.emoji) };
  store.set('bavard.profile', JSON.stringify(profile));
  $('joinModal').hidden = true;
  renderMe();
  renderUsers();
  sendPresence();
  $('input').focus();
});
$('joinModal').addEventListener('click', (e) => { if (e.target === $('joinModal') && profile.nick) $('joinModal').hidden = true; });
$('nickBtn').addEventListener('click', openProfile);

// ---------- réponses + réactions ----------
const pop = $('reactPop');
pop.innerHTML = QUICK_REACTS.map((x) => `<button type="button" data-x="${x}">${x}</button>`).join('');
let popFor = null;
function openPop(btn, msgId) {
  popFor = msgId;
  pop.hidden = false;
  const r = btn.getBoundingClientRect();
  const w = pop.offsetWidth, h = pop.offsetHeight;
  pop.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
  pop.style.top = (r.top - h - 8 > 8 ? r.top - h - 8 : r.bottom + 8) + 'px';
}
const closePop = () => { pop.hidden = true; popFor = null; };
pop.addEventListener('click', (e) => {
  const b = e.target.closest('[data-x]');
  if (b && popFor) toggleReaction(popFor, b.dataset.x);
  closePop();
});
document.addEventListener('click', (e) => { if (!pop.hidden && !pop.contains(e.target) && !e.target.closest('[data-act="react"]')) closePop(); });
list.addEventListener('scroll', () => { closePop(); if (nearBottom()) $('jumpBtn').hidden = true; });

function setReply(m) {
  replyTo = m;
  $('replyBar').hidden = !m;
  if (m) {
    $('replyNick').textContent = m.n;
    $('replyText').textContent = truncate(m.m, 100);
    $('input').focus();
  }
}
$('replyCancel').addEventListener('click', () => setReply(null));

function jumpTo(id) {
  const sorted = [...messages.values()].sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
  const idx = sorted.findIndex((m) => m.id === id);
  if (idx < 0) return;
  showLimit = Math.max(showLimit, sorted.length - idx + 20);
  render(list.scrollHeight - list.scrollTop);
  const el = list.querySelector(`.msg[data-id="${id}"]`);
  if (!el) return;
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  el.classList.add('flash');
  setTimeout(() => el.classList.remove('flash'), 1200);
}

list.addEventListener('click', (e) => {
  const msgEl = e.target.closest('.msg');
  const id = msgEl && msgEl.dataset.id;
  const act = e.target.closest('[data-act]');
  if (act && act.dataset.act === 'older') { showLimit += PAGE; render(list.scrollHeight - list.scrollTop); return; }
  if (act && act.dataset.act === 'reply') { setReply(messages.get(id)); return; }
  if (act && act.dataset.act === 'react') { popFor === id ? closePop() : openPop(act, id); return; }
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

// ---------- composer ----------
$('usersToggle').addEventListener('click', () => $('users').classList.toggle('open'));
$('jumpBtn').addEventListener('click', () => { list.scrollTop = list.scrollHeight; $('jumpBtn').hidden = true; });

let lastTyping = 0;
$('input').addEventListener('input', () => {
  if (Date.now() - lastTyping > 3000 && $('input').value.trim()) { lastTyping = Date.now(); sendPresence(true); }
});
$('input').addEventListener('keydown', (e) => { if (e.key === 'Escape') setReply(null); });

$('composer').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('input').value.trim();
  if (!text) return;
  if (!profile.nick) { openProfile(); return; }
  $('input').value = '';
  lastTyping = 0;
  sendMessage(text, replyTo);
  setReply(null);
});

document.addEventListener('visibilitychange', () => { if (!document.hidden) { unread = 0; updateTitle(); } });

// ---------- mot de passe (vérifié côté navigateur, mémorisé sur l'appareil) ----------
const PASS_HASH = 'def3dbde4335b90fe4064ab7885d125e11024affc93d92c0788a0c3257e26cb4';
async function sha256(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return toHex(new Uint8Array(buf));
}
const ADMIN_HASH = '6b3115fa375e5296362e570cbb33f670f4b4335572cc6ebd2daf96ea459e1975';
let isAdmin = false;   // mode admin : rien de spécial pour l'instant
function startChat() {
  isAdmin = store.get('bavard.unlocked') === ADMIN_HASH;
  document.body.classList.toggle('admin', isAdmin);
  $('adminBadge').hidden = !isAdmin;
  renderMe();
  if (profile.nick) { $('joinModal').hidden = true; sendPresence(); } else openProfile();
}
if ([PASS_HASH, ADMIN_HASH].includes(store.get('bavard.unlocked'))) startChat();
else {
  $('joinModal').hidden = true;
  $('gate').hidden = false;
  $('gateInput').focus();
  $('gateForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const typed = $('gateInput').value.toLowerCase().replace(/\s+/g, '');
    const h = await sha256(typed);
    if (h === PASS_HASH || h === ADMIN_HASH) {
      store.set('bavard.unlocked', h);
      $('gate').hidden = true;
      startChat();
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
setInterval(() => sendPresence(), 20000);
setInterval(() => { renderUsers(); updateStatus(); }, 2000);
renderUsers();
