// Bavard — un seul chat, 100 % statique (GitHub Pages).
// Temps réel : relais publics Nostr. Archive permanente : le bot GitHub Actions
// (scripts/archive.mjs) copie tout dans le dépôt (chat.txt + archive/*).
import { SimplePool, generateSecretKey, getPublicKey, finalizeEvent } from 'https://cdn.jsdelivr.net/npm/nostr-tools@2.7.2/+esm';
import { fxKey, playFx } from './effects.js?v=4';

const RELAYS = ['wss://relay.damus.io', 'wss://nos.lol', 'wss://relay.primal.net', 'wss://offchain.pub'];
const ROOM = 'bavard-global-chat-v2';
const REPO = 'LuisPVPpro777/bavard';
const KIND_MSG = 4269;        // message
const KIND_REACT = 4270;      // réaction
const KIND_EDIT = 4271;       // modification d'un message
const KIND_ACTION = 4272;     // action (bisou…)
const KIND_DELETE = 4273;     // suppression d'un message
const KIND_VOTE = 4274;       // vote à un sondage
const MAX_LEN = 2000;         // longueur max d'un message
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
const MENU_REACTS = ['❤️', '😂', '😮', '😢', '🙏', '👍'];
// Polices des messages (visibles par tout le monde)
const FONTS = [
  { id: '', label: 'Classique' }, { id: 'round', label: 'Arrondie' }, { id: 'hand', label: 'Manuscrite' },
  { id: 'type', label: 'Machine à écrire' }, { id: 'pixel', label: 'Pixel' }, { id: 'medieval', label: 'Médiévale' },
  { id: 'elegant', label: 'Élégante' }, { id: 'comic', label: 'BD' }, { id: 'future', label: 'Futuriste' },
  { id: 'marker', label: 'Feutre' }, { id: 'retro', label: 'Rétro' }, { id: 'spooky', label: 'Horreur' }, { id: 'code', label: 'Code' },
  { id: 'lobster', label: 'Lobster' }, { id: 'comics', label: 'Comics' }, { id: 'arcade', label: 'Arcade' }, { id: 'callig', label: 'Calligraphie' },
  { id: 'notebook', label: 'Carnet' }, { id: 'poster', label: 'Affiche' }, { id: 'glitchy', label: 'Glitch' }, { id: 'roman', label: 'Romaine' },
  { id: 'western', label: 'Western' }, { id: 'candy', label: 'Bonbon' },
];
// Contours de photo de profil (façon décorations Discord)
const FRAMES = [
  { id: '', label: 'Aucun' }, { id: 'mine', label: 'Ma couleur' }, { id: 'neon', label: 'Néon' }, { id: 'rainbow', label: 'Arc-en-ciel' },
  { id: 'gold', label: 'Or' }, { id: 'fire', label: 'Flammes' }, { id: 'ice', label: 'Givre' }, { id: 'hearts', label: 'Cœurs' },
  { id: 'cat', label: 'Oreilles de chat' }, { id: 'halo', label: 'Auréole' }, { id: 'devil', label: 'Diablotin' },
  { id: 'flowers', label: 'Fleurs' }, { id: 'galaxy', label: 'Galaxie' }, { id: 'glitch', label: 'Glitch' },
  { id: 'bubbles', label: 'Bulles' }, { id: 'thunder', label: 'Éclair' }, { id: 'ocean', label: 'Océan' }, { id: 'leaves', label: 'Feuillage' },
  { id: 'xmas', label: 'Noël' }, { id: 'candy', label: 'Sucre d’orge' }, { id: 'skull', label: 'Crâne' }, { id: 'crown', label: 'Couronne' },
  { id: 'stars', label: 'Étoiles' }, { id: 'moon', label: 'Nuit' }, { id: 'sun', label: 'Soleil' }, { id: 'music', label: 'Musique' },
  { id: 'butterfly', label: 'Papillon' }, { id: 'spirit', label: 'Fantôme' }, { id: 'party', label: 'Fête' }, { id: 'cupid', label: 'Cupidon' },
  { id: 'bunny', label: 'Lapin' }, { id: 'unicorn', label: 'Licorne' }, { id: 'headphones', label: 'Casque' }, { id: 'pulse', label: 'Pulsation' },
];
const validFont = (f) => (typeof f === 'string' && FONTS.some((x) => x.id === f) ? f : '');
const validFrame = (f) => (typeof f === 'string' && FRAMES.some((x) => x.id === f) ? f : '');

const ICON = {
  reply: '<svg viewBox="0 0 24 24"><path d="M9 17 4 12l5-5"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/></svg>',
  react: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01M15 9h.01" stroke-width="3"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  join: '<svg viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/></svg>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  more: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>',
  ban: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/></svg>',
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
const linkify = (s) => esc(s).replace(/\b(?:https?:\/\/|www\.)[^\s<]+[^\s<.,;:!?)"'&]/g, (u) => `<a href="${u.startsWith('www.') ? 'https://' + u : u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
const hue = (pk) => parseInt(pk.slice(0, 6), 16) % 360;
const cleanNick = (n) => String(n || '').replace(/\s+/g, ' ').trim().slice(0, 24);
const cleanStatus = (s) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, 40) : '');
const validColor = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
const cleanEmoji = (e) => (typeof e === 'string' && e.length <= 16 && !/[\s<>"']/.test(e) ? e : '');
const validImg = (s) => typeof s === 'string' && /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(s) && s.length < 150000;
const validMedia = (s) => typeof s === 'string' && (/^data:image\/(webp|jpeg|png|gif);base64,[A-Za-z0-9+/=]+$/.test(s) && s.length < 400000 || /^media\/[0-9a-f]{64}\.(webp|jpg|png|gif)$/.test(s));
const mediaSrc = (s) => (s.startsWith('data:') ? s : `https://raw.githubusercontent.com/${REPO}/main/archive/${s}`);
const validGif = (s) => typeof s === 'string' && s.length < 500 && /^https:\/\/(media\d*|i)\.giphy\.com\/[^\s\"'<>]+$/.test(s);
const isId = (id) => typeof id === 'string' && /^[0-9a-f]{64}$/.test(id);
const truncate = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const onlyEmoji = (s) => s.length <= 24 && /^(\p{Extended_Pictographic}|\p{Emoji_Component}|‍|️|\s)+$/u.test(s) && !/^[\d#*\s]+$/.test(s);
const timeFmt = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const dayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const hm = (s) => timeFmt.format(s * 1000);
function parseJson(s) { try { const d = JSON.parse(s); return d && typeof d === 'object' ? d : null; } catch { return null; } }
const isMobile = () => matchMedia('(max-width: 780px)').matches;
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, Math.max(1800, msg.length * 60));
}

// ---------- remise à zéro (suppression de tous les comptes) ----------
// Quand RESET change, chaque appareil oublie son profil et son identité au prochain chargement.
const RESET = '2';
if (store.get('bavard.reset') !== RESET) {
  for (const k of ['bavard.profile', 'bavard.nick', 'bavard.sk', 'bavard.giftsOpened', 'bavard.unlocked']) {
    try { localStorage.removeItem(k); } catch {}
    try { document.cookie = `${k}=; max-age=0; path=/; SameSite=Lax; Secure`; } catch {}
  }
  store.set('bavard.reset', RESET, true);
}

// ---------- identité + profil (enregistrés sur l'appareil) ----------
let skHex = store.get('bavard.sk');
if (!skHex || !/^[0-9a-f]{64}$/.test(skHex)) { skHex = toHex(generateSecretKey()); }
store.set('bavard.sk', skHex, true);
const sk = fromHex(skHex);
const pk = getPublicKey(sk);

let profile = { nick: '', color: COLORS[0], emoji: '', img: '', font: '', frame: '', status: '' };
Object.assign(profile, parseJson(store.get('bavard.profile') || '') || {});
if (!profile.nick) profile.nick = cleanNick(store.get('bavard.nick'));
if (!validColor(profile.color)) profile.color = COLORS[0];
profile.emoji = cleanEmoji(profile.emoji);
if (!validImg(profile.img)) profile.img = '';
profile.font = validFont(profile.font);
profile.frame = validFrame(profile.frame);
profile.status = cleanStatus(profile.status);
let isAdmin = false;

// ---------- état ----------
const pool = new SimplePool();
const messages = new Map();   // id -> {id, pk, n, m, c, e, a, r, rq, at, status}
const reactions = new Map();  // `${msg}|${pk}|${x}` -> {msg, pk, x, on, at}
const edits = new Map();      // msgId -> {msg, pk, m, at}
const deletions = new Map();  // msgId -> Set(pk de qui a supprimé)
const votes = new Map();      // `${sondage}|${pk}` -> {poll, pk, o, at}
const outbox = new Map();     // id -> événement signé (pour « Réessayer »)
const profiles = new Map();   // pk -> {n, c, e, img, a, at}
const online = new Map();     // pk -> {last, typingUntil}
const systems = [];           // {id, at, pk, kind:'join'}
let loaded = false;
let joinsReady = false;
let unread = 0;
let showLimit = PAGE;
let mode = null;              // {type:'reply'|'edit', msg}
const lastJoin = new Map();
let msgSeq = 0;               // ordre d'arrivée (départage les messages de la même seconde)

// Qui est cette personne ? (profil le plus récent, sinon infos du message)
function who(p, snap) {
  if (p === pk) return { pk: p, n: profile.nick || 'moi', c: profile.color, e: profile.emoji, img: profile.img, a: isAdmin, f: profile.font, fr: profile.frame, st: profile.status };
  const pr = profiles.get(p);
  const c = validColor(pr?.c) ? pr.c : validColor(snap?.c) ? snap.c : `hsl(${hue(p)} 65% 62%)`;
  return { pk: p, n: pr?.n || snap?.n || 'anonyme', c, e: pr ? pr.e : snap?.e || '', img: pr?.img || '', a: !!(pr ? pr.a : snap?.a),
    f: validFont(pr ? pr.f : snap?.f), fr: validFrame(pr ? pr.fr : snap?.fr), st: cleanStatus(pr?.st) };
}
function avatarHtml(u, size = '') {
  const e = u.e;
  const tiny = size === 'xs' || size === 'xs2';
  // data-pk : un clic sur l'avatar ouvre la fiche de la personne
  const who = u.pk && !tiny && size !== 'xxl' ? ` data-pk="${u.pk}" title="Voir le profil de ${esc(u.n)}"` : '';
  const inner = u.img ? `<img class="avatar ${size}" src="${u.img}" alt=""${u.fr ? '' : who}>`
    : `<div class="avatar ${size}${e ? ' emoji' : ''}" style="background:${u.c}"${u.fr ? '' : who}>${esc(e || (u.n || '?')[0])}</div>`;
  // Contour décoratif (pas sur les toutes petites pastilles)
  if (!u.fr || tiny) return inner;
  return `<span class="av-frame fr-${u.fr} ${size || 'md'}" style="--c:${u.c}"${who}>${inner}<i class="fx"></i></span>`;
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
// Supprimé par son auteur, ou par un admin
function isDeleted(m) {
  const s = m && deletions.get(m.id);
  if (!s) return false;
  for (const p of s) if (p === m.pk || who(p).a) return true;
  return false;
}
function textOf(m) {
  const ed = edits.get(m.id);
  return ed && ed.pk === m.pk ? ed.m : m.m;
}

// ---------- ajout de données ----------
function upsertProfile(p, d, at, withImg) {
  const prev = profiles.get(p);
  const next = prev ? { ...prev } : { n: 'anonyme', c: '', e: '', img: '', a: false, at: -1, imgAt: -1 };
  if (at >= next.at) {
    Object.assign(next, { n: cleanNick(d.n) || next.n, c: validColor(d.c) ? d.c : next.c, e: cleanEmoji(d.e), a: !!d.a, f: validFont(d.f), fr: validFrame(d.fr), st: cleanStatus(d.st), at });
  }
  if (withImg && at >= next.imgAt) { next.img = validImg(d.img) ? d.img : ''; next.imgAt = at; }
  profiles.set(p, next);
  queueRender(); renderMembers();
}
function addMessage(o, status = '') {
  const img = validMedia(o.img) ? o.img : '';
  const gif = validGif(o.gif) ? o.gif : '';
  const poll = cleanPoll(o.poll);
  if (!isId(o.id) || typeof (o.m ?? '') !== 'string' || (!String(o.m ?? '').trim() && !img && !gif && !o.del && !poll)) return false;
  if (o.del) addDelete(o.id, o.pk);
  const known = messages.get(o.id);
  if (known) { if (known.status && !status) { known.status = ''; queueRender(); } return false; }
  messages.set(o.id, {
    id: o.id, pk: o.pk, n: cleanNick(o.n) || 'anonyme', m: String(o.m ?? '').slice(0, MAX_LEN), img, gif, poll, c: validColor(o.c) ? o.c : '',
    e: cleanEmoji(o.e), a: !!o.a, f: validFont(o.f), fr: validFrame(o.fr), r: isId(o.r) ? o.r : '', rq: typeof o.rq === 'string' ? o.rq.slice(0, 140) : '',
    at: Math.min(o.at, now() + 60), status, seq: ++msgSeq,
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
  edits.set(o.msg, { msg: o.msg, pk: o.pk, m: o.m.slice(0, MAX_LEN), at: o.at });
  queueRender();
}
function cleanPoll(p) {
  if (!p || typeof p !== 'object' || typeof p.q !== 'string' || !Array.isArray(p.o)) return null;
  const o = p.o.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim().slice(0, 60)).slice(0, 6);
  return p.q.trim() && o.length >= 2 ? { q: p.q.trim().slice(0, 140), o } : null;
}
function addVote(o) {
  if (!isId(o.poll) || !Number.isInteger(o.o) || o.o < -1 || o.o > 5) return;
  const key = `${o.poll}|${o.pk}`;
  const prev = votes.get(key);
  if (prev && prev.at > o.at) return;
  votes.set(key, { poll: o.poll, pk: o.pk, o: o.o, at: o.at });
  queueRender();
}
function addDelete(msg, p) {
  if (!isId(msg) || typeof p !== 'string') return;
  if (!deletions.has(msg)) deletions.set(msg, new Set());
  deletions.get(msg).add(p);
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
const sortedMessages = () => [...messages.values()].sort((a, b) => a.at - b.at || a.seq - b.seq);

function msgHtml(m, first, reacts) {
  const u = who(m.pk, m);
  const gone = isDeleted(m);
  const text = gone ? '' : textOf(m);
  const edited = text !== m.m || (edits.get(m.id)?.pk === m.pk);
  let ref = '';
  if (m.r) {
    const q = messages.get(m.r);
    const qu = q ? who(q.pk, q) : null;
    ref = `<button class="ref" data-jump="${m.r}"><span class="ref-curve"></span>${qu ? avatarHtml(qu, 'xs') : ''}
      <b style="color:${qu ? nameColor(qu.c) : 'inherit'}">${esc(qu ? '@' + qu.n : '↩')}</b><span${q && isDeleted(q) ? ' class="gone"' : ''}>${esc(truncate(q ? (isDeleted(q) ? 'Message supprimé' : textOf(q) || (q.gif && !q.img ? 'GIF' : '📷 Image')) : m.rq || 'message', 110))}</span></button>`;
  }
  let chips = '';
  const rs = reacts.get(m.id);
  if (rs && rs.size && !gone) {
    chips = '<div class="reacts">' + [...rs.entries()].map(([x, pks]) => {
      const names = pks.map((p) => (p === pk ? 'toi' : who(p).n)).join(', ');
      return `<button class="chip${pks.includes(pk) ? ' mine' : ''}" data-react="${esc(x)}" title="${esc(names)}">${esc(x)}<b>${pks.length}</b></button>`;
    }).join('') + '</div>';
  }
  const mine = m.pk === pk;
  const big = text && onlyEmoji(text) ? ' big-emoji' : '';
  const fk = !gone && !m.img && !m.gif && !m.poll ? fxKey(text) : null;
  const msrc = gone ? '' : m.img ? mediaSrc(m.img) : m.gif;
  const font = u.f ? ` f-${u.f}` : '';
  const media = msrc ? `<img class="media${m.gif && !m.img ? ' gif' : ''} ${m.status}" src="${esc(msrc)}" alt="${m.gif ? 'GIF' : 'Image'}" loading="lazy" data-full>` : '';
  const body = gone ? `<div class="text deleted">${ICON.ban}Ce message a été supprimé</div>`
    : m.poll ? pollHtml(m)
    : text || edited ? `<div class="text${big}${font} ${m.status}"${fk ? ` data-fx="${esc(fk)}" title="Rejouer l’effet"` : ''}>${fk ? `<span class="fx-e">${esc(text.trim())}</span>` : linkify(text)}${edited ? '<span class="edited">(modifié)</span>' : ''}</div>` : '';
  return `<div class="msg ${first ? 'first' : 'cont'}${menuMsg?.id === m.id ? ' held' : ''}${gone ? ' gone' : ''}" data-id="${m.id}">${ref}
    <div class="row">
      <div class="gutter">${first ? avatarHtml(u) : `<time class="ht">${hm(m.at)}</time>`}</div>
      <div class="content">
        ${first ? `<div class="head"><b class="name" data-pk="${m.pk}" style="color:${nameColor(u.c)}">${esc(u.n)}</b>${crown(u)}<time title="${dayFmt.format(m.at * 1000)}">${hm(m.at)}</time></div>` : ''}
        ${body}${media}${m.status === 'failed' ? `<div class="retry-row">Pas envoyé · <button type="button" data-act="retry">↻ Réessayer</button> · <button type="button" data-act="discard">Effacer</button></div>` : ''}
        ${chips}
      </div>
    </div>
    ${gone ? '' : `<div class="actions">
      ${QUICK.map((x) => `<button class="quick" data-quick="${x}" title="Réagir ${x}">${x}</button>`).join('')}
      <button data-act="react" title="Ajouter une réaction">${ICON.react}</button>
      <button data-act="reply" title="Répondre">${ICON.reply}</button>
      ${mine ? `<button data-act="edit" title="Modifier">${ICON.edit}</button>` : ''}
      <button data-act="more" title="Plus">${ICON.more}</button>
    </div>`}
  </div>`;
}

function render(keepFromBottom = null) {
  const stick = keepFromBottom === null && nearBottom();
  const items = [
    ...sortedMessages().map((m, i) => ({ t: 'm', at: m.at, id: m.id, m, i })),
    ...systems.map((s) => ({ t: 's', at: s.at, id: s.id, s, i: -1 })),
  ].sort((a, b) => a.at - b.at || a.i - b.i);
  if (!items.length) {
    list.innerHTML = `<div class="empty"><div class="empty-emoji">👋</div><p>${loaded ? 'Aucun message pour l\'instant. Lance la discussion !' : 'Chargement des messages…'}</p></div>`;
    return;
  }
  const hidden = Math.max(0, items.length - showLimit);
  const reacts = reactionsByMsg();
  let html = hidden ? `<button class="older" data-act="older">Afficher ${Math.min(hidden, PAGE)} messages plus anciens</button>` : '';
  let lastDay = '';
  let prev = null;
  let newLineDone = false;
  for (const it of items.slice(hidden)) {
    const d = new Date(it.at * 1000).toDateString();
    if (d !== lastDay) {
      lastDay = d;
      prev = null;
      html += `<div class="day">${d === new Date().toDateString() ? "Aujourd'hui" : dayFmt.format(it.at * 1000)}</div>`;
    }
    if (it.t === 's' && it.s.kind === 'gift') {
      const a = who(it.s.pk, { n: it.s.n }), b = who(it.s.to, { n: it.s.toN });
      const mine = it.s.pk === pk || it.s.to === pk;
      const unopened = it.s.to === pk && !openedGifts.has(it.s.id.slice(3));
      html += `<div class="sys gift"><span>${esc(it.s.gift?.emoji || '🎁')} <b style="color:${nameColor(a.c)}">${esc(a.n)}</b> a envoyé un cadeau à <b style="color:${nameColor(b.c)}">${esc(b.n)}</b>${mine ? `<button type="button" class="sys-btn" data-gift="${it.s.id.slice(3)}">${unopened ? 'Ouvrir' : 'Voir'}</button>` : ''}</span><time>${hm(it.at)}</time></div>`;
      prev = null;
      continue;
    }
    if (it.t === 's' && it.s.kind === 'kiss') {
      const a = who(it.s.pk, { n: it.s.n }), b = who(it.s.to, { n: it.s.toN });
      html += `<div class="sys kiss"><span>💋 <b style="color:${nameColor(a.c)}">${esc(a.n)}</b> a envoyé un bisou à <b style="color:${nameColor(b.c)}">${esc(b.n)}</b></span><time>${hm(it.at)}</time></div>`;
      prev = null;
      continue;
    }
    if (it.t === 's') {
      const u = who(it.s.pk);
      html += `<div class="sys"><span>${ICON.join}<b style="color:${nameColor(u.c)}">${esc(u.n)}</b> a rejoint le salon.</span><time>${hm(it.at)}</time></div>`;
      prev = null;
      continue;
    }
    const m = it.m;
    if (!newLineDone && readMark && m.at > readMark && m.pk !== pk && !isDeleted(m)) { newLineDone = true; html += '<div class="new-line" id="newLine"><span>Nouveaux messages</span></div>'; prev = null; }
    const first = !prev || prev.pk !== m.pk || m.r || m.at - prev.at > 420;
    html += msgHtml(m, first, reacts);
    prev = m;
  }
  const prevTop = list.scrollTop;
  list.innerHTML = html;
  if (keepFromBottom !== null) list.scrollTop = list.scrollHeight - keepFromBottom;
  else if (stick) { list.scrollTop = list.scrollHeight; newBelow = 0; updateJump(); }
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
  const li = (r) => `<li class="${r.on ? '' : 'off'}" data-pk="${r.p}">${avatarHtml(r.u, 'sm')}<span class="m-name" style="color:${nameColor(r.u.c)}">${esc(r.u.n)} ${crown(r.u)}${r.p === pk ? ' <span class="you">(toi)</span>' : ''}${r.u.st ? `<small class="m-status">${esc(r.u.st)}</small>` : ''}</span><i class="st"></i></li>`;
  const on = rows.filter((r) => r.on), off = rows.filter((r) => !r.on);
  $('memberList').innerHTML = `<li class="sep">En ligne — ${on.length}</li>${on.map(li).join('')}`
    + (off.length ? `<li class="sep">Hors ligne — ${off.length}</li>${off.slice(0, 50).map(li).join('')}` : '');
  const typers = [...online.entries()].filter(([k, u]) => k !== pk && u.typingUntil > Date.now()).map(([k]) => who(k).n);
  const tTxt = typers.length === 0 ? '' : typers.length === 1 ? `${typers[0]} est en train d'écrire`
    : typers.length < 4 ? `${typers.join(', ')} écrivent` : 'Plusieurs personnes écrivent';
  if ($('typing').dataset.t !== tTxt) {
    $('typing').dataset.t = tTxt;
    $('typing').innerHTML = tTxt ? `<span class="dots"><i></i><i></i><i></i></span>${esc(tTxt)}` : '';
  }
}
function updateStatus() {
  let up = 0;
  try { for (const ok of pool.listConnectionStatus().values()) if (ok) up++; } catch {}
  $('statusDot').className = 'dot ' + (up > 0 ? 'ok' : loaded ? 'bad' : '');
  $('statusText').textContent = up > 0 ? `Connecté · ${up}/${RELAYS.length} relais` : loaded ? 'Hors ligne' : 'Connexion…';
}
const updateTitle = () => { document.title = (unread ? `(${unread}) ` : '') + 'Bavard — chat'; updateFavicon(); };
// Pastille rouge avec le nombre de non-lus sur l'icône de l'onglet
const FAVICON_BASE = document.getElementById('favicon')?.href || '';
let favImg = null;
function updateFavicon() {
  const link = document.getElementById('favicon');
  if (!link) return;
  if (!unread) { link.href = FAVICON_BASE; return; }
  const draw = () => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d');
    g.drawImage(favImg, 0, 0, 64, 64);
    g.fillStyle = '#ef4444';
    g.beginPath(); g.arc(46, 18, 18, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.font = 'bold 24px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(unread > 9 ? '9+' : String(unread), 46, 19);
    link.href = cv.toDataURL('image/png');
  };
  if (favImg?.complete) draw();
  else { favImg = new Image(); favImg.onload = draw; favImg.src = 'icon-192.png'; }
}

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
      if (isNew && loaded && e.pubkey !== pk && now() - e.created_at < 60) { playSound(); if (!nearBottom()) { newBelow++; updateJump(); } }
      if (isNew && loaded && e.pubkey !== pk && !document.hidden && now() - e.created_at < 30 && !d.img && !d.gif) { const k = fxKey(d.m); if (k) fxFor(e.id, k); }
      break;
    }
    case KIND_REACT: addReaction({ msg: tagValue(e, 'e'), pk: e.pubkey, x: d.x, on: d.on, at: e.created_at }); break;
    case KIND_EDIT: addEdit({ msg: tagValue(e, 'e'), pk: e.pubkey, m: d.m, at: e.created_at }); break;
    case KIND_DELETE: addDelete(tagValue(e, 'e'), e.pubkey); break;
    case KIND_VOTE: addVote({ poll: tagValue(e, 'e'), pk: e.pubkey, o: d.o, at: e.created_at }); break;
    case KIND_ACTION: onAction(e, d); break;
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

const sign = (kind, payload, tags = [], at = now()) =>
  finalizeEvent({ kind, created_at: at, tags: [['t', ROOM], ...tags], content: JSON.stringify(payload) }, sk);
const publish = (evt) => Promise.any(pool.publish(RELAYS, evt));
const me = () => {
  const o = { n: profile.nick, c: profile.color, e: profile.emoji, a: isAdmin ? 1 : 0 };
  if (profile.font) o.f = profile.font;
  if (profile.frame) o.fr = profile.frame;
  if (profile.status) o.st = profile.status;
  return o;
};

function sendPresence(typing = false) {
  if (profile.nick) publish(sign(KIND_PRESENCE, { ...me(), typing })).catch(() => {});
}
function sendProfile() {
  if (profile.nick) publish(sign(KIND_PROFILE, { ...me(), img: profile.img }, [['d', ROOM]])).catch(() => toast('Profil non envoyé (photo trop lourde ?)'));
}
// Joue l'effet sur l'emoji du message, une fois celui-ci affiché
function fxTarget(id) {
  const sel = `.msg[data-id="${id}"] .fx-e`;
  return { el: () => list.querySelector(sel), hide: sel, area: list };
}
function fxFor(id, key) {
  requestAnimationFrame(() => requestAnimationFrame(() => playFx(key, fxTarget(id))));
}
async function sendMessage(text, reply, img = '', gif = '', extra = {}) {
  const payload = { ...me(), m: text };
  if (img) payload.img = img;
  if (gif) payload.gif = gif;
  if (extra.poll) payload.poll = extra.poll;
  const tags = [];
  if (reply) { payload.r = reply.id; payload.rq = truncate(textOf(reply) || (reply.gif && !reply.img ? 'GIF' : '📷 Image'), 140); tags.push(['e', reply.id]); }
  const evt = sign(KIND_MSG, payload, tags, now() + (extra.offset || 0));
  outbox.set(evt.id, evt);
  readMark = 0; noteSeen();
  addMessage({ id: evt.id, pk, ...payload, at: evt.created_at }, 'pending');
  if (!img && !gif && !extra.poll) { const k = fxKey(text); if (k) fxFor(evt.id, k); }
  render(0);
  const m = messages.get(evt.id);
  await deliver(evt, !!img);
}
// Envoie (ou renvoie) un message déjà signé
async function deliver(evt, isImg) {
  const m = messages.get(evt.id);
  if (!m) return;
  m.status = 'pending'; queueRender();
  // Délai max : sans réponse des relais, le message passe en « Pas envoyé » (bouton Réessayer)
  const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('délai dépassé')), 8000));
  try { await Promise.race([publish(evt), timeout]); m.status = ''; outbox.delete(evt.id); notifyOthers(evt); }
  catch { m.status = 'failed'; if (isImg) toast('Image refusée par les relais (trop lourde ?)'); }
  queueRender();
}
function sendVote(pollId, o) {
  const evt = sign(KIND_VOTE, { o }, [['e', pollId]]);
  addVote({ poll: pollId, pk, o, at: evt.created_at + 0.5 });
  publish(evt).catch(() => toast('Vote non envoyé'));
}
function sendEdit(msg, text) {
  if (text === textOf(msg)) return;
  const evt = sign(KIND_EDIT, { m: text }, [['e', msg.id]]);
  addEdit({ msg: msg.id, pk, m: text, at: evt.created_at + 0.5 });
  publish(evt).catch(() => toast('Modification non envoyée'));
}
function sendDelete(m) {
  const evt = sign(KIND_DELETE, {}, [['e', m.id]]);
  addDelete(m.id, pk);
  if (mode?.msg?.id === m.id) setMode(null);
  publish(evt).catch(() => toast('Suppression non envoyée'));
  // Demande standard aux relais d'effacer l'original (seulement pour ses propres messages)
  if (m.pk === pk) publish(finalizeEvent({ kind: 5, created_at: now(), tags: [['e', m.id], ['k', String(KIND_MSG)]], content: '' }, sk)).catch(() => {});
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
  const get = (f) => fetch(base + f + '?t=' + Date.now(), { cache: 'no-store' }).then((r) => (r.ok ? r.text() : '')).catch(() => '');
  const [msgs, reacts, eds, profs, dels, vts] = await Promise.all(['messages.jsonl', 'reactions.jsonl', 'edits.jsonl', 'profiles.json', 'deletions.jsonl', 'votes.jsonl'].map(get));
  const lines = (s) => s.split('\n').map(parseJson).filter(Boolean);
  for (const o of lines(msgs)) addMessage(o);
  for (const o of lines(reacts)) addReaction(o);
  for (const o of lines(eds)) addEdit(o);
  for (const o of lines(dels)) addDelete(o.msg, o.pk);
  for (const o of lines(vts)) addVote(o);
  for (const [p, d] of Object.entries(parseJson(profs) || {})) if (p !== pk) upsertProfile(p, d, d.at || 0, true);
}

function connect() {
  pool.subscribeMany(RELAYS, [
    { kinds: [KIND_MSG], '#t': [ROOM], limit: HISTORY },
    { kinds: [KIND_REACT, KIND_EDIT, KIND_ACTION, KIND_DELETE, KIND_VOTE], '#t': [ROOM], limit: 3000 },
    { kinds: [KIND_PROFILE], '#t': [ROOM] },
    { kinds: [KIND_PRESENCE], '#t': [ROOM], since: now() - ONLINE_TTL },
  ], {
    onevent: onEvent,
    oneose() { loaded = true; queueRender(); updateStatus(); setTimeout(scrollToNewLine, 400); },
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
window.addEventListener('resize', () => { if (!isMobile()) closePicker(); });
$('emojiBtn').addEventListener('click', (e) => (pop.hidden || pickerTarget?.type !== 'input' ? openPicker(e.currentTarget, { type: 'input' }) : closePicker()));

// ---------- réponse / modification ----------
function setMode(m) {
  mode = m;
  const bar = $('replyBar');
  bar.hidden = !m;
  if (!m) { if ($('input').dataset.editing) { $('input').value = ''; delete $('input').dataset.editing; autosize(); } return; }
  if (m.type === 'reply') {
    const u = who(m.msg.pk, m.msg);
    $('replyBarText').innerHTML = `Répondre à <b style="color:${nameColor(u.c)}">@${esc(u.n)}</b> — ${esc(truncate(textOf(m.msg), 90))}`;
  } else {
    $('replyBarText').innerHTML = '✏️ <b>Modification du message</b> — Échap pour annuler';
    $('input').value = textOf(m.msg);
    $('input').dataset.editing = '1';
    autosize();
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
  if (act === 'retry') { const evt = outbox.get(id); if (evt) deliver(evt, !!messages.get(id)?.img); return; }
  if (act === 'discard') { messages.delete(id); outbox.delete(id); queueRender(); return; }
  const opt = e.target.closest('[data-vote]');
  if (opt) { const m = messages.get(id); const cur = myVote(id); const o = +opt.dataset.vote; sendVote(id, cur === o ? -1 : o); vibrate(8); return; }
  if (act === 'more') { const r = e.target.closest('[data-act]').getBoundingClientRect(); openMsgMenu(id, r.right, r.bottom + 4); return; }
  const giftBtn = e.target.closest('[data-gift]');
  if (giftBtn) { const gid = giftBtn.dataset.gift; const s = systems.find((x) => x.id === 'act' + gid); if (s && !giftShowing) playGift(gid, s.to === pk && !openedGifts.has(gid)); return; }
  const quick = e.target.closest('[data-quick]');
  if (quick) { toggleReaction(id, quick.dataset.quick); return; }
  const chip = e.target.closest('[data-react]');
  if (chip) { toggleReaction(id, chip.dataset.react); return; }
  const jump = e.target.closest('[data-jump]');
  if (jump) { jumpTo(jump.dataset.jump); return; }
  const avEl = e.target.closest('[data-pk]');
  if (avEl) { openUser(avEl.dataset.pk); return; }
  const fxEl = e.target.closest('[data-fx]');
  if (fxEl) { vibrate(8); playFx(fxEl.dataset.fx, fxTarget(id)); return; }
  if (msgEl && !e.target.closest('a') && lastPointer === 'mouse') {
    list.querySelectorAll('.msg.sel').forEach((x) => x !== msgEl && x.classList.remove('sel'));
    msgEl.classList.toggle('sel');
  }
});
list.addEventListener('dblclick', (e) => {
  const msgEl = e.target.closest('.msg');
  if (msgEl && !msgEl.classList.contains('gone') && !e.target.closest('button,a,[data-fx]')) toggleReaction(msgEl.dataset.id, '❤️');
});

// ---------- menu d'un message (appui long / clic droit / ⋯) ----------
let menuMsg = null;
let menuOpenedAt = 0;
let lastPointer = 'mouse';
const vibrate = (ms) => { try { navigator.vibrate?.(ms); } catch {} };
function openMsgMenu(id, x, y) {
  const m = messages.get(id);
  if (!m || isDeleted(m) || m.status) return;
  closePicker(); closeGifs();
  menuMsg = m;
  menuOpenedAt = Date.now();
  const mine = m.pk === pk;
  const text = textOf(m);
  $('mmReacts').innerHTML = MENU_REACTS.map((r) => `<button type="button" class="${reactions.get(`${m.id}|${pk}|${r}`)?.on ? 'on' : ''}" data-mx="${r}">${r}</button>`).join('')
    + `<button type="button" class="mm-more" data-mx="+" aria-label="Plus de réactions">${ICON.react}</button>`;
  const items = [['reply', ICON.reply, 'Répondre']];
  if (text) items.push(['copy', ICON.copy, 'Copier le texte']);
  if (mine) items.push(['edit', ICON.edit, 'Modifier']);
  if (mine || isAdmin) items.push(['delete', ICON.trash, mine ? 'Supprimer' : 'Supprimer (admin)']);
  $('mmList').innerHTML = items.map(([k, ic, lab]) => `<button type="button" class="mm-item${k === 'delete' ? ' danger' : ''}" data-mm="${k}">${ic}<span>${lab}</span></button>`).join('');
  list.querySelectorAll('.msg.held').forEach((el) => el.classList.remove('held'));
  list.querySelector(`.msg[data-id="${id}"]`)?.classList.add('held');
  const menu = $('msgMenu'), panel = $('mmPanel');
  menu.hidden = false;
  if (isMobile() || x === undefined) { panel.style.left = panel.style.top = ''; }
  else {
    const w = panel.offsetWidth, h = panel.offsetHeight;
    panel.style.left = Math.max(10, Math.min(window.innerWidth - w - 10, x - w)) + 'px';
    panel.style.top = Math.max(10, Math.min(window.innerHeight - h - 10, y)) + 'px';
  }
}
function closeMsgMenu() {
  if ($('msgMenu').hidden) return;
  $('msgMenu').hidden = true;
  menuMsg = null;
  list.querySelectorAll('.msg.held').forEach((el) => el.classList.remove('held'));
}
$('msgMenu').addEventListener('click', async (e) => {
  const m = menuMsg;
  if (e.target === $('msgMenu')) { if (Date.now() - menuOpenedAt > 350) closeMsgMenu(); return; }
  if (!m) return;
  const rx = e.target.closest('[data-mx]')?.dataset.mx;
  if (rx === '+') { const anchor = list.querySelector(`.msg[data-id="${m.id}"]`) || $('emojiBtn'); closeMsgMenu(); openPicker(anchor, { type: 'react', id: m.id }); return; }
  if (rx) { toggleReaction(m.id, rx); closeMsgMenu(); return; }
  const btn = e.target.closest('[data-mm]');
  if (!btn) return;
  const k = btn.dataset.mm;
  if (k === 'delete' && !btn.classList.contains('confirm')) {
    btn.classList.add('confirm');
    btn.querySelector('span').textContent = 'Confirmer la suppression';
    vibrate(10);
    return;
  }
  closeMsgMenu();
  if (k === 'reply') setMode({ type: 'reply', msg: m });
  else if (k === 'edit') setMode({ type: 'edit', msg: m });
  else if (k === 'delete') { sendDelete(m); toast('Message supprimé'); }
  else if (k === 'copy') {
    try { await navigator.clipboard.writeText(textOf(m)); toast('Texte copié'); } catch { toast('Copie impossible'); }
  }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMsgMenu(); });
window.addEventListener('resize', () => { if (!isMobile()) closeMsgMenu(); });
$('msgMenu').addEventListener('wheel', closeMsgMenu, { passive: true });

// Clic droit (ordinateur) : même menu, sauf si du texte est sélectionné
list.addEventListener('contextmenu', (e) => {
  const el = e.target.closest('.msg');
  if (!el) return;
  if (lastPointer !== 'mouse') { e.preventDefault(); return; }   // appui long géré plus bas
  if (e.target.closest('a') || String(window.getSelection?.() || '')) return;
  e.preventDefault();
  openMsgMenu(el.dataset.id, e.clientX + 250, e.clientY);
});

// ---------- gestes tactiles : glisser pour répondre, maintenir pour le menu ----------
let g = null;
let swallowClick = 0;
const SWIPE_AT = 64;
function gestureParts(el) { return [...el.children].filter((c) => !c.classList.contains('swipe-ico') && !c.classList.contains('actions')); }
function endGesture(commit) {
  if (!g) return;
  clearTimeout(g.timer);
  const { el, swiping, armed, id } = g;
  g = null;
  if (!swiping) return;
  swallowClick = Date.now();
  for (const c of gestureParts(el)) { c.style.transition = 'transform .22s cubic-bezier(.2,.9,.3,1.2)'; c.style.transform = ''; }
  const ico = el.querySelector('.swipe-ico');
  if (ico) { ico.style.transition = 'opacity .2s, transform .2s'; ico.style.opacity = '0'; setTimeout(() => ico.remove(), 220); }
  setTimeout(() => gestureParts(el).forEach((c) => { c.style.transition = ''; }), 240);
  if (commit && armed) { const m = messages.get(id); if (m) setMode({ type: 'reply', msg: m }); }
}
list.addEventListener('pointerdown', (e) => {
  lastPointer = e.pointerType || 'mouse';
  if (e.pointerType === 'mouse' || !e.isPrimary) return;
  const el = e.target.closest('.msg');
  if (!el || el.classList.contains('gone') || e.target.closest('.actions, .reacts, a, .sys-btn')) return;
  const id = el.dataset.id;
  g = { el, id, x: e.clientX, y: e.clientY, pid: e.pointerId, swiping: false, armed: false, fired: false };
  g.timer = setTimeout(() => {
    if (!g || g.swiping) return;
    g.fired = true;
    swallowClick = Date.now();
    vibrate(15);
    openMsgMenu(id);
  }, 420);
}, { passive: true });
list.addEventListener('pointermove', (e) => {
  if (!g || e.pointerId !== g.pid) return;
  const dx = e.clientX - g.x, dy = e.clientY - g.y;
  if (!g.swiping) {
    if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) { endGesture(false); return; }
    if (Math.abs(dx) > 8) clearTimeout(g.timer);
    if (dx > 14 && dx > Math.abs(dy) * 1.5 && !g.fired) {
      g.swiping = true;
      const ico = document.createElement('div');
      ico.className = 'swipe-ico';
      ico.innerHTML = ICON.reply;
      g.el.appendChild(ico);
    } else return;
  }
  const d = Math.max(0, dx - 14);
  const shown = d < SWIPE_AT ? d : SWIPE_AT + (d - SWIPE_AT) * 0.2;
  for (const c of gestureParts(g.el)) c.style.transform = `translateX(${shown}px)`;
  const ico = g.el.querySelector('.swipe-ico');
  const p = Math.min(1, d / SWIPE_AT);
  ico.style.opacity = String(p);
  ico.style.transform = `translateY(-50%) scale(${0.5 + p * 0.5})`;
  if (!g.armed && d >= SWIPE_AT) { g.armed = true; ico.classList.add('armed'); vibrate(10); }
  else if (g.armed && d < SWIPE_AT) { g.armed = false; ico.classList.remove('armed'); }
});
list.addEventListener('pointerup', (e) => { if (g && e.pointerId === g.pid) endGesture(true); });
list.addEventListener('pointercancel', (e) => { if (g && e.pointerId === g.pid) endGesture(false); });
// Après un appui long ou un glissé, on ignore le "clic" qui suit (pas d'ouverture d'image, etc.)
list.addEventListener('click', (e) => { if (Date.now() - swallowClick < 500) { e.stopPropagation(); e.preventDefault(); } }, true);
list.addEventListener('scroll', () => {
  if (!pop.hidden && pickerTarget?.type === 'react') closePicker();
  if (nearBottom()) { newBelow = 0; noteSeen(); }
  updateJump();
});
$('jumpBtn').addEventListener('click', () => { list.scrollTo({ top: list.scrollHeight, behavior: 'smooth' }); newBelow = 0; updateJump(); });

// ---------- bouton « ↓ » avec compteur, ligne « Nouveaux messages » ----------
let newBelow = 0;
function updateJump() {
  const b = $('jumpBtn');
  b.hidden = nearBottom();
  b.textContent = newBelow ? `↓ ${newBelow} nouveau${newBelow > 1 ? 'x' : ''} message${newBelow > 1 ? 's' : ''}` : '↓ Revenir en bas';
  b.classList.toggle('has-new', newBelow > 0);
}
// readMark : date du dernier message vu (la ligne « Nouveaux messages » se place juste après)
let readMark = +(store.get('bavard.lastSeen') || 0);
const latestAt = () => { let t = 0; for (const m of messages.values()) if (m.at > t) t = m.at; return t; };
function noteSeen() {
  if (document.hidden || !nearBottom()) return;
  const t = latestAt();
  if (t) store.set('bavard.lastSeen', String(t));
}
document.addEventListener('visibilitychange', () => {
  // On revient sur le chat : la ligne se place après le dernier message déjà vu
  if (document.hidden) { if (nearBottom()) readMark = latestAt(); }
  else noteSeen();
});
// Au premier affichage : on se place sur la ligne « Nouveaux messages » s'il y en a une
let scrolledToNew = false;
function scrollToNewLine() {
  if (scrolledToNew || !loaded) return;
  const nl = document.getElementById('newLine');
  scrolledToNew = true;
  if (nl) list.scrollTop = Math.max(0, nl.offsetTop - list.clientHeight * .3);
}

// ---------- saisie ----------
let lastTyping = 0;
const coarse = matchMedia('(hover: none)').matches;
// La barre d'écriture grandit avec le texte (jusqu'à ~6 lignes)
function autosize() {
  const t = $('input');
  t.style.height = 'auto';
  t.style.height = Math.min(t.scrollHeight, 150) + 'px';
  t.style.overflowY = t.scrollHeight > 150 ? 'auto' : 'hidden';
}
let draftTimer = 0;
$('input').addEventListener('input', () => {
  autosize();
  if (mode?.type !== 'edit' && Date.now() - lastTyping > 3000 && $('input').value.trim()) { lastTyping = Date.now(); sendPresence(true); }
  // Brouillon gardé sur l'appareil
  clearTimeout(draftTimer);
  draftTimer = setTimeout(() => { if (mode?.type !== 'edit') store.set('bavard.draft', $('input').value); }, 300);
});
{
  const d = store.get('bavard.draft');
  if (d) { $('input').value = d; requestAnimationFrame(autosize); }
}
if (coarse) $('input').setAttribute('enterkeyhint', 'enter');
$('input').addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { setMode(null); closePicker(); }
  // Ordinateur : Entrée envoie, Maj+Entrée va à la ligne. Téléphone : Entrée va à la ligne (bouton pour envoyer).
  if (e.key === 'Enter' && !e.shiftKey && !coarse && !e.isComposing) { e.preventDefault(); $('composer').requestSubmit(); return; }
  if (e.key === 'ArrowUp' && !$('input').value) {
    const last = sortedMessages().reverse().find((m) => m.pk === pk);
    if (last) { e.preventDefault(); setMode({ type: 'edit', msg: last }); }
  }
});
$('composer').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('input').value.trim();
  if (!text && !(attachments.length && mode?.type !== 'edit')) return;
  if (!profile.nick) { openProfile(); return; }
  $('input').value = '';
  autosize();
  store.set('bavard.draft', '');
  lastTyping = 0;
  $('suggest').hidden = true;
  if (mode?.type !== 'edit' && !attachments.length && text.startsWith('/') && runCommand(text)) { setMode(null); return; }
  if (mode?.type === 'edit') { if (text) sendEdit(mode.msg, text); }
  else if (attachments.length) {
    // Plusieurs images : une par message (le texte va avec la première), dans l'ordre
    const imgs = attachments.slice();
    const reply = mode?.type === 'reply' ? mode.msg : null;
    clearAttachments();
    imgs.forEach((url, i) => sendMessage(i === 0 ? text : '', i === 0 ? reply : null, url, '', { offset: i }));
  } else sendMessage(text, mode?.type === 'reply' ? mode.msg : null);
  delete $('input').dataset.editing;
  setMode(null);
  closePicker();
});

// ---------- images ----------
const MAX_IMAGES = 10;
let attachments = [];
function renderAttachments() {
  $('attachBar').hidden = !attachments.length;
  $('attachList').innerHTML = attachments.map((u, i) => `<span class="att"><img src="${u}" alt=""><button type="button" data-rm="${i}" aria-label="Retirer">✕</button></span>`).join('');
  const kb = Math.round(attachments.reduce((t, u) => t + u.length * .75, 0) / 1024);
  $('attachInfo').textContent = attachments.length === 1 ? `1 image · ${kb} Ko` : `${attachments.length} images · ${kb} Ko`;
}
function clearAttachments() { attachments = []; renderAttachments(); }
$('attachList').addEventListener('click', (e) => { const b = e.target.closest('[data-rm]'); if (b) { attachments.splice(+b.dataset.rm, 1); renderAttachments(); } });
async function compressImage(file) {
  const bmp = await createImageBitmap(file);
  const cv = document.createElement('canvas');
  for (const max of [1280, 1024, 800, 640, 480, 360]) {
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
    cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
    for (const q of [0.8, 0.65, 0.5, 0.35]) {
      let url = cv.toDataURL('image/webp', q);
      if (!url.startsWith('data:image/webp')) url = cv.toDataURL('image/jpeg', q);
      if (url.length < 90000) return url;
    }
  }
  throw new Error('trop lourde');
}
async function pickImages(files) {
  const imgs = [...(files || [])].filter((f) => f.type.startsWith('image/'));
  if (!imgs.length) return;
  const room = MAX_IMAGES - attachments.length;
  if (imgs.length > room) toast(`${MAX_IMAGES} images maximum à la fois`);
  for (const f of imgs.slice(0, Math.max(0, room))) {
    try { attachments.push(await compressImage(f)); renderAttachments(); } catch { toast('Image illisible ou trop lourde'); }
  }
  $('input').focus();
}
$('imgInput').addEventListener('change', (e) => { pickImages(e.target.files); e.target.value = ''; });
$('attachCancel').addEventListener('click', clearAttachments);
$('input').addEventListener('paste', (e) => {
  const fs = [...(e.clipboardData?.files || [])].filter((x) => x.type.startsWith('image/'));
  if (fs.length) { e.preventDefault(); pickImages(fs); }
});
{
  const center = document.querySelector('.center');
  let depth = 0;
  center.addEventListener('dragenter', (e) => { if (e.dataTransfer?.types.includes('Files')) { depth++; center.classList.add('drag'); } });
  center.addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; center.classList.remove('drag'); } });
  center.addEventListener('dragover', (e) => e.preventDefault());
  center.addEventListener('drop', (e) => { e.preventDefault(); depth = 0; center.classList.remove('drag'); pickImages(e.dataTransfer.files); });
}
list.addEventListener('click', (e) => {
  const img = e.target.closest('img[data-full]');
  if (img) { e.stopPropagation(); $('lightboxImg').src = img.src; $('lightbox').hidden = false; }
}, true);
$('lightbox').addEventListener('click', () => { $('lightbox').hidden = true; $('lightboxImg').classList.remove('pp'); });

// ---------- export .zip (admin) ----------
// conversation.txt :  DDMMYY HHMMSS : Nick : Message : (Replies to : "Message")
//                     DDMMYY HHMMSS : Nick : Media(DDMMYY_HHMMSS)
// medias/DDMMYY_HHMMSS.webp  (heure d'envoi, heure de Paris)
const parisFmt = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});
function stamp(sec) {
  const p = Object.fromEntries(parisFmt.formatToParts(new Date(sec * 1000)).map((x) => [x.type, x.value]));
  return `${p.day}${p.month}${p.year} ${p.hour}${p.minute}${p.second}`;
}
function loadJSZip() {
  if (window.JSZip) return Promise.resolve(window.JSZip);
  return new Promise((res, rej) => {
    const sc = document.createElement('script');
    sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
    sc.onload = () => res(window.JSZip);
    sc.onerror = rej;
    document.head.appendChild(sc);
  });
}
async function exportZip() {
  if (!isAdmin) return;
  const btn = $('exportBtn');
  btn.disabled = true;
  toast('Préparation de l’export…');
  try {
    const JSZip = await loadJSZip();
    const zip = new JSZip();
    const folder = zip.folder('medias');
    const used = new Set();
    const oneLine = (t) => String(t).replace(/\s*\n\s*/g, ' ⏎ ');
    const lines = [];
    let nMedia = 0, missing = 0;
    for (const m of sortedMessages()) {
      if (m.status === 'failed') continue;
      const parts = [];
      const gone = isDeleted(m);
      const text = gone ? '' : textOf(m);
      if (gone) parts.push('(message supprimé)');
      if (text) parts.push(oneLine(text) + (edits.get(m.id)?.pk === m.pk ? ' (modifié)' : ''));
      if ((m.img || m.gif) && !gone) {
        const base = stamp(m.at).replace(' ', '_');
        let name = base, i = 2;
        while (used.has(name)) name = `${base}_${i++}`;
        used.add(name);
        try {
          const blob = await (await fetch(m.img ? mediaSrc(m.img) : m.gif)).blob();
          const ext = (blob.type.split('/')[1] || 'webp').replace('jpeg', 'jpg');
          folder.file(`${name}.${ext}`, blob);
          nMedia++;
        } catch { missing++; }
        parts.push(`Media(${name})`);
      }
      let line = `${stamp(m.at)} : ${oneLine(m.n)} : ${parts.join(' ')}`;
      if (m.r) {
        const q = messages.get(m.r);
        line += ` : (Replies to : "${oneLine(q ? (isDeleted(q) ? 'message supprimé' : textOf(q) || 'Media') : m.rq)}")`;
      }
      lines.push(line);
    }
    zip.file('conversation.txt', lines.join('\r\n') + '\r\n');
    const blob = await zip.generateAsync({ type: 'blob' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `bavard_${stamp(now()).replace(' ', '_')}.zip`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast(`Export prêt : ${lines.length} messages, ${nMedia} médias${missing ? ` (${missing} introuvables)` : ''}`);
  } catch { toast('Export impossible'); }
  btn.disabled = false;
}
$('exportBtn').addEventListener('click', exportZip);

// ---------- notifications push (relais Cloudflare) ----------
// Plusieurs adresses pour le même relais : si un fournisseur d'accès bloque Cloudflare
// (ex. Espagne pendant les matchs), on passe par le secours Vercel.
const PUSH_APIS = ['https://bavard-push.pages.dev', 'https://bavard-push.bavard-push.workers.dev', 'https://bavard-relay.vercel.app'];
let PUSH_API = null;
// Au démarrage, on teste toutes les adresses en même temps et on garde la première qui répond
let relayProbe = null;
function probeRelay() {
  relayProbe = relayProbe || new Promise((resolve) => {
    let left = PUSH_APIS.length;
    for (const base of PUSH_APIS) {
      const ctl = new AbortController();
      setTimeout(() => ctl.abort(), 6000);
      fetch(base + '/', { signal: ctl.signal }).then((r) => r.json()).then((d) => {
        if (d && d.ok && !PUSH_API) { PUSH_API = base; resolve(base); }
      }).catch(() => {}).finally(() => { if (--left === 0 && !PUSH_API) resolve(null); });
    }
  });
  return relayProbe;
}
async function relayFetch(path, opts = {}) {
  await probeRelay();
  const order = [...new Set([PUSH_API, ...PUSH_APIS].filter(Boolean))];
  let lastErr;
  for (const base of order) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 8000);
    try {
      const r = await fetch(base + path, { ...opts, signal: ctl.signal });
      clearTimeout(t);
      PUSH_API = base;
      return r;
    } catch (e) { clearTimeout(t); lastErr = e; }
  }
  throw lastErr;
}
probeRelay();
const VAPID_PUBLIC = 'BKtUpOp6mXA_TiLf0H0TC3L7PxmpGNgS5vX7ej0zApDnSsqW0Ziwmr9B2eGlMK-7EOVRMbEaFj3ErNUYsPn85QE';
const pushSupported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
let swReg = null;

function setBell(on) {
  const b = $('bellBtn');
  b.classList.toggle('on', on);
  b.classList.toggle('off', !on);
  b.title = on ? 'Notifications activées (cliquer pour couper)' : 'Activer les notifications';
}
const b64uToBytes = (s) => {
  const t = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return Uint8Array.from(t, (c) => c.charCodeAt(0));
};
async function postPush(path, body) {
  const r = await relayFetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(path + ' ' + r.status);
  return r.json();
}
async function initPush() {
  if (!pushSupported) { setBell(false); return; }
  try {
    swReg = await navigator.serviceWorker.register('sw.js');
    const sub = await swReg.pushManager.getSubscription();
    setBell(!!sub && Notification.permission === 'granted');
    // Ré-enregistre l'abonnement à chaque visite (au cas où le relais l'aurait oublié)
    if (sub && Notification.permission === 'granted') postPush('/subscribe', { pk, sub: sub.toJSON() }).catch(() => {});
  } catch { setBell(false); }
}
async function enablePush() {
  if (!pushSupported) {
    if (isIOS && !isStandalone) { $('iosModal').hidden = false; return; }
    toast('Ce navigateur ne gère pas les notifications');
    return;
  }
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') { toast(perm === 'denied' ? 'Notifications bloquées dans les réglages du navigateur' : 'Notifications non activées'); return; }
  try {
    swReg = swReg || await navigator.serviceWorker.register('sw.js');
    await navigator.serviceWorker.ready;
    let sub = await swReg.pushManager.getSubscription();
    let step = 'inscription auprès du navigateur';
    if (!sub) {
      try { sub = await swReg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(VAPID_PUBLIC) }); }
      catch (err) { throw Object.assign(err, { step }); }
    }
    step = 'connexion au relais';
    try { await postPush('/subscribe', { pk, sub: sub.toJSON() }); } catch (err) { throw Object.assign(err, { step }); }
    setBell(true);
    toast('🔔 Notifications activées ! Envoi d\u2019un test…');
    // Test immédiat : une notification doit apparaître sur cet appareil
    try {
      const r = await (await relayFetch('/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) })).json();
      if (!r.ok) toast(`Test refusé par ${r.service || 'le service'} (${r.status || '?'}) ${r.detail || ''}`.trim());
    } catch {}
  } catch (err) {
    const msg = String(err?.message || err || '');
    const brave = /push service error|Registration failed/i.test(msg) || !!navigator.brave;
    if (brave && err?.step === 'inscription auprès du navigateur') {
      toast('Brave bloque les notifications : active « Utiliser les services Google pour la messagerie push » dans brave://settings/privacy puis réessaie');
    } else {
      toast(`Notifications impossibles (${err?.step || 'erreur'}) : ${msg.slice(0, 120)}`);
    }
    console.error('[notifications]', err);
  }
}
async function disablePush() {
  try {
    const sub = await swReg?.pushManager.getSubscription();
    if (sub) { postPush('/unsubscribe', { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); }
  } catch {}
  setBell(false);
  toast('🔕 Notifications coupées');
}
$('bellBtn').addEventListener('click', () => ($('bellBtn').classList.contains('on') ? disablePush() : enablePush()));
$('iosClose').addEventListener('click', () => { $('iosModal').hidden = true; });
// Prévient le relais qu'un message vient d'être envoyé (il notifie les autres appareils)
function notifyOthers(evt) {
  relayFetch('/notify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event: evt }), keepalive: evt.content.length < 60000 }).catch(() => {});
}

// ---------- GIF (recherche GIPHY via le relais) ----------
const gifPop = $('gifPop');
let gifTimer = null;
let gifReq = 0;
async function loadGifs(q) {
  const id = ++gifReq;
  const grid = $('gifGrid');
  grid.innerHTML = '<p class="gif-msg">Chargement…</p>';
  try {
    const r = await relayFetch(`/gifs?q=${encodeURIComponent(q)}`);
    const data = await r.json();
    if (id !== gifReq) return;
    if (data.error === 'nokey') { grid.innerHTML = '<p class="gif-msg">Recherche de GIF pas encore configurée (clé GIPHY manquante).</p>'; return; }
    const res = data.results || [];
    if (!res.length) { grid.innerHTML = '<p class="gif-msg">Aucun GIF trouvé 😕</p>'; return; }
    grid.innerHTML = res.map((g) => `<button type="button" class="gif-item" data-gif="${esc(g.url)}" title="${esc(g.title || '')}" style="aspect-ratio:${g.w}/${g.h}"><img src="${esc(g.preview)}" alt="" loading="lazy"></button>`).join('');
  } catch {
    if (id === gifReq) grid.innerHTML = '<p class="gif-msg">Impossible de charger les GIF.</p>';
  }
}
function openGifs() {
  closePicker();
  gifPop.hidden = false;
  const r = $('gifBtn').getBoundingClientRect();
  const w = gifPop.offsetWidth, h = gifPop.offsetHeight;
  gifPop.style.left = Math.max(10, Math.min(window.innerWidth - w - 10, r.left)) + 'px';
  gifPop.style.top = Math.max(10, r.top - h - 8) + 'px';
  if (!isMobile()) $('gifSearch').focus();
  if (!$('gifGrid').dataset.loaded) { $('gifGrid').dataset.loaded = '1'; loadGifs(''); }
}
const closeGifs = () => { gifPop.hidden = true; };
$('gifBtn').addEventListener('click', () => (gifPop.hidden ? openGifs() : closeGifs()));
$('gifSearch').addEventListener('input', () => { clearTimeout(gifTimer); gifTimer = setTimeout(() => loadGifs($('gifSearch').value.trim()), 350); });
$('gifSearch').addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeGifs(); $('input').focus(); } });
$('gifGrid').addEventListener('click', (e) => {
  const b = e.target.closest('[data-gif]');
  if (!b) return;
  if (!profile.nick) { openProfile(); return; }
  sendMessage('', mode?.type === 'reply' ? mode.msg : null, '', b.dataset.gif);
  if (mode?.type === 'reply') setMode(null);
  closeGifs();
  $('input').focus();
});
document.addEventListener('pointerdown', (e) => {
  if (!gifPop.hidden && e.target instanceof Element && !gifPop.contains(e.target) && !e.target.closest('#gifBtn')) closeGifs();
});
window.addEventListener('resize', () => { if (!isMobile()) closeGifs(); });

// ---------- commandes "/" + autocomplétion ----------
const COMMANDS = [
  { name: 'kiss', args: 'pseudo', desc: 'Envoie un bisou animé 💋', run: (target) => sendAction('kiss', target) },
  { name: 'gift', args: 'pseudo', optional: true, desc: 'Offre un cadeau surprise 🎁', run: (target) => openGift(target) },
  { name: 'sondage', args: 'question', optional: true, desc: 'Crée un sondage 📊', run: (q) => openPoll(q) },
];
function knownMembers() {
  const seen = new Set([pk]);
  const out = [];
  const add = (p) => {
    if (seen.has(p)) return;
    seen.add(p);
    const u = who(p);
    if (u.n && u.n !== 'anonyme') out.push({ pk: p, u, on: online.has(p) });
  };
  [...online.keys()].forEach(add);
  [...profiles.keys()].forEach(add);
  sortedMessages().reverse().forEach((m) => add(m.pk));
  return out.sort((a, b) => (b.on - a.on) || a.u.n.localeCompare(b.u.n));
}
function findMember(arg) {
  const q = arg.trim().replace(/^@/, '').toLowerCase();
  if (!q) return null;
  const all = knownMembers();
  return all.find((x) => x.u.n.toLowerCase() === q) || (all.filter((x) => x.u.n.toLowerCase().startsWith(q)).length === 1 ? all.find((x) => x.u.n.toLowerCase().startsWith(q)) : null);
}
// Renvoie true si le texte était une commande (rien n'est envoyé comme message)
function runCommand(text) {
  const m = text.match(/^\/(\w+)\s*(.*)$/s);
  if (!m) return false;
  const cmd = COMMANDS.find((c) => c.name === m[1].toLowerCase());
  if (!cmd) { toast(`Commande inconnue : /${m[1]}`); return true; }
  if (cmd.args === 'pseudo') {
    if (!m[2].trim()) { if (cmd.optional) cmd.run(null); else toast(`Utilisation : /${cmd.name} pseudo`); return true; }
    const target = findMember(m[2]);
    if (!target) { toast(`Personne ne s'appelle « ${m[2].trim()} »`); return true; }
    cmd.run(target);
  } else cmd.run(m[2].trim());
  return true;
}

const suggestBox = $('suggest');
let suggestions = [];
let suggestSel = 0;
function updateSuggest() {
  const v = $('input').value;
  suggestions = [];
  if (v.startsWith('/') && mode?.type !== 'edit') {
    const mc = v.match(/^\/(\w*)$/);
    const ma = v.match(/^\/(\w+)\s+(.*)$/s);
    if (mc) {
      suggestions = COMMANDS.filter((c) => c.name.startsWith(mc[1].toLowerCase())).map((c) => ({
        html: `<span class="sg-cmd">/${c.name}</span>${c.args ? `<span class="sg-arg">${c.args}</span>` : ''}<span class="sg-desc">${esc(c.desc)}</span>`,
        value: `/${c.name} `,
      }));
    } else if (ma) {
      const cmd = COMMANDS.find((c) => c.name === ma[1].toLowerCase());
      if (cmd?.args === 'pseudo') {
        const q = ma[2].replace(/^@/, '').toLowerCase();
        const list = knownMembers().filter((x) => x.u.n.toLowerCase().startsWith(q) || (q && x.u.n.toLowerCase().includes(q)));
        if (!(list.length === 1 && list[0].u.n.toLowerCase() === q)) {
          suggestions = list.slice(0, 8).map((x) => ({
            html: `${avatarHtml(x.u, 'xs2')}<span class="sg-name" style="color:${nameColor(x.u.c)}">${esc(x.u.n)}</span>${x.on ? '<i class="sg-on"></i>' : ''}`,
            value: `/${cmd.name} ${x.u.n}`,
          }));
        }
      }
    }
  }
  if (!suggestions.length) { suggestBox.hidden = true; return; }
  suggestSel = Math.min(suggestSel, suggestions.length - 1);
  suggestBox.innerHTML = suggestions.map((s, i) => `<button type="button" class="sg${i === suggestSel ? ' sel' : ''}" data-i="${i}">${s.html}</button>`).join('');
  suggestBox.hidden = false;
}
function applySuggestion(i) {
  const s = suggestions[i];
  if (!s) return;
  $('input').value = s.value;
  $('input').focus();
  suggestSel = 0;
  updateSuggest();
}
suggestBox.addEventListener('mousedown', (e) => e.preventDefault());
suggestBox.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) applySuggestion(+b.dataset.i); });
$('input').addEventListener('input', () => { suggestSel = 0; updateSuggest(); });
$('input').addEventListener('blur', () => setTimeout(() => { suggestBox.hidden = true; }, 150));
$('input').addEventListener('focus', updateSuggest);
// Capture : passe avant les autres raccourcis du champ
$('input').addEventListener('keydown', (e) => {
  if (suggestBox.hidden || !suggestions.length) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault(); e.stopImmediatePropagation();
    suggestSel = (suggestSel + (e.key === 'ArrowDown' ? 1 : -1) + suggestions.length) % suggestions.length;
    updateSuggest();
  } else if (e.key === 'Tab' || (e.key === 'Enter' && suggestions[suggestSel].value.trim() !== $('input').value.trim())) {
    e.preventDefault(); e.stopImmediatePropagation();
    applySuggestion(suggestSel);
  } else if (e.key === 'Escape') {
    e.stopImmediatePropagation();
    suggestBox.hidden = true;
  }
}, true);

// ---------- actions (bisou…) ----------
const playedActions = new Set();
const actionIds = new Set();
function addAction(o) {
  if (actionIds.has(o.id)) return false;
  actionIds.add(o.id);
  systems.push({ id: 'act' + o.id, at: o.at, pk: o.pk, kind: o.type, to: o.to, n: o.n, toN: o.toN, gift: o.gift });
  queueRender();
  return true;
}
function sendAction(type, target) {
  if (!profile.nick) { openProfile(); return; }
  const evt = sign(KIND_ACTION, { type, n: profile.nick, to: target.pk, toN: target.u.n }, [['p', target.pk]]);
  addAction({ id: evt.id, at: evt.created_at, pk, type, to: target.pk, n: profile.nick, toN: target.u.n });
  playedActions.add(evt.id);
  render(0);
  if (type === 'kiss') playKiss(`Bisou envoyé à ${target.u.n} 💋`);
  publish(evt).then(() => notifyOthers(evt)).catch(() => toast('Bisou non envoyé 😢'));
}
function onAction(e, d) {
  if (!/^[0-9a-f]{64}$/.test(d.to || '')) return;
  if (d.type === 'gift') {
    const gift = cleanGift(d);
    if (!gift.msg && !gift.img) return;
    const isNew = addAction({ id: e.id, at: e.created_at, pk: e.pubkey, type: 'gift', to: d.to, n: cleanNick(d.n), toN: cleanNick(d.toN), gift });
    if (isNew && d.to === pk && e.pubkey !== pk && !openedGifts.has(e.id) && now() - e.created_at < 14 * 86400) queueGift(e.id);
    return;
  }
  if (d.type !== 'kiss') return;
  addAction({ id: e.id, at: e.created_at, pk: e.pubkey, type: d.type, to: d.to, n: cleanNick(d.n), toN: cleanNick(d.toN) });
  // L'animation ne se joue que pour la personne visée, et seulement si c'est récent
  if (d.to === pk && e.pubkey !== pk && !playedActions.has(e.id) && now() - e.created_at < 60) {
    playedActions.add(e.id);
    const from = who(e.pubkey, { n: d.n });
    playKiss(`${from.n} t'a fait un bisou !`);
  }
}

// ---------- animation du bisou ----------
function playKiss(label) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const layer = document.createElement('div');
  layer.className = 'kiss-layer';
  layer.innerHTML = `<div class="kiss-glow"></div><div class="kiss-face">😘</div><div class="kiss-label">${esc(label)}</div>`;
  document.body.appendChild(layer);
  const face = layer.querySelector('.kiss-face');
  const glow = layer.querySelector('.kiss-glow');
  const lbl = layer.querySelector('.kiss-label');
  const W = window.innerWidth, H = window.innerHeight;
  const done = () => layer.remove();

  if (reduce) {
    layer.animate([{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: 2200 }).onfinish = done;
    return;
  }
  glow.animate([{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 0.85, offset: 0.7 }, { opacity: 0 }], { duration: 3200, easing: 'ease-in-out' });
  // Le visage monte en se dandinant, grossit, puis fait "mwah"
  face.animate([
    { transform: `translate(-50%, ${H * 0.45}px) scale(.3) rotate(-20deg)`, opacity: 0 },
    { transform: 'translate(-50%, 40px) scale(.9) rotate(12deg)', opacity: 1, offset: 0.22 },
    { transform: 'translate(-50%, 0) scale(1.15) rotate(-8deg)', offset: 0.36 },
    { transform: 'translate(-50%, 0) scale(1) rotate(0deg)', offset: 0.44 },
    { transform: 'translate(-50%, -10px) scale(1.5, 1.2) rotate(0deg)', offset: 0.5 },   // mwah !
    { transform: 'translate(-50%, 0) scale(.9, 1.05) rotate(0deg)', offset: 0.56 },
    { transform: 'translate(-50%, 0) scale(1.05) rotate(0deg)', offset: 0.62 },
    { transform: 'translate(-50%, 0) scale(1) rotate(0deg)', opacity: 1, offset: 0.82 },
    { transform: 'translate(-50%, -60px) scale(.6) rotate(10deg)', opacity: 0 },
  ], { duration: 3200, easing: 'cubic-bezier(.3,1.3,.5,1)', fill: 'forwards' }).onfinish = done;
  lbl.animate([
    { opacity: 0, transform: 'translate(-50%, 20px)' },
    { opacity: 0, transform: 'translate(-50%, 20px)', offset: 0.4 },
    { opacity: 1, transform: 'translate(-50%, 0)', offset: 0.52 },
    { opacity: 1, transform: 'translate(-50%, 0)', offset: 0.85 },
    { opacity: 0, transform: 'translate(-50%, -10px)' },
  ], { duration: 3200, fill: 'forwards' });

  // Au moment du "mwah" : marques de rouge à lèvres + explosion de cœurs
  setTimeout(() => {
    const cx = W / 2, cy = H / 2 - 30;
    for (let i = 0; i < 5; i++) {
      const lip = document.createElement('div');
      lip.className = 'kiss-lip';
      lip.textContent = '💋';
      const x = W * (0.12 + Math.random() * 0.76), y = H * (0.12 + Math.random() * 0.7);
      const rot = Math.random() * 60 - 30, size = 40 + Math.random() * 46;
      lip.style.cssText = `left:${x}px;top:${y}px;font-size:${size}px`;
      layer.appendChild(lip);
      lip.animate([
        { transform: `translate(-50%,-50%) scale(2.4) rotate(${rot}deg)`, opacity: 0 },
        { transform: `translate(-50%,-50%) scale(.9) rotate(${rot}deg)`, opacity: 1, offset: 0.12 },
        { transform: `translate(-50%,-50%) scale(1) rotate(${rot}deg)`, opacity: 0.95, offset: 0.7 },
        { transform: `translate(-50%,-50%) scale(1) rotate(${rot}deg)`, opacity: 0 },
      ], { duration: 1700, delay: i * 120, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'both' });
    }
    const hearts = ['❤️', '💖', '💕', '💗', '💓', '😍', '💘'];
    for (let i = 0; i < 26; i++) {
      const h = document.createElement('div');
      h.className = 'kiss-heart';
      h.textContent = hearts[i % hearts.length];
      h.style.cssText = `left:${cx}px;top:${cy}px;font-size:${18 + Math.random() * 22}px`;
      layer.appendChild(h);
      const ang = Math.random() * Math.PI * 2, dist = 140 + Math.random() * Math.min(W, H) * 0.45;
      const dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist;
      h.animate([
        { transform: 'translate(-50%,-50%) scale(.2) rotate(0deg)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx * 0.7}px), calc(-50% + ${dy * 0.7}px)) scale(1.1) rotate(${dx / 8}deg)`, opacity: 1, offset: 0.55 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + 120}px)) scale(.8) rotate(${dx / 5}deg)`, opacity: 0 },
      ], { duration: 1300 + Math.random() * 700, easing: 'cubic-bezier(.15,.8,.35,1)', fill: 'forwards' });
    }
  }, 1550);
}

// ---------- cadeau (/gift) ----------
const GIFT_EMOJIS = ['🎁', '🎄', '🎅', '💝', '🧸', '🍫', '💐', '🎀', '🍾', '💎', '🌹', '🍰'];
const GIFT_COLORS = ['#ff5fa2', '#e5484d', '#f5a623', '#3ddc84', '#22c3c3', '#4a9dff', '#7c5cff', '#a66cff'];
let giftDraft = null;
const openedGifts = new Set(parseJson(store.get('bavard.giftsOpened') || '') || []);
const saveOpened = () => store.set('bavard.giftsOpened', JSON.stringify([...openedGifts].slice(-300)));

function openGift(target) {
  if (!profile.nick) { openProfile(); return; }
  const members = knownMembers();
  if (!members.length) { toast('Personne à qui offrir un cadeau pour l’instant'); return; }
  giftDraft = { color: GIFT_COLORS[0], emoji: '🎁', img: '' };
  $('giftTo').innerHTML = members.map((x) => `<option value="${x.pk}"${target && x.pk === target.pk ? ' selected' : ''}>${esc(x.u.n)}${x.on ? ' · en ligne' : ''}</option>`).join('');
  $('giftMsg').value = '';
  renderGiftDraft();
  $('giftModal').hidden = false;
  $('giftMsg').focus();
}
function renderGiftDraft() {
  const d = giftDraft;
  $('giftPreview').style.background = `linear-gradient(135deg, ${d.color}, color-mix(in srgb, ${d.color} 60%, #1a1030))`;
  $('giftPreview').textContent = d.emoji;
  const custom = !GIFT_COLORS.includes(d.color);
  $('giftColors').innerHTML = GIFT_COLORS.map((c) => `<button type="button" class="swatch${c === d.color ? ' on' : ''}" data-gcolor="${c}" style="background:${c}"></button>`).join('')
    + `<label class="swatch custom${custom ? ' on' : ''}"${custom ? ` style="background:${d.color}"` : ''}><input type="color" id="giftCustomColor" value="${d.color}"></label>`;
  $('giftEmojis').innerHTML = GIFT_EMOJIS.map((x) => `<button type="button" class="emoji-opt${x === d.emoji ? ' on' : ''}" data-gemoji="${x}">${x}</button>`).join('');
  $('giftImgWrap').hidden = !d.img;
  if (d.img) $('giftImgThumb').src = d.img;
}
$('giftColors').addEventListener('click', (e) => { const b = e.target.closest('[data-gcolor]'); if (b) { giftDraft.color = b.dataset.gcolor; renderGiftDraft(); } });
$('giftColors').addEventListener('change', (e) => { if (e.target.id === 'giftCustomColor') { giftDraft.color = e.target.value; renderGiftDraft(); } });
$('giftEmojis').addEventListener('click', (e) => { const b = e.target.closest('[data-gemoji]'); if (b) { giftDraft.emoji = b.dataset.gemoji; renderGiftDraft(); } });
$('giftImgInput').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try { giftDraft.img = await compressImage(f); renderGiftDraft(); } catch { toast('Image illisible ou trop lourde'); }
});
$('giftImgRemove').addEventListener('click', () => { giftDraft.img = ''; renderGiftDraft(); });
$('giftCancel').addEventListener('click', () => { $('giftModal').hidden = true; });
$('giftModal').addEventListener('click', (e) => { if (e.target === $('giftModal')) $('giftModal').hidden = true; });
$('giftForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const to = $('giftTo').value;
  const msg = $('giftMsg').value.trim().slice(0, 500);
  if (!msg && !giftDraft.img) { toast('Écris un message ou ajoute une image 🎁'); return; }
  const toN = who(to).n;
  const gift = { msg, img: giftDraft.img, color: giftDraft.color, emoji: giftDraft.emoji };
  const evt = sign(KIND_ACTION, { type: 'gift', n: profile.nick, to, toN, ...gift }, [['p', to]]);
  addAction({ id: evt.id, at: evt.created_at, pk, type: 'gift', to, n: profile.nick, toN, gift });
  render(0);
  $('giftModal').hidden = true;
  publish(evt).then(() => { toast(`🎁 Cadeau envoyé à ${toN} !`); notifyOthers(evt); }).catch(() => toast('Cadeau non envoyé (image trop lourde ?)'));
});

function cleanGift(d) {
  return {
    msg: typeof d.msg === 'string' ? d.msg.slice(0, 500) : '',
    img: validMedia(d.img) && d.img.startsWith('data:') ? d.img : '',
    color: validColor(d.color) ? d.color : GIFT_COLORS[0],
    emoji: cleanEmoji(d.emoji) || '🎁',
  };
}

// File d'attente : si plusieurs cadeaux arrivent, ils s'ouvrent l'un après l'autre
const giftQueue = [];
let giftShowing = false;
function queueGift(id) { if (!giftQueue.includes(id)) giftQueue.push(id); nextGift(); }
function nextGift() {
  if (giftShowing || !giftQueue.length) return;
  if (!$('gate').hidden || !$('joinModal').hidden) { setTimeout(nextGift, 1500); return; }
  playGift(giftQueue.shift(), true);
}

function playGift(id, needOpen) {
  const s = systems.find((x) => x.id === 'act' + id);
  if (!s?.gift) return;
  giftShowing = true;
  const g = s.gift;
  const from = who(s.pk, { n: s.n });
  const layer = document.createElement('div');
  layer.className = 'gift-layer';
  layer.style.setProperty('--gift', g.color);
  layer.innerHTML = `<div class="gift-backdrop"></div>
    <div class="gift-stage">
      <button type="button" class="gift-box" aria-label="Ouvrir le cadeau">${esc(g.emoji)}</button>
      <div class="gift-hint">🎁 <b>${esc(from.n)}</b> t'a envoyé un cadeau !<br><span>Clique 3 fois pour l'ouvrir</span></div>
      <div class="gift-dots"><i></i><i></i><i></i></div>
    </div>`;
  document.body.appendChild(layer);
  const box = layer.querySelector('.gift-box');
  const dots = layer.querySelectorAll('.gift-dots i');
  layer.querySelector('.gift-backdrop').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, fill: 'forwards' });

  const reveal = () => {
    const stage = layer.querySelector('.gift-stage');
    stage.innerHTML = `<div class="gift-card">
        <div class="gift-card-emoji">${esc(g.emoji)}</div>
        <div class="gift-from">De la part de <b>${esc(from.n)}</b></div>
        ${g.msg ? `<div class="gift-msg">${linkify(g.msg)}</div>` : ''}
        ${g.img ? `<img class="gift-img" src="${g.img}" alt="">` : ''}
        <button type="button" class="gift-close">Merci ! 💖</button>
      </div>`;
    const card = stage.querySelector('.gift-card');
    card.animate([
      { transform: 'scale(.3) rotate(-8deg)', opacity: 0 },
      { transform: 'scale(1.06) rotate(2deg)', opacity: 1, offset: 0.6 },
      { transform: 'scale(1) rotate(0)', opacity: 1 },
    ], { duration: 650, easing: 'cubic-bezier(.2,1.2,.4,1)' });
    stage.querySelector('.gift-close').addEventListener('click', () => {
      layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }).onfinish = () => {
        layer.remove();
        giftShowing = false;
        nextGift();
      };
    });
    if (s.to === pk && !openedGifts.has(id)) { openedGifts.add(id); saveOpened(); queueRender(); }
  };

  if (!needOpen) { reveal(); return; }
  box.animate([
    { transform: 'translateY(60vh) scale(.4) rotate(-15deg)', opacity: 0 },
    { transform: 'translateY(-30px) scale(1.1) rotate(6deg)', opacity: 1, offset: 0.7 },
    { transform: 'translateY(0) scale(1) rotate(0)', opacity: 1 },
  ], { duration: 900, easing: 'cubic-bezier(.2,1.3,.4,1)' });
  const idle = box.animate([
    { transform: 'translateY(0) rotate(0)' }, { transform: 'translateY(-10px) rotate(-3deg)' }, { transform: 'translateY(0) rotate(0)' },
    { transform: 'translateY(-6px) rotate(3deg)' }, { transform: 'translateY(0) rotate(0)' },
  ], { duration: 1800, delay: 900, iterations: Infinity, easing: 'ease-in-out' });

  let clicks = 0;
  box.addEventListener('click', (ev) => {
    if (clicks >= 3) return;
    clicks++;
    idle.cancel();
    dots[clicks - 1].classList.add('on');
    sparkle(ev.clientX || box.getBoundingClientRect().left + box.offsetWidth / 2, ev.clientY || box.getBoundingClientRect().top + box.offsetHeight / 2, layer, 8 + clicks * 4);
    const k = clicks * 7;
    if (clicks < 3) {
      box.animate([
        { transform: 'scale(1) rotate(0)' }, { transform: `scale(${1 + clicks * 0.08}) rotate(-${k}deg)` },
        { transform: `scale(${1 + clicks * 0.08}) rotate(${k}deg)` }, { transform: `scale(${1 + clicks * 0.06}) rotate(-${k / 2}deg)` },
        { transform: `scale(${1 + clicks * 0.06}) rotate(0)` },
      ], { duration: 420, easing: 'ease-out', fill: 'forwards' });
      return;
    }
    // 3e clic : le cadeau explose !
    layer.querySelector('.gift-hint').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
    layer.querySelector('.gift-dots').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
    box.animate([
      { transform: 'scale(1.2) rotate(0)', opacity: 1 },
      { transform: 'scale(1.45, .8) rotate(0)', opacity: 1, offset: 0.35 },
      { transform: 'scale(2.6) rotate(20deg)', opacity: 0 },
    ], { duration: 450, easing: 'ease-in', fill: 'forwards' });
    const r = box.getBoundingClientRect();
    setTimeout(() => { confetti(r.left + r.width / 2, r.top + r.height / 2, layer, g.color); reveal(); }, 300);
  });
}

function sparkle(x, y, parent, n) {
  for (let i = 0; i < n; i++) {
    const p = document.createElement('div');
    p.className = 'gift-spark';
    p.textContent = ['✨', '⭐', '💫'][i % 3];
    p.style.cssText = `left:${x}px;top:${y}px;font-size:${12 + Math.random() * 12}px`;
    parent.appendChild(p);
    const a = Math.random() * Math.PI * 2, d = 50 + Math.random() * 70;
    p.animate([
      { transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d}px)) scale(1)`, opacity: 0 },
    ], { duration: 600 + Math.random() * 300, easing: 'cubic-bezier(.1,.8,.3,1)', fill: 'forwards' }).onfinish = () => p.remove();
  }
}

function confetti(x, y, parent, color) {
  const colors = [color, '#ff5fa2', '#ffd166', '#3ddc84', '#4a9dff', '#a66cff', '#ffffff', '#ff7a59'];
  const W = window.innerWidth, H = window.innerHeight;
  for (let i = 0; i < 160; i++) {
    const c = document.createElement('div');
    c.className = 'confetti';
    const w = 6 + Math.random() * 8, h = Math.random() < 0.3 ? w : w * (0.4 + Math.random() * 0.5);
    c.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:${colors[i % colors.length]};border-radius:${Math.random() < 0.3 ? '50%' : '2px'}`;
    parent.appendChild(c);
    const ang = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.6;
    const v = 0.35 + Math.random() * 0.65;
    const dx = Math.cos(ang) * W * 0.55 * v, up = Math.sin(ang) * H * 0.55 * v;
    const fall = H - y + 60;
    const rot = (Math.random() - 0.5) * 1440, dur = 2200 + Math.random() * 1600;
    c.animate([
      { transform: 'translate(-50%,-50%) rotate(0) rotateX(0)', opacity: 1 },
      { transform: `translate(calc(-50% + ${dx * 0.6}px), calc(-50% + ${up}px)) rotate(${rot * 0.4}deg) rotateX(${rot}deg)`, opacity: 1, offset: 0.3 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${fall}px)) rotate(${rot}deg) rotateX(${rot * 2}deg)`, opacity: 0.9 },
    ], { duration: dur, easing: 'cubic-bezier(.25,.6,.4,1)', fill: 'forwards' }).onfinish = () => c.remove();
  }
}

// ---------- profil (modale) ----------
let draft = { ...profile };
function renderDraft() {
  const du = { n: cleanNick($('nickInput').value) || '?', c: draft.color, e: draft.emoji, img: draft.img };
  $('previewAvatar').innerHTML = avatarHtml({ ...du, fr: draft.frame }, 'xl');
  $('fontPicker').innerHTML = FONTS.map((f) => `<button type="button" class="font-opt f-${f.id || 'base'}${f.id === draft.font ? ' on' : ''}" data-font="${f.id}">${f.label}</button>`).join('');
  $('fontSample').className = `font-sample text f-${draft.font || 'base'}`;
  $('fontSample').textContent = 'Salut ! Voilà à quoi ressemblent mes messages ✨';
  $('framePicker').innerHTML = FRAMES.map((f) => `<button type="button" class="frame-opt${f.id === draft.frame ? ' on' : ''}" data-frame="${f.id}" title="${f.label}">${avatarHtml({ ...du, fr: f.id })}<span>${f.label}</span></button>`).join('');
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
  $('statusInput').value = profile.status || '';
  $('statusChips').innerHTML = STATUS_PRESETS.map((s) => `<button type="button" class="chip-btn" data-st="${esc(s)}">${esc(s)}</button>`).join('');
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
$('fontPicker').addEventListener('click', (e) => { const b = e.target.closest('[data-font]'); if (b) { draft.font = b.dataset.font; renderDraft(); } });
$('framePicker').addEventListener('click', (e) => { const b = e.target.closest('[data-frame]'); if (b) { draft.frame = b.dataset.frame; renderDraft(); } });
$('nickInput').addEventListener('input', renderDraft);
$('photoRemove').addEventListener('click', () => { draft.img = ''; renderDraft(); });
$('photoInput').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    const bmp = await createImageBitmap(f);
    const S = 256, side = Math.min(bmp.width, bmp.height);
    const cv = document.createElement('canvas');
    cv.width = cv.height = S;
    cv.getContext('2d').drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, S, S);
    let url = '';
    for (const q of [0.82, 0.7, 0.55, 0.4]) {
      url = cv.toDataURL('image/webp', q);
      if (!url.startsWith('data:image/webp')) url = cv.toDataURL('image/jpeg', q);
      if (url.length < 45000) break;   // reste sous la taille max acceptée par les relais
    }
    draft.img = url;
    renderDraft();
  } catch { toast('Image illisible'); }
});
$('joinForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const n = cleanNick($('nickInput').value);
  if (!n) return;
  const next = { nick: n, color: validColor(draft.color) ? draft.color : COLORS[0], emoji: cleanEmoji(draft.emoji), img: validImg(draft.img) ? draft.img : '',
    font: validFont(draft.font), frame: validFrame(draft.frame), status: cleanStatus($('statusInput').value) };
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
const STATUS_PRESETS = ['🟢 Dispo', '😴 Dodo', '🎮 En jeu', '📚 En cours', '🍕 À table', '🚗 En route', '💼 Au travail', '🎧 Musique'];
$('statusChips').addEventListener('click', (e) => {
  const b = e.target.closest('[data-st]');
  if (!b) return;
  $('statusInput').value = $('statusInput').value === b.dataset.st ? '' : b.dataset.st;
});

// ---------- fiche d'une personne (clic sur sa photo ou son pseudo) ----------
function openUser(p) {
  if (!isId(p)) return;
  const u = who(p);
  const me = p === pk;
  const on = me || online.has(p);
  const font = FONTS.find((f) => f.id && f.id === u.f);
  const frame = FRAMES.find((f) => f.id && f.id === u.fr);
  const c = validColor(u.c) ? u.c : '#7c5cff';
  $('userCard').innerHTML = `
    <button type="button" class="uc-close" data-uc="close" aria-label="Fermer">✕</button>
    <div class="uc-banner" style="background:linear-gradient(135deg, ${c}, color-mix(in srgb, ${c} 45%, #0c0b18))"></div>
    <button type="button" class="uc-avatar${u.img ? ' has-img' : ''}" data-uc="photo" aria-label="Agrandir la photo">${avatarHtml(u, 'xxl')}</button>
    <div class="uc-body">
      <h2 style="color:${nameColor(c)}">${esc(u.n)} ${crown(u)}</h2>
      ${u.st ? `<p class="uc-custom">${esc(u.st)}</p>` : ''}
      <p class="uc-status"><i class="st${on ? ' on' : ''}"></i>${on ? 'En ligne' : 'Hors ligne'}${me ? ' · c’est toi' : ''}${u.a ? ' · Admin' : ''}</p>
      ${font || frame ? `<div class="uc-tags">${frame ? `<span>Contour : ${esc(frame.label)}</span>` : ''}${font ? `<span class="f-${font.id}">Police : ${esc(font.label)}</span>` : ''}</div>` : ''}
      ${me ? '<button type="button" class="primary" data-uc="edit">Modifier mon profil</button>' : ''}
    </div>`;
  closeDrawers();
  closeMsgMenu();
  $('userModal').hidden = false;
}
$('userModal').addEventListener('click', (e) => {
  const act = e.target.closest('[data-uc]')?.dataset.uc;
  if (e.target === $('userModal') || act === 'close') { $('userModal').hidden = true; return; }
  if (act === 'edit') { $('userModal').hidden = true; openProfile(); return; }
  if (act === 'photo') {
    const img = $('userCard').querySelector('.uc-avatar img');
    if (img) { $('lightboxImg').src = img.src; $('lightboxImg').classList.add('pp'); $('lightbox').hidden = false; }
  }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('userModal').hidden) $('userModal').hidden = true; });
$('memberList').addEventListener('click', (e) => { const li = e.target.closest('li[data-pk]'); if (li) openUser(li.dataset.pk); });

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

// Menu "⋯" (téléphone)
$('moreBtn').addEventListener('click', (e) => { e.stopPropagation(); document.querySelector('.head-actions').classList.toggle('open'); });
document.querySelector('.head-actions').addEventListener('click', (e) => { if (e.target.closest('.head-btn')) document.querySelector('.head-actions').classList.remove('open'); });
document.addEventListener('pointerdown', (e) => {
  const menu = document.querySelector('.head-actions');
  if (menu.classList.contains('open') && e.target instanceof Element && !menu.contains(e.target) && !e.target.closest('#moreBtn')) menu.classList.remove('open');
});
// Texte d'aide plus court sur téléphone
function updatePlaceholder() { $('input').placeholder = isMobile() ? 'Message…' : 'Écris ton message…  ( / pour les commandes)'; }
updatePlaceholder();
matchMedia('(max-width: 780px)').addEventListener('change', updatePlaceholder);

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

// ---------- son des messages ----------
let soundOn = store.get('bavard.sound') !== '0';
let actx = null;
function unlockAudio() {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
  } catch {}
}
document.addEventListener('pointerdown', unlockAudio, { once: true, capture: true });
document.addEventListener('keydown', unlockAudio, { once: true, capture: true });
let lastSound = 0;
// Petit « ding » doux, seulement si le chat n'est pas sous tes yeux
function playSound() {
  if (!soundOn || !actx || (!document.hidden && document.hasFocus()) || Date.now() - lastSound < 1500) return;
  lastSound = Date.now();
  try {
    const t = actx.currentTime;
    for (const [f, d] of [[880, 0], [1320, .09]]) {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t + d);
      g.gain.linearRampToValueAtTime(.12, t + d + .015);
      g.gain.exponentialRampToValueAtTime(.0001, t + d + .35);
      o.connect(g).connect(actx.destination);
      o.start(t + d); o.stop(t + d + .4);
    }
  } catch {}
}
function setSoundBtn() {
  $('soundBtn').classList.toggle('off', !soundOn);
  $('soundBtn').dataset.label = soundOn ? 'Son des messages : activé' : 'Son des messages : coupé';
  $('soundBtn').title = $('soundBtn').dataset.label;
}
setSoundBtn();
$('soundBtn').addEventListener('click', () => {
  soundOn = !soundOn;
  store.set('bavard.sound', soundOn ? '1' : '0');
  setSoundBtn();
  unlockAudio();
  toast(soundOn ? '🔊 Son des messages activé' : '🔇 Son des messages coupé');
});

// ---------- sondages ----------
function myVote(pollId) { const v = votes.get(`${pollId}|${pk}`); return v ? v.o : -1; }
function pollHtml(m) {
  const counts = m.poll.o.map(() => []);
  for (const v of votes.values()) if (v.poll === m.id && v.o >= 0 && v.o < counts.length) counts[v.o].push(v.pk);
  const total = counts.reduce((t, c) => t + c.length, 0);
  const mine = myVote(m.id);
  return `<div class="poll ${m.status}">
    <div class="poll-q">📊 ${esc(m.poll.q)}</div>
    ${m.poll.o.map((o, i) => {
      const n = counts[i].length, pct = total ? Math.round((n / total) * 100) : 0;
      const faces = counts[i].slice(0, 4).map((p) => avatarHtml({ ...who(p), pk: '' }, 'xs')).join('');
      return `<button type="button" class="poll-opt${mine === i ? ' mine' : ''}" data-vote="${i}">
        <span class="poll-bar" style="width:${pct}%"></span>
        <span class="poll-check">${mine === i ? '✓' : ''}</span><span class="poll-label">${esc(o)}</span>
        <span class="poll-faces">${faces}</span><span class="poll-n">${n}</span></button>`;
    }).join('')}
    <div class="poll-foot">${total} vote${total > 1 ? 's' : ''} · touche un choix pour voter${mine >= 0 ? ' (re-touche pour retirer)' : ''}</div>
  </div>`;
}
function pollRow(v = '') { return `<div class="poll-row"><input class="field" maxlength="60" placeholder="Choix" value="${esc(v)}"><button type="button" class="link-btn" data-prm>✕</button></div>`; }
function openPoll(q = '') {
  if (!profile.nick) { openProfile(); return; }
  $('pollQ').value = typeof q === 'string' ? q : '';
  $('pollOpts').innerHTML = pollRow() + pollRow();
  $('pollModal').hidden = false;
  setTimeout(() => ($('pollQ').value ? $('pollOpts').querySelector('input') : $('pollQ')).focus(), 50);
}
$('pollAdd').addEventListener('click', () => {
  if ($('pollOpts').children.length >= 6) { toast('6 choix maximum'); return; }
  $('pollOpts').insertAdjacentHTML('beforeend', pollRow());
  $('pollOpts').lastElementChild.querySelector('input').focus();
});
$('pollOpts').addEventListener('click', (e) => { if (e.target.closest('[data-prm]') && $('pollOpts').children.length > 2) e.target.closest('.poll-row').remove(); });
$('pollCancel').addEventListener('click', () => { $('pollModal').hidden = true; });
$('pollModal').addEventListener('click', (e) => { if (e.target === $('pollModal')) $('pollModal').hidden = true; });
$('pollForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const poll = cleanPoll({ q: $('pollQ').value, o: [...$('pollOpts').querySelectorAll('input')].map((i) => i.value) });
  if (!poll) { toast('Il faut une question et au moins 2 choix'); return; }
  $('pollModal').hidden = true;
  sendMessage(`📊 ${poll.q}`, null, '', '', { poll });
});

// ---------- recherche ----------
const fold = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function openSearch() {
  closeDrawers();
  $('searchModal').hidden = false;
  $('searchInput').value = '';
  runSearch();
  setTimeout(() => $('searchInput').focus(), 30);
}
function runSearch() {
  const q = fold($('searchInput').value.trim());
  const box = $('searchResults');
  if (q.length < 2) { box.innerHTML = '<p class="search-hint">Tape au moins 2 lettres. La recherche porte sur toute la conversation, archive comprise.</p>'; return; }
  const res = [];
  for (const m of sortedMessages().reverse()) {
    if (isDeleted(m) || m.status === 'failed') continue;
    const t = m.poll ? `${m.poll.q} ${m.poll.o.join(' ')}` : textOf(m);
    const name = who(m.pk, m).n;
    const ft = fold(t);
    if (!ft.includes(q) && !fold(name).includes(q)) continue;
    res.push({ m, t, name });
    if (res.length >= 80) break;
  }
  if (!res.length) { box.innerHTML = '<p class="search-hint">Aucun message trouvé.</p>'; return; }
  const mark = (t) => {
    const ft = fold(t), i = ft.indexOf(q);
    if (i < 0) return esc(truncate(t, 120));
    const a = Math.max(0, i - 40), b = Math.min(t.length, i + q.length + 70);
    return (a ? '…' : '') + esc(t.slice(a, i)) + '<mark>' + esc(t.slice(i, i + q.length)) + '</mark>' + esc(t.slice(i + q.length, b)) + (b < t.length ? '…' : '');
  };
  box.innerHTML = `<p class="search-hint">${res.length}${res.length >= 80 ? '+' : ''} résultat${res.length > 1 ? 's' : ''}</p>` + res.map(({ m, t, name }) => {
    const u = who(m.pk, m);
    return `<button type="button" class="search-item" data-goto="${m.id}">${avatarHtml({ ...u, pk: '' }, 'sm')}
      <span class="si-body"><span class="si-head"><b style="color:${nameColor(u.c)}">${esc(name)}</b><time>${new Date(m.at * 1000).toLocaleDateString('fr-FR')} ${hm(m.at)}</time></span>
      <span class="si-text">${t ? mark(t) : m.img || m.gif ? '📷 Image' : ''}</span></span></button>`;
  }).join('');
}
$('searchBtn').addEventListener('click', openSearch);
$('searchInput').addEventListener('input', () => { clearTimeout(runSearch.t); runSearch.t = setTimeout(runSearch, 150); });
$('searchClose').addEventListener('click', () => { $('searchModal').hidden = true; });
$('searchModal').addEventListener('click', (e) => {
  if (e.target === $('searchModal')) { $('searchModal').hidden = true; return; }
  const g = e.target.closest('[data-goto]');
  if (g) { $('searchModal').hidden = true; jumpTo(g.dataset.goto); }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { $('searchModal').hidden = true; $('galleryModal').hidden = true; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && $('gate').hidden) { e.preventDefault(); openSearch(); }
});

// ---------- médias (photos et GIF envoyés) ----------
function openGallery() {
  closeDrawers();
  const items = sortedMessages().reverse().filter((m) => (m.img || m.gif) && !isDeleted(m) && m.status !== 'failed');
  $('galleryCount').textContent = items.length ? `${items.length}` : '';
  $('galleryGrid').innerHTML = items.length ? items.map((m) => {
    const u = who(m.pk, m);
    return `<button type="button" class="g-item" data-src="${esc(m.img ? mediaSrc(m.img) : m.gif)}" data-goto="${m.id}">
      <img src="${esc(m.img ? mediaSrc(m.img) : m.gif)}" alt="" loading="lazy">
      <span class="g-meta">${esc(u.n)} · ${new Date(m.at * 1000).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</span></button>`;
  }).join('') : '<p class="search-hint">Aucune photo ni GIF pour l’instant.</p>';
  $('galleryModal').hidden = false;
}
$('galleryBtn').addEventListener('click', openGallery);
$('galleryClose').addEventListener('click', () => { $('galleryModal').hidden = true; });
$('galleryModal').addEventListener('click', (e) => {
  if (e.target === $('galleryModal')) { $('galleryModal').hidden = true; return; }
  const g = e.target.closest('.g-item');
  if (g) { $('lightboxImg').src = g.dataset.src; $('lightboxImg').classList.remove('pp'); $('lightbox').hidden = false; }
});

// ---------- mot de passe (redemandé à chaque ouverture / rechargement) ----------
async function sha256(s) { return toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))); }
function startChat(h) {
  isAdmin = h === ADMIN_HASH;
  $('adminBadge').hidden = !isAdmin;
  $('exportBtn').hidden = !isAdmin;
  connect();
  initPush();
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
