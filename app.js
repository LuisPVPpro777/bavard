// Bavard — un seul chat, 100 % statique (GitHub Pages).
// Temps réel : relais publics Nostr. Archive permanente : le bot GitHub Actions
// L'historique n'est gardé que sur les appareils (IndexedDB), comme sur WhatsApp.
import { SimplePool, generateSecretKey, getPublicKey, finalizeEvent, nip44 } from 'https://cdn.jsdelivr.net/npm/nostr-tools@2.7.2/+esm';
import { fxKey, playFx } from './effects.js?v=4';

// Plusieurs relais, dont certains hors Cloudflare (bloqué par moments en Espagne)
const RELAYS = ['wss://relay.damus.io', 'wss://nos.lol', 'wss://relay.primal.net', 'wss://relay.snort.social', 'wss://nostr.data.haus', 'wss://nostr.sathoarder.com', 'wss://relay.angor.io'];
// Une conversation par mot de passe (seulement leur empreinte ici). L'appareil retient celles qu'il a débloquées.
const MAIN_ROOM = 'bavard-global-chat-v2';
const CONVS = [
  { h: 'def3dbde4335b90fe4064ab7885d125e11024affc93d92c0788a0c3257e26cb4', room: MAIN_ROOM },
  { h: '55579b557896d0ce1764c47fed644f9b35f58bad620674af23f356d80ed0c503', room: 'bavard-c-99273622e1df71d1ce39' },
  { h: '618d663af0f1ec88a5a19defa65a2f80d06582a832510b12f475d80870bdb3ab', room: 'bavard-c-ffae2cec24e82ebf4b26' },
];
let ROOM = MAIN_ROOM;         // conversation ouverte (choisie avant startChat, ne change plus ensuite)

const KIND_MSG = 4269;        // message
const KIND_REACT = 4270;      // réaction
const KIND_EDIT = 4271;       // modification d'un message
const KIND_ACTION = 4272;     // action (bisou…)
const KIND_DELETE = 4273;     // suppression d'un message
const KIND_VOTE = 4274;       // vote à un sondage
const KIND_SIGNAL = 24271;    // signalisation d'appel (éphémère, chiffrée)
const KIND_RECEIPT = 34270;   // accusés « reçu / vu » (remplaçable, un par appareil)
const KIND_MERGE = 4275;      // fusion de deux comptes (signée par chacun des deux)
const MAX_LEN = 2000;         // longueur max d'un message
const KIND_PROFILE = 34269;   // profil (remplaçable : nom, couleur, emoji, photo)
const KIND_PRESENCE = 24269;  // présence / "écrit…" (éphémère)
const MEDIA_PARTS = 40;       // morceaux maximum par fichier
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const HISTORY = 300;
const ONLINE_TTL = 60;
const PAGE = matchMedia('(hover: none)').matches ? 80 : 250;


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
  play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z" fill="currentColor" stroke="none"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M7 4h3.5v16H7zM13.5 4H17v16h-3.5z" fill="currentColor" stroke="none"/></svg>',
  mic: '<svg viewBox="0 0 24 24"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/></svg>',
  micOff: '<svg viewBox="0 0 24 24"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M3 3l18 18"/></svg>',
  phone: '<svg viewBox="0 0 24 24"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>',
  hang: '<svg viewBox="0 0 24 24"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" transform="rotate(135 12 12)"/></svg>',
  video: '<svg viewBox="0 0 24 24"><rect x="2" y="6" width="14" height="12" rx="2.5"/><path d="m16 10.5 6-3.5v10l-6-3.5"/></svg>',
  videoOff: '<svg viewBox="0 0 24 24"><rect x="2" y="6" width="14" height="12" rx="2.5"/><path d="m16 10.5 6-3.5v10l-6-3.5M2 2l20 20"/></svg>',
  flip: '<svg viewBox="0 0 24 24"><path d="M20 7h-3l-2-3H9L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2z"/><path d="M15.5 12.5a3.5 3.5 0 0 0-6.3-1.8M8.5 13.5a3.5 3.5 0 0 0 6.3 1.8"/><path d="M9 8.8v2h2M15 17.2v-2h-2"/></svg>',
  film: '<svg viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="18" rx="2.5"/><path d="M7 3v18M17 3v18M2 8h5M2 12h5M2 16h5M17 8h5M17 12h5M17 16h5"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5"/><text x="12" y="15.5" text-anchor="middle" font-size="7.5" font-weight="700" fill="currentColor" stroke="none">10</text></svg>',
  fwd: '<svg viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/><text x="12" y="15.5" text-anchor="middle" font-size="7.5" font-weight="700" fill="currentColor" stroke="none">10</text></svg>',
  folder: '<svg viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  pip: '<svg viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="16" rx="2.5"/><rect x="12" y="11" width="7" height="6" rx="1" fill="currentColor"/></svg>',
  full: '<svg viewBox="0 0 24 24"><path d="M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
  clock: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.2"/><path d="M8 4.6V8l2.2 1.4"/></svg>',
  check1: '<svg viewBox="0 0 16 11"><path d="m1.5 5.8 3.2 3.2L11 2.2"/></svg>',
  check2: '<svg viewBox="0 0 21 11"><path d="m1.5 5.8 3.2 3.2L11 2.2M8.6 8.2l.9.8 6.5-6.8"/></svg>',
  cc: '<svg viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M10.5 10.2a2.4 2.4 0 1 0 0 3.6M17.5 10.2a2.4 2.4 0 1 0 0 3.6"/></svg>',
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
// Message vocal : enregistrement envoyé tel quel, ou fichier de l'archive
const validAud = (s) => typeof s === 'string' && (/^data:audio\/(webm|ogg|mp4|mpeg)(;codecs=[\w.]+)?;base64,[A-Za-z0-9+/=]+$/.test(s) && s.length < 200000 || /^media\/[0-9a-f]{64}\.(webm|ogg|m4a|mp3)$/.test(s));
// Fichier en qualité d'origine, envoyé à part : { id, t: type, s: taille, n: morceaux }
const cleanMi = (o) => (o && typeof o === 'object' && /^[0-9a-f]{32}$/.test(o.id || '') && /^(image\/(jpeg|png|webp|gif|avif)|audio\/(webm|ogg|mp4|mpeg))$/.test(o.t || '')
  && o.s > 0 && Number.isInteger(o.n) && o.n > 0 && o.n <= MEDIA_PARTS ? { id: o.id, t: o.t, s: +o.s, n: o.n } : null);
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
// Le compte vient du pseudo + code perso : les mêmes sur un autre appareil = le même profil, pas de doublon
let sk = null, pk = '', login = '';
function useKey(hex, name) { sk = fromHex(hex); pk = getPublicKey(sk); login = name; }
{
  const a = parseJson(store.get('bavard.account') || '');
  if (a && /^[0-9a-f]{64}$/.test(a.k || '') && a.l) useKey(a.k, a.l);
}

let profile = { nick: '', color: COLORS[0], emoji: '', img: '', font: '', frame: '', status: '' };
Object.assign(profile, parseJson(store.get('bavard.profile') || '') || {});
if (!profile.nick) profile.nick = cleanNick(store.get('bavard.nick'));
if (!validColor(profile.color)) profile.color = COLORS[0];
profile.emoji = cleanEmoji(profile.emoji);
if (!validImg(profile.img)) profile.img = '';
profile.font = validFont(profile.font);
profile.frame = validFrame(profile.frame);
profile.status = cleanStatus(profile.status);

let chatOn = false;           // le chat n'apparaît (titre, icône) qu'une fois le bon mot de passe entré

// ---------- état ----------
let pool = new SimplePool();
const messages = new Map();   // id -> {id, pk, n, m, c, e, a, r, rq, at, status}
const reactions = new Map();  // `${msg}|${pk}|${x}` -> {msg, pk, x, on, at}
const edits = new Map();      // msgId -> {msg, pk, m, at}
const deletions = new Map();  // msgId -> Map(pk de qui a supprimé -> { at, on }) ; on = false : restauré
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
let party = null;             // soirée film en cours (voir « soirée film »)

const receipts = new Map();   // pk -> { dv: reçu jusqu'à, rd: lu jusqu'à, at }
let myDv = 0, myRd = 0;
const parties = new Map();    // id -> { id, host, title, at, end }
const PARTY_RE = /^[0-9a-f]{16}$/;
const lastJoin = new Map();
let msgSeq = 0;               // ordre d'arrivée (départage les messages de la même seconde)
// Comme WhatsApp : un message reçu en direct s'affiche en bas, dans l'ordre où CET appareil l'a reçu,
// même si son heure d'envoi est plus ancienne. L'ordre est retenu sur l'appareil.
let maxOrd = 0;
const ordMap = new Map();     // rempli par openRoom
let ordSaveT = 0;
function saveOrd() {
  clearTimeout(ordSaveT);
  ordSaveT = setTimeout(() => {
    const e = [...ordMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 800);
    try { localStorage.setItem(roomKey('bavard.ord'), JSON.stringify(Object.fromEntries(e))); } catch {}
  }, 500);
}

// Qui est cette personne ? (profil le plus récent, sinon infos du message)
// Conversations secondaires : ni photo de profil ni statut, pour personne (pas affichés, et pas envoyés non plus)
const discreet = () => ROOM !== MAIN_ROOM;
function who(p, snap) {
  const u = whoRaw(p, snap);
  if (discreet()) u.img = u.st = '';
  return u;
}
function whoRaw(p, snap) {
  if (p === pk) return { pk: p, n: profile.nick || 'moi', c: profile.color, e: profile.emoji, img: profile.img, f: profile.font, fr: profile.frame, st: profile.status };
  const pr = profiles.get(p);
  const c = validColor(pr?.c) ? pr.c : validColor(snap?.c) ? snap.c : `hsl(${hue(p)} 65% 62%)`;
  return { pk: p, n: pr?.n || snap?.n || 'anonyme', c, e: pr ? pr.e : snap?.e || '', img: pr?.img || '',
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

// Supprimé par son auteur
function isDeleted(m) {
  const s = m && deletions.get(m.id);
  if (!s) return false;
  for (const [p, x] of s) if (x.on && canon(p) === canon(m.pk)) { wipe(m); return true; }
  return false;
}
const preview = (m) => textOf(m) || (m.aud ? '🎤 Message vocal' : m.gif && !m.img ? 'GIF' : m.img ? '📷 Image' : '');
function textOf(m) {
  const ed = edits.get(m.id);
  return ed && canon(ed.pk) === canon(m.pk) ? ed.m : m.m;
}

// ---------- ajout de données ----------
const goneAt = new Map();      // pk -> date à laquelle ce compte a oublié la conversation
let membersT = 0;
const queueMembers = () => { if (!membersT) membersT = setTimeout(() => { membersT = 0; renderMembers(); }, 300); };
function upsertProfile(p, d, at, withImg) {
  const prev = profiles.get(p);
  const next = prev ? { ...prev } : { n: 'anonyme', c: '', e: '', img: '', a: false, at: -1, imgAt: -1 };
  if (at >= next.at) {
    Object.assign(next, { n: cleanNick(d.n) || next.n, c: validColor(d.c) ? d.c : next.c, e: cleanEmoji(d.e), a: !!d.a, f: validFont(d.f), fr: validFrame(d.fr), st: cleanStatus(d.st), ed: Math.max(0, +d.ed || 0), at, l: typeof d.l === 'string' ? d.l.slice(0, 24) : next.l || '' });
  }
  if (withImg && at >= next.imgAt) { next.img = validImg(d.img) ? d.img : ''; next.imgAt = at; }
  profiles.set(p, next);
  queueRender(); queueMembers();
}
// Efface pour de bon le contenu (mémoire + cache de l'appareil)
function wipe(m) {
  if (m.wiped) return;
  m.wiped = true;
  if (m.mi) { dropMedia(m); m.mi = null; }
  m.m = m.img = m.gif = m.aud = m.wf = ''; m.poll = null;
  edits.delete(m.id);
  for (const x of messages.values()) if (x.r === m.id) x.rq = '';
  cacheBuf.delete(m.id);
  for (const [k, e] of cacheBuf) if (e.kind === KIND_EDIT && tagValue(e, 'e') === m.id) cacheBuf.delete(k);
  try {
    // Le message et ses anciennes modifications
    const st = cacheDb?.transaction('ev', 'readwrite').objectStore('ev');
    if (st) st.openCursor().onsuccess = (ev) => {
      const cur = ev.target.result;
      if (!cur) return;
      if (cur.value.id === m.id || (cur.value.kind === KIND_EDIT && tagValue(cur.value, 'e') === m.id)) cur.delete();
      cur.continue();
    };
  } catch {}
}
function addMessage(o, status = '') {
  const img = validMedia(o.img) ? o.img : cleanMi(o.mi)?.t.startsWith('image/') ? BLANK : '';
  const gif = validGif(o.gif) ? o.gif : '';
  const poll = cleanPoll(o.poll);
  const mi = cleanMi(o.mi);
  const aud = validAud(o.aud) ? o.aud : mi?.t.startsWith('audio/') ? 'mi' : '';
  if (!isId(o.id) || typeof (o.m ?? '') !== 'string' || (!String(o.m ?? '').trim() && !img && !gif && !o.del && !poll && !aud)) return false;
  const known = messages.get(o.id);
  if (known) { if (known.status && !status) { known.status = ''; queueRender(); } return false; }
  messages.set(o.id, {
    id: o.id, pk: o.pk, n: cleanNick(o.n) || 'anonyme', m: String(o.m ?? '').slice(0, MAX_LEN), img, gif, poll, aud, mi, dur: aud ? Math.max(0, Math.min(86400, +o.dur || 0)) : 0, wf: typeof o.wf === 'string' && /^[0-9]{1,64}$/.test(o.wf) ? o.wf : '', c: validColor(o.c) ? o.c : '',
    e: cleanEmoji(o.e), a: !!o.a, f: validFont(o.f), fr: validFrame(o.fr), r: isId(o.r) ? o.r : '', rq: typeof o.rq === 'string' ? o.rq.slice(0, 140) : '',
    at: Math.min(o.at, now() + 60), status, seq: ++msgSeq,
  });
  const nm = messages.get(o.id);
  if (mi) wantMedia(nm);
  let ord = ordMap.get(o.id);
  if (typeof ord !== 'number') {
    ord = nm.at;
    // (les vieux messages chargés depuis l'archive gardent leur place selon l'heure)
    if (loaded && now() - nm.at < 900 && ord <= maxOrd) { ord = maxOrd + 0.001; ordMap.set(o.id, ord); saveOrd(); }
  }
  nm.ord = ord;
  maxOrd = Math.max(maxOrd, ord);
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
const PERMANENT_SINCE = 1798329600;
function addDelete(msg, p, at = 0, on = true) {
  if (!isId(msg) || typeof p !== 'string') return;
  if (!on && at > PERMANENT_SINCE) return;   // plus aucune restauration possible
  if (!deletions.has(msg)) deletions.set(msg, new Map());
  const cur = deletions.get(msg).get(p);
  if (cur && cur.at > at) return;
  deletions.get(msg).set(p, { at, on });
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
  if (renderQueued || document.hidden) return;
  renderQueued = true;
  requestAnimationFrame(() => { renderQueued = false; render(); });
}
const nearBottom = () => list.scrollHeight - list.scrollTop - list.clientHeight < 140;
// Met la liste à jour morceau par morceau : rien n'est recréé si son contenu n'a pas changé
const tplEl = document.createElement('template');
function patchList(parts) {
  const old = new Map();
  for (const el of list.children) if (el.dataset.k) old.set(el.dataset.k, el);
  const nodes = parts.map(([k, h]) => {
    const ex = old.get(k);
    if (ex && ex._h === h) return ex;
    tplEl.innerHTML = h;
    const el = tplEl.content.firstElementChild;
    el.dataset.k = k;
    el._h = h;
    return el;
  });
  for (let i = 0; i < nodes.length; i++) { const cur = list.children[i]; if (cur !== nodes[i]) list.insertBefore(nodes[i], cur || null); }
  while (list.children.length > nodes.length) list.lastElementChild.remove();
}
let pinned = true;             // collé au dernier message tant qu'on ne remonte pas soi-même
const sortedMessages = () => [...messages.values()].sort((a, b) => a.ord - b.ord || a.seq - b.seq);

function ytWatchHtml(text) {
  const id = firstYt(text);
  return id ? `<button type="button" class="yt-watch" data-ytw="${id}"><img src="https://i.ytimg.com/vi/${id}/default.jpg" alt="" loading="lazy">${ICON.play}<span>Regarder ensemble</span></button>` : '';
}
function msgHtml(m, first, reacts) {
  const u = who(m.pk, m);
  const deleted = isDeleted(m);
  const gone = deleted;                      // personne ne revoit le contenu, admins compris
  const tk = !deleted && isMe(m.pk) ? ticksHtml(m) : '';
  const text = gone ? '' : textOf(m);
  const edited = text !== m.m || canon(edits.get(m.id)?.pk) === canon(m.pk);
  let ref = '';
  if (m.r) {
    const q = messages.get(m.r);
    const qu = q ? who(q.pk, q) : null;
    ref = `<button class="ref" data-jump="${m.r}"><span class="ref-curve"></span>${qu ? avatarHtml(qu, 'xs') : ''}
      <b style="color:${qu ? nameColor(qu.c) : 'inherit'}">${esc(qu ? '@' + qu.n : '↩')}</b><span${q && isDeleted(q) ? ' class="gone"' : ''}>${esc(truncate(q ? (isDeleted(q) ? 'Message supprimé' : preview(q)) : m.rq || 'message', 110))}</span></button>`;
  }
  let chips = '';
  const rs = reacts.get(m.id);
  if (rs && rs.size && !deleted) {
    chips = '<div class="reacts">' + [...rs.entries()].map(([x, pks]) => {
      const names = pks.map((p) => (p === pk ? 'toi' : who(p).n)).join(', ');
      return `<button class="chip${pks.includes(pk) ? ' mine' : ''}" data-react="${esc(x)}" title="${esc(names)}">${esc(x)}<b>${pks.length}</b></button>`;
    }).join('') + '</div>';
  }
  const mine = isMe(m.pk);
  const big = text && onlyEmoji(text) ? ' big-emoji' : '';
  const fk = !gone && !m.img && !m.gif && !m.poll && !m.aud ? fxKey(text) : null;
  const msrc = gone ? '' : m.img ? viewSrc(m) : m.gif;
  const font = u.f ? ` f-${u.f}` : '';
  const media = msrc ? `<img class="media${m.gif && !m.img ? ' gif' : ''}${m.mi && !mediaUrls.has(m.mi.id) ? ' soft' : ''} ${m.status}" src="${esc(msrc)}" alt="${m.gif ? 'GIF' : 'Image'}" loading="lazy" data-full>` : '';
    const body = gone ? `<div class="text deleted">${ICON.ban}Ce message a été supprimé</div>`
    : m.poll ? pollHtml(m)
    : text || edited ? `<div class="text${big}${font} ${m.status}"${fk ? ` data-fx="${esc(fk)}" title="Rejouer l’effet"` : ''}>${fk ? `<span class="fx-e">${esc(text.trim())}</span>` : linkify(text)}${edited ? '<span class="edited">(modifié)</span>' : ''}${tk}</div>` : '';
  const tkRow = tk && !(body && !m.poll && !gone && (text || edited)) ? `<div class="ticks-row">${tk}</div>` : '';
  return `<div class="msg ${first ? 'first' : 'cont'}${menuMsg?.id === m.id ? ' held' : ''}${gone ? ' gone' : ''}" data-id="${m.id}">${ref}
    <div class="row">
      <div class="gutter">${first ? avatarHtml(u) : `<time class="ht">${hm(m.at)}</time>`}</div>
      <div class="content">
        ${first ? `<div class="head"><b class="name" data-pk="${m.pk}" style="color:${nameColor(u.c)}">${esc(u.n)}</b><time title="${dayFmt.format(m.at * 1000)}">${hm(m.at)}</time></div>` : ''}
        ${body}${media}${!gone && text ? ytWatchHtml(text) : ''}${m.aud && !gone ? voiceHtml(m) : ''}${tkRow}${m.status === 'failed' ? `<div class="retry-row">Pas envoyé · <button type="button" data-act="retry">↻ Réessayer</button> · <button type="button" data-act="discard">Effacer</button></div>` : ''}
        ${chips}
      </div>
    </div>
    ${deleted ? '' : `<div class="actions">
      ${QUICK.map((x) => `<button class="quick" data-quick="${x}" title="Réagir ${x}">${x}</button>`).join('')}
      <button data-act="react" title="Ajouter une réaction">${ICON.react}</button>
      <button data-act="reply" title="Répondre">${ICON.reply}</button>
      ${mine ? `<button data-act="edit" title="Modifier">${ICON.edit}</button>` : ''}
      <button data-act="more" title="Plus">${ICON.more}</button>
    </div>`}
  </div>`;
}

function render(keepFromBottom = null) {
  const stick = keepFromBottom === null && (pinned || nearBottom());
  const items = [
    ...sortedMessages().map((m, i) => ({ t: 'm', at: m.at, k: m.ord, id: m.id, m, i })),
    ...systems.map((s) => ({ t: 's', at: s.at, id: s.id, s, i: -1 })),
  ].sort((a, b) => (a.k ?? a.at) - (b.k ?? b.at) || a.i - b.i);
  if (!items.length) {
    list.innerHTML = `<div class="empty"><div class="empty-emoji">👋</div><p>${loaded ? 'Aucun message pour l\'instant. Lance la discussion !' : 'Chargement des messages…'}</p></div>`;
    return;
  }
  const hidden = Math.max(0, items.length - showLimit);
  const reacts = reactionsByMsg();
  // Chaque morceau a une clé : un message déjà affiché et inchangé garde son élément (et ses images déjà décodées)
  const parts = [];
  const add = (k, h) => { if (h) parts.push([k, h]); };
  if (hidden) add('older', `<button class="older" data-act="older">Afficher ${Math.min(hidden, PAGE)} messages plus anciens</button>`);
  let lastDay = '';
  let prev = null;
  let newLineDone = false;
  for (const it of items.slice(hidden)) {
    const d = new Date(it.at * 1000).toDateString();
    if (d !== lastDay) {
      lastDay = d;
      prev = null;
      add('day:' + d, `<div class="day">${d === new Date().toDateString() ? "Aujourd'hui" : dayFmt.format(it.at * 1000)}</div>`);
    }
    if (it.t === 's' && it.s.kind === 'gift') {
      const a = who(it.s.pk, { n: it.s.n }), b = who(it.s.to, { n: it.s.toN });
      const mine = it.s.pk === pk || it.s.to === pk;
      const unopened = it.s.to === pk && !openedGifts.has(it.s.id.slice(3));
      add('s:' + it.s.id, `<div class="sys gift"><span>${esc(it.s.gift?.emoji || '🎁')} <b style="color:${nameColor(a.c)}">${esc(a.n)}</b> a envoyé un cadeau à <b style="color:${nameColor(b.c)}">${esc(b.n)}</b>${mine ? `<button type="button" class="sys-btn" data-gift="${it.s.id.slice(3)}">${unopened ? 'Ouvrir' : 'Voir'}</button>` : ''}</span><time>${hm(it.at)}</time></div>`);
      prev = null;
      continue;
    }
    if (it.t === 's' && it.s.kind === 'call') {
      add('s:' + it.s.id, callLogHtml(it));
      prev = null;
      continue;
    }
    if (it.t === 's' && it.s.kind === 'party') {
      add('s:' + it.s.id, partyLogHtml(it));
      prev = null;
      continue;
    }
    if (it.t === 's' && it.s.kind === 'kiss') {
      const a = who(it.s.pk, { n: it.s.n }), b = who(it.s.to, { n: it.s.toN });
      add('s:' + it.s.id, `<div class="sys kiss"><span>💋 <b style="color:${nameColor(a.c)}">${esc(a.n)}</b> a envoyé un bisou à <b style="color:${nameColor(b.c)}">${esc(b.n)}</b></span><time>${hm(it.at)}</time></div>`);
      prev = null;
      continue;
    }
    if (it.t === 's') {
      const u = who(it.s.pk);
      add('s:' + it.s.id, `<div class="sys"><span>${ICON.join}<b style="color:${nameColor(u.c)}">${esc(u.n)}</b> a rejoint le salon.</span><time>${hm(it.at)}</time></div>`);
      prev = null;
      continue;
    }
    const m = it.m;
    if (!newLineDone && readMark && m.at > readMark && !isMe(m.pk) && !isDeleted(m)) { newLineDone = true; add('newline', '<div class="new-line" id="newLine"><span>Nouveaux messages</span></div>'); prev = null; }
    const first = !prev || canon(prev.pk) !== canon(m.pk) || m.r || Math.abs(m.at - prev.at) > 420;
    add('m:' + m.id, msgHtml(m, first, reacts));
    prev = m;
  }
  const prevTop = list.scrollTop;
  patchList(parts);
  setTimeout(bumpReceipts, 0);
  if (keepFromBottom !== null) list.scrollTop = list.scrollHeight - keepFromBottom;
  else if (stick) { list.scrollTop = list.scrollHeight; newBelow = 0; updateJump(); }
  else { list.scrollTop = prevTop; }
}

// ---------- membres, en-tête ----------
let memberHtml = '';
function renderMembers() {
  const t = now();
  for (const [k, u] of online) if (t - u.last > ONLINE_TTL) online.delete(k);
  if (profile.nick) online.set(pk, { ...(online.get(pk) || {}), last: t });
  const groups = new Map();
  for (const p of new Set([...profiles.keys(), ...online.keys(), ...(profile.nick ? [pk] : [])].filter(isAccount))) { const c = canon(p); groups.set(c, !!groups.get(c) || online.has(p)); }
  const rows = [...groups].map(([p, on]) => ({ p, u: who(p), on }))
    .filter((r) => r.u.n && r.u.n !== 'anonyme' || r.on)
    .sort((a, b) => (b.on - a.on) || (isMe(a.p) ? -1 : isMe(b.p) ? 1 : a.u.n.localeCompare(b.u.n)));
  const nOn = rows.filter((r) => r.on).length;
  $('onlineCount').textContent = nOn;
  $('memberCount').textContent = rows.length;
  const li = (r) => `<li class="${r.on ? '' : 'off'}" data-pk="${r.p}">${avatarHtml(r.u, 'sm')}<span class="m-name" style="color:${nameColor(r.u.c)}">${esc(r.u.n)} ${isMe(r.p) ? ' <span class="you">(toi)</span>' : ''}${r.u.st ? `<small class="m-status">${esc(r.u.st)}</small>` : ''}</span><i class="st"></i></li>`;
  const on = rows.filter((r) => r.on), off = rows.filter((r) => !r.on);
  const mh = `<li class="sep">En ligne — ${on.length}</li>${on.map(li).join('')}`
    + (off.length ? `<li class="sep">Hors ligne — ${off.length}</li>${off.slice(0, 50).map(li).join('')}` : '');
  if (mh !== memberHtml) { memberHtml = mh; $('memberList').innerHTML = mh; }
  const typers = [...new Set([...online.entries()].filter(([k, u]) => !isMe(k) && u.typingUntil > Date.now()).map(([k]) => who(k).n))];
  const tTxt = typers.length === 0 ? '' : typers.length === 1 ? `${typers[0]} est en train d'écrire`
    : typers.length < 4 ? `${typers.join(', ')} écrivent` : 'Plusieurs personnes écrivent';
  if ($('typing').dataset.t !== tTxt) {
    $('typing').dataset.t = tTxt;
    $('typing').innerHTML = tTxt ? `<span class="dots"><i></i><i></i><i></i></span>${esc(tTxt)}` : '';
  }
  updatePartyBanner();
  bumpReceipts();
}
function updateStatus() {
  let up = 0;
  try { for (const ok of pool.listConnectionStatus().values()) if (ok) up++; } catch {}
  $('statusDot').className = 'dot ' + (up > 0 ? 'ok' : loaded ? 'bad' : '');
  $('statusText').textContent = up > 0 ? `Connecté · ${up}/${RELAYS.length} relais` : loaded ? 'Hors ligne' : 'Connexion…';
}
const updateTitle = () => { if (!chatOn) return; document.title = (unread ? `(${unread}) ` : '') + 'Bavard — chat'; updateFavicon(); };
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
  if (e.kind === KIND_SIGNAL) { onSignalEvent(e); return; }
  const d = parseJson(e.content);
  if (!d) return;
  switch (e.kind) {
    case KIND_MSG: {
      const isNew = addMessage({ id: e.id, pk: e.pubkey, at: e.created_at, ...d });
      const u = online.get(e.pubkey);
      if (u) u.typingUntil = 0;
      if (isNew && loaded && !isMe(e.pubkey) && document.hidden) { unread++; updateTitle(); }
      if (isNew && loaded && !isMe(e.pubkey) && now() - e.created_at < 60) { playSound(); if (!nearBottom()) { newBelow++; updateJump(); } }
      if (isNew && loaded && e.pubkey !== pk && !document.hidden && now() - e.created_at < 30 && !d.img && !d.gif) { const k = fxKey(d.m); if (k) fxFor(e.id, k); }
      break;
    }
    case KIND_REACT: addReaction({ msg: tagValue(e, 'e'), pk: e.pubkey, x: d.x, on: d.on, at: e.created_at }); break;
    case KIND_EDIT: addEdit({ msg: tagValue(e, 'e'), pk: e.pubkey, m: d.m, at: e.created_at }); break;
    case KIND_DELETE: addDelete(tagValue(e, 'e'), e.pubkey, e.created_at, !d.r); break;
    case KIND_VOTE: addVote({ poll: tagValue(e, 'e'), pk: e.pubkey, o: d.o, at: e.created_at }); break;
    case KIND_ACTION: onAction(e, d); break;
    case KIND_PROFILE:
      if (d.left) {
        // Mon compte est encore ouvert ici alors qu'un autre de mes appareils a oublié la conversation : je reste membre
        if (e.pubkey === pk) { if (e.created_at >= profSentAt) setTimeout(() => { if (convs[ROOM]) sendProfile(); }, 2500); break; }
        if (e.created_at > (goneAt.get(e.pubkey) || 0)) goneAt.set(e.pubkey, e.created_at);
        if (!(online.get(e.pubkey)?.last > e.created_at)) online.delete(e.pubkey);
        queueMembers();
        break;
      }
      if (e.pubkey !== pk) upsertProfile(e.pubkey, d, e.created_at, true); else applyOwn(d); break;
    case KIND_RECEIPT: onReceipt(e, d); break;
    case KIND_PRESENCE: {
      if (now() - e.created_at > ONLINE_TTL) return;
      if (d.off) { if (!(online.get(e.pubkey)?.last > e.created_at)) online.delete(e.pubkey); renderMembers(); return; }
      const wasOnline = online.has(e.pubkey);
      online.set(e.pubkey, { last: Math.max(online.get(e.pubkey)?.last || 0, e.created_at), typingUntil: d.typing ? Date.now() + 5000 : 0, pt: typeof d.pt === 'string' && PARTY_RE.test(d.pt) ? d.pt : '' });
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
  const o = { n: profile.nick, c: profile.color, e: profile.emoji };
  if (profile.font) o.f = profile.font;
  if (profile.frame) o.fr = profile.frame;
  if (profile.status && !discreet()) o.st = profile.status;
  o.l = login;
  // np : profil sans photo ni statut, il ne doit jamais écraser le vrai sur mes autres appareils
  if (discreet()) { o.np = 1; o.ned = profile.ed || 0; }
  else if (profile.ed) o.ed = profile.ed;
  return o;
};

function sendPresence(typing = false) {
  if (profile.nick && convs[ROOM]) publish(sign(KIND_PRESENCE, { ...me(), typing, ...(party?.role === 'host' ? { pt: party.id } : {}) })).catch(() => {});
}
let profSentAt = 0;
function sendProfile() {
  profSentAt = now();
  if (profile.nick) publish(sign(KIND_PROFILE, { ...me(), img: discreet() ? '' : profile.img }, [['d', ROOM]])).catch(() => toast('Profil non envoyé (photo trop lourde ?)'));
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
  if (extra.mi) payload.mi = extra.mi;
  if (gif) payload.gif = gif;
  if (extra.poll) payload.poll = extra.poll;
  const tags = [];
  if (extra.aud || extra.dur) { if (extra.aud) payload.aud = extra.aud; payload.dur = extra.dur; payload.wf = extra.wf; }
  if (reply) { payload.r = reply.id; payload.rq = truncate(preview(reply), 140); tags.push(['e', reply.id]); }
  const evt = sign(KIND_MSG, payload, tags, now() + (extra.offset || 0));
  outbox.set(evt.id, evt);
  readMark = 0; noteSeen();
  addMessage({ id: evt.id, pk, ...payload, at: evt.created_at }, 'pending');
  if (!img && !gif && !extra.poll && !extra.aud && !extra.mi) { const k = fxKey(text); if (k) fxFor(evt.id, k); }
  render(0);
  const m = messages.get(evt.id);
  await deliver(evt, !!(img || extra.aud));
}
// Envoie (ou renvoie) un message déjà signé
async function deliver(evt, isImg) {
  const m = messages.get(evt.id);
  if (!m) return;
  m.status = 'pending'; queueRender();
  // Le fichier part d'abord : quand le message arrive, il est déjà disponible
  if (m.mi) {
    try { await uploadMedia(m.mi.id); }
    catch (err) { m.status = 'failed'; toast(err?.message === '507' ? 'Trop de fichiers envoyés aujourd’hui : réessaie plus tard' : 'Fichier pas envoyé : vérifie ta connexion puis réessaie'); queueRender(); return; }
    if (!messages.has(evt.id) || m.wiped) return;
  }
  // Délai max : sans réponse des relais, le message passe en « Pas envoyé » (bouton Réessayer)
  const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('délai dépassé')), 8000));
  try { await Promise.race([publish(evt), timeout]); m.status = ''; outbox.delete(evt.id); notifyOthers(evt); }
  catch { m.status = 'failed'; if (isImg) toast('Fichier refusé par les relais (trop lourd ?)'); }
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
const myDeletion = (m) => !!deletions.get(m.id)?.get(pk)?.on;
function sendDelete(m) {
  const at = Math.max(now(), (deletions.get(m.id)?.get(pk)?.at || 0) + 1);
  const evt = sign(KIND_DELETE, {}, [['e', m.id]], at);
  addDelete(m.id, pk, at, true);
  if (mode?.msg?.id === m.id) setMode(null);
  publish(evt).catch(() => toast('Suppression non envoyée'));
  isDeleted(m);   // efface tout de suite
  // Demande aux relais d'effacer l'original (seul l'auteur peut le demander)
  if (m.pk === pk) publish(finalizeEvent({ kind: 5, created_at: now(), tags: [['e', m.id]], content: '' }, sk)).catch(() => {});
}
function toggleReaction(msgId, x) {
  const cur = reactions.get(`${msgId}|${pk}|${x}`);
  const on = !(cur && cur.on);
  const evt = sign(KIND_REACT, { x, on }, [['e', msgId]]);
  addReaction({ msg: msgId, pk, x, on, at: evt.created_at + 0.5 });
  publish(evt).catch(() => {});
}

let sigSub = null, sigAt = 0;
const sigSeen = new Set();
function listenSignals() {
  if (!sigReady || Date.now() - sigAt < 3000) return;
  sigAt = Date.now();
  const old = sigSub;
  sigSub = pool.subscribeMany(RELAYS, [{ kinds: [KIND_SIGNAL], '#p': [pk], since: now() - 30 }], {
    onevent: (e) => { if (sigSeen.has(e.id) || !sameRoom(e)) return; sigSeen.add(e.id); onEvent(e); },
  });
  setTimeout(() => old?.close(), 2000);
}
let sigReady = false;
// Les appels ne sonnent que dans la conversation d'où ils viennent
const sameRoom = (e) => e.tags.some((t) => t[0] === 't' && t[1] === ROOM);
let mainSub = null, lastRx = Date.now(), lastMsgAt = 0, hiddenAt = 0;
const known = new Set();
function subscribeAll(since) {
  watchOthers();
  mainSub = pool.subscribeMany(RELAYS, [
    { kinds: [KIND_MSG], '#t': [ROOM], limit: since ? 1000 : HISTORY, ...(since ? { since } : {}) },
    { kinds: [KIND_REACT, KIND_EDIT, KIND_ACTION, KIND_DELETE, KIND_VOTE], '#t': [ROOM], limit: since ? 1000 : 1500, ...(since ? { since } : {}) },
    { kinds: [KIND_PROFILE], '#t': [ROOM] },
    { kinds: [KIND_PRESENCE], '#t': [ROOM], since: now() - ONLINE_TTL },
    { kinds: [KIND_RECEIPT], '#t': [ROOM] },
  ], {
    // Les évènements déjà en mémoire ne sont ni relus ni revérifiés
    alreadyHaveEvent: (id) => { const h = known.has(id); if (h) lastRx = Date.now(); return h; },
    onevent: (e) => {
      lastRx = Date.now();
      known.add(e.id);
      if (e.kind === KIND_MSG && e.created_at > lastMsgAt) lastMsgAt = e.created_at;
      cachePut(e); onEvent(e);
    },
    oneose() { loaded = true; queueRender(); updateStatus(); setTimeout(scrollToNewLine, 400); },
  });
}
// Le téléphone coupe les connexions en veille sans le dire : on en refait des neuves
let resyncAt = 0;
function resync() {
  if (!chatOn || !sigReady || Date.now() - resyncAt < 5000) return;
  resyncAt = lastRx = Date.now();
  const old = pool, oldMain = mainSub, oldSig = sigSub;
  pool = new SimplePool();
  sigAt = 0;
  subscribeAll(lastMsgAt ? lastMsgAt - 600 : 0);
  sigSub = null;
  listenSignals();
  try { oldMain?.close(); oldSig?.close(); old.close(RELAYS); } catch {}
  sendPresence();
  queueRender(); renderMembers();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  queueRender();
  if (Date.now() - hiddenAt > 4000) resync();
});
window.addEventListener('online', resync);
window.addEventListener('pageshow', (e) => { if (e.persisted) resync(); });
// Page restée ouverte : si plus rien n'arrive (pas même notre propre présence), on reconnecte
setInterval(() => { if (!document.hidden && Date.now() - lastRx > 50000) resync(); }, 10000);
function connect(cacheTop = 0, ids = new Set()) {
  sigReady = true;
  for (const id of ids) known.add(id);
  lastMsgAt = cacheTop;
  listenSignals();
  subscribeAll(cacheTop ? cacheTop - 600 : 0);
  setTimeout(() => { loaded = true; queueRender(); }, 6000);
  setTimeout(() => { joinsReady = true; }, 8000);
  setInterval(() => sendPresence(), 20000);
  setInterval(() => { if (!document.hidden) { renderMembers(); updateStatus(); } }, 3000);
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
      inp.dispatchEvent(new Event('input', { bubbles: true }));   // taille du champ, bouton envoyer, brouillon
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
  if (!m) { if ($('input').dataset.editing) { $('input').value = ''; delete $('input').dataset.editing; autosize(); } updateComposerState(); return; }
  if (m.type === 'reply') {
    const u = who(m.msg.pk, m.msg);
    $('replyBarText').innerHTML = `Répondre à <b style="color:${nameColor(u.c)}">@${esc(u.n)}</b> — ${esc(truncate(preview(m.msg), 90))}`;
  } else {
    $('replyBarText').innerHTML = '✏️ <b>Modification du message</b> — Échap pour annuler';
    $('input').value = textOf(m.msg);
    $('input').dataset.editing = '1';
    autosize();
  }
  $('input').focus();
  updateComposerState();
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
  if (act === 'vplay') { toggleVoice(id); return; }
  if (act === 'vspeed') { cycleSpeed(); return; }
  if (act === 'vseek') { seekVoice(id, e); return; }
  const cb = e.target.closest('[data-call]');
  if (cb) { startCall(cb.dataset.call, !!cb.dataset.video); return; }
  const yw = e.target.closest('[data-ytw]');
  if (yw) { watchYt(yw.dataset.ytw); return; }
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
  const mine = isMe(m.pk);
  const text = textOf(m);
  $('mmReacts').innerHTML = MENU_REACTS.map((r) => `<button type="button" class="${reactions.get(`${m.id}|${pk}|${r}`)?.on ? 'on' : ''}" data-mx="${r}">${r}</button>`).join('')
    + `<button type="button" class="mm-more" data-mx="+" aria-label="Plus de réactions">${ICON.react}</button>`;
  const items = [['reply', ICON.reply, 'Répondre']];
  if (text) items.push(['copy', ICON.copy, 'Copier le texte']);
  if (mine) items.push(['edit', ICON.edit, 'Modifier']);
  if (mine) items.push(['delete', ICON.trash, 'Supprimer']);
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
  pinned = nearBottom();
  if (!pop.hidden && pickerTarget?.type === 'react') closePicker();
  if (nearBottom()) { newBelow = 0; noteSeen(); }
  updateJump();
});
// Une photo qui finit de charger agrandit la liste : on reste en bas si on y était
list.addEventListener('load', (e) => { if (pinned && e.target.tagName === 'IMG') list.scrollTop = list.scrollHeight; }, true);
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
let readMark = 0;             // rempli par openRoom
const latestAt = () => { let t = 0; for (const m of messages.values()) if (m.at > t) t = m.at; return t; };
function noteSeen() {
  if (document.hidden || !nearBottom()) return;
  const t = latestAt();
  if (t) store.set(roomKey('bavard.lastSeen'), String(t));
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
$('input').addEventListener('input', (e) => {
  liveEmoticon(e);
  autosize();
  updateComposerState();
  if (mode?.type !== 'edit' && Date.now() - lastTyping > 3000 && $('input').value.trim()) { lastTyping = Date.now(); sendPresence(true); }
  // Brouillon gardé sur l'appareil
  clearTimeout(draftTimer);
  draftTimer = setTimeout(() => { if (mode?.type !== 'edit') store.set(roomKey('bavard.draft'), $('input').value); }, 300);
});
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
  const text = convertEmoticons($('input').value).trim();
  if (!text && !(attachments.length && mode?.type !== 'edit')) return;
  if (!profile.nick) { openProfile(); return; }
  $('input').value = '';
  autosize();
  store.set(roomKey('bavard.draft'), '');
  setTimeout(updateComposerState);
  lastTyping = 0;
  $('suggest').hidden = true;
  if (mode?.type !== 'edit' && !attachments.length && text.startsWith('/') && runCommand(text)) { setMode(null); return; }
  if (mode?.type === 'edit') { if (text) sendEdit(mode.msg, text); }
  else if (attachments.length) {
    // Plusieurs images : une par message (le texte va avec la première), dans l'ordre
    const imgs = attachments.slice();
    const reply = mode?.type === 'reply' ? mode.msg : null;
    clearAttachments();
    imgs.forEach((a, i) => sendMessage(i === 0 ? text : '', i === 0 ? reply : null, a.preview, '', { offset: i, mi: a.mi }));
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
  updateComposerState();
  $('attachList').innerHTML = attachments.map((u, i) => `<span class="att"><img src="${u.preview}" alt=""><button type="button" data-rm="${i}" aria-label="Retirer">✕</button></span>`).join('');
  const kb = Math.round(attachments.reduce((t, a) => t + (a.mi?.s || a.preview.length * .75), 0) / 1024);
  $('attachInfo').textContent = `${attachments.length === 1 ? '1 image' : `${attachments.length} images`} · ${kb > 1023 ? (kb / 1024).toFixed(1).replace('.', ',') + ' Mo' : kb + ' Ko'}`;
}
function clearAttachments() { attachments = []; renderAttachments(); }
$('attachList').addEventListener('click', (e) => { const b = e.target.closest('[data-rm]'); if (b) { const [a] = attachments.splice(+b.dataset.rm, 1); if (a?.mi) mediaDel(a.mi.id); renderAttachments(); } });
// Image réduite : cadeaux, et aperçu affiché pendant que l'original arrive
async function compressImage(file, sizes = [1280, 1024, 800, 640, 480, 360], maxLen = 90000) {
  const bmp = await createImageBitmap(file);
  const cv = document.createElement('canvas');
  for (const max of sizes) {
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
    cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
    for (const q of [0.8, 0.65, 0.5, 0.35]) {
      let url = cv.toDataURL('image/webp', q);
      if (!url.startsWith('data:image/webp')) url = cv.toDataURL('image/jpeg', q);
      if (url.length < maxLen) return url;
    }
  }
  throw new Error('trop lourde');
}
// --- fichiers en qualité d'origine : gardés sur l'appareil, transmis par morceaux via le relais ---
const MEDIA_CHUNK = 3 * 1024 * 1024;
const MEDIA_VIEW = 1600;      // dans le chat : version à la taille de l'écran (fluide) ; en grand : l'original
const mediaUrls = new Map();  // id -> { full, view } (adresses locales)
const mediaQueue = [];
const mediaAsked = new Set();
let mediaBusy = 0, mediaDbP = null;
const viewSrc = (m) => (m.mi && mediaUrls.get(m.mi.id)?.view) || m.img;
const fullSrc = (m) => (m.mi && mediaUrls.get(m.mi.id)?.full) || m.img;
function mediaDb() {
  mediaDbP = mediaDbP || new Promise((res) => {
    try {
      const r = indexedDB.open('bavard-media', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('f', { keyPath: 'id' });
      r.onsuccess = () => res(r.result);
      r.onerror = r.onblocked = () => res(null);
    } catch { res(null); }
  });
  return mediaDbP;
}
const mediaMem = new Map();   // secours si l'appareil refuse de stocker
async function mediaGet(id) {
  const db = await mediaDb();
  const rec = db && await new Promise((res) => { try { const q = db.transaction('f').objectStore('f').get(id); q.onsuccess = () => res(q.result); q.onerror = () => res(null); } catch { res(null); } });
  return rec || mediaMem.get(id) || null;
}
async function mediaPut(rec) {
  const db = await mediaDb();
  const ok = db && await new Promise((res) => { try { const t = db.transaction('f', 'readwrite'); t.objectStore('f').put(rec); t.oncomplete = () => res(true); t.onerror = t.onabort = () => res(false); } catch { res(false); } });
  if (ok) mediaMem.delete(rec.id); else mediaMem.set(rec.id, rec);
}
async function mediaDel(id) {
  const u = mediaUrls.get(id);
  if (u) { URL.revokeObjectURL(u.full); if (u.view !== u.full) URL.revokeObjectURL(u.view); mediaUrls.delete(id); }
  mediaMem.delete(id);
  try { (await mediaDb())?.transaction('f', 'readwrite').objectStore('f').delete(id); } catch {}
}
// Message supprimé : le fichier disparaît d'ici, et du relais si c'est moi qui l'ai envoyé
async function dropMedia(m) {
  const { id, n } = m.mi;
  if (vp.id === m.id) { vp.audio.pause(); vp.id = null; }
  const rec = await mediaGet(id);
  await mediaDel(id);
  if (rec?.k) mediaFetch('/media-del', { id, n, k: rec.k }, { method: 'POST' }).catch(() => {});
}
async function mediaFetch(path, params, opts = {}) {
  await probeRelay();
  let err = new Error('réseau');
  for (const base of new Set([PUSH_API, ...PUSH_APIS].filter(Boolean))) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 90000);
    try {
      const r = await fetch(`${base}${path}?${new URLSearchParams(params)}`, { ...opts, signal: ctl.signal });
      if (r.ok) return opts.method ? r : await r.arrayBuffer();
      if (err.message !== '507') err = new Error(String(r.status));
    } catch (e) { if (err.message !== '507') err = e; } finally { clearTimeout(t); }
  }
  throw err;
}
function mediaShow(rec) {
  if (mediaUrls.has(rec.id)) return;
  const full = URL.createObjectURL(rec.blob);
  mediaUrls.set(rec.id, { full, view: rec.view ? URL.createObjectURL(rec.view) : full });
}
// Version à la taille de l'écran (les GIF restent animés, les petites images restent telles quelles)
async function makeView(blob) {
  if (blob.type === 'image/gif' || !blob.type.startsWith('image/')) return null;
  const bmp = await createImageBitmap(blob);
  const k = MEDIA_VIEW / Math.max(bmp.width, bmp.height);
  if (k >= 1) { bmp.close(); return null; }
  const cv = document.createElement('canvas');
  cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
  const g = cv.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(bmp, 0, 0, cv.width, cv.height);
  bmp.close();
  return new Promise((res) => cv.toBlob(res, 'image/webp', .9));
}
// Range un nouveau fichier sur l'appareil ; il partira avec le message
async function newMedia(blob, type) {
  if (blob.size > MEDIA_CHUNK * MEDIA_PARTS || blob.size > 100 * 1024 * 1024) throw new Error('max');
  const k = toHex(crypto.getRandomValues(new Uint8Array(16)));
  const id = (await sha256(k)).slice(0, 32);
  const file = new Blob([await blob.arrayBuffer()], { type });
  const rec = { id, k, blob: file, view: await makeView(file).catch(() => null), at: now(), up: 0 };
  await mediaPut(rec);
  mediaShow(rec);
  return { id, t: type, s: file.size, n: Math.ceil(file.size / MEDIA_CHUNK) };
}
async function uploadMedia(id) {
  const rec = await mediaGet(id);
  if (!rec) throw new Error('absent');
  const n = Math.ceil(rec.blob.size / MEDIA_CHUNK);
  for (let i = rec.up || 0; i < n; i++) {
    await mediaFetch('/media', { id, i, k: rec.k }, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: await rec.blob.slice(i * MEDIA_CHUNK, (i + 1) * MEDIA_CHUNK).arrayBuffer() });
    rec.up = i + 1;           // un nouvel essai reprend où il s'est arrêté
    await mediaPut(rec);
  }
}
// Récupère le fichier d'un message (déjà sur l'appareil, sinon par le relais), les plus récents d'abord
function wantMedia(m) {
  if (!m.mi || mediaAsked.has(m.mi.id)) return;
  mediaAsked.add(m.mi.id);
  mediaQueue.push(m);
  setTimeout(mediaPump);
}
async function mediaPump() {
  if (mediaBusy >= 2 || !mediaQueue.length) return;
  mediaBusy++;
  const m = mediaQueue.pop(), mi = m.mi;
  try {
    if (mi) {
      let rec = await mediaGet(mi.id);
      if (!rec) {
        const parts = [];
        for (let i = 0; i < mi.n; i++) parts.push(await mediaFetch('/media', { id: mi.id, i }));
        const blob = new Blob(parts, { type: mi.t });
        if (blob.size !== mi.s) throw new Error('taille');
        rec = { id: mi.id, blob, view: await makeView(blob).catch(() => null), at: now() };
        if (m.mi) await mediaPut(rec);
      }
      if (m.mi) { mediaShow(rec); queueRender(); }
    }
  } catch {
    // Pas encore arrivé sur le relais, ou réseau coupé : on réessaie un peu plus tard
    m.miTry = (m.miTry || 0) + 1;
    if (m.miTry < 7) setTimeout(() => { if (m.mi) { mediaQueue.push(m); mediaPump(); } }, [2, 5, 15, 40, 90, 300][m.miTry - 1] * 1000);
    else mediaAsked.delete(mi.id);
  }
  mediaBusy--;
  mediaPump();
}
window.addEventListener('online', () => { for (const m of messages.values()) if (m.mi && !mediaUrls.has(m.mi.id)) { m.miTry = 0; wantMedia(m); } });
// Photo d'origine, sans rien perdre en qualité : on enlève seulement les infos cachées (lieu GPS, modèle du téléphone…)
function cleanJpeg(buf) {
  const b = new Uint8Array(buf), v = new DataView(buf), out = [b.subarray(0, 2)];
  if (v.getUint16(0) !== 0xffd8) throw new Error('jpeg');
  let p = 2;
  while (p + 4 <= b.length) {
    if (b[p] !== 0xff) throw new Error('jpeg');
    const mk = b[p + 1];
    if (mk === 0xff) { p++; continue; }
    if (mk === 0xd9) break;
    const len = v.getUint16(p + 2), end = p + 2 + len;
    if (len < 2 || end > b.length) throw new Error('jpeg');
    if (mk === 0xe1) {
      const o = exifOrientation(v, p + 4, end);
      // Seul le sens de la photo est gardé
      if (o > 1) out.push(new Uint8Array([0xff, 0xe1, 0, 34, 69, 120, 105, 102, 0, 0, 77, 77, 0, 42, 0, 0, 0, 8, 0, 1, 1, 18, 0, 3, 0, 0, 0, 1, 0, o, 0, 0, 0, 0, 0, 0]));
    } else if (!(mk >= 0xe3 && mk <= 0xed) && mk !== 0xfe && !(mk === 0xe2 && b[p + 4] === 0x4d)) out.push(b.subarray(p, end));
    p = end;
    if (mk === 0xda) {        // données de l'image : jusqu'au prochain vrai marqueur
      const s = p;
      while (p + 1 < b.length && !(b[p] === 0xff && b[p + 1] !== 0 && b[p + 1] !== 0xff && !(b[p + 1] >= 0xd0 && b[p + 1] <= 0xd7))) p++;
      out.push(b.subarray(s, p));
    }
  }
  out.push(new Uint8Array([0xff, 0xd9]));
  return new Blob(out, { type: 'image/jpeg' });
}
function exifOrientation(v, p, end) {
  try {
    if (v.getUint32(p) !== 0x45786966) return 0;
    const t = p + 6, le = v.getUint16(t) === 0x4949, d = t + v.getUint32(t + 4, le), n = v.getUint16(d, le);
    for (let i = 0; i < n; i++) {
      const e = d + 2 + i * 12;
      if (e + 12 > end) return 0;
      if (v.getUint16(e, le) === 0x112) { const o = v.getUint16(e + 8, le); return o >= 1 && o <= 8 ? o : 0; }
    }
  } catch {}
  return 0;
}
async function prepareImage(file) {
  let blob = file, type = file.type;
  if (type === 'image/jpeg') { try { blob = cleanJpeg(await file.arrayBuffer()); await createImageBitmap(blob).then((x) => x.close()); } catch { blob = file; } }
  else if (!/^image\/(png|webp|gif|avif)$/.test(type)) {
    // Format rare : converti sans réduire la taille
    const bmp = await createImageBitmap(file), cv = document.createElement('canvas');
    cv.width = bmp.width; cv.height = bmp.height;
    cv.getContext('2d').drawImage(bmp, 0, 0);
    type = 'image/jpeg';
    blob = await new Promise((res) => cv.toBlob(res, type, .95));
  }
  const preview = await compressImage(blob, [480, 360, 240], 26000);
  return { preview, mi: await newMedia(blob, type) };
}
async function pickImages(files) {
  const imgs = [...(files || [])].filter((f) => f.type.startsWith('image/'));
  if (!imgs.length) return;
  const room = MAX_IMAGES - attachments.length;
  if (imgs.length > room) toast(`${MAX_IMAGES} images maximum à la fois`);
  for (const f of imgs.slice(0, Math.max(0, room))) {
    try { attachments.push(await prepareImage(f)); renderAttachments(); }
    catch (err) { toast(err?.message === 'max' ? 'Image trop lourde (100 Mo maximum)' : 'Image illisible'); }
  }
  $('input').focus();
}
$('imgInput').addEventListener('change', (e) => { pickImages(e.target.files); e.target.value = ''; });
$('attachCancel').addEventListener('click', () => { for (const a of attachments) if (a.mi) mediaDel(a.mi.id); clearAttachments(); });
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
  if (img) { e.stopPropagation(); const lm = messages.get(img.closest('.msg')?.dataset.id); $('lightboxImg').src = lm?.img ? fullSrc(lm) : img.src; $('lightbox').hidden = false; }
}, true);
$('lightbox').addEventListener('click', () => { $('lightbox').hidden = true; $('lightboxImg').classList.remove('pp'); });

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
    if (sub && Notification.permission === 'granted') postPush('/subscribe', { pk, sub: sub.toJSON(), rooms: Object.keys(convs) }).catch(() => {});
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
    try { await postPush('/subscribe', { pk, sub: sub.toJSON(), rooms: Object.keys(convs) }); } catch (err) { throw Object.assign(err, { step }); }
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
  // Une entrée par personne ; on appelle l'appareil en ligne s'il y en a un
  const by = new Map();
  const add = (p) => {
    if (isMe(p) || !isAccount(p)) return;
    const c = canon(p), cur = by.get(c), on = online.has(p);
    if (!cur) { const u = who(p); if (u.n && u.n !== 'anonyme') by.set(c, { pk: p, u, on }); }
    else if (on && (!cur.on || online.get(p).last > (online.get(cur.pk)?.last || 0))) { cur.pk = p; cur.on = true; }
  };
  [...online.keys()].forEach(add);
  [...profiles.keys()].forEach(add);
  sortedMessages().reverse().forEach((m) => add(m.pk));
  return [...by.values()].sort((a, b) => (b.on - a.on) || a.u.n.localeCompare(b.u.n));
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
  systems.push({ id: 'act' + o.id, at: o.at, pk: o.pk, kind: o.type, to: o.to, n: o.n, toN: o.toN, gift: o.gift, call: o.call, v: o.v, party: o.party, title: o.title });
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
  if (d.type === 'party' || d.type === 'partyend') { onPartyAction(e, d); return; }
  if (d.type === 'panic') { onPanic(e, d); return; }
  if (!/^[0-9a-f]{64}$/.test(d.to || '')) return;
  if ((d.type === 'call' || d.type === 'callend') && !/^[0-9a-f]{16}$/.test(d.call || '')) return;
  if (d.type === 'call') {
    addAction({ id: e.id, at: e.created_at, pk: e.pubkey, type: 'call', to: d.to, n: cleanNick(d.n), toN: cleanNick(d.toN), call: d.call, v: d.v ? 1 : 0 });
    if (d.to === pk && e.pubkey !== pk && now() - e.created_at < RING_SEC - 3) setTimeout(() => incomingCall(e.pubkey, d.call, e.created_at, !!d.v), loaded ? 0 : 1500);
    return;
  }
  if (d.type === 'callend') {
    callLogs.set(d.call, { st: String(d.st || ''), dur: Math.max(0, +d.dur || 0), pk: e.pubkey, v: d.v ? 1 : 0 });
    // L'appelant a raccroché avant qu'on décroche
    if (call?.id === d.call && call.role === 'callee' && call.peer === e.pubkey) endCall(call.startAt ? 'done' : 'missed');
    queueRender();
    return;
  }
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
  const { ed: prevEd = 0, ...cur } = profile;
  const changed = JSON.stringify(cur) !== JSON.stringify(next);
  next.ed = changed ? now() : prevEd;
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
      <h2 style="color:${nameColor(c)}">${esc(u.n)} </h2>
      ${u.st ? `<p class="uc-custom">${esc(u.st)}</p>` : ''}
      <p class="uc-status"><i class="st${on ? ' on' : ''}"></i>${on ? 'En ligne' : 'Hors ligne'}${me ? ' · c’est toi' : ''}</p>
      ${font || frame ? `<div class="uc-tags">${frame ? `<span>Contour : ${esc(frame.label)}</span>` : ''}${font ? `<span class="f-${font.id}">Police : ${esc(font.label)}</span>` : ''}</div>` : ''}
      ${me ? '<button type="button" class="primary" data-uc="edit">Modifier mon profil</button>' : `<div class="uc-calls"><button type="button" class="primary call-btn" data-uc="call" data-peer="${p}">${ICON.phone} Appel vocal</button><button type="button" class="primary call-btn" data-uc="vcall" data-peer="${p}">${ICON.video} Vidéo</button></div>`}
    </div>`;
  closeDrawers();
  closeMsgMenu();
  $('userModal').hidden = false;
}
$('userModal').addEventListener('click', (e) => {
  const act = e.target.closest('[data-uc]')?.dataset.uc;
  if (e.target === $('userModal') || act === 'close') { $('userModal').hidden = true; return; }
  if (act === 'edit') { $('userModal').hidden = true; openProfile(); return; }
  if (act === 'call' || act === 'vcall') { $('userModal').hidden = true; startCall(e.target.closest('[data-peer]').dataset.peer, act === 'vcall'); return; }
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

// ---------- émoticônes → emojis ( <3 :) :( ;) XD … ) ----------
const EMOTICONS = {
  '</3': '💔', ':)': '🙂', ':-)': '🙂', ':))': '😄', '(:': '🙂', ':(': '🙁', ':-(': '🙁', ":'(": '😢', ";(": '😢',
  ';)': '😉', ';-)': '😉', ':D': '😃', ':-D': '😃', ':P': '😛', ':p': '😛', ':-P': '😛', ':-p': '😛', ';P': '😜', ';p': '😜',
  ':O': '😮', ':o': '😮', ':-O': '😮', ':*': '😘', ':-*': '😘', '^^': '😊', '^_^': '😊', '-_-': '😑', ':|': '😐', ':/': '😕', ':-/': '😕',
  'o_O': '😳', 'O_o': '😳', 'O_O': '😳', 'T_T': '😭', '>:(': '😠', ":')": '🥲', '<3<3': '💕', '8)': '😎', ':$': '😳', '>.<': '😣',
};
function emoticon(tok) {
  if (/^<3+$/.test(tok)) return '❤️';
  if (/^[xX][dD]+$/.test(tok)) return '😆';
  return EMOTICONS[tok] || null;
}
// Remplace les émoticônes isolées (entourées d'espaces) dans tout un texte
const convertEmoticons = (t) => t.replace(/(^|\s)(\S+)(?=\s|$)/g, (all, sp, tok) => { const e = emoticon(tok); return e ? sp + e : all; });
// En direct : dès qu'on tape un espace ou un retour à la ligne après une émoticône
function liveEmoticon(e) {
  if (!e || !(e.inputType === 'insertText' && e.data === ' ') && e.inputType !== 'insertLineBreak') return;
  const t = $('input'), caret = t.selectionStart;
  const before = t.value.slice(0, caret - 1);
  const m = before.match(/(^|\s)(\S+)$/);
  if (!m) return;
  const em = emoticon(m[2]);
  if (!em) return;
  const start = caret - 1 - m[2].length;
  t.setRangeText(em, start, caret - 1, 'end');
  const pos = start + em.length + 1;
  t.setSelectionRange(pos, pos);
}
function updateComposerState() {
  const has = $('input').value.trim() || attachments.length || mode?.type === 'edit';
  $('composer').classList.toggle('empty', !has);
}

// ---------- messages vocaux ----------
const AUD_INLINE = 90000;     // petit vocal : directement dans le message ; plus long : fichier à part
const fmtDur = (s) => {
  s = Math.max(0, Math.round(s || 0));
  const two = (n) => String(n).padStart(2, '0'), h = Math.floor(s / 3600);
  return h ? `${two(h)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
};
const getMic = () => (callSession(), navigator.mediaDevices).getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
// Lecture
const vp = { audio: new Audio(), id: null, speed: 1 };
vp.audio.preload = 'auto';
function voiceHtml(m) {
  const wf = m.wf || '3454343565434354'.repeat(2);
  const bars = wf.split('').map((d) => `<i style="height:${18 + +d * 9}%"></i>`).join('');
  return `<div class="voice ${m.status}" data-voice="${m.id}">
    <button type="button" class="v-play" data-act="vplay" aria-label="Lire le vocal">${vp.id === m.id && !vp.audio.paused ? ICON.pause : ICON.play}</button>
    <div class="v-wave" data-act="vseek">${bars}</div>
    <span class="v-time">${fmtDur(m.dur)}</span>
    <button type="button" class="v-speed" data-act="vspeed">${vp.speed}×</button>
  </div>`;
}
function updateVoiceUI() {
  for (const el of list.querySelectorAll('.voice')) {
    const id = el.dataset.voice, m = messages.get(id);
    if (!m) continue;
    const cur = vp.id === id;
    const playing = cur && !vp.audio.paused;
    const btn = el.querySelector('.v-play');
    const want = playing ? 'pause' : 'play';
    if (btn.dataset.s !== want) { btn.dataset.s = want; btn.innerHTML = ICON[want]; }
    const p = cur && m.dur ? Math.min(1, vp.audio.currentTime / m.dur) : 0;
    const bars = el.querySelectorAll('.v-wave i');
    bars.forEach((b, i) => b.classList.toggle('on', (i + .5) / bars.length <= p));
    el.querySelector('.v-time').textContent = cur && (playing || vp.audio.currentTime > 0) ? fmtDur(vp.audio.currentTime) : fmtDur(m.dur);
    el.classList.toggle('playing', playing);
    el.querySelector('.v-speed').textContent = `${vp.speed}×`;
  }
}
let vpRaf = 0;
const vpLoop = () => { updateVoiceUI(); if (!vp.audio.paused) vpRaf = requestAnimationFrame(vpLoop); };
vp.audio.addEventListener('play', () => { cancelAnimationFrame(vpRaf); vpLoop(); });
vp.audio.addEventListener('pause', updateVoiceUI);
vp.audio.addEventListener('ended', () => { vp.audio.currentTime = 0; vp.id = null; updateVoiceUI(); });
function toggleVoice(id) {
  const m = messages.get(id);
  if (!m?.aud) return;
  if (vp.id === id) { if (vp.audio.paused) vp.audio.play().catch(() => {}); else vp.audio.pause(); return; }
  const src = m.mi ? mediaUrls.get(m.mi.id)?.full : m.aud;
  if (!src) { toast('Le vocal arrive… réessaie dans un instant'); m.miTry = 0; wantMedia(m); return; }
  vp.audio.pause();
  vp.id = id;
  vp.audio.src = src;
  vp.audio.playbackRate = vp.speed;
  vp.audio.play().catch(() => toast('Lecture du vocal impossible'));
  updateVoiceUI();
}
function seekVoice(id, e) {
  const m = messages.get(id), wave = e.target.closest('.v-wave');
  if (!m?.aud || !wave || !m.dur) return;
  const r = wave.getBoundingClientRect(), f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
  if (vp.id !== id) toggleVoice(id);
  try { vp.audio.currentTime = f * m.dur; } catch {}
  updateVoiceUI();
}
function cycleSpeed() {
  vp.speed = vp.speed === 1 ? 1.5 : vp.speed === 1.5 ? 2 : 1;
  vp.audio.playbackRate = vp.speed;
  updateVoiceUI();
}
// Enregistrement : maintenir le micro (glisser à gauche = annuler, vers le haut = bloquer), ou un simple clic = mode mains libres
const rec = { state: 'idle' };
async function recStart() {
  if (rec.state !== 'idle') return;
  if (!profile.nick) { openProfile(); return; }
  if (call) { toast('Impossible pendant un appel'); return; }
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { toast('Ce navigateur ne sait pas enregistrer de vocal'); return; }
  rec.state = 'starting'; rec.cancelled = false; rec.wantLocked = false;
  let stream;
  try { stream = await getMic(); } catch { rec.state = 'idle'; toast('Micro refusé : autorise le micro pour ce site'); return; }
  if (rec.cancelled) { stream.getTracks().forEach((t) => t.stop()); rec.state = 'idle'; return; }
  const mime = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported?.(t)) || '';
  let mr;
  try { mr = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: 32000 }); }
  catch { mr = new MediaRecorder(stream); }
  const chunks = [];
  Object.assign(rec, { stream, mr, chunks, levels: [], t0: performance.now() });
  mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  mr.start(250);
  unlockAudio();
  try { rec.src = actx.createMediaStreamSource(stream); rec.an = actx.createAnalyser(); rec.an.fftSize = 512; rec.src.connect(rec.an); rec.buf = new Uint8Array(rec.an.fftSize); } catch { rec.an = null; }
  rec.state = rec.wantLocked ? 'locked' : 'holding';
  rec.tick = setInterval(recTick, 100);
  showRec();
  vibrate(15);
}
function recTick() {
  const el = (performance.now() - rec.t0) / 1000;
  $('recTime').textContent = fmtDur(el);
  let lv = .15;
  if (rec.an) {
    rec.an.getByteTimeDomainData(rec.buf);
    let sum = 0;
    for (const v of rec.buf) sum += ((v - 128) / 128) ** 2;
    lv = Math.min(1, Math.sqrt(sum / rec.buf.length) * 4);
  }
  rec.levels.push(lv);
  const last = rec.levels.slice(-36);
  $('recWave').innerHTML = last.map((v) => `<i style="height:${12 + v * 88}%"></i>`).join('');
}
function showRec() {
  $('composer').classList.add('recording');
  $('composer').classList.toggle('rec-locked', rec.state === 'locked');
  $('recBar').hidden = false;
  $('recHint').textContent = rec.state === 'locked' ? '' : '‹ Glisse pour annuler · ↑ pour bloquer';
}
function hideRec() {
  $('composer').classList.remove('recording', 'rec-locked');
  $('recBar').hidden = true;
  $('recWave').innerHTML = '';
  $('recTime').textContent = '0:00';
  $('recHint').style.transform = '';
}
function waveString(levels) {
  const n = 32, out = [];
  if (!levels.length) return '';
  const max = Math.max(.05, ...levels);
  for (let i = 0; i < n; i++) {
    const a = Math.floor((i / n) * levels.length), b = Math.max(a + 1, Math.floor(((i + 1) / n) * levels.length));
    const v = Math.max(...levels.slice(a, b));
    out.push(Math.round((v / max) * 9));
  }
  return out.join('');
}
function recStop(send) {
  if (rec.state === 'starting') { rec.cancelled = true; return; }
  if (rec.state === 'idle') return;
  const { mr, stream, levels, t0, chunks } = rec;
  const dur = (performance.now() - t0) / 1000;
  clearInterval(rec.tick);
  try { rec.src?.disconnect(); } catch {}
  rec.state = 'idle';
  hideRec();
  const reply = mode?.type === 'reply' ? mode.msg : null;
  mr.onstop = async () => {
    stream.getTracks().forEach((t) => t.stop());
    if (!send) return;
    if (dur < 1) { toast('Vocal trop court'); return; }
    const blob = new Blob(chunks, { type: (mr.mimeType || 'audio/webm').split(';')[0] === 'audio/mp4' ? 'audio/mp4' : (mr.mimeType || 'audio/webm') });
    if (reply) setMode(null);
    const info = { dur: Math.round(dur), wf: waveString(levels) };
    const url = blob.size * 1.4 < AUD_INLINE ? await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(blob); }) : '';
    if (validAud(url)) { sendMessage('', reply, '', '', { ...info, aud: url }); return; }
    try { sendMessage('', reply, '', '', { ...info, mi: await newMedia(blob, blob.type.split(';')[0]) }); }
    catch { toast('Vocal trop lourd pour être envoyé'); }
  };
  try { if (mr.state !== 'inactive') mr.stop(); else mr.onstop(); } catch { stream.getTracks().forEach((t) => t.stop()); }
}
{
  const mic = $('micBtn');
  let px = 0, py = 0, pressAt = 0, holding = false;
  mic.addEventListener('contextmenu', (e) => e.preventDefault());
  mic.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    e.preventDefault();
    try { mic.setPointerCapture(e.pointerId); } catch {}
    px = e.clientX; py = e.clientY; pressAt = performance.now(); holding = true;
    recStart();
  });
  mic.addEventListener('pointermove', (e) => {
    if (!holding || rec.state !== 'holding') return;
    const dx = Math.min(0, e.clientX - px), dy = e.clientY - py;
    $('recHint').style.transform = `translateX(${dx * .6}px)`;
    if (dx < -90) { holding = false; recStop(false); vibrate(20); toast('Vocal annulé'); }
    else if (dy < -70) { holding = false; rec.state = 'locked'; showRec(); vibrate(10); }
  });
  const up = (cancelled) => {
    if (!holding) return;
    holding = false;
    const quick = performance.now() - pressAt < 350;
    if (rec.state === 'starting') { rec.wantLocked = true; return; }      // autorisation du micro en cours : mode mains libres
    if (rec.state === 'holding') {
      if (quick || cancelled) { rec.state = 'locked'; showRec(); }        // simple clic : on continue en mains libres
      else recStop(true);                                                 // on relâche : envoi
    }
  };
  mic.addEventListener('pointerup', () => up(false));
  mic.addEventListener('pointercancel', () => up(true));
  $('recCancel').addEventListener('click', () => { recStop(false); toast('Vocal annulé'); });
  $('recSend').addEventListener('click', () => recStop(true));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && rec.state !== 'idle') recStop(false); });
}
updateComposerState();

// ---------- appels vocaux et vidéo (WebRTC ; la signalisation passe chiffrée par les relais Nostr) ----------
const RING_SEC = 45;
let call = null;              // { id, peer, role:'caller'|'callee', video, state, pc, dc, stream, cam, facing, vt, startAt, timers, muted, min, rMuted, rCam }
const callLogs = new Map();   // id d'appel -> { st, dur, pk, v }
const convKeys = new Map();
const n44 = nip44.v2 || nip44;
function convKey(peer) {
  if (!convKeys.has(peer)) convKeys.set(peer, (n44.utils?.getConversationKey || nip44.getConversationKey)(sk, peer));
  return convKeys.get(peer);
}
function signal(peer, obj) {
  try {
    const content = n44.encrypt(JSON.stringify(obj), convKey(peer));
    return publish(finalizeEvent({ kind: KIND_SIGNAL, created_at: now(), tags: [['t', ROOM], ['p', peer]], content }, sk)).catch(() => {});
  } catch { return Promise.resolve(); }
}
function onSignalEvent(e) {
  if (tagValue(e, 'p') !== pk || now() - e.created_at > 60) return;
  let d = null;
  try { d = JSON.parse(n44.decrypt(e.content, convKey(e.pubkey))); } catch { return; }
  if (d && typeof d.p === 'string') { onPartySignal(e.pubkey, d).catch(() => {}); return; }
  onSignal(e.pubkey, d).catch(() => {});
}
let iceCache = null;
async function iceServers() {
  if (iceCache && Date.now() - iceCache.at < 3600e3) return iceCache.list;
  let list = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
  try {
    const r = await Promise.race([relayFetch('/ice').then((x) => x.json()), new Promise((_, rej) => setTimeout(rej, 4000))]);
    if (Array.isArray(r?.iceServers) && r.iceServers.length) list = r.iceServers;
  } catch {}
  iceCache = { at: Date.now(), list };
  return list;
}
// On attend les chemins réseau : fin de la collecte, ou 300 ms après le premier chemin public (2 s max).
// Un seul message suffit ensuite, et la connexion part bien plus vite.
const gathered = (pc) => new Promise((res) => {
  if (pc.iceGatheringState === 'complete') return res();
  let soon = 0;
  const done = () => { clearTimeout(t); clearTimeout(soon); res(); };
  const t = setTimeout(done, 2000);
  pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') done(); });
  pc.addEventListener('icecandidate', (e) => { if (!soon && / typ (srflx|relay) /.test(e.candidate?.candidate || '')) soon = setTimeout(done, 300); });
});

// --- caméra + indicateur « parle » ---
const getCam = (facing = 'user', small = false) => navigator.mediaDevices.getUserMedia({ video: {
  facingMode: { ideal: facing }, width: { ideal: small ? 640 : 1280 }, height: { ideal: small ? 480 : 720 }, frameRate: { ideal: small ? 24 : 30 } } });
let camCount = 0;
async function countCams() {
  try { camCount = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput').length; } catch {}
  return camCount;
}
const meters = new Set();
let meterTimer = 0;
// Écoute le niveau d'un micro (le sien ou celui d'en face) et prévient quand la personne parle
function meter(track, cb) {
  if (!track || !actx) return null;
  try {
    const src = actx.createMediaStreamSource(new MediaStream([track]));
    const an = actx.createAnalyser();
    an.fftSize = 512;
    src.connect(an);
    const m = { an, buf: new Uint8Array(512), cb, on: false, last: 0, stop() { try { src.disconnect(); } catch {} meters.delete(m); } };
    meters.add(m);
    if (!meterTimer) meterTimer = setInterval(tickMeters, 120);
    return m;
  } catch { return null; }
}
function tickMeters() {
  if (!meters.size) { clearInterval(meterTimer); meterTimer = 0; return; }
  const t = Date.now();
  for (const m of meters) {
    m.an.getByteTimeDomainData(m.buf);
    let s = 0;
    for (let i = 0; i < m.buf.length; i++) { const v = m.buf[i] - 128; s += v * v; }
    if (Math.sqrt(s / m.buf.length) > 4) m.last = t;
    const on = t - m.last < 350;
    if (on !== m.on) { m.on = on; try { m.cb(on); } catch {} }
  }
}

// --- appel à deux ---
function callCtl() {
  const c = call;
  try { if (c?.dc?.readyState === 'open') c.dc.send(JSON.stringify({ k: 'me', mute: !!c.muted, cam: !!c.cam })); } catch {}
}
function onCallCtl(c, ev) {
  const d = parseJson(ev.data);
  // Les deux ont quitté le film en même temps : on garde le même identifiant d'appel des deux côtés
  if (call === c && d?.k === 'tocall' && PARTY_RE.test(d.id || '') && d.id < c.id) { c.id = d.id; return; }
  if (call !== c || d?.k !== 'me') return;
  c.rMuted = !!d.mute;
  c.rCam = !!d.cam;
  if (c.rCam) c.usedVideo = true;
  showCall();
}
async function makePC() {
  const c = call;
  const pc = new RTCPeerConnection({ iceServers: await iceServers() });
  // Petit canal de contrôle : micro coupé, caméra allumée…
  const dc = pc.createDataChannel('ctl', { negotiated: true, id: 0 });
  dc.onopen = () => callCtl();
  dc.onmessage = (ev) => onCallCtl(c, ev);
  c.dc = dc;
  pc.ontrack = (ev) => {
    if (call !== c) return;
    if (ev.track.kind === 'audio') {
      const a = $('callAudio'); a.srcObject = new MediaStream([ev.track]); a.play().catch(() => {});
      c.meter?.stop();
      c.meter = meter(ev.track, (on) => { if (call === c) $('callScreen').classList.toggle('speaking', on); });
    } else {
      const v = $('callRemote'); v.srcObject = new MediaStream([ev.track]); v.play().catch(() => {});
    }
  };
  pc.onconnectionstatechange = () => onPcState(pc);
  pc.oniceconnectionstatechange = () => onPcState(pc);
  return pc;
}
// Coupure (appli en arrière-plan, Wi-Fi <-> 4G, page rechargée) : on garde l'appel et on refait la connexion.
// Seul l'appelant (« caller ») fait les offres ; l'autre les lui demande (évite les collisions).
const RECOVER_MS = 180000;    // temps laissé à l'autre pour revenir
const AWAY_MS = 60000;        // … s'il a fermé ou rechargé la page
const BOOT = toHex(crypto.getRandomValues(new Uint8Array(6)));   // change à chaque chargement de la page
function startRecovery(c, limit = RECOVER_MS) {
  c.limit = Math.min(limit, c.state === 'reconnecting' ? c.limit : limit);
  if (c.state === 'reconnecting') return;
  c.state = 'reconnecting';
  c.lost = c.tries = 0;
  c.offerAt = 0;
  showCall();
  let seen = Date.now();
  const tick = () => {
    if (call !== c || c.state !== 'reconnecting') return;
    // Le temps passé en veille ne compte pas dans le délai
    const gap = Date.now() - seen; seen = Date.now();
    if (c.pc?.connectionState === 'connected') { onPcState(c.pc); return; }   // revenue toute seule
    c.lost += Math.min(gap, 6000);
    if (c.lost > c.limit) { signal(c.peer, { t: 'hangup', call: c.id }); endCall('done'); return; }
    c.dropTimer = setTimeout(tick, 2500);
    if (Date.now() - c.offerAt < 9000) return;   // une tentative est en cours : on la laisse finir
    c.tries++;
    if (c.tries % 3 === 0) resync(); else listenSignals();
    // D'abord le même appel par un autre chemin ; si ça ne suffit pas, une connexion toute neuve
    if (c.role === 'caller') sendOffer(c, !c.pc || c.pc.connectionState === 'closed' || c.tries % 2 === 0);
    else { signal(c.peer, { t: c.pc ? 'restart' : 'rejoin', call: c.id, b: BOOT }); }
  };
  clearTimeout(c.dropTimer);
  c.dropTimer = setTimeout(tick, c.pc ? 1500 : 0);
}
// L'autre est bien là : tout le temps lui est rendu
function alive(c) { c.limit = RECOVER_MS; c.lost = 0; }
// Offre de l'appelant. fresh : connexion neuve (l'autre a perdu la sienne, ou elle est irrécupérable)
async function sendOffer(c, fresh) {
  if (call !== c) return;
  const n = c.offerN = (c.offerN || 0) + 1;
  c.offerAt = Date.now();
  try {
    if (fresh) {
      dropPC(c);
      const pc = await makePC();
      if (call !== c || c.offerN !== n) { pc.close(); return; }
      c.pc = pc;
      // Une piste son + une piste vidéo dès le départ : la caméra s'allume/s'éteint ensuite sans renégocier
      c.at = pc.addTransceiver(c.stream.getAudioTracks()[0] || 'audio', { direction: 'sendrecv', streams: [c.stream] });
      c.vt = pc.addTransceiver(c.cam || 'video', { direction: 'sendrecv' });
    }
    const pc = c.pc;
    await pc.setLocalDescription(await pc.createOffer({ iceRestart: !fresh }));
    await gathered(pc);
    if (call !== c || c.offerN !== n) return;
    signal(c.peer, { t: c.answered && !fresh ? 'reoffer' : 'offer', call: c.id, sdp: pc.localDescription.sdp, n: `${BOOT}${n}`, re: c.startAt ? 1 : 0 });
  } catch { if (c.offerN === n) c.offerAt = 0; }
}
async function sendAnswer(c, d, fresh) {
  if (fresh) {
    dropPC(c);
    const n = c.ansN = (c.ansN || 0) + 1;
    const pc = await makePC();
    if (call !== c || c.ansN !== n) { pc.close(); return; }
    c.pc = pc;
  }
  const pc = c.pc;
  await pc.setRemoteDescription({ type: 'offer', sdp: d.sdp });
  if (fresh) for (const t of pc.getTransceivers()) {
    const kind = t.receiver.track.kind;
    if (kind === 'audio' && !c.at) { c.at = t; t.direction = 'sendrecv'; await t.sender.replaceTrack(c.stream.getAudioTracks()[0] || null); }
    else if (kind === 'video' && !c.vt) { c.vt = t; t.direction = 'sendrecv'; if (c.cam) await t.sender.replaceTrack(c.cam); }
  }
  await pc.setLocalDescription(await pc.createAnswer());
  await gathered(pc);
  if (call === c && c.pc === pc) signal(c.peer, { t: 'answer', call: c.id, sdp: pc.localDescription.sdp, n: d.n });
}
function dropPC(c) {
  const pc = c.pc;
  c.pc = c.dc = c.at = c.vt = null;
  try { pc?.close(); } catch {}
}
// --- appel gardé en mémoire : une page rechargée (par le téléphone ou à la main) le reprend toute seule ---
const CALL_KEEP = 4 * 60000;
let callUnlock = null;
function saveCall() {
  const c = call;
  if (!c?.startAt || !c.stream) return;
  const v = JSON.stringify({ id: c.id, peer: c.peer, role: c.role, video: !!c.video, used: !!c.usedVideo, startAt: c.startAt, muted: !!c.muted, cam: !!c.cam, facing: c.facing, room: ROOM, me: pk, at: Date.now() });
  try { sessionStorage.setItem('bavard.call', v); localStorage.setItem('bavard.call', v); } catch {}
  // Verrou : un deuxième onglet ne doit pas prendre l'appel de celui-ci
  if (!callUnlock) navigator.locks?.request('bavard-call', { ifAvailable: true }, (l) => l && new Promise((res) => { callUnlock = res; })).catch(() => {});
}
function forgetCall() {
  try { sessionStorage.removeItem('bavard.call'); localStorage.removeItem('bavard.call'); } catch {}
  callUnlock?.(); callUnlock = null;
}
function savedCall(sameTab) {
  let s = null;
  try { s = parseJson((sameTab ? sessionStorage : localStorage).getItem('bavard.call')); } catch {}
  return s && s.me === pk && PARTY_RE.test(s.id || '') && isId(s.peer) && s.startAt > 0 && Date.now() - s.at < CALL_KEEP ? s : null;
}
// Avant de relire les messages gardés : l'appel existe déjà, il ne resonne pas
function restoreCall() {
  const s = savedCall(false);
  if (!s || s.room !== ROOM || call) return;
  call = { id: s.id, peer: s.peer, role: s.role === 'caller' ? 'caller' : 'callee', video: !!s.video, usedVideo: !!s.used, facing: s.facing === 'environment' ? 'environment' : 'user',
    state: 'resuming', startAt: +s.startAt, muted: !!s.muted, timers: [], answered: true, gotOffer: true, wantCam: !!s.cam };
}
async function resumeSaved() {
  const c = call;
  if (c?.state !== 'resuming') return;
  // L'ancienne page met parfois un instant à lâcher l'appel ; s'il est ouvert dans un autre onglet, on n'y touche pas
  for (let i = 0; navigator.locks && i < 8; i++) {
    const free = await navigator.locks.request('bavard-call', { ifAvailable: true }, (l) => !!l).catch(() => true);
    if (free) break;
    if (i === 7) { if (call === c) { call = null; hideCall(); } return; }
    await new Promise((r) => setTimeout(r, 300));
  }
  if (call !== c) return;
  showCall();
  let s = null;
  try { s = await getMic(); } catch {}
  if (call !== c) { s?.getTracks().forEach((t) => t.stop()); return; }
  if (!s) { toast('Micro refusé : impossible de reprendre l’appel'); c.stream = new MediaStream(); hangup(); return; }
  c.stream = s;
  s.getAudioTracks().forEach((t) => { t.enabled = !c.muted; });
  unlockAudio();
  if (c.wantCam) await toggleCallCam();
  if (call !== c) return;
  c.clock = setInterval(updateCallClock, 1000);
  saveCall();
  startRecovery(c);
}
// Retour sur l'appli : son, micro, écran allumé et connexion
let wake = null;
async function keepAwake() {
  try { if (call && !document.hidden && (!wake || wake.released)) wake = await navigator.wakeLock?.request('screen'); } catch {}
}
async function resumeCall() {
  const c = call;
  if (document.hidden) return;
  listenSignals();
  if (!c || c.state === 'resuming') return;
  keepAwake();
  keepSound?.play().catch(() => {});
  try { actx?.resume(); } catch {}
  $('callAudio').play().catch(() => {});
  $('callRemote').play().catch(() => {});
  const mic = c.stream?.getAudioTracks()[0];
  if (mic?.readyState === 'ended') {
    try {
      const s = await getMic();
      if (call !== c) { s.getTracks().forEach((t) => t.stop()); return; }
      s.getAudioTracks()[0].enabled = !c.muted;
      c.stream = s;
      const tr = c.at || c.pc?.getTransceivers().find((t) => t.receiver.track.kind === 'audio');
      await tr?.sender.replaceTrack(s.getAudioTracks()[0]);
    } catch { toast('Micro perdu : autorise-le à nouveau'); }
  }
  // Le téléphone coupe la caméra en arrière-plan : on la rallume
  if (c.cam?.readyState === 'ended') { c.cam = null; await toggleCallCam(); if (call !== c) return; }
  if (c.pc && c.startAt && c.pc.connectionState !== 'connected') startRecovery(c);
}
document.addEventListener('visibilitychange', resumeCall);
document.addEventListener('resume', resumeCall);
window.addEventListener('online', resumeCall);
window.addEventListener('pageshow', resumeCall);
// Petit son quasi inaudible en boucle pendant l'appel : le téléphone voit une appli qui joue du son
let keepSound = null;
function silentLoop() {
  const rate = 8000, n = rate * 10, v = new DataView(new ArrayBuffer(44 + n));
  const txt = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  txt(0, 'RIFF'); v.setUint32(4, 36 + n, true); txt(8, 'WAVEfmt '); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate, true);
  v.setUint16(32, 1, true); v.setUint16(34, 8, true); txt(36, 'data'); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, 128 + (i % 80 < 40 ? 1 : 0));
  const a = new Audio(URL.createObjectURL(new Blob([v.buffer], { type: 'audio/wav' })));
  a.loop = true;
  return a;
}
function callSession() {
  if (!call) return;
  try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch {}
  try { if (navigator.mediaSession) navigator.mediaSession.metadata = new MediaMetadata({ title: 'Appel en cours', artist: 'Bavard' }); } catch {}
  keepAwake();
  
  keepSound?.play().catch(() => {});
}
function onPcState(pc) {
  if (!call || call.pc !== pc) return;
  const st = pc.connectionState || pc.iceConnectionState;
  if (st === 'connected' || st === 'completed') {
    clearTimeout(call.dropTimer);
    if (call.state !== 'active') {
      call.state = 'active';
      call.offerAt = call.asked = 0;
      call.startAt = call.startAt || Date.now();
      clearInterval(call.clock);
      call.clock = setInterval(updateCallClock, 1000);
      vibrate(30);
      showCall();
      saveCall();
    }
  } else if (st === 'disconnected' && call.state === 'active') {
    startRecovery(call);
  } else if (st === 'failed') {
    if (call.startAt) startRecovery(call); else endCall('failed');
  }
}
async function onSignal(from, d) {
  if (from === pk && d?.t === 'taken') { if (call?.id === d.call && call.state === 'incoming') endCall('taken'); return; }
  if (!d || typeof d.call !== 'string') return;
  // L'autre essaie de reprendre un appel que cet appareil a terminé : on le lui redit
  if (endedCalls.has(d.call) && call?.id !== d.call && ['rejoin', 'restart', 'offer', 'reoffer'].includes(d.t)) { signal(from, { t: 'hangup', call: d.call }); return; }
  if (!call || call.id !== d.call || call.peer !== from) return;
  const c = call;
  if (d.t === 'accept' && c.role === 'caller' && c.state === 'ringing') {
    stopTone();
    c.state = 'connecting'; showCall();
    c.timers.push(setTimeout(() => { if (call === c && c.state === 'connecting') endCall('failed'); }, 25000));
    await sendOffer(c, true);
  } else if (d.t === 'offer' && c.role === 'callee' && (c.state === 'connecting' || (d.re && c.startAt && c.stream))) {
    if (d.n && d.n === c.gotOffer) return;
    c.gotOffer = d.n || true;
    c.answered = true;
    if (c.startAt) { startRecovery(c); alive(c); c.offerAt = Date.now(); }
    await sendAnswer(c, d, true);
  } else if ((d.t === 'restart' || d.t === 'rejoin') && c.role === 'caller' && c.startAt && c.stream) {
    // Page rechargée en face : connexion neuve tout de suite. Sinon on laisse finir la tentative en cours.
    const reboot = d.t === 'rejoin' && d.b !== c.peerBoot;
    if (d.b) c.peerBoot = d.b;
    if (!reboot && Date.now() - Math.max(c.offerAt || 0, c.lastRestart || 0) < 8000) return;
    c.lastRestart = Date.now();
    c.asked = (c.asked || 0) + 1;
    // Une demande sur deux : connexion neuve, si le simple changement de chemin n'a pas suffi
    const fresh = d.t === 'rejoin' || !c.pc || c.pc.connectionState === 'closed' || c.asked % 2 === 0;
    if (fresh) { dropPC(c); startRecovery(c); alive(c); }
    sendOffer(c, fresh);
  } else if (d.t === 'reoffer' && c.role === 'callee') {
    // Plus de connexion ici : il en faut une neuve
    if (!c.pc) { if (c.startAt) signal(from, { t: 'rejoin', call: c.id, b: BOOT }); return; }
    c.offerAt = Date.now();
    await sendAnswer(c, d, false);
  } else if (d.t === 'away' && c.startAt) {
    dropPC(c);
    startRecovery(c, AWAY_MS);
  } else if (d.t === 'answer' && c.role === 'caller' && c.pc && c.pc.signalingState === 'have-local-offer' && (!d.n || d.n === `${BOOT}${c.offerN}`)) {
    c.answered = true;
    await c.pc.setRemoteDescription({ type: 'answer', sdp: d.sdp });
  } else if (d.t === 'decline') endCall('declined');
  else if (d.t === 'busy') endCall('busy');
  else if (d.t === 'hangup') endCall(c.startAt ? 'done' : 'missed');
}
function pickCallee(video = false) {
  const others = knownMembers();
  if (!others.length) { toast('Personne à appeler pour l’instant'); return; }
  if (others.length === 1) { startCall(others[0].pk, video); return; }
  $('callPick').dataset.video = video ? '1' : '';
  $('callPickTitle').textContent = video ? 'Appel vidéo avec qui ?' : 'Appeler qui ?';
  $('callPick').querySelector('.card-emoji').textContent = video ? '📹' : '📞';
  $('callPickList').innerHTML = others.map((x) => `<button type="button" class="call-pick" data-callpk="${x.pk}">${avatarHtml({ ...x.u, pk: '' }, 'sm')}<span style="color:${nameColor(x.u.c)}">${esc(x.u.n)}</span>${x.on ? '<i class="sg-on"></i>' : ''}</button>`).join('');
  $('callPick').hidden = false;
}
$('callPickList').addEventListener('click', (e) => { const b = e.target.closest('[data-callpk]'); if (b) { $('callPick').hidden = true; startCall(b.dataset.callpk, !!$('callPick').dataset.video); } });
$('callPickClose').addEventListener('click', () => { $('callPick').hidden = true; });
$('callPick').addEventListener('click', (e) => { if (e.target === $('callPick')) $('callPick').hidden = true; });
$('callBtn').addEventListener('click', () => (call ? openCallScreen() : pickCallee(false)));
$('videoBtn').addEventListener('click', () => (call ? openCallScreen() : pickCallee(true)));

async function startCall(peer, video = false) {
  if (call) { openCallScreen(); return; }
  if (party) { toast('Tu es dans une soirée film : quitte-la d’abord'); openPartyScreen(); return; }
  if (!isId(peer) || peer === pk) return;
  if (!profile.nick) { openProfile(); return; }
  if (!window.RTCPeerConnection || !navigator.mediaDevices?.getUserMedia) { toast('Les appels ne marchent pas sur ce navigateur'); return; }
  if (rec.state !== 'idle') recStop(false);
  vp.audio.pause();
  const id = toHex(crypto.getRandomValues(new Uint8Array(8)));
  call = { id, peer, role: 'caller', video, facing: 'user', state: 'starting', timers: [] };
  iceServers();   // préparé pendant que ça sonne
  unlockAudio();
  showCall();
  let stream;
  try { stream = await getMic(); } catch { if (call?.id === id) { call = null; hideCall(); } toast('Micro refusé : autorise le micro pour appeler'); return; }
  if (call?.id !== id) { stream.getTracks().forEach((t) => t.stop()); return; }
  call.stream = stream;
  // Appel vidéo : ta caméra s'allume pendant que ça sonne
  if (video) await toggleCallCam();
  if (call?.id !== id) return;
  const u = who(peer);
  const evt = sign(KIND_ACTION, { type: 'call', call: id, v: video ? 1 : 0, n: profile.nick, to: peer, toN: u.n }, [['p', peer]]);
  addAction({ id: evt.id, at: evt.created_at, pk, type: 'call', to: peer, n: profile.nick, toN: u.n, call: id, v: video ? 1 : 0 });
  publish(evt).then(() => notifyOthers(evt)).catch(() => toast('Appel non envoyé (réseau ?)'));
  call.state = 'ringing';
  startTone('out');
  showCall();
  call.timers.push(setTimeout(() => { if (call?.id === id && call.state === 'ringing') { signal(peer, { t: 'hangup', call: id }); endCall('missed'); } }, RING_SEC * 1000));
}
function incomingCall(from, id, at, video = false) {
  if (callLogs.has(id) || from === pk) return;
  if (call && call.id !== id && (['reconnecting', 'resuming'].includes(call.state) || (call.peer === from && !['starting', 'ringing'].includes(call.state)))) endCall('taken'); if (call || party) { if (call?.id !== id) signal(from, { t: 'busy', call: id }); return; }
  call = { id, peer: from, role: 'callee', video, facing: 'user', state: 'incoming', timers: [] };
  iceServers();
  vp.audio.pause();
  if (rec.state !== 'idle') recStop(false);
  startTone('in');
  showCall();
  call.timers.push(setTimeout(() => { if (call?.id === id && call.state === 'incoming') endCall('missed'); }, Math.max(5, RING_SEC - (now() - at)) * 1000));
}
async function acceptCall(withVideo = false) {
  if (call?.state !== 'incoming') return;
  const c = call;
  stopTone();
  c.state = 'connecting'; showCall();
  try { c.stream = await getMic(); } catch { toast('Micro refusé : autorise le micro pour répondre'); declineCall(); return; }
  if (call !== c) { c.stream.getTracks().forEach((t) => t.stop()); return; }
  if (withVideo) await toggleCallCam();
  if (call !== c) return;
  signal(c.peer, { t: 'accept', call: c.id });
  signal(pk, { t: 'taken', call: c.id });
  c.timers.push(setTimeout(() => { if (call === c && c.state === 'connecting') endCall('failed'); }, 25000));
}
function declineCall() { if (!call) return; signal(call.peer, { t: 'decline', call: call.id }); endCall('declined'); }
const endedCalls = new Set();
function hangup() { if (!call) return; signal(call.peer, { t: 'hangup', call: call.id }); endCall(call.startAt ? 'done' : 'missed'); }
function endCall(st) {
  if (!call) return;
  const c = call;
  call = null;
  forgetCall();
  if (st !== 'taken') endedCalls.add(c.id);
  c.timers.forEach(clearTimeout); clearInterval(c.clock); clearTimeout(c.dropTimer);
  wake?.release().catch(() => {}); wake = null;
  keepSound?.pause();
  try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; if (navigator.mediaSession) navigator.mediaSession.metadata = null; } catch {}
  stopTone();
  try { c.pc?.close(); } catch {}
  c.stream?.getTracks().forEach((t) => t.stop());
  c.cam?.stop();
  c.meter?.stop();
  $('callAudio').srcObject = null;
  $('callRemote').srcObject = null;
  $('callLocal').srcObject = null;
  $('callScreen').classList.remove('rv', 'lv', 'lf', 'mini', 'speaking');
  const dur = c.startAt ? Math.round((Date.now() - c.startAt) / 1000) : 0;
  const v = c.video || c.usedVideo ? 1 : 0;
  // Le journal d'appel (ligne dans le chat) est écrit par la personne qui a appelé
  if (c.role === 'caller' && c.state !== 'starting') {
    const status = dur ? 'done' : st;
    const evt = sign(KIND_ACTION, { type: 'callend', call: c.id, st: status, dur, v, n: profile.nick, to: c.peer }, [['p', c.peer]]);
    callLogs.set(c.id, { st: status, dur, pk, v });
    queueRender();
    publish(evt).then(() => { if (status === 'missed') notifyOthers(evt); }).catch(() => {});
  }
  hideCall();
  const msg = { done: `Appel terminé · ${fmtDur(dur)}`, declined: 'Appel refusé', busy: 'Occupé : déjà en appel', failed: 'Connexion impossible (réseau trop restrictif ?)', missed: c.role === 'caller' ? 'Pas de réponse' : '' }[dur ? 'done' : st];
  if (msg) toast(msg);
}
// Caméra : s'allume/s'éteint à tout moment pendant l'appel (même un appel vocal)
async function toggleCallCam() {
  const c = call;
  if (!c) return;
  if (c.cam) {
    const t = c.cam;
    c.cam = null;
    try { await c.vt?.sender.replaceTrack(null); } catch {}
    t.stop();
  } else {
    if (c.pc && !c.vt) { toast('Caméra indisponible pour cet appel'); return; }
    let t;
    try { t = (await getCam(c.facing)).getVideoTracks()[0]; } catch { toast('Caméra refusée : autorise la caméra pour ce site'); return; }
    if (call !== c) { t.stop(); return; }
    c.cam = t;
    c.usedVideo = true;
    countCams().then(() => { if (call === c) showCall(); });
    try { await c.vt?.sender.replaceTrack(t); } catch {}
  }
  $('callLocal').srcObject = c.cam ? new MediaStream([c.cam]) : null;
  callCtl();
  showCall();
}
async function flipCallCam() {
  const c = call;
  if (!c?.cam) return;
  c.facing = c.facing === 'environment' ? 'user' : 'environment';
  // Sur téléphone, il faut libérer une caméra avant d'ouvrir l'autre
  c.cam.stop();
  let t = null;
  try { t = (await getCam(c.facing)).getVideoTracks()[0]; } catch { toast('Impossible de changer de caméra'); }
  if (call !== c) { t?.stop(); return; }
  c.cam = t;
  try { await c.vt?.sender.replaceTrack(t); } catch {}
  $('callLocal').srcObject = t ? new MediaStream([t]) : null;
  callCtl();
  showCall();
}
// --- sonneries ---
let toneTimer = 0;
function beep(f, t, len, vol) {
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = 'sine'; o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .02); g.gain.setValueAtTime(vol, t + len - .05); g.gain.linearRampToValueAtTime(0, t + len);
  o.connect(g).connect(actx.destination); o.start(t); o.stop(t + len + .02);
}
function startTone(kind) {
  stopTone();
  const play = () => {
    if (kind === 'in') vibrate([300, 150, 300]);
    if (!actx || actx.state !== 'running') return;
    const t = actx.currentTime;
    if (kind === 'in') { beep(880, t, .3, .14); beep(660, t + .38, .3, .14); beep(880, t + .76, .3, .14); beep(660, t + 1.14, .3, .14); }
    else beep(440, t, 1.2, .05);
  };
  play();
  toneTimer = setInterval(play, kind === 'in' ? 3000 : 3500);
}
function stopTone() { clearInterval(toneTimer); toneTimer = 0; }
// --- écran d'appel ---
function callStateText() {
  if (!call) return '';
  return { starting: call.video ? 'Accès au micro et à la caméra…' : 'Accès au micro…', ringing: 'Ça sonne…', incoming: call.video ? 'Appel vidéo entrant…' : 'Appel vocal entrant…',
    connecting: 'Connexion…', reconnecting: 'Reconnexion…', resuming: 'Reprise de l’appel…', active: new Date(call.startAt ? Math.max(0, Date.now() - call.startAt) : 0).toISOString().slice(11, 19) }[call.state] || '';
}
function showCall() {
  if (!call) return;
  const c = call, u = who(c.peer), scr = $('callScreen');
  const col = validColor(u.c) ? u.c : '#7c5cff';
  $('callBg').style.background = `radial-gradient(circle at 50% 30%, color-mix(in srgb, ${col} 55%, #0c0b18), #0c0b18 75%)`;
  $('callAvatar').innerHTML = avatarHtml({ ...u, pk: '' }, 'xxl');
  $('callAvatar').classList.toggle('ringing', ['ringing', 'incoming', 'starting'].includes(c.state));
  $('callName').textContent = u.n;
  $('callState').textContent = callStateText();
  const live = !!c.startAt;
  const rv = live && !!c.rCam;
  scr.classList.toggle('rv', rv);                       // vidéo d'en face en plein écran
  scr.classList.toggle('lv', !!c.cam);                  // ma caméra (vignette)
  scr.classList.toggle('lf', !!c.cam && !rv && !live);  // ma caméra en plein écran pendant que ça sonne
  $('callLocal').classList.toggle('mirror', c.facing !== 'environment');
  // Indicateur : la personne d'en face a coupé son micro
  const flag = $('callFlag');
  flag.hidden = !(live && c.rMuted);
  flag.innerHTML = `${ICON.micOff}<span>${esc(u.n)} a coupé son micro</span>`;
  const btn = (act, icon, label, cls = '') => `<button type="button" class="call-act ${cls}" data-call-act="${act}" aria-label="${label}">${icon}<span>${label}</span></button>`;
  $('callActions').innerHTML = c.state === 'incoming'
    ? btn('decline', ICON.hang, 'Refuser', 'red') + (c.video ? btn('accept', ICON.phone, 'Sans vidéo') + btn('acceptv', ICON.video, 'Vidéo', 'green') : btn('accept', ICON.phone, 'Accepter', 'green'))
    : btn('mute', c.muted ? ICON.micOff : ICON.mic, c.muted ? 'Micro coupé' : 'Micro', c.muted ? 'on' : '')
      + btn('cam', c.cam ? ICON.video : ICON.videoOff, 'Caméra', c.cam ? 'lit' : '')
      + (c.cam && camCount > 1 ? btn('flip', ICON.flip, 'Retourner') : '')
      + btn('hangup', ICON.hang, 'Raccrocher', 'red');
  $('callMin').hidden = c.state === 'incoming';
  // Réduit : vignette flottante si la vidéo d'en face est allumée, sinon simple barre
  scr.classList.toggle('mini', !!c.min && rv);
  scr.hidden = !!c.min && !rv;
  updateCallBar();
}
function updateCallClock() {
  if (!call) return;
  if (Date.now() - (call.savedAt || 0) > 2000) { call.savedAt = Date.now(); saveCall(); }
  $('callState').textContent = callStateText(); updateCallBar(); }
function updateCallBar() {
  $('callBar').hidden = !call || !call.min;
  if (call) $('callBarText').textContent = `${who(call.peer).n}${call.rMuted ? ' 🔇' : ''} · ${callStateText()}`;
}
function openCallScreen() { if (!call) return; call.min = false; showCall(); }
function hideCall() { $('callScreen').hidden = true; $('callBar').hidden = true; }
$('callActions').addEventListener('click', (e) => {
  const a = e.target.closest('[data-call-act]')?.dataset.callAct;
  if (a === 'accept') acceptCall(false);
  else if (a === 'acceptv') acceptCall(true);
  else if (a === 'decline') declineCall();
  else if (a === 'hangup') hangup();
  else if (a === 'cam') toggleCallCam();
  else if (a === 'flip') flipCallCam();
  else if (a === 'mute' && call?.stream) {
    call.muted = !call.muted;
    call.stream.getAudioTracks().forEach((t) => { t.enabled = !call.muted; });
    callCtl();
    showCall();
  }
});
$('callMin').addEventListener('click', (e) => { e.stopPropagation(); if (!call) return; call.min = true; showCall(); });
$('callScreen').addEventListener('click', () => { if (call?.min) openCallScreen(); });
$('callBar').addEventListener('click', (e) => { if (e.target.closest('#callBarHang')) hangup(); else openCallScreen(); });
// persisted = page seulement mise de côté (elle peut revenir) : on ne raccroche pas
window.addEventListener('pagehide', (e) => {
  if (e.persisted) return;
  // Appel en cours : la page se recharge peut-être, l'autre attend un peu. Appel entrant : il resonnera.
  if (call?.startAt && !panicked) { saveCall(); signal(call.peer, { t: 'away', call: call.id }); }
  else if (call && call.state !== 'incoming') hangup();
  if (party) leaveParty();
});
// --- ligne d'historique dans le chat ---
function callLogHtml(it) {
  const s = it.s;
  const a = who(s.pk, { n: s.n }), b = who(s.to, { n: s.toN });
  const lg = callLogs.get(s.call);
  const log = lg && lg.pk === s.pk ? lg : null;
  const mine = s.pk === pk, forMe = s.to === pk;
  const vid = !!(s.v || log?.v);
  const A = `<b style="color:${nameColor(a.c)}">${esc(a.n)}</b>`, B = `<b style="color:${nameColor(b.c)}">${esc(b.n)}</b>`;
  let icon = vid ? '📹' : '📞', txt, cls = '';
  if (!log) txt = call?.id === s.call ? `${A} appelle ${B}…` : `Appel ${vid ? 'vidéo ' : ''}de ${A} à ${B}`;
  else if (log.st === 'done') txt = `Appel ${vid ? 'vidéo' : 'vocal'} entre ${A} et ${B} · ${fmtDur(log.dur)}`;
  else {
    icon = '📵'; cls = ' missed';
    txt = { missed: forMe ? `Appel ${vid ? 'vidéo ' : ''}manqué de ${A}` : `${B} n’a pas répondu`, declined: `${B} a refusé l’appel`, busy: `${B} était déjà en appel`, failed: 'Appel interrompu (connexion)' }[log.st] || 'Appel terminé';
  }
  const other = mine ? s.to : s.pk;
  const btn = (mine || forMe) && !call ? `<button type="button" class="sys-btn" data-call="${other}"${vid ? ' data-video="1"' : ''}>Rappeler</button>` : '';
  return `<div class="sys call${cls}"><span>${icon} ${txt}${btn}</span><time>${hm(it.at)}</time></div>`;
}

// ---------- soirée film (réservée aux admins) ----------
// Le fichier reste sur l'appareil de l'admin : son navigateur le lit et le diffuse en direct (WebRTC)
// à chaque spectateur, avec un appel de groupe. Tout le monde reçoit donc exactement les mêmes images.
// L'admin regarde sa copie locale décalée du délai mesuré chez les spectateurs : tout le monde est pile synchro.
const PARTY_REACTS = ['😂', '❤️', '😮', '😱', '😭', '👏', '🔥'];
const pvMain = $('pvMain'), pvSrc = $('pvSrc');
let movieNode = null;         // son du film -> WebAudio (une seule fois par élément)
const cleanTitle = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 80);
const fmtTime = (s) => { s = Math.max(0, Math.floor(+s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return `${h ? h + ':' + String(m).padStart(2, '0') : m}:${String(s % 60).padStart(2, '0')}`; };
const fmtSize = (b) => (b >= 1e9 ? (b / 1e9).toFixed(1).replace('.', ',') + ' Go' : Math.max(1, Math.round(b / 1e6)) + ' Mo');
const micTrack = () => party?.mic?.getAudioTracks()[0] || null;

// Une soirée est « en cours » tant que l'admin la diffuse (signalé dans sa présence)
function partyLive(p) {
  if (!p || p.end || now() - p.at > 12 * 3600) return false;
  if (p.host === pk) return party?.id === p.id;
  return now() - p.at < 90 || online.get(p.host)?.pt === p.id;
}
let partySig = '';
function updatePartyBanner() {
  const lives = [...parties.values()].filter(partyLive);
  const sig = lives.map((p) => p.id).join() + '|' + (party?.id || '');
  if (sig !== partySig) { partySig = sig; queueRender(); }
  const live = lives.filter((p) => p.id !== party?.id && p.host !== pk).sort((a, b) => b.at - a.at)[0];
  const b = $('partyBanner');
  if (!live) { b.hidden = true; return; }
  const key = `${live.id}|${live.title}|${who(live.host).n}`;
  if (b.dataset.k !== key) {
    b.dataset.k = key;
    b.innerHTML = `<span class="pb-ic">${live.yt ? '📺' : '🎬'}</span><span class="pb-t"><b>${esc(live.title)}</b><small>${live.yt ? 'YouTube ensemble' : 'Soirée film'} de ${esc(who(live.host).n)} · en cours</small></span><button type="button" class="pb-go" data-party="${live.id}">Rejoindre</button>`;
  }
  b.hidden = false;
}
function partyLogHtml(it) {
  const p = parties.get(it.s.party);
  const u = who(it.s.pk, { n: it.s.n });
  if (!p) return '';
  const A = `<b style="color:${nameColor(u.c)}">${esc(u.n)}</b>`, T = `« ${esc(p.title)} »`;
  const live = partyLive(p);
  const kind = p.yt ? 'YouTube ensemble' : 'Soirée film';
  const txt = p.end ? `${kind} ${T} de ${A}${p.end.dur ? ' · ' + fmtTime(p.end.dur) : ''}` : live ? `${A} a lancé ${p.yt ? 'YouTube ensemble' : 'une soirée film'} : ${T}` : `${kind} ${T} de ${A}`;
  const btn = live && party?.id !== p.id && p.host !== pk ? `<button type="button" class="sys-btn" data-party="${p.id}">Rejoindre</button>` : '';
  return `<div class="sys party${live ? ' live' : ''}"><span>${p.yt ? '📺' : '🎬'} ${txt}${btn}</span><time>${hm(it.at)}</time></div>`;
}
function onPartyAction(e, d) {
  if (!PARTY_RE.test(d.party || '')) return;
  let p = parties.get(d.party);
  if (p && p.host !== e.pubkey) return;
  if (!p) { p = { id: d.party, host: e.pubkey, title: cleanTitle(d.title) || 'Film', at: e.created_at, end: 0 }; parties.set(d.party, p); }
  if (d.type === 'party') {
    p.at = e.created_at;
    p.title = cleanTitle(d.title) || p.title;
    if (typeof d.yt === 'string' && /^[\w-]{11}$/.test(d.yt)) p.yt = d.yt;
    const isNew = addAction({ id: e.id, at: e.created_at, pk: e.pubkey, type: 'party', n: cleanNick(d.n), party: d.party, title: p.title });
    if (isNew && loaded && e.pubkey !== pk && !p.end && now() - e.created_at < 90) {
      playSound();
      toast(`${p.yt ? '📺' : '🎬'} ${who(e.pubkey, { n: cleanNick(d.n) }).n} lance ${p.yt ? 'YouTube ensemble' : 'une soirée film'} : ${p.title}`);
    }
  } else {
    p.end = { at: e.created_at, dur: Math.max(0, Math.min(86400, Math.round(+d.dur || 0))) };
    if (party?.id === d.party && party.role === 'viewer') leaveParty('La soirée film est terminée 🍿');
  }
  updatePartyBanner();
  queueRender();
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-party]'); if (b) joinParty(b.dataset.party); });

function newParty(o) {
  return { ...o, links: new Map(), mic: null, muted: false, cam: null, facing: 'user', timers: [], D: 0.3, lat: 0, n: 0, playing: false, started: false,
    st: { playing: false, t: 0, dur: 0, at: Date.now() }, startAt: Date.now(), min: false, busy: '',
    vol: Math.min(1, Math.max(0, +(store.get('bavard.pvol') ?? 1) || 0)) };
}
function loadVideo(el, url) {
  return new Promise((res, rej) => {
    const end = (ok) => () => { el.removeEventListener('loadeddata', y); el.removeEventListener('error', n); clearTimeout(t); ok ? res() : rej(new Error('video')); };
    const y = end(true), n = end(false);
    const t = setTimeout(n, 20000);
    el.addEventListener('loadeddata', y);
    el.addEventListener('error', n);
    el.srcObject = null;
    el.src = url;
    el.load();
  });
}
// Images du film : capture directe (Chrome, Edge, Firefox) ; Safari : copie image par image dans un canvas
async function grabMovieVideo(P) {
  if (pvSrc.captureStream || pvSrc.mozCaptureStream) {
    const s = pvSrc.captureStream ? pvSrc.captureStream() : pvSrc.mozCaptureStream();
    const t = s.getVideoTracks()[0];
    if (t) return t;
    return new Promise((res) => {
      const f = () => { const x = s.getVideoTracks()[0]; if (x) { s.removeEventListener('addtrack', f); res(x); } };
      s.addEventListener('addtrack', f);
      setTimeout(() => res(s.getVideoTracks()[0] || null), 4000);
    });
  }
  if (!P.canvas) {
    const cv = P.canvas = document.createElement('canvas');
    const g = cv.getContext('2d');
    const draw = () => {
      if (party !== P) return;
      if (pvSrc.videoWidth) {
        const k = Math.min(1, 1280 / pvSrc.videoWidth);
        const w = Math.round(pvSrc.videoWidth * k), h = Math.round(pvSrc.videoHeight * k);
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
        g.drawImage(pvSrc, 0, 0, w, h);
      }
      if (pvSrc.requestVideoFrameCallback) pvSrc.requestVideoFrameCallback(draw); else requestAnimationFrame(draw);
    };
    draw();
  }
  return P.canvas.captureStream(30).getVideoTracks()[0] || null;
}

// --- son et sous-titres que le navigateur ne sait pas lire seul (AC3, DTS, plusieurs langues…) ---
// ffmpeg (WebAssembly) décode la langue choisie par tranches de 30 s, jouées pile en phase avec l'image.
const SEG = 30;
const NATIVE_AUDIO = /^(aac|mp3|opus|vorbis|flac)$/;
const TEXT_SUBS = /^(subrip|srt|ass|ssa|webvtt|mov_text|text)$/;
const LANGS = { fre: 'Français', fra: 'Français', fr: 'Français', eng: 'Anglais', en: 'Anglais', spa: 'Espagnol', es: 'Espagnol', ger: 'Allemand', deu: 'Allemand',
  ita: 'Italien', jpn: 'Japonais', por: 'Portugais', kor: 'Coréen', chi: 'Chinois', zho: 'Chinois', rus: 'Russe', ara: 'Arabe', und: '' };
const langName = (l) => { const k = String(l || '').toLowerCase(); return k in LANGS ? LANGS[k] : k.toUpperCase(); };
class MediaWorker {
  constructor() {
    this.w = new Worker('media-worker.js?v=1');
    this.n = 0;
    this.cbs = new Map();
    this.w.onmessage = ({ data }) => {
      const cb = this.cbs.get(data.id);
      if (!cb) return;
      this.cbs.delete(data.id);
      if (data.ok) cb.res(data.res); else cb.rej(new Error(data.err));
    };
    this.w.onerror = () => { for (const cb of this.cbs.values()) cb.rej(new Error('worker')); this.cbs.clear(); };
  }
  call(type, data = {}) {
    const id = ++this.n;
    return new Promise((res, rej) => { this.cbs.set(id, { res, rej }); this.w.postMessage({ id, type, ...data }); });
  }
  stop() { this.w.terminate(); for (const cb of this.cbs.values()) cb.rej(new Error('stop')); this.cbs.clear(); }
}
class MovieAudio {
  constructor(P, track) {
    this.P = P;
    this.track = track;
    this.gen = 0;
    this.cache = new Map();     // tranche -> AudioBuffer
    this.pending = new Map();
    this.srcs = new Map();
    this.anchor = null;         // { m: temps du film, a: temps audio } quand le son est calé sur l'image
    this.out = actx.createGain();
    this.out.connect(P.dest);                     // vers les spectateurs
    this.delay = actx.createDelay(5);             // l'admin l'entend avec le même retard qu'eux
    this.local = actx.createGain();
    this.local.gain.value = P.vol;
    this.out.connect(this.delay).connect(this.local).connect(actx.destination);
    this.setD(P.D);
  }
  get dur() { return this.P.info?.dur || pvSrc.duration || 0; }
  setTrack(n) {
    if (n === this.track) return;
    this.track = n;
    this.gen++;
    this.cache.clear();
    this.pending.clear();
    this.fetching = false;
    this.stop();
  }
  has(t) { return this.cache.has(Math.floor(Math.max(0, t) / SEG)); }
  seg(k) {
    if (this.cache.has(k)) return Promise.resolve(this.cache.get(k));
    if (this.pending.has(k)) return this.pending.get(k);
    const gen = this.gen;
    const p = this.P.mw.call('pcm', { start: k * SEG, dur: SEG, track: this.track }).then((f) => {
      if (gen !== this.gen) throw new Error('old');
      const n = Math.max(1, Math.floor(f.length / 2));
      const buf = actx.createBuffer(2, n, 48000);
      const L = buf.getChannelData(0), R = buf.getChannelData(1);
      for (let i = 0; i < n; i++) { L[i] = f[2 * i] || 0; R[i] = f[2 * i + 1] || 0; }
      this.cache.set(k, buf);
      this.pending.delete(k);
      this.sync();
      return buf;
    }, (e) => { if (gen === this.gen) this.pending.delete(k); throw e; });
    this.pending.set(k, p);
    return p;
  }
  ready(t) { return this.seg(Math.floor(Math.max(0, t) / SEG)).then(() => true, () => false); }
  // Garde ~2 minutes d'avance, une tranche à la fois (le décodage va bien plus vite que la lecture)
  prefetch(t) {
    const k0 = Math.floor(Math.max(0, t) / SEG);
    for (const k of [...this.cache.keys()]) if (k < k0 - 1 || k > k0 + 6) this.cache.delete(k);
    if (this.fetching) return;
    const last = this.dur ? Math.floor(this.dur / SEG) : k0 + 4;
    for (let k = k0; k <= Math.min(last, k0 + 4); k++) {
      if (this.cache.has(k)) continue;
      if (this.pending.has(k)) return;
      this.fetching = true;
      const gen = this.gen;
      this.seg(k).catch(() => {}).finally(() => { if (gen === this.gen) { this.fetching = false; this.prefetch(pvSrc.currentTime); } });
      return;
    }
  }
  stop() {
    this.fix = 0;
    if (pvSrc.playbackRate !== 1) pvSrc.playbackRate = 1;
    for (const s of this.srcs.values()) { try { s.stop(); } catch {} }
    this.srcs.clear();
    this.anchor = null;
  }
  // Cale le son sur l'image de la diffusion (appelé à chaque évènement de lecture et toutes les 200 ms)
  sync() {
    const S = pvSrc;
    if (party !== this.P) return;
    this.prefetch(S.currentTime);
    if (S.paused || S.seeking || S.ended || S.readyState < 3) { if (this.anchor) this.stop(); return; }
    const a = actx.currentTime, m = S.currentTime;
    if (this.anchor) {
      // Le son est le maître : si l'image dérive, on ajuste très légèrement sa vitesse (invisible, et sans toucher au son)
      const drift = m - (this.anchor.m + (a - this.anchor.a));
      if (Math.abs(drift) > 0.5) { S.playbackRate = 1; this.stop(); }
      else {
        // Paliers avec hystérésis : la vitesse ne change que rarement
        if (!this.fix && Math.abs(drift) > 0.04) this.fix = drift > 0 ? -1 : 1;
        else if (this.fix && (Math.abs(drift) < 0.01 || Math.sign(-drift) !== this.fix)) this.fix = 0;
        const r = 1 + 0.01 * (this.fix || 0);
        if (S.playbackRate !== r) S.playbackRate = r;
      }
    }
    if (!this.anchor) this.anchor = { m, a };
    const { m: m0, a: a0 } = this.anchor;
    const soon = a + 0.03;
    for (let k = Math.floor(m / SEG); k <= Math.floor((m + 45) / SEG); k++) {
      const buf = this.cache.get(k);
      if (!buf || this.srcs.has(k)) continue;
      let when = a0 + (k * SEG - m0), off = 0;
      if (when < soon) { off = soon - when; when = soon; }
      if (off >= buf.duration) continue;
      const s = actx.createBufferSource();
      s.buffer = buf;
      s.connect(this.out);
      s.start(when, off);
      s.onended = () => { if (this.srcs.get(k) === s) this.srcs.delete(k); };
      this.srcs.set(k, s);
    }
  }
  setD(D) { try { this.delay.delayTime.cancelScheduledValues(actx.currentTime); this.delay.delayTime.setValueAtTime(Math.max(0, D - (actx.outputLatency || 0)), actx.currentTime); } catch {} }
  setVol(v) { this.local.gain.value = v; }
  destroy() {
    this.gen++;
    this.stop();
    try { this.out.disconnect(); this.delay.disconnect(); this.local.disconnect(); } catch {}
  }
}
for (const ev of ['playing', 'pause', 'seeking', 'seeked', 'waiting', 'ended', 'canplay']) pvSrc.addEventListener(ev, () => party?.audio?.sync());
const trackLabel = (s, i) => [langName(s.lang), s.title && s.title !== langName(s.lang) ? s.title : ''].filter(Boolean).join(' · ') || `Piste ${i + 1}`;
// Analyse le fichier : quelles langues, quels sous-titres, et faut-il décoder le son nous-mêmes ?
async function setupMedia(P, file) {
  P.audio?.destroy();
  P.audio = null;
  P.info = null;
  P.subs = null;
  P.subCache = new Map();
  P.strack = -1;
  clearInterval(P.subT);
  showSub('');
  P.sw?.stop();
  P.sw = null;
  try { movieNode.disconnect(P.dest); } catch {}
  movieNode.connect(P.dest);
  pvMain.muted = false;
  let probe = null;
  try {
    P.mw = P.mw || new MediaWorker();
    probe = await P.mw.call('open', { file });
  } catch {
    if (party === P) toast('Analyse du son impossible : le son du fichier est utilisé tel quel');
    return;
  }
  if (party !== P) return;
  const st = probe.streams || [];
  const audio = st.filter((s) => s.codec_type === 'audio').map((s) => ({ codec: s.codec_name, lang: s.tags?.language, title: s.tags?.title, def: !!s.disposition?.default, ch: s.channels }));
  const subs = st.filter((s) => s.codec_type === 'subtitle').map((s) => ({ codec: s.codec_name, lang: s.tags?.language, title: s.tags?.title, def: !!s.disposition?.default,
    forced: !!s.disposition?.forced, text: TEXT_SUBS.test(s.codec_name || '') }));
  P.info = { audio, subs, dur: +probe.format?.duration || 0 };
  P.atrack = Math.max(0, audio.findIndex((a) => a.def));
  // Son lisible par le navigateur et une seule langue : rien à faire. Sinon on décode nous-mêmes.
  if (audio.length > 1 || (audio[0] && !NATIVE_AUDIO.test(audio[0].codec || ''))) {
    try { movieNode.disconnect(P.dest); } catch {}
    pvMain.muted = true;
    P.audio = new MovieAudio(P, P.atrack);
    await P.audio.ready(pvSrc.currentTime);
  }
  const ds = subs.findIndex((s) => s.text && (s.def || s.forced));
  if (ds >= 0) loadSubs(P, ds);
  renderTrackMenu();
}
async function setAudioTrack(i) {
  const P = party;
  if (P?.role !== 'host' || !P.info?.audio[i] || i === P.atrack) return;
  P.atrack = i;
  if (!P.audio) {
    try { movieNode.disconnect(P.dest); } catch {}
    pvMain.muted = true;
    P.audio = new MovieAudio(P, i);
  } else P.audio.setTrack(i);
  renderTrackMenu();
  toast(`🔊 ${trackLabel(P.info.audio[i], i)}`);
  // Le temps de décoder la nouvelle langue, le film attend (pour tout le monde)
  if (P.playing && !P.audio.has(pvSrc.currentTime)) { pvSrc.pause(); playSource(P); }
  else P.audio.ready(pvSrc.currentTime);
}

// --- sous-titres : l'admin les affiche au rythme de sa copie (calée sur les spectateurs) et les envoie à tous ---
function parseSrt(txt) {
  const cues = [];
  const t = (h, m, s, ms) => +h * 3600 + +m * 60 + +s + +ms / 1000;
  for (const b of String(txt).replace(/\r/g, '').split(/\n\s*\n/)) {
    const m = b.match(/(\d+):(\d+):(\d+)[,.](\d+)\s*-->\s*(\d+):(\d+):(\d+)[,.](\d+)[^\n]*\n([\s\S]*)/);
    if (m && m[9].trim()) cues.push({ s: t(m[1], m[2], m[3], m[4]), e: t(m[5], m[6], m[7], m[8]), x: m[9].trim().slice(0, 300) });
  }
  return cues.sort((a, b) => a.s - b.s);
}
const subHtml = (x) => esc(String(x || '').replace(/\{\\[^}]*\}/g, '').replace(/<(?!\/?[ibu]>)[^>]*>/gi, '').slice(0, 300))
  .replace(/&lt;(\/?[ibu])&gt;/gi, '<$1>').replace(/\n/g, '<br>');
function showSub(x) {
  const el = $('pvSubs');
  const h = subHtml(x);
  if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h ? `<span>${h}</span>` : ''; }
  el.hidden = !h;
}
async function loadSubs(P, i) {
  P.strack = i;
  P.subs = null;
  clearInterval(P.subT);
  setSubText(P, '');
  if (i >= 0) {
    if (P.subCache.has(i)) P.subs = P.subCache.get(i);
    else {
      P.subLoading = i;
      renderTrackMenu();
      try {
        // Un second décodeur s'en charge : le son du film n'est jamais ralenti
        if (!P.sw) { P.sw = new MediaWorker(); P.swOpen = P.sw.call('open', { file: P.file }); }
        await P.swOpen;
        const cues = parseSrt(await P.sw.call('subs', { track: i }));
        P.subCache.set(i, cues);
        if (party === P && P.strack === i) P.subs = cues;
      } catch { if (party === P) toast('Sous-titres indisponibles'); }
      if (P.subLoading === i) P.subLoading = null;
    }
    if (party === P && P.subs) P.subT = setInterval(() => subTick(P), 50);
  }
  if (party === P) renderTrackMenu();
}
function setSubText(P, x) {
  if (P.subText === x) return;
  P.subText = x;
  showSub(x);
  const m = JSON.stringify({ k: 'sub', x });
  for (const L of P.links.values()) linkSendRaw(L, m);
}
function subTick(P) {
  if (party !== P || !P.subs) return;
  const t = pvMain.currentTime;
  const c = P.subs;
  let i = P.subI || 0;
  if (i >= c.length || c[i].s > t) i = 0;
  while (i < c.length - 1 && c[i + 1].s <= t) i++;
  P.subI = i;
  setSubText(P, c[i] && c[i].s <= t && t < c[i].e ? c[i].x : '');
}
function renderTrackMenu() {
  const P = party;
  const m = $('pvTrackMenu');
  $('pvTracks').hidden = P?.role !== 'host';
  if (!P || P.role !== 'host') return;
  const info = P.info;
  if (!info) { m.innerHTML = '<p>Analyse du fichier…</p>'; return; }
  const a = info.audio.map((s, i) => `<button type="button" data-atrack="${i}" class="${i === P.atrack ? 'on' : ''}">${esc(trackLabel(s, i))}</button>`).join('') || '<p>Aucune piste son</p>';
  const s = `<button type="button" data-strack="-1" class="${P.strack < 0 ? 'on' : ''}">Aucun</button>` + info.subs.map((x, i) =>
    `<button type="button" data-strack="${i}" class="${i === P.strack ? 'on' : ''}"${x.text ? '' : ' disabled'}>${esc(trackLabel(x, i))}${x.text ? '' : ' (image, non pris en charge)'}${P.subLoading === i ? ' · préparation…' : ''}</button>`).join('');
  m.innerHTML = `<b>🔊 Langue du film</b>${a}<b>💬 Sous-titres</b>${s}`;
}
$('pvTracks').addEventListener('click', (e) => { e.stopPropagation(); renderTrackMenu(); $('pvTrackMenu').hidden = !$('pvTrackMenu').hidden; pvWake(); });
$('pvTrackMenu').addEventListener('click', (e) => {
  e.stopPropagation();
  const P = party;
  const a = e.target.closest('[data-atrack]'), s = e.target.closest('[data-strack]');
  if (a) setAudioTrack(+a.dataset.atrack);
  else if (s && P?.role === 'host' && +s.dataset.strack !== P.strack) loadSubs(P, +s.dataset.strack);
});
document.addEventListener('pointerdown', (e) => { if (!e.target.closest?.('#pvTrackMenu, #pvTracks')) $('pvTrackMenu').hidden = true; });

// --- fin du film à deux : on reste en appel normal au lieu de couper net ---
function partyToCall(L, id) {
  const P = party;
  if (!P || P.links.get(L.pk) !== L || !L.up || call || !PARTY_RE.test(id)) return false;
  P.links.delete(L.pk);
  L.timers.forEach(clearTimeout);
  clearTimeout(L.dropT);
  for (const t of [L.tr.mv, L.tr.ma]) t?.sender.replaceTrack(null).catch(() => {});
  const c = call = { id, peer: L.pk, role: P.role === 'host' ? 'caller' : 'callee', video: false, facing: P.facing, state: 'active',
    pc: L.pc, dc: L.dc, stream: P.mic || new MediaStream(), cam: P.cam, vt: L.tr.cam, at: L.tr.mic, startAt: Date.now(), timers: [],
    muted: !!P.muted || !micTrack(), rMuted: !!L.muted, rCam: !!L.cam, usedVideo: !!(P.cam || L.cam), answered: true, gotOffer: true };
  P.mic = null;   // le micro et la caméra passent à l'appel : la fin de la soirée ne les coupe pas
  P.cam = null;
  L.dc.onmessage = (ev) => onCallCtl(c, ev);
  L.dc.onopen = null;
  L.dc.onclose = null;
  L.pc.ontrack = null;
  L.pc.onconnectionstatechange = () => onPcState(L.pc);
  L.pc.oniceconnectionstatechange = () => onPcState(L.pc);
  const au = $('callAudio');
  au.srcObject = L.audio?.srcObject || null;
  au.play().catch(() => {});
  if (L.audio) { L.audio.srcObject = null; L.audio.remove(); }
  L.meter?.stop();
  const rt = L.tr.mic?.receiver.track;
  c.meter = rt ? meter(rt, (on) => { if (call === c) $('callScreen').classList.toggle('speaking', on); }) : null;
  $('callRemote').srcObject = L.tr.cam ? new MediaStream([L.tr.cam.receiver.track]) : null;
  $('callRemote').play().catch(() => {});
  $('callLocal').srcObject = c.cam ? new MediaStream([c.cam]) : null;
  c.clock = setInterval(updateCallClock, 1000);
  return true;
}
function finishToCall(L, id) {
  if (!partyToCall(L, id)) return false;
  leaveParty('');
  showCall();
  callCtl();
  toast('🎬 Fin du film · vous restez en appel');
  return true;
}

// ---------- YouTube ensemble : chacun lit la vidéo chez soi, calée sur une horloge commune ----------
// L'état (lecture, position, heure de départ) vient de la personne qui a lancé ; chaque lecteur le suit.
const YT_ID = /^[\w-]{11}$/;
function ytId(s) {
  s = String(s || '').trim();
  if (YT_ID.test(s)) return s;
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s);
    const h = u.hostname.replace(/^(www|m|music)\./, '');
    let id = '';
    if (h === 'youtu.be') id = u.pathname.slice(1, 12);
    else if (h === 'youtube.com' || h === 'youtube-nocookie.com') id = u.searchParams.get('v') || (u.pathname.match(/^\/(?:shorts|embed|live|v)\/([\w-]{11})/) || [])[1] || '';
    return YT_ID.test(id) ? id : '';
  } catch { return ''; }
}
function ytStartOf(s) {
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s);
    const t = u.searchParams.get('t') || u.searchParams.get('start') || '';
    const m = t.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
    return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0;
  } catch { return 0; }
}
function firstYt(text) {
  if (!/youtu/i.test(text)) return '';
  for (const m of String(text).matchAll(/(?:https?:\/\/)?(?:www\.|m\.|music\.)?(?:youtube\.com|youtube-nocookie\.com|youtu\.be)\/[^\s<>"']+/gi)) { const id = ytId(m[0]); if (id) return id; }
  return '';
}
async function ytFetchTitle(vid) { return (await ytMeta(vid)).title || ''; }
let ytApi = null;
function loadYT() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!ytApi) {
    ytApi = new Promise((res, rej) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { try { prev?.(); } catch {} res(window.YT); };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = () => { ytApi = null; rej(new Error('yt')); };
      document.head.append(s);
    });
  }
  return ytApi;
}
// Heure commune = heure de la personne qui a lancé (les autres mesurent l'écart avec leur horloge)
const hnow = () => Date.now() + (party?.role === 'viewer' ? party.off || 0 : 0);
const ytPosAt = (ys, T) => (ys.playing ? ys.t + Math.max(0, T - ys.at) / 1000 : ys.t);
async function ytMount(P) {
  const YT = await loadYT();
  if (party !== P) return;
  $('pvYTBox').innerHTML = '<div id="pvYT"></div>';
  P.loadedVid = P.ys.vid;
  await new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error('timeout')), 20000);
    P.yp = new YT.Player('pvYT', {
      host: 'https://www.youtube.com',
      videoId: P.ys.vid,
      width: '100%',
      height: '100%',
      playerVars: { autoplay: 0, controls: 0, disablekb: 1, fs: 0, rel: 0, playsinline: 1, iv_load_policy: 3, modestbranding: 1, start: Math.floor(P.ys.t || 0), origin: location.origin },
      events: {
        onReady: () => { clearTimeout(t); P.ypReady = true; try { P.yp.setVolume(Math.round((P.vol ?? 1) * 100)); } catch {} res(); },
        onStateChange: (e) => onYtState(P, e.data),
        onError: (e) => onYtError(P, e.data),
      },
    });
  });
}
function onYtState(P, s) {
  if (party !== P) return;
  if (s === 1 && P.needTap) { P.needTap = false; renderParty(); }
  // Fin de la vidéo chez la personne qui a lancé : tout le monde s'arrête
  if (s === 0 && P.role === 'host' && P.ys.playing) {
    const dur = P.yp.getDuration?.() || P.ys.t;
    P.ys = { vid: P.ys.vid, playing: false, t: dur, at: Date.now() };
    P.playing = false;
    broadcastSt('ended', pk);
    flashParty('ended', pk);
    renderParty();
  }
}
function onYtError(P, code) {
  if (party !== P) return;
  toast(code === 101 || code === 150 ? 'Cette vidéo ne peut pas être regardée ici (bloquée par YouTube)' : code === 100 ? 'Vidéo introuvable ou privée' : 'Erreur de lecture YouTube');
}
// Chaque lecteur (y compris celui de la personne qui a lancé) suit l'état commun
function ytSync(P) {
  const y = P.yp;
  if (!P.ypReady || !y?.getPlayerState || !P.ys?.vid) return;
  const ys = P.ys, T = hnow();
  const target = ytPosAt(ys, T);
  if (P.loadedVid !== ys.vid) { P.loadedVid = ys.vid; P.cuedAt = target; y.cueVideoById({ videoId: ys.vid, startSeconds: target }); return; }
  const st = y.getPlayerState(), cur = y.getCurrentTime() || 0;
  if (P.role === 'host' && P.title === 'Vidéo YouTube') { const tt = cleanTitle(y.getVideoData?.().title); if (tt) { P.title = tt; broadcastSt(); renderParty(); } }
  if (!ys.playing) {
    clearTimeout(P.ytGo);
    if (st === 1 || st === 3) y.pauseVideo();
    if (Math.abs(cur - target) > 0.25) {
      // Pas encore lancée : on la « prépare » au bon endroit sans la démarrer
      if (st === 5 || st === -1) { if (Math.abs((P.cuedAt ?? -1) - target) > 0.25) { P.cuedAt = target; y.cueVideoById({ videoId: ys.vid, startSeconds: target }); } }
      else y.seekTo(target, true);
    }
    return;
  }
  // Départ programmé : tout le monde se cale au même point et démarre au même instant
  if (T < ys.at) {
    if (st === 1) y.pauseVideo();
    if (Math.abs(cur - ys.t) > 0.25 && st !== 5 && st !== -1) y.seekTo(ys.t, true);
    clearTimeout(P.ytGo);
    P.ytGo = setTimeout(() => { if (party === P && P.ys === ys) { if (Math.abs(y.getCurrentTime() - ys.t) > 0.3) y.seekTo(ys.t, true); y.playVideo(); } }, ys.at - T);
    return;
  }
  const dur = y.getDuration?.() || 0;
  if (st === 0 || (dur && target >= dur - 0.3)) return;
  if (st !== 1 && st !== 3) {
    if (!P.playAsk || Date.now() - P.playAsk > 1500) {
      y.seekTo(target + (P.lead || 0.15), true);
      y.playVideo();
      P.playAsk = P.playAsk || Date.now();
    }
    // Le navigateur bloque la lecture automatique : il faut toucher la vidéo une fois
    if (P.playAsk && Date.now() - P.playAsk > 3000 && !P.needTap) { P.needTap = true; renderParty(); }
    return;
  }
  P.playAsk = 0;
  if (st === 3) return;
  const err = cur - target;
  // Après un recalage, on apprend combien de temps YouTube met à repartir
  if (P.measureAt && Date.now() > P.measureAt) { P.lead = Math.max(0, Math.min(1.5, (P.lead || 0.15) - err * 0.7)); P.measureAt = 0; }
  if (Math.abs(err) > 0.3 && Date.now() - (P.lastSeek || 0) > 2000) {
    P.lastSeek = Date.now();
    P.measureAt = Date.now() + 1200;
    y.seekTo(target + (err < 0 ? (P.lead || 0.15) : 0), true);
  }
}
// Pause = tout le monde revient au plus en retard (3 s maximum)
function ytPauseAt(P, cur, T) {
  let x = cur;
  const mine = P.yp?.getCurrentTime?.();
  if (Number.isFinite(mine) && mine > 0) x = Math.min(x, mine);
  for (const L of P.links.values()) if (L.pos && T - L.pos.T < 3000) x = Math.min(x, L.pos.p + (T - L.pos.T) / 1000);
  return Math.max(0, cur - 3, x);
}
function hostYt(a, by = pk, t = NaN, v = '') {
  const P = party;
  if (P?.role !== 'host' || P.kind !== 'yt') return;
  const T = Date.now(), ys = P.ys, cur = ytPosAt(ys, T);
  const dur = P.yp?.getDuration?.() || 0;
  if (a === 'play') {
    if (ys.playing) return;
    P.ys = { vid: ys.vid, playing: true, t: dur && ys.t >= dur - 0.5 ? 0 : ys.t, at: T + 700 };
    P.started = true;
  } else if (a === 'pause') {
    if (!ys.playing) return;
    P.ys = { vid: ys.vid, playing: false, t: ytPauseAt(P, cur, T), at: T };
  } else if (a === 'seek' && Number.isFinite(t)) {
    P.ys = { vid: ys.vid, playing: ys.playing, t: Math.max(0, dur ? Math.min(t, dur - 0.5) : t), at: T + (ys.playing ? 700 : 0) };
  } else if (a === 'video' && YT_ID.test(v || '') && v !== ys.vid) {
    P.ys = { vid: v, playing: false, t: 0, at: T };
    P.started = false;
    P.title = 'Vidéo YouTube';
    ytFetchTitle(v).then((tt) => { if (party === P && P.ys.vid === v && tt) { P.title = tt; broadcastSt(); renderParty(); } });
  } else return;
  P.playing = P.ys.playing;
  broadcastSt(a, by);
  flashParty(a, by);
  renderParty();
  ytSync(P);
}
function ysMsg(a, by) {
  const P = party;
  return { k: 'ys', vid: P.ys.vid, playing: !!P.ys.playing, t: +P.ys.t.toFixed(3), at: P.ys.at, title: P.title, a: a || '', by: by || '', n: P.n };
}
function onYs(d) {
  const P = party;
  if (!YT_ID.test(d.vid || '') || !Number.isFinite(+d.t) || !Number.isFinite(+d.at)) return;
  P.ys = { vid: d.vid, playing: !!d.playing, t: +d.t, at: +d.at };
  if (typeof d.title === 'string' && d.title) P.title = cleanTitle(d.title);
  P.playing = P.ys.playing;
  P.started = d.a === 'video' ? false : P.started || P.ys.playing || P.ys.t > 0.5;
  if (!P.gotSt) { P.gotSt = true; P.lastN = d.n; }
  else if (d.a && d.n !== P.lastN) { P.lastN = d.n; flashParty(d.a, d.by); }
  renderParty();
  ytSync(P);
}
// Écart d'horloge avec la personne qui a lancé (on garde la mesure au trajet le plus court)
function ytPing(L) { if (L?.up) linkSend(L, { k: 'ping', c: Date.now() }); }
function onPong(P, d) {
  const n = Date.now(), rtt = n - +d.c;
  if (!(rtt >= 0 && rtt < 5000) || !Number.isFinite(+d.h)) return;
  if (P.bestRtt === undefined || rtt <= P.bestRtt * 1.3 || n - (P.offAt || 0) > 60000) {
    P.bestRtt = Math.min(P.bestRtt ?? rtt, rtt);
    P.off = +d.h + rtt / 2 - n;
    P.offAt = n;
  }
}
function ytReportPos(P) {
  const L = P.links.get(P.host);
  const y = P.yp;
  if (!L?.up || !P.ypReady || !P.ys?.playing || y.getPlayerState?.() !== 1) return;
  linkSend(L, { k: 'pos', p: +y.getCurrentTime().toFixed(3), T: hnow() });
}
async function startYtParty(vid, start = 0) {
  if (!YT_ID.test(vid)) return;
  if (party) { if (party.kind === 'yt') { partyCmd('video', NaN, vid); openPartyScreen(); } else toast('Termine d’abord la soirée film'); return; }
  if (call) { toast('Raccroche d’abord'); return; }
  if (!profile.nick) { openProfile(); return; }
  if (!window.RTCPeerConnection || !navigator.mediaDevices?.getUserMedia) { toast('Ça ne marche pas sur ce navigateur'); return; }
  $('partyModal').hidden = true;
  unlockAudio();
  if (rec.state !== 'idle') recStop(false);
  vp.audio.pause();
  const id = toHex(crypto.getRandomValues(new Uint8Array(8)));
  const P = party = newParty({ id, host: pk, title: 'Vidéo YouTube', role: 'host', kind: 'yt' });
  P.ys = { vid, playing: false, t: Math.max(0, +start || 0), at: Date.now() };
  showParty();
  setBusy('Chargement de YouTube…');
  const [ok, title] = await Promise.all([ytMount(P).then(() => true, () => false), ytFetchTitle(vid)]);
  if (party !== P) return;
  if (!ok) { leaveParty(); toast('YouTube ne se charge pas (réseau ?)'); return; }
  P.title = title || cleanTitle(P.yp.getVideoData?.().title) || 'Vidéo YouTube';
  try { P.mic = await getMic(); } catch { toast('Micro refusé : tu peux regarder sans parler'); }
  if (party !== P) { P.mic?.getTracks().forEach((t) => t.stop()); return; }
  setMyMeter();
  const evt = sign(KIND_ACTION, { type: 'party', party: id, title: P.title, n: profile.nick, yt: vid });
  parties.set(id, { id, host: pk, title: P.title, at: evt.created_at, end: 0, yt: vid });
  addAction({ id: evt.id, at: evt.created_at, pk, type: 'party', n: profile.nick, party: id, title: P.title });
  publish(evt).then(() => notifyOthers(evt)).catch(() => toast('Annonce non envoyée (réseau ?)'));
  sendPresence();
  P.busy = '';
  P.loop = setInterval(partyTick, 200);
  setMediaSession(true);
  renderParty();
  updatePartyBanner();
}
function watchYt(vid, start = 0) {
  if (party?.kind === 'yt') { partyCmd('video', NaN, vid); openPartyScreen(); return; }
  startYtParty(vid, start);
}
// Lien YouTube collé dans la fenêtre « Regarder ensemble »
$('ytUrl').addEventListener('input', () => {
  const id = ytId($('ytUrl').value);
  $('ytGo').disabled = !id;
  const pv = $('ytPrev');
  if (!id) { pv.hidden = true; pv.dataset.id = ''; return; }
  if (pv.dataset.id === id) return;
  pv.dataset.id = id;
  pv.innerHTML = `<img src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt=""><span>Vidéo YouTube</span>`;
  pv.hidden = false;
  ytFetchTitle(id).then((t) => { if (t && pv.dataset.id === id) pv.querySelector('span').textContent = t; });
});
$('ytForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('ytUrl').value, id = ytId(v);
  if (!id) return;
  $('partyModal').hidden = true;
  if ($('partyModal').dataset.change) { partyCmd('video', NaN, id); return; }
  startYtParty(id, ytStartOf(v));
});
$('partyTabs').addEventListener('click', (e) => { const b = e.target.closest('[data-ptab]'); if (b) setPartyTab(b.dataset.ptab); });
function setPartyTab(t) {
  for (const b of $('partyTabs').children) b.classList.toggle('on', b.dataset.ptab === t);
  $('ytForm').hidden = t !== 'yt';
  $('partyForm').hidden = t !== 'file';
}
for (const b of document.querySelectorAll('[data-pclose]')) b.addEventListener('click', () => { $('partyModal').hidden = true; });

// ---------- Interface façon YouTube : accueil, recherche, « à suivre » ----------
const ytInfo = new Map();     // id -> { title, ch, len, views, ago }
const ytCache = new Map();    // requête -> résultats
const clip = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
async function ytMeta(id) {
  if (ytInfo.get(id)?.title) return ytInfo.get(id);
  let m = { title: '', ch: '' };
  try {
    const r = await Promise.race([fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + id)}`), new Promise((_, rej) => setTimeout(rej, 4000))]);
    if (r.ok) { const d = await r.json(); m = { title: clip(d.title, 150), ch: clip(d.author_name, 60) }; }
  } catch {}
  if (m.title) ytInfo.set(id, { ...ytInfo.get(id), ...m });
  return { id, ...m };
}
async function ytQuery(params) {
  if (ytCache.has(params)) return ytCache.get(params);
  const r = await relayFetch('/yt?' + params);
  const d = await r.json();
  const list = (Array.isArray(d.results) ? d.results : []).filter((v) => YT_ID.test(v?.id || '')).map((v) => ({
    id: v.id, title: clip(v.title, 150), ch: clip(v.ch, 60), len: clip(v.len, 10), views: clip(v.views, 30), ago: clip(v.ago, 30), live: !!v.live }));
  for (const v of list) ytInfo.set(v.id, v);
  if (list.length) ytCache.set(params, list);
  return list;
}
const ytFill = async (id) => ({ id, ...(ytInfo.get(id) || await ytMeta(id)) });
function ytHist() { try { return (JSON.parse(store.get('bavard.ythist') || '[]') || []).filter((v) => YT_ID.test(v?.id || '')); } catch { return []; } }
async function addYtHist(id) {
  const v = await ytFill(id);
  const h = ytHist().filter((x) => x.id !== id);
  h.unshift({ id, title: v.title || '', ch: v.ch || '', len: v.len || '' });
  store.set('bavard.ythist', JSON.stringify(h.slice(0, 40)));
}
// Vidéos YouTube envoyées dans le chat (les plus récentes d'abord)
function ytShared() {
  const ids = [];
  for (const m of sortedMessages().reverse()) {
    if (isDeleted(m)) continue;
    const id = firstYt(textOf(m) || '');
    if (id && !ids.includes(id)) ids.push(id);
    if (ids.length >= 24) break;
  }
  return ids;
}
function ytCardHtml(v, row = false) {
  const views = v.views && !/vue/i.test(v.views) ? `${v.views} vues` : v.views;
  const sub = [views, v.ago].filter(Boolean).join(' · ');
  const now = party?.kind === 'yt' && party.ys?.vid === v.id;
  return `<button type="button" class="ytc${row ? ' row' : ''}${now ? ' now' : ''}" data-ytv="${v.id}" title="${esc(v.title || '')}">
    <span class="ytc-th"><img src="https://i.ytimg.com/vi/${v.id}/${row ? 'mqdefault' : 'hqdefault'}.jpg" alt="" loading="lazy">${v.live ? '<i class="live">EN DIRECT</i>' : v.len ? `<i>${esc(v.len)}</i>` : ''}${now ? '<em>En cours</em>' : ''}</span>
    <span class="ytc-tx"><b>${esc(v.title || 'Vidéo YouTube')}</b>${v.ch ? `<small>${esc(v.ch)}</small>` : ''}${sub ? `<small>${esc(sub)}</small>` : ''}</span></button>`;
}
const ytSkeleton = (n, row) => Array.from({ length: n }, () => `<div class="ytc sk${row ? ' row' : ''}"><span class="ytc-th"></span><span class="ytc-tx"><b></b><small></small></span></div>`).join('');
const ytFail = '<p class="yt-empty">YouTube ne répond pas pour l’instant. Réessaie dans un moment.</p>';

// --- accueil ---
const YT_CHIPS = [['home', 'Accueil'], ['q:musique clip officiel', 'Musique'], ['q:gaming fr', 'Jeux vidéo'], ['q:humour sketch', 'Humour'],
  ['q:bande annonce film vf', 'Cinéma'], ['q:résumé match', 'Sport'], ['q:actualité france', 'Actus'], ['shared', 'Partagées dans le chat'], ['hist', 'Déjà regardées']];
let ythKind = 'home', ythReq = 0;
function openYtHome() {
  if (call) { toast('Raccroche d’abord'); return; }
  if (!profile.nick) { openProfile(); return; }
  $('ythFilm').hidden = false;
  $('ytHome').hidden = false;
  closeDrawers?.();
  if (!$('ythGrid').children.length || ythKind === 'home') ythShow(ythKind);
  if (!isMobile()) setTimeout(() => $('ythQ').focus(), 60);
}
function closeYtHome() { $('ytHome').hidden = true; }
async function ythShow(kind, q = '') {
  ythKind = kind;
  const req = ++ythReq;
  $('ythChips').innerHTML = YT_CHIPS.map(([k, l]) => `<button type="button" class="${k === kind ? 'on' : ''}" data-ytchip="${esc(k)}">${l}</button>`).join('');
  const grid = $('ythGrid');
  grid.innerHTML = `<div class="yt-grid">${ytSkeleton(8)}</div>`;
  grid.scrollTop = 0;
  let sections = [];
  try {
    if (kind === 'search') sections = [[`Résultats pour « ${q} »`, await ytQuery('q=' + encodeURIComponent(q))]];
    else if (kind === 'shared') sections = [['Partagées dans le chat', await Promise.all(ytShared().map(ytFill))]];
    else if (kind === 'hist') sections = [['Déjà regardées ensemble', ytHist()]];
    else if (kind.startsWith('q:')) sections = [[YT_CHIPS.find((c) => c[0] === kind)?.[1] || '', await ytQuery('q=' + encodeURIComponent(kind.slice(2)))]];
    else {
      const shared = await Promise.all(ytShared().slice(0, 8).map(ytFill));
      const hist = ytHist().slice(0, 8);
      const seed = hist[0]?.id || shared[0]?.id;
      const reco = await (seed ? ytQuery('next=' + seed) : ytQuery('q=' + encodeURIComponent('vidéos populaires'))).catch(() => []);
      sections = [['Partagées dans le chat', shared], ['Déjà regardées ensemble', hist], [seed ? 'Recommandées pour vous' : 'Populaires', reco]];
    }
  } catch { if (req === ythReq) grid.innerHTML = ytFail; return; }
  if (req !== ythReq) return;
  const html = sections.filter(([, l]) => l.length).map(([t, l]) => `<h3>${esc(t)}</h3><div class="yt-grid">${l.map((v) => ytCardHtml(v)).join('')}</div>`).join('');
  grid.innerHTML = html || '<p class="yt-empty">Rien à afficher ici pour l’instant. Cherche une vidéo en haut !</p>';
}
$('ythChips').addEventListener('click', (e) => { const b = e.target.closest('[data-ytchip]'); if (b) { $('ythQ').value = ''; ythShow(b.dataset.ytchip); } });
$('ythForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('ythQ').value.trim();
  if (!v) { ythShow('home'); return; }
  const id = ytId(v);
  if (id && /youtu|^[\w-]{11}$/.test(v)) { closeYtHome(); watchYt(id, ytStartOf(v)); return; }
  $('ythQ').blur();
  ythShow('search', v);
});
$('ythGrid').addEventListener('click', (e) => { const c = e.target.closest('[data-ytv]'); if (c) { closeYtHome(); watchYt(c.dataset.ytv); } });
$('ythClose').addEventListener('click', closeYtHome);
$('ythFilm').addEventListener('click', () => { closeYtHome(); openPartyModal(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('ytHome').hidden) closeYtHome(); });

// --- à côté du lecteur : la vidéo en cours, la recherche et « à suivre » ---
let pvsTab = 'next', pvsReq = 0, pvsQ = '';
async function pvsShow(tab, q) {
  const P = party;
  if (P?.kind !== 'yt') return;
  pvsTab = tab;
  if (q) pvsQ = q;
  $('pvsTabs').querySelector('[data-pvst="search"]').hidden = !pvsQ;
  for (const b of $('pvsTabs').children) b.classList.toggle('on', b.dataset.pvst === tab);
  const req = ++pvsReq;
  const list = $('pvsList');
  list.innerHTML = ytSkeleton(6, true);
  let items = [];
  try {
    if (tab === 'next') items = await ytQuery('next=' + P.ys.vid);
    else if (tab === 'search') items = await ytQuery('q=' + encodeURIComponent(pvsQ));
    else if (tab === 'shared') items = await Promise.all(ytShared().map(ytFill));
    else items = ytHist();
  } catch { if (req === pvsReq) list.innerHTML = ytFail; return; }
  if (req !== pvsReq || party !== P) return;
  list.innerHTML = items.map((v) => ytCardHtml(v, true)).join('') || `<p class="yt-empty">${tab === 'shared' ? 'Aucune vidéo YouTube envoyée dans le chat pour l’instant.' : tab === 'hist' ? 'Rien regardé ensemble pour l’instant.' : 'Aucune vidéo trouvée.'}</p>`;
}
async function pvsNow(P) {
  const id = P.ys.vid;
  $('pvsTitle').textContent = P.title !== 'Vidéo YouTube' ? P.title : (ytInfo.get(id)?.title || 'Vidéo YouTube');
  $('pvsCh').textContent = ytInfo.get(id)?.ch || '';
  const v = await ytFill(id);
  if (party !== P || P.ys.vid !== id) return;
  if (v.title && P.title === 'Vidéo YouTube') $('pvsTitle').textContent = v.title;
  const views = v.views && !/vue/i.test(v.views) ? `${v.views} vues` : v.views;
  $('pvsCh').textContent = [v.ch, views, v.ago].filter(Boolean).join(' · ');
}
// Appelé à chaque rendu : nouvelle vidéo -> infos, « à suivre » et historique à jour
function ytWatchUpdate(P) {
  if (P.kind !== 'yt' || !P.ys?.vid || P.shownVid === P.ys.vid) return;
  P.shownVid = P.ys.vid;
  pvsNow(P);
  if (pvsTab === 'next') pvsShow('next');
  else for (const c of $('pvsList').querySelectorAll('.ytc')) c.classList.toggle('now', c.dataset.ytv === P.ys.vid);
  addYtHist(P.ys.vid);
}
$('pvsTabs').addEventListener('click', (e) => { const b = e.target.closest('[data-pvst]'); if (b) pvsShow(b.dataset.pvst); });
$('pvsForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('pvsQ').value.trim();
  if (!v) return;
  const id = ytId(v);
  $('pvsQ').blur();
  if (id && /youtu|^[\w-]{11}$/.test(v)) { $('pvsQ').value = ''; partyCmd('video', NaN, id); return; }
  pvsShow('search', v);
});
$('pvSide').addEventListener('click', (e) => {
  const c = e.target.closest('[data-ytv]');
  if (c && party?.kind === 'yt' && c.dataset.ytv !== party.ys?.vid) { partyCmd('video', NaN, c.dataset.ytv); if (isMobile()) $('partyScreen').scrollTo?.({ top: 0, behavior: 'smooth' }); }
  const r = e.target.closest('[data-pvr]');
  if (r) sendReact(r.dataset.pvr);
});

// --- lancer (admin) ---
function openPartyModal(change = false) {
  if (party && !change) { openPartyScreen(); return; }
  if (call) { toast('Raccroche d’abord'); return; }
  if (!profile.nick) { openProfile(); return; }
  $('partyModal').dataset.change = change ? '1' : '';
  $('ytUrl').value = '';
  $('ytPrev').hidden = true;
  $('ytPrev').dataset.id = '';
  $('ytGo').disabled = true;
  $('ytGo').textContent = change ? 'Mettre cette vidéo' : 'Lancer';
  $('partyTabs').hidden = true;
  setPartyTab(change ? 'yt' : 'file');
  setTimeout(() => $('ytUrl').focus(), 60);
  $('partyFile').value = '';
  $('partyTitle').value = '';
  $('partyGo').disabled = true;
  $('partyFileName').textContent = '📂 Choisir une vidéo (.mp4…)';
  $('partyModal').hidden = false;
}
$('partyBtn').addEventListener('click', () => (party ? openPartyScreen() : openYtHome()));
$('partyCancel').addEventListener('click', () => { $('partyModal').hidden = true; });
$('partyModal').addEventListener('click', (e) => { if (e.target === $('partyModal')) $('partyModal').hidden = true; });
// « Game.Of.Thrones.S06E01.MULTi.[1080p].BluRay.x264-PopHD.mkv » -> « Game Of Thrones S06E01 »
const niceName = (f) => {
  let n = f.name.replace(/\.[^.]+$/, '').replace(/[._]+/g, ' ').replace(/\s*[[(][^\])]*[\])]\s*/g, ' ');
  const ep = n.match(/^(.*?\bS\d{1,2}\s?E\d{1,3}\b)/i);
  n = ep ? ep[1] : n.replace(/\b(MULTi|VFF|VFQ|VFI|VOSTFR|TRUEFRENCH|FRENCH|SUBFRENCH|2160p|1080p|720p|480p|4K|UHD|BluRay|BDRip|BRRip|WEB-?DL|WEBRip|HDTV|DVDRip|x26[45]|H\s?26[45]|HEVC|10bit|HDR)\b.*$/i, '');
  return n.replace(/\s+/g, ' ').replace(/[\s-]+$/, '').trim() || f.name;
};
$('partyFile').addEventListener('change', () => {
  const f = $('partyFile').files[0];
  $('partyGo').disabled = !f;
  if (!f) return;
  $('partyFileName').textContent = `🎞️ ${f.name} · ${fmtSize(f.size)}`;
  if (!$('partyTitle').value.trim()) $('partyTitle').value = niceName(f);
});
$('partyForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = $('partyFile').files[0];
  if (f) startParty(f, cleanTitle($('partyTitle').value) || niceName(f) || 'Film');
});
async function startParty(file, title) {
  if (party || call) return;
  $('partyModal').hidden = true;
  unlockAudio();
  if (!actx || !window.RTCPeerConnection) { toast('Les soirées film ne marchent pas sur ce navigateur'); return; }
  const id = toHex(crypto.getRandomValues(new Uint8Array(8)));
  const P = party = newParty({ id, host: pk, title, role: 'host' });
  showParty();
  setBusy('Préparation du film…');
  P.url = URL.createObjectURL(file);
  try { await Promise.all([loadVideo(pvSrc, P.url), loadVideo(pvMain, P.url)]); } catch {}
  if (party !== P) return;
  if (!pvSrc.videoWidth) { leaveParty(); toast('Ce fichier ne se lit pas dans le navigateur (essaie un .mp4 en H.264)'); return; }
  // Le son du film part vers les spectateurs par WebAudio, sans sortir des haut-parleurs (l'admin entend sa copie)
  if (!movieNode) movieNode = actx.createMediaElementSource(pvSrc);
  P.dest = actx.createMediaStreamDestination();
  movieNode.connect(P.dest);
  P.ma = P.dest.stream.getAudioTracks()[0];
  P.mv = await grabMovieVideo(P);
  if (party !== P) return;
  if (!P.mv) { leaveParty(); toast('Diffusion impossible sur ce navigateur (essaie Chrome)'); return; }
  try { P.mv.contentHint = 'motion'; P.ma.contentHint = 'music'; } catch {}
  P.movie = new MediaStream([P.mv, P.ma]);
  P.file = file;
  P.probing = setupMedia(P, file).finally(() => { P.probing = null; if (party === P) renderParty(); });
  try { P.mic = await getMic(); } catch { toast('Micro refusé : tu peux regarder sans parler'); }
  if (party !== P) { P.mic?.getTracks().forEach((t) => t.stop()); return; }
  setMyMeter();
  const evt = sign(KIND_ACTION, { type: 'party', party: id, title, n: profile.nick });
  parties.set(id, { id, host: pk, title, at: evt.created_at, end: 0 });
  addAction({ id: evt.id, at: evt.created_at, pk, type: 'party', n: profile.nick, party: id, title });
  publish(evt).then(() => notifyOthers(evt)).catch(() => toast('Annonce non envoyée (réseau ?)'));
  sendPresence();
  pvMain.volume = P.vol;
  P.busy = '';
  P.loop = setInterval(partyTick, 200);
  setMediaSession(true);
  renderParty();
  updatePartyBanner();
}
// Changer d'épisode sans couper la soirée
async function changeEpisode(file) {
  const P = party;
  if (P?.role !== 'host' || !file) return;
  hostCmd('pause');
  const url = URL.createObjectURL(file);
  setBusy('Chargement de l’épisode…');
  try { await Promise.all([loadVideo(pvSrc, url), loadVideo(pvMain, url)]); } catch {}
  if (party !== P) { URL.revokeObjectURL(url); return; }
  P.busy = '';
  if (!pvSrc.videoWidth) { toast('Ce fichier ne se lit pas dans le navigateur'); return; }
  URL.revokeObjectURL(P.url);
  P.url = url;
  const old = P.mv;
  const t = await grabMovieVideo(P);
  if (party !== P || !t) return;
  try { t.contentHint = 'motion'; } catch {}
  P.mv = t;
  P.movie = new MediaStream([P.mv, P.ma]);
  for (const L of P.links.values()) L.tr.mv?.sender.replaceTrack(t).catch(() => {});
  if (old && old !== t) old.stop();
  P.title = cleanTitle(niceName(file)) || P.title;
  P.started = false;
  P.file = file;
  P.probing = setupMedia(P, file).finally(() => { P.probing = null; if (party === P) renderParty(); });
  broadcastSt('ep', pk);
  setMediaSession(true);
  renderParty();
}
$('pvEp').addEventListener('click', () => {
  if (party?.kind === 'yt') { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); $('pvsQ').focus(); $('pvsQ').scrollIntoView?.({ block: 'center', behavior: 'smooth' }); return; } $('pvEpFile').value = ''; $('pvEpFile').click(); });
$('pvEpFile').addEventListener('change', () => changeEpisode($('pvEpFile').files[0]));

// --- commandes : tout le monde peut mettre pause / reprendre / avancer, l'admin applique et diffuse ---
function hostCmd(a, by = pk, t = NaN) {
  const P = party;
  if (P?.role !== 'host') return;
  if (a === 'play') {
    if (pvSrc.ended) { pvSrc.currentTime = 0; pvMain.pause(); pvMain.currentTime = 0; }
    P.playing = true;
    P.started = true;
    applyD(P, false);   // le délai mesuré est pris maintenant, sans gêne
    P.playAt = Date.now();
    P.earlyFix = false;
    playSource(P);
  } else if (a === 'pause') {
    pvSrc.pause();
    applyD(P, false);
    // Resynchro à la pause : tout le monde se cale sur la position la plus proche du début
    // (ma copie, décalée comme chez les spectateurs) ; la diffusion renvoie exactement cette image
    const x = Math.min(pvSrc.currentTime, P.started && pvMain.currentTime > 0 ? pvMain.currentTime : pvSrc.currentTime);
    clearTimeout(P.stopT);
    pvMain.pause();
    pvSrc.currentTime = x;
    pvMain.currentTime = x;
    P.playing = false;
  } else if (a === 'seek' && Number.isFinite(t)) {
    const x = Math.max(0, Math.min(t, (pvSrc.duration || t + 1) - 0.2));
    applyD(P, false);
    P.playAt = Date.now();
    P.earlyFix = false;
    pvSrc.currentTime = x;
    // Ma copie repart du même point, après le délai des spectateurs
    pvMain.pause();
    pvMain.currentTime = x;
    // Son pas encore décodé à cet endroit : le film attend une seconde, pour tout le monde
    if (P.playing && P.audio && !P.audio.has(x)) { pvSrc.pause(); playSource(P); }
  } else return;
  broadcastSt(a, by);
  flashParty(a, by);
  renderParty();
}
async function playSource(P) {
  if (P.probing) { P.busy = 'Analyse du son du film…'; renderParty(); await P.probing; }
  if (party === P && P.audio && !P.audio.has(pvSrc.currentTime)) { P.busy = 'Chargement du son…'; renderParty(); await P.audio.ready(pvSrc.currentTime); }
  if (party !== P) return;
  if (P.busy) { P.busy = ''; renderParty(); }
  if (P.playing) pvSrc.play().catch(() => {});
}
function partyCmd(a, t, v) {
  const P = party;
  if (!P) return;
  if (P.role === 'host') { if (P.kind === 'yt') hostYt(a, pk, t, v); else hostCmd(a, pk, t); return; }
  const L = P.links.get(P.host);
  if (!L?.up) return;
  linkSend(L, { k: 'cmd', a, t: Number.isFinite(t) ? +t.toFixed(3) : undefined, v });
}
const togglePlay = () => partyCmd(partyPos().playing ? 'pause' : 'play');
function stMsg(a, by) {
  const P = party;
  if (P.kind === 'yt') return ysMsg(a, by);
  return { k: 'st', playing: !!P.playing, t: +(pvSrc.currentTime || 0).toFixed(3), dur: pvSrc.duration || 0, title: P.title, a: a || '', by: by || '', n: P.n, sub: P.subText || '' };
}
function broadcastSt(a, by) {
  const P = party;
  if (P?.role !== 'host') return;
  if (a) P.n++;
  const m = JSON.stringify(stMsg(a, by));
  for (const L of P.links.values()) linkSendRaw(L, m);
}
function onPartySt(d) {
  const P = party;
  P.st = { playing: !!d.playing, t: +d.t || 0, dur: +d.dur || 0, at: Date.now() };
  if (typeof d.title === 'string' && d.title) P.title = cleanTitle(d.title);
  if (typeof d.sub === 'string') showSub(d.sub);
  P.playing = P.st.playing;
  P.started = P.started || P.st.playing || P.st.t > 0.5;
  if (d.a === 'ep') P.started = P.st.playing;
  if (!P.gotSt) { P.gotSt = true; P.lastN = d.n; }
  else if (d.a && d.n !== P.lastN) { P.lastN = d.n; flashParty(d.a, d.by); }
  renderParty();
}
// Position affichée : l'admin voit sa copie (déjà décalée), un spectateur estime ce qu'il est en train de voir
function partyPos() {
  const P = party;
  if (!P) return { t: 0, dur: 0, playing: false };
  if (P.kind === 'yt') {
    const y = P.ypReady ? P.yp : null;
    return { t: y?.getCurrentTime?.() ?? (P.ys ? ytPosAt(P.ys, hnow()) : 0), dur: y?.getDuration?.() || 0, playing: !!P.ys?.playing };
  }
  if (P.role === 'host') return { t: pvMain.currentTime || 0, dur: pvSrc.duration || 0, playing: P.playing };
  const s = P.st;
  const t = s.playing ? s.t + (Date.now() - s.at) / 1000 - (P.lat || 0.3) : s.t;
  return { t: Math.max(0, s.dur ? Math.min(t, s.dur) : t), dur: s.dur, playing: s.playing };
}
function partyTick() {
  const P = party;
  if (!P) return;
  P.tick = (P.tick || 0) + 1;
  if (P.kind === 'yt') {
    ytSync(P);
    if (P.role === 'host') { if (P.tick % 8 === 0) broadcastSt(); }
    else { if (P.tick % 5 === 0) ytReportPos(P); if (P.tick % 50 === 0) ytPing(P.links.get(P.host)); }
    updatePartyTime();
    return;
  }
  if (P.role === 'host') {
    followSource(P);
    P.audio?.sync();
    if (P.tick % 5 === 0) broadcastSt();
  } else if (P.tick % 10 === 0) reportLatency(P);
  updatePartyTime();
}
// La copie de l'admin suit la diffusion avec exactement le délai des spectateurs (vitesse ajustée en douceur)
function followSource(P) {
  const S = pvSrc, V = pvMain, D = P.D;
  if (V.seeking || S.seeking) return;
  if (!P.playing || S.paused || S.ended) {
    const ts = S.currentTime;
    if (!V.paused) {
      // Tout le monde s'arrête sur la même image : celle où la diffusion s'est arrêtée
      const left = ts - V.currentTime;
      V.playbackRate = 1;
      clearTimeout(P.stopT);
      if (left <= 0.03 || left > 3) { V.pause(); V.currentTime = ts; }
      else P.stopT = setTimeout(() => { if (party === P && pvSrc.paused) { V.pause(); V.currentTime = pvSrc.currentTime; } }, left * 1000);
    } else if (Math.abs(V.currentTime - ts) > 0.04) V.currentTime = ts;
    return;
  }
  const target = S.currentTime - D;
  if (V.paused) {
    // Départ au bon moment, un peu en avance pour compenser le temps que met le navigateur à lancer la lecture
    const lag = P.vLag ?? 0.2;
    if (target - V.currentTime > 0.6) V.currentTime = target + 0.5;
    else if (target >= V.currentTime - lag) {
      V.playbackRate = P.audio ? S.playbackRate : 1;
      V.play().catch(() => {});
      P.vStartAt = Date.now();
    }
    return;
  }
  // Les deux lecteurs tournent sur la même horloge : une fois calés, ils le restent.
  // Aucun réglage de vitesse sur le son ; si jamais ça décroche, on se recale à l'arrêt (net, sans rembobinage audible).
  const err = V.currentTime - target;
  const rate = P.audio ? S.playbackRate : 1;
  if (V.playbackRate !== rate) V.playbackRate = rate;
  if (P.vStartAt && Date.now() - P.vStartAt > 1500) { P.vLag = Math.max(0, Math.min(0.8, (P.vLag ?? 0.2) - err * 0.8)); P.vStartAt = 0; }
  if (Math.abs(err) > 0.35 && Date.now() - (P.fixAt || 0) > 4000) { P.fixAt = Date.now(); V.pause(); V.currentTime = Math.max(0, target + 0.5); }
}
// Délai réel chez le spectateur : réseau + tampon anti-saccades + décodage
async function reportLatency(P) {
  const L = P.links.get(P.host);
  const rx = L?.tr?.mv?.receiver;
  if (!L?.up || !rx) return;
  let jb = 0, n = 0, dec = 0, fr = 0, rtt = 0;
  try {
    (await L.pc.getStats()).forEach((s) => {
      if (s.type === 'inbound-rtp' && s.kind === 'video' && (s.trackIdentifier === rx.track.id || s.mid === L.mids?.mv)) {
        jb = s.jitterBufferDelay || 0; n = s.jitterBufferEmittedCount || 0; dec = s.totalDecodeTime || 0; fr = s.framesDecoded || 0;
      }
      if (s.type === 'candidate-pair' && s.nominated && s.state === 'succeeded' && s.currentRoundTripTime) rtt = s.currentRoundTripTime;
    });
  } catch { return; }
  const p = L.prev;
  L.prev = { jb, n, dec, fr };
  if (!p || n <= p.n) return;
  const d = rtt / 2 + (jb - p.jb) / (n - p.n) + (fr > p.fr ? (dec - p.dec) / (fr - p.fr) : 0.01) + 0.03;
  if (!(d > 0 && d < 5)) return;
  P.lat = P.lat ? P.lat * 0.7 + d * 0.3 : d;
  linkSend(L, { k: 'lat', d: Math.round(P.lat * 1000) });
}
function updateD() {
  const P = party;
  if (P?.role !== 'host') return;
  const lats = [...P.links.values()].filter((L) => L.movie && L.up && L.lat).map((L) => L.lat);
  P.Dm = lats.length ? Math.max(...lats) : 0.3;
  // Au tout début de la lecture on se cale une fois ; ensuite on ne bouge plus (sauf gros écart),
  // le nouveau délai sera pris à la prochaine pause / reprise / avance
  const early = Date.now() - (P.playAt || 0) < 12000;
  if (Math.abs(P.Dm - P.D) > (early && !P.earlyFix ? 0.06 : 0.6)) { if (early) P.earlyFix = true; applyD(P, true); }
}
function applyD(P, live) {
  if (!P.Dm || Math.abs(P.Dm - P.D) < 0.005) return;
  P.D = P.Dm;
  P.audio?.setD(P.D);
  // Pendant la lecture : un seul petit recalage de ma copie
  if (live && P.playing && !pvSrc.paused) { pvMain.currentTime = Math.max(0, pvSrc.currentTime - P.D); P.fixAt = Date.now(); }
}

// --- connexions (une par personne : admin ↔ spectateur avec le film, spectateur ↔ spectateur pour la voix) ---
function linkSendRaw(L, s) { try { if (L.dc?.readyState === 'open') L.dc.send(s); } catch {} }
function linkSend(L, o) { linkSendRaw(L, JSON.stringify(o)); }
const myState = () => ({ k: 'me', mute: !!party?.muted || !micTrack(), cam: !!party?.cam });
function broadcastMe() { if (!party) return; const m = JSON.stringify(myState()); for (const L of party.links.values()) linkSendRaw(L, m); }
function sendRoster() {
  const P = party;
  if (P?.role !== 'host') return;
  const list = [...P.links.values()].filter((L) => L.up).map((L) => L.pk);
  for (const L of P.links.values()) linkSend(L, { k: 'roster', list });
}
function newLink(peer, offerer, movie) {
  const L = { pk: peer, offerer, movie, up: false, muted: false, cam: false, tr: {}, mids: null, timers: [], lat: 0 };
  party.links.set(peer, L);
  return L;
}
async function linkPC(L) {
  const P = party;
  const pc = new RTCPeerConnection({ iceServers: await iceServers(), bundlePolicy: 'max-bundle' });
  L.pc = pc;
  const dc = pc.createDataChannel('ctl', { negotiated: true, id: 0 });
  L.dc = dc;
  dc.onopen = () => {
    if (party !== P || P.links.get(L.pk) !== L) return;
    L.up = true;
    L.timers.forEach(clearTimeout);
    linkSend(L, myState());
    if (P.role === 'host') { linkSend(L, stMsg()); sendRoster(); }
    else if (P.kind === 'yt' && L.pk === P.host) for (const ms of [0, 300, 700, 1500]) setTimeout(() => ytPing(L), ms);
    if (P.role === 'host' || L.pk !== P.host) toast(`🍿 ${who(L.pk).n} a rejoint la soirée`);
    renderParty();
  };
  dc.onmessage = (ev) => onLinkMsg(L, ev.data);
  dc.onclose = () => dropLink(L, !L.bye);
  pc.ontrack = (ev) => onLinkTrack(L, ev);
  pc.onconnectionstatechange = () => {
    const s = pc.connectionState;
    if (s === 'failed') dropLink(L, true);
    else if (s === 'disconnected') { clearTimeout(L.dropT); L.dropT = setTimeout(() => { if (pc.connectionState === 'disconnected') dropLink(L, true); }, 10000); }
    else if (s === 'connected') clearTimeout(L.dropT);
  };
  return pc;
}
// Réglages « film » : H.264 (décodé par la puce des téléphones), gros débit, son stéréo haute qualité
function preferH264(t) {
  try {
    const send = RTCRtpSender.getCapabilities?.('video')?.codecs || [];
    const cs = (RTCRtpReceiver.getCapabilities?.('video')?.codecs || []).filter((c) => send.some((x) => x.mimeType === c.mimeType && (x.sdpFmtpLine || '') === (c.sdpFmtpLine || '')));
    const ok = (c) => /h264/i.test(c.mimeType) && /packetization-mode=1/.test(c.sdpFmtpLine || '');
    const h = cs.filter(ok).sort((a, b) => /profile-level-id=42e0/.test(b.sdpFmtpLine) - /profile-level-id=42e0/.test(a.sdpFmtpLine));
    if (h.length && t.setCodecPreferences) t.setCodecPreferences([...h, ...cs.filter((c) => !ok(c))]);
  } catch {}
}
function tuneSdp(sdp, { stereo, bitrate }) {
  let na = 0, nv = 0;
  return sdp.split(/\r\n(?=m=)/).map((sec) => {
    if (sec.startsWith('m=audio') && ++na === 2 && stereo) {
      const pt = (sec.match(/a=rtpmap:(\d+) opus\/48000/i) || [])[1];
      if (!pt) return sec;
      const add = 'stereo=1;sprop-stereo=1;maxaveragebitrate=256000;usedtx=0';
      const re = new RegExp(`a=fmtp:${pt} ([^\\r\\n]*)`);
      return re.test(sec)
        ? sec.replace(re, (m, p) => `a=fmtp:${pt} ${p.split(';').filter((x) => x && !/^(stereo|sprop-stereo|maxaveragebitrate|usedtx)=/.test(x.trim())).concat(add).join(';')}`)
        : sec.replace(new RegExp(`(a=rtpmap:${pt} [^\\r\\n]*)`), `$1\r\na=fmtp:${pt} ${add}`);
    }
    if (sec.startsWith('m=video') && ++nv === 2 && bitrate) {
      const add = 'x-google-start-bitrate=2500;x-google-max-bitrate=8000';
      for (const [, pt] of sec.matchAll(/a=rtpmap:(\d+) (?:VP8|VP9|H264|AV1)\/90000/gi)) {
        const re = new RegExp(`a=fmtp:${pt} ([^\\r\\n]*)`);
        sec = re.test(sec) ? sec.replace(re, (m, p) => `a=fmtp:${pt} ${p};${add}`) : sec.replace(new RegExp(`(a=rtpmap:${pt} [^\\r\\n]*)`), `$1\r\na=fmtp:${pt} ${add}`);
      }
    }
    return sec;
  }).join('\r\n');
}
async function tuneSenders(L) {
  const set = async (s, f) => { if (!s) return; try { const p = s.getParameters(); if (!p.encodings?.length) p.encodings = [{}]; f(p); await s.setParameters(p); } catch {} };
  const h = pvSrc.videoHeight || 1080;
  await set(L.tr.mv?.sender, (p) => Object.assign(p.encodings[0], { maxBitrate: 8000000, maxFramerate: 60, priority: 'high', networkPriority: 'high', scaleResolutionDownBy: h > 1080 ? h / 1080 : 1 }));
  await set(L.tr.mv?.sender, (p) => { p.degradationPreference = 'maintain-framerate'; });
  await set(L.tr.ma?.sender, (p) => Object.assign(p.encodings[0], { maxBitrate: 256000, priority: 'high', networkPriority: 'high' }));
}
async function linkOffer(L) {
  const P = party;
  const pc = await linkPC(L);
  if (party !== P || P.links.get(L.pk) !== L) { pc.close(); return; }
  L.tr.mic = pc.addTransceiver(micTrack() || 'audio', { direction: 'sendrecv', streams: P.mic ? [P.mic] : [] });
  L.tr.cam = pc.addTransceiver(P.cam || 'video', { direction: 'sendrecv' });
  if (L.movie) {
    L.tr.mv = pc.addTransceiver(P.mv, { direction: 'sendonly', streams: [P.movie] });
    L.tr.ma = pc.addTransceiver(P.ma, { direction: 'sendonly', streams: [P.movie] });
    preferH264(L.tr.mv);
  }
  const offer = await pc.createOffer();
  await pc.setLocalDescription({ type: 'offer', sdp: L.movie ? tuneSdp(offer.sdp, { stereo: true }) : offer.sdp });
  L.mids = {};
  for (const k in L.tr) L.mids[k] = L.tr[k].mid;
  await gathered(pc);
  if (party !== P || P.links.get(L.pk) !== L) return;
  signal(L.pk, { t: 'poffer', p: P.id, sdp: pc.localDescription.sdp, mids: L.mids });
  L.timers.push(setTimeout(() => { if (!L.up) dropLink(L, true); }, 25000));
}
async function linkAnswer(L, sdp, mids) {
  const P = party;
  const pc = await linkPC(L);
  if (party !== P || P.links.get(L.pk) !== L) { pc.close(); return; }
  L.mids = mids;
  await pc.setRemoteDescription({ type: 'offer', sdp });
  for (const t of pc.getTransceivers()) {
    const role = Object.keys(mids).find((k) => mids[k] === t.mid);
    if (!role) continue;
    L.tr[role] = t;
    if (role === 'mic') { t.direction = 'sendrecv'; await t.sender.replaceTrack(micTrack()); }
    else if (role === 'cam') { t.direction = 'sendrecv'; if (P.cam) await t.sender.replaceTrack(P.cam); }
    else {
      t.direction = 'recvonly';
      // Tampon un peu plus large pour le film : zéro saccade (le décalage est compensé chez l'admin)
      try { t.receiver.jitterBufferTarget = 400; } catch {}
      try { t.receiver.playoutDelayHint = 0.4; } catch {}
    }
  }
  const ans = await pc.createAnswer();
  await pc.setLocalDescription({ type: 'answer', sdp: L.movie ? tuneSdp(ans.sdp, { stereo: true }) : ans.sdp });
  await gathered(pc);
  if (party !== P || P.links.get(L.pk) !== L) return;
  signal(L.pk, { t: 'panswer', p: P.id, sdp: pc.localDescription.sdp });
  L.timers.push(setTimeout(() => { if (!L.up) dropLink(L, true); }, 25000));
}
async function onPartySignal(from, d) {
  if (!PARTY_RE.test(d.p) || from === pk) return;
  const P = party;
  if (d.t === 'pjoin') {
    if (P?.role !== 'host' || P.id !== d.p) { signal(from, { t: 'pno', p: d.p }); return; }
    const old = P.links.get(from);
    if (old) dropLink(old, false, true);
    const L = newLink(from, true, P.kind !== 'yt');
    try { await linkOffer(L); } catch { dropLink(L, true, true); }
    return;
  }
  if (!P || P.id !== d.p) return;
  if (d.t === 'pno') { if (P.role === 'viewer' && from === P.host) leaveParty('Cette soirée film est terminée'); return; }
  if (d.t === 'poffer' && typeof d.sdp === 'string' && d.mids && typeof d.mids === 'object') {
    if (P.role === 'host') return;
    const old = P.links.get(from);
    if (old) dropLink(old, false, true);
    const L = newLink(from, false, from === P.host && P.kind !== 'yt');
    try { await linkAnswer(L, d.sdp, d.mids); } catch { dropLink(L, true); }
  } else if (d.t === 'panswer' && typeof d.sdp === 'string') {
    const L = P.links.get(from);
    if (!L?.offerer || L.answered || !L.pc) return;
    L.answered = true;
    await L.pc.setRemoteDescription({ type: 'answer', sdp: L.movie ? tuneSdp(d.sdp, { stereo: true, bitrate: true }) : d.sdp });
    if (L.movie) tuneSenders(L);
  }
}
function onLinkTrack(L, ev) {
  const P = party;
  if (!P || P.links.get(L.pk) !== L) return;
  const mids = L.mids || {};
  const role = Object.keys(mids).find((k) => mids[k] === ev.transceiver?.mid);
  const t = ev.track;
  if (role === 'mic') {
    if (!L.audio) { L.audio = document.createElement('audio'); L.audio.autoplay = true; L.audio.setAttribute('playsinline', ''); $('pvAudios').append(L.audio); }
    L.audio.srcObject = new MediaStream([t]);
    L.audio.play().catch(() => {});
    L.meter?.stop();
    L.meter = meter(t, (on) => setSpeaking(L.pk, on));
  } else if (role === 'cam') {
    L.camStream = new MediaStream([t]);
    renderPeople();
  } else if ((role === 'mv' || role === 'ma') && P.role === 'viewer') {
    P.rm = P.rm || new MediaStream();
    P.rm.getTracks().filter((x) => x.kind === t.kind).forEach((x) => P.rm.removeTrack(x));
    P.rm.addTrack(t);
    if (pvMain.srcObject !== P.rm) { pvMain.removeAttribute('src'); pvMain.srcObject = P.rm; }
    pvMain.volume = P.vol ?? 1;
    pvMain.play().then(() => { P.needTap = false; renderParty(); }).catch(() => { P.needTap = true; renderParty(); });
  }
}
function onLinkMsg(L, raw) {
  const P = party;
  const d = parseJson(raw);
  if (!d || !P || P.links.get(L.pk) !== L) return;
  if (d.k === 'me') { L.muted = !!d.mute; L.cam = !!d.cam; renderPeople(); }
  else if (d.k === 're' && PARTY_REACTS.includes(d.e)) floatReact(d.e);
  else if (d.k === 'st' && P.role === 'viewer' && L.pk === P.host) onPartySt(d);
  else if (d.k === 'roster' && P.role === 'viewer' && L.pk === P.host && Array.isArray(d.list)) onRoster(d.list);
  else if (d.k === 'cmd' && P.role === 'host' && P.kind === 'yt' && ['play', 'pause', 'seek', 'video'].includes(d.a)) hostYt(d.a, L.pk, +d.t, typeof d.v === 'string' ? d.v : '');
  else if (d.k === 'cmd' && P.role === 'host' && ['play', 'pause', 'seek'].includes(d.a)) hostCmd(d.a, L.pk, +d.t);
  else if (d.k === 'ys' && P.role === 'viewer' && L.pk === P.host && P.kind === 'yt') onYs(d);
  else if (d.k === 'pos' && P.role === 'host' && Number.isFinite(+d.p) && Number.isFinite(+d.T)) L.pos = { p: +d.p, T: +d.T };
  else if (d.k === 'ping' && P.role === 'host') linkSend(L, { k: 'pong', c: d.c, h: Date.now() });
  else if (d.k === 'pong' && P.role === 'viewer' && L.pk === P.host) onPong(P, d);
  else if (d.k === 'lat' && P.role === 'host') { L.lat = Math.max(0.03, Math.min(2.5, (+d.d || 0) / 1000)); updateD(); }
  else if (d.k === 'end' && L.pk === P.host) leaveParty('La soirée film est terminée 🍿');
  else if (d.k === 'sub' && L.pk === P.host) showSub(typeof d.x === 'string' ? d.x : '');
  else if (d.k === 'tocall' && typeof d.id === 'string') finishToCall(L, d.id);
  else if (d.k === 'bye') { L.bye = true; dropLink(L); }
}
// Les spectateurs se connectent aussi entre eux pour se parler (le plus « petit » identifiant appelle l'autre)
function onRoster(list) {
  const P = party;
  for (const p of list) {
    if (!isId(p) || p === pk || p === P.host || P.links.has(p)) continue;
    if (pk < p) { const L = newLink(p, true, false); linkOffer(L).catch(() => dropLink(L, true, true)); }
  }
}
function dropLink(L, failed = false, silent = false) {
  const P = party;
  if (!P || P.links.get(L.pk) !== L) return;
  P.links.delete(L.pk);
  L.timers.forEach(clearTimeout);
  clearTimeout(L.dropT);
  L.meter?.stop();
  try { L.dc?.close(); } catch {}
  try { L.pc?.close(); } catch {}
  if (L.audio) { L.audio.srcObject = null; L.audio.remove(); }
  if (P.role === 'viewer' && L.pk === P.host && !silent) { leaveParty(L.up ? (failed ? 'Connexion à la soirée perdue' : 'La soirée film est terminée 🍿') : 'Impossible de rejoindre (réseau trop restrictif ?)'); return; }
  if (P.role === 'host') { sendRoster(); updateD(); }
  if (L.up && !silent) toast(`${who(L.pk).n} a quitté la soirée`);
  renderParty();
}

// --- rejoindre / quitter ---
async function joinParty(id) {
  const p = parties.get(id);
  if (party?.id === id) { openPartyScreen(); return; }
  if (!p || !partyLive(p)) { toast('Cette soirée film est terminée'); updatePartyBanner(); return; }
  if (party) { toast('Tu es déjà dans une soirée film'); return; }
  if (call) { toast('Raccroche d’abord pour rejoindre la soirée'); return; }
  if (!profile.nick) { openProfile(); return; }
  if (!window.RTCPeerConnection || !navigator.mediaDevices?.getUserMedia) { toast('Les soirées film ne marchent pas sur ce navigateur'); return; }
  unlockAudio();
  if (rec.state !== 'idle') recStop(false);
  vp.audio.pause();
  const P = party = newParty({ id, host: p.host, title: p.title, role: 'viewer', kind: p.yt ? 'yt' : 'film' });
  if (p.yt) {
    P.ys = { vid: p.yt, playing: false, t: 0, at: 0 };
    ytMount(P).catch(() => { if (party === P) toast('YouTube ne se charge pas (réseau ?)'); });
  } else {
    // Débloque la lecture du son sur iPhone (doit se faire pendant le clic)
    pvMain.muted = false;
    pvMain.play().catch(() => {});
  }
  showParty();
  renderParty();
  iceServers();
  try { P.mic = await getMic(); } catch { toast('Micro refusé : tu peux regarder sans parler'); }
  if (party !== P) { P.mic?.getTracks().forEach((t) => t.stop()); return; }
  setMyMeter();
  signal(p.host, { t: 'pjoin', p: id });
  P.timers.push(setTimeout(() => { if (party === P && !P.links.get(P.host)?.up) leaveParty('Impossible de rejoindre (soirée finie ou réseau trop restrictif)'); }, 35000));
  P.loop = setInterval(partyTick, 200);
  setMediaSession(true);
  renderParty();
  updatePartyBanner();
}
function leaveParty(msg) {
  const P = party;
  if (!P) return;
  party = null;
  if (P.role === 'host') {
    for (const L of P.links.values()) linkSend(L, { k: 'end' });
    const dur = Math.round((Date.now() - P.startAt) / 1000);
    if (parties.has(P.id)) {
      const evt = sign(KIND_ACTION, { type: 'partyend', party: P.id, dur, title: P.title, n: profile.nick });
      parties.get(P.id).end = { at: evt.created_at, dur };
      publish(evt).catch(() => {});
    }
  } else for (const L of P.links.values()) linkSend(L, { k: 'bye' });
  P.timers.forEach(clearTimeout);
  clearInterval(P.loop);
  clearTimeout(P.stopT);
  // Laisse partir les derniers messages avant de couper
  setTimeout(() => { for (const L of P.links.values()) { try { L.pc?.close(); } catch {} } }, 400);
  for (const L of P.links.values()) { L.timers.forEach(clearTimeout); clearTimeout(L.dropT); L.meter?.stop(); if (L.audio) { L.audio.srcObject = null; L.audio.remove(); } }
  P.meter?.stop();
  P.mic?.getTracks().forEach((t) => t.stop());
  P.cam?.stop();
  P.mv?.stop();
  P.audio?.destroy();
  P.mw?.stop();
  P.sw?.stop();
  clearInterval(P.subT);
  showSub('');
  $('pvTrackMenu').hidden = true;
  pvMain.muted = false;
  if (P.dest && movieNode) { try { movieNode.disconnect(P.dest); } catch {} }
  for (const el of [pvSrc, pvMain]) { el.pause(); el.playbackRate = 1; el.srcObject = null; el.removeAttribute('src'); el.load(); }
  clearTimeout(P.ytGo);
  try { P.yp?.destroy?.(); } catch {}
  $('pvYTBox').innerHTML = '';
  if (P.url) URL.revokeObjectURL(P.url);
  if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {});
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  setMediaSession(false);
  $('pvPeople').innerHTML = '';
  $('partyScreen').hidden = true;
  $('partyScreen').classList.remove('mini', 'idle');
  sendPresence();
  updatePartyBanner();
  queueRender();
  if (msg) toast(msg);
}
function setMyMeter() {
  const P = party;
  if (!P) return;
  P.meter?.stop();
  P.meter = meter(micTrack(), (on) => setSpeaking(pk, on));
}
async function partyMic() {
  const P = party;
  if (!P) return;
  if (!P.mic) {
    let s;
    try { s = await getMic(); } catch { toast('Micro refusé : autorise le micro pour ce site'); return; }
    if (party !== P) { s.getTracks().forEach((t) => t.stop()); return; }
    P.mic = s;
    P.muted = false;
    for (const L of P.links.values()) L.tr.mic?.sender.replaceTrack(micTrack()).catch(() => {});
    setMyMeter();
  } else {
    P.muted = !P.muted;
    P.mic.getAudioTracks().forEach((t) => { t.enabled = !P.muted; });
  }
  broadcastMe();
  renderParty();
}
async function partyCam(flip = false) {
  const P = party;
  if (!P) return;
  let t = null;
  if (flip || !P.cam) {
    if (flip) P.facing = P.facing === 'environment' ? 'user' : 'environment';
    P.cam?.stop();
    try { t = (await getCam(P.facing, true)).getVideoTracks()[0]; } catch { toast('Caméra refusée : autorise la caméra pour ce site'); }
    if (party !== P) { t?.stop(); return; }
    if (t) countCams().then(() => { if (party === P) renderParty(); });
  } else P.cam.stop();
  P.cam = t;
  for (const L of P.links.values()) L.tr.cam?.sender.replaceTrack(t).catch(() => {});
  broadcastMe();
  renderParty();
}
function sendReact(e) {
  if (!party || !PARTY_REACTS.includes(e)) return;
  const m = JSON.stringify({ k: 're', e });
  for (const L of party.links.values()) linkSendRaw(L, m);
  floatReact(e);
}

// --- écran de la soirée ---
function showParty() {
  const s = $('partyScreen');
  s.hidden = false;
  s.classList.remove('mini');
  s.classList.toggle('host', party?.role === 'host');
  $('pvReacts').innerHTML = $('pvsReacts').innerHTML = PARTY_REACTS.map((e) => `<button type="button" data-pvr="${e}" title="Réagir ${e}">${e}</button>`).join('');
  pvsTab = 'next';
  pvsQ = '';
  $('pvsQ').value = '';
  $('pvVol').value = party?.vol ?? 1;
  pvWake();
}
function openPartyScreen() { if (!party) return; party.min = false; $('partyScreen').classList.remove('mini'); $('partyScreen').hidden = false; pvWake(); }
function setPartyWait(t) { const w = $('pvWait'); if (w.textContent !== t) w.textContent = t; w.hidden = !t; }
function setBusy(t) { if (!party) return; party.busy = t; renderParty(); }
function renderParty() {
  const P = party;
  if (!P) return;
  const hostU = who(P.host);
  const n = [...P.links.values()].filter((L) => L.up).length;
  const viewers = P.role === 'host' ? n : Math.max(0, n - 1) + 1;
  $('pvTitle').textContent = P.title;
  const yt = P.kind === 'yt';
  $('partyScreen').classList.toggle('yt', yt);
  $('partyScreen').classList.toggle('tap', !!P.needTap);
  $('pvSub').textContent = yt ? (P.role === 'host' ? `📺 YouTube · ${n} avec toi` : `📺 YouTube avec ${hostU.n} · ${viewers + 1} en tout`)
    : P.role === 'host' ? `Tu diffuses · ${n} spectateur${n > 1 ? 's' : ''}` : `Soirée de ${hostU.n} · ${viewers} spectateur${viewers > 1 ? 's' : ''}`;
  const pos = partyPos();
  const muted = P.muted || !micTrack();
  $('pvMic').innerHTML = muted ? ICON.micOff : ICON.mic;
  $('pvMic').classList.toggle('off', muted);
  $('pvMic').title = muted ? 'Rallumer mon micro (M)' : 'Couper mon micro (M)';
  $('pvCam').innerHTML = P.cam ? ICON.video : ICON.videoOff;
  $('pvCam').classList.toggle('lit', !!P.cam);
  $('pvFlip').hidden = !(P.cam && camCount > 1);
  $('pvEp').hidden = P.role !== 'host' && !yt;
  $('pvEp').title = yt ? 'Mettre une autre vidéo' : 'Changer d’épisode';
  $('pvTracks').hidden = P.role !== 'host' || yt;
  $('pvLeave').textContent = P.role === 'host' ? 'Terminer' : 'Quitter';
  $('pvPip').hidden = yt || !document.pictureInPictureEnabled;
  // Message au centre de l'écran
  let wait = '';
  const hostLink = P.links.get(P.host);
  if (P.role === 'viewer' && !hostLink?.up) wait = 'Connexion à la soirée…';
  else if (P.needTap) wait = yt ? '▶ Touche la vidéo une fois pour la lancer' : '🔊 Touche l’écran pour lancer le son';
  else if (yt && !P.started && !pos.playing) wait = P.role === 'host' ? (n ? `${n} personne${n > 1 ? 's' : ''} avec toi · appuie sur ▶ pour lancer` : 'Appuie sur ▶ pour lancer la vidéo chez tout le monde') : `${hostU.n} va lancer la vidéo…`;
  else if (!P.started && !pos.playing) wait = P.role === 'host' ? (n ? `${n} personne${n > 1 ? 's' : ''} prête${n > 1 ? 's' : ''} · appuie sur ▶ pour lancer` : 'En attente des spectateurs… appuie sur ▶ quand tout le monde est là') : `${hostU.n} va lancer le film…`;
  setPartyWait(P.busy || wait);
  renderPeople();
  updatePartyTime();
  if (yt) ytWatchUpdate(P);
}
function updatePartyTime() {
  const P = party;
  if (!P) return;
  const { t, dur, playing } = partyPos();
  if (!P.dragging) {
    $('pvSeek').value = dur ? Math.round((t / dur) * 1000) : 0;
    $('pvTime').textContent = fmtTime(t);
  }
  $('pvDur').textContent = fmtTime(dur);
  $('pvSeek').style.setProperty('--p', `${dur ? (($('pvSeek').value / 10)) : 0}%`);
  const icon = playing ? 'pause' : 'play';
  if ($('pvPlay').dataset.i !== icon) {
    $('pvPlay').dataset.i = icon;
    $('pvPlay').innerHTML = ICON[icon];
    $('pvPlay').title = playing ? 'Pause pour tout le monde (Espace)' : 'Lecture pour tout le monde (Espace)';
  }
  $('partyScreen').classList.toggle('paused', !!P.started && !playing);
}
function renderPeople() {
  const P = party;
  if (!P) return;
  const box = $('pvPeople');
  const ids = [pk, ...[...P.links.values()].filter((L) => L.up).map((L) => L.pk)];
  for (const el of [...box.children]) if (!ids.includes(el.dataset.tile)) el.remove();
  for (const p of ids) {
    const L = P.links.get(p);
    let el = box.querySelector(`[data-tile="${p}"]`);
    if (!el) {
      el = document.createElement('div');
      el.className = 'pv-tile';
      el.dataset.tile = p;
      el.innerHTML = '<video autoplay playsinline muted></video><div class="pv-av"></div><i class="pv-mute"></i><span class="pv-name"></span>';
      el.querySelector('.pv-mute').innerHTML = ICON.micOff;
      box.append(el);
    }
    const u = who(p);
    const me = p === pk;
    let src = null;
    if (me && P.cam) {
      if (P.camStream?.getVideoTracks()[0] !== P.cam) P.camStream = new MediaStream([P.cam]);
      src = P.camStream;
    } else if (!me && L?.cam && L.camStream) src = L.camStream;
    const v = el.querySelector('video');
    if (v.srcObject !== src) { v.srcObject = src; if (src) v.play().catch(() => {}); }
    el.classList.toggle('cam', !!src);
    el.classList.toggle('mirror', me && P.facing !== 'environment');
    el.classList.toggle('muted', me ? (P.muted || !micTrack()) : !!L?.muted);
    el.classList.toggle('is-host', p === P.host);
    const key = `${u.n}|${u.img ? u.img.length : ''}|${u.e}|${u.c}|${u.fr}`;
    if (el.dataset.k !== key) {
      el.dataset.k = key;
      el.querySelector('.pv-av').innerHTML = avatarHtml({ ...u, pk: '', fr: '' }, 'sm');
      el.querySelector('.pv-name').textContent = me ? 'Toi' : u.n;
    }
  }
}
function setSpeaking(p, on) { $('pvPeople').querySelector(`[data-tile="${p}"]`)?.classList.toggle('speaking', on); }
function flashParty(a, by) {
  const name = by === pk ? 'Tu as' : `${who(by).n} a`;
  const what = party?.kind === 'yt' ? 'la vidéo' : 'le film';
  const txt = { play: `${name} lancé ${what}`, pause: `${name} mis pause`, seek: `${name} déplacé ${what}`, ep: 'Nouvel épisode 🍿', ended: 'Fin 🍿', video: `${name} mis une autre vidéo` }[a];
  if (!txt) return;
  const f = $('pvFlash');
  f.querySelector('i').innerHTML = a === 'pause' ? ICON.pause : a === 'play' ? ICON.play : a === 'seek' ? ICON.fwd : '🎬';
  f.querySelector('span').textContent = txt;
  f.classList.remove('show');
  void f.offsetWidth;
  f.classList.add('show');
}
function floatReact(e) {
  const box = $('pvFloats');
  if (box.childElementCount > 30) return;
  const el = document.createElement('span');
  el.className = 'pv-float';
  el.textContent = e;
  el.style.left = `${62 + Math.random() * 28}%`;
  el.style.setProperty('--dx', `${Math.round((Math.random() - 0.5) * 90)}px`);
  box.append(el);
  setTimeout(() => el.remove(), 2800);
}
// Les contrôles disparaissent pendant le film et reviennent au moindre mouvement
let pvIdleT = 0;
function pvWake() {
  const s = $('partyScreen');
  s.classList.remove('idle');
  clearTimeout(pvIdleT);
  pvIdleT = setTimeout(() => { if (party && !party.min && partyPos().playing && !party.dragging) s.classList.add('idle'); }, 3500);
}
function setMediaSession(on) {
  const ms = navigator.mediaSession;
  if (!ms) return;
  const h = { play: () => partyCmd('play'), pause: () => partyCmd('pause'), seekbackward: () => partyCmd('seek', partyPos().t - 10), seekforward: () => partyCmd('seek', partyPos().t + 10) };
  for (const a in h) { try { ms.setActionHandler(a, on ? h[a] : null); } catch {} }
  try { ms.metadata = on && party ? new MediaMetadata({ title: party.title, artist: 'Soirée film · Bavard' }) : null; } catch {}
}
$('partyScreen').addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') pvWake(); });
$('partyScreen').addEventListener('pointerdown', (e) => {
  if (!party) return;
  if (party.min) { e.preventDefault(); openPartyScreen(); return; }
  const wasIdle = $('partyScreen').classList.contains('idle');
  pvWake();
  if (party.needTap) { if (party.kind !== 'yt') pvMain.play().then(() => { party.needTap = false; renderParty(); }).catch(() => {}); return; }
  // Toucher la vidéo : affiche les contrôles (et sur ordi, un clic met pause)
  if (e.target.closest('#pvStage') && !wasIdle && e.pointerType === 'mouse' && e.button === 0) togglePlay();
});
for (const [id, ic] of [['pvTracks', 'cc'], ['pvBack', 'back'], ['pvFwd', 'fwd'], ['pvFlip', 'flip'], ['pvEp', 'folder'], ['pvPip', 'pip'], ['pvFull', 'full'], ['pvMin', 'down']]) $(id).innerHTML = ICON[ic];
$('pvStage').addEventListener('dblclick', () => $('pvFull').click());
$('pvPlay').addEventListener('click', togglePlay);
$('pvBack').addEventListener('click', () => partyCmd('seek', partyPos().t - 10));
$('pvFwd').addEventListener('click', () => partyCmd('seek', partyPos().t + 10));
$('pvMic').addEventListener('click', partyMic);
$('pvCam').addEventListener('click', () => partyCam(false));
$('pvFlip').addEventListener('click', () => partyCam(true));
$('pvReacts').addEventListener('click', (e) => { const b = e.target.closest('[data-pvr]'); if (b) sendReact(b.dataset.pvr); });
$('pvSeek').addEventListener('input', () => {
  if (!party) return;
  party.dragging = true;
  const { dur } = partyPos();
  $('pvTime').textContent = fmtTime(($('pvSeek').value / 1000) * dur);
  $('pvSeek').style.setProperty('--p', `${$('pvSeek').value / 10}%`);
  pvWake();
});
$('pvSeek').addEventListener('change', () => {
  if (!party) return;
  party.dragging = false;
  const { dur } = partyPos();
  if (dur) partyCmd('seek', ($('pvSeek').value / 1000) * dur);
});
$('pvVol').addEventListener('input', () => {
  const v = +$('pvVol').value;
  pvMain.volume = v;
  if (party) { party.vol = v; party.audio?.setVol(v); try { party.yp?.setVolume?.(Math.round(v * 100)); } catch {} }
  store.set('bavard.pvol', String(v));
});
$('pvMin').addEventListener('click', (e) => {
  e.stopPropagation();
  if (!party) return;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  party.min = true;
  $('partyScreen').classList.add('mini');
  $('partyScreen').classList.remove('idle');
});
$('pvLeave').addEventListener('click', () => {
  if (!party) return;
  // À deux : le film s'arrête mais vous restez en appel normal
  const up = [...party.links.values()].filter((L) => L.up);
  const other = party.role === 'host' ? (up.length === 1 ? up[0] : null) : (up.length === 1 && up[0].pk === party.host ? up[0] : null);
  if (other && !call) {
    const id = toHex(crypto.getRandomValues(new Uint8Array(8)));
    linkSend(other, { k: 'tocall', id });
    if (finishToCall(other, id)) return;
  }
  if (party.role === 'host' && [...party.links.values()].some((L) => L.up) && !confirm('Terminer la soirée film pour tout le monde ?')) return;
  leaveParty(party.role === 'host' ? 'Soirée film terminée' : '');
});
$('pvPip').addEventListener('click', () => {
  if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {});
  else pvMain.requestPictureInPicture?.().catch(() => toast('Image dans l’image indisponible'));
});
$('pvFull').addEventListener('click', () => {
  const s = $('pvVideo');
  if (document.fullscreenElement || document.webkitFullscreenElement) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
  const go = s.requestFullscreen ? s.requestFullscreen() : s.webkitRequestFullscreen ? Promise.resolve(s.webkitRequestFullscreen()) : null;
  if (!go) { pvMain.webkitEnterFullscreen?.(); return; }
  go.then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => pvMain.webkitEnterFullscreen?.());
});
pvSrc.addEventListener('ended', () => { if (party?.role === 'host' && party.playing) { party.playing = false; broadcastSt('ended', pk); flashParty('ended', pk); renderParty(); } });
document.addEventListener('keydown', (e) => {
  if (!party || party.min || $('partyScreen').hidden || e.target.closest?.('input, textarea, [contenteditable]')) return;
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'k') { e.preventDefault(); togglePlay(); }
  else if (k === 'arrowleft') { e.preventDefault(); partyCmd('seek', partyPos().t - 10); }
  else if (k === 'arrowright') { e.preventDefault(); partyCmd('seek', partyPos().t + 10); }
  else if (k === 'f') $('pvFull').click();
  else if (k === 'm') partyMic();
  else return;
  pvWake();
});
// Sur téléphone, le navigateur peut couper la vidéo en arrière-plan : on la relance au retour
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !party) return;
  if (party.role === 'viewer' && pvMain.srcObject && pvMain.paused) pvMain.play().catch(() => {});
});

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
  if (q.length < 2) { box.innerHTML = '<p class="search-hint">Tape au moins 2 lettres. La recherche porte sur toute la conversation, gardée sur cet appareil.</p>'; return; }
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
    return `<button type="button" class="g-item" data-src="${esc(m.img ? fullSrc(m) : m.gif)}" data-goto="${m.id}">
      <img src="${esc(m.img ? viewSrc(m) : m.gif)}" alt="" loading="lazy">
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

// ---------- comptes : une personne = une seule identité ----------
const canon = (p) => p;
const isMe = (p) => p === pk;
// Les anciens profils (un par appareil) n'ont pas de « l » : ils ne sont plus des membres
// … ni les comptes qui ont oublié cette conversation (sauf s'ils y sont revenus depuis)
const isAccount = (p) => p === pk || (!!profiles.get(p)?.l && !(goneAt.get(p) >= profiles.get(p).at));
// Mon profil modifié sur un autre appareil
function applyOwn(d) {
  if (d.np) {
    if ((+d.ned || 0) <= (profile.ed || 0)) return;
    Object.assign(profile, { nick: cleanNick(d.n) || profile.nick, color: validColor(d.c) ? d.c : profile.color, emoji: cleanEmoji(d.e), font: validFont(d.f), frame: validFrame(d.fr) });
    store.set('bavard.profile', JSON.stringify(profile));
    queueRender();
    return;
  }
  const ed = +d.ed || 0;
  if (ed <= (profile.ed || 0)) return;
  Object.assign(profile, { nick: cleanNick(d.n) || profile.nick, color: validColor(d.c) ? d.c : profile.color, emoji: cleanEmoji(d.e),
    img: validImg(d.img) ? d.img : '', font: validFont(d.f), frame: validFrame(d.fr), status: cleanStatus(d.st), ed });
  store.set('bavard.profile', JSON.stringify(profile));
  queueRender();
}

// ---------- coches : 🕒 en cours, ✓ envoyé, ✓✓ reçu, ✓✓ bleu vu ----------
// Chaque appareil publie « reçu jusqu'à » et « lu jusqu'à » (un seul petit évènement, remplacé à chaque fois).
function onReceipt(e, d) {
  const rd = Math.max(0, +d.rd || 0), dv = Math.max(rd, +d.dv || 0);
  const prev = receipts.get(e.pubkey);
  if (prev && prev.at > e.created_at) return;
  receipts.set(e.pubkey, { dv, rd, at: e.created_at });
  if (e.pubkey === pk) { myDv = Math.max(myDv, dv); myRd = Math.max(myRd, rd); }
  queueRender();
}
let rcptT = 0, rcptSent = '';
function bumpReceipts() {
  if (!chatOn || !profile.nick || !loaded) return;
  let dv = 0;
  for (const m of messages.values()) if (m.at > dv && !isMe(m.pk)) dv = m.at;
  // « Vu » seulement si le chat est vraiment sous les yeux (bas de la conversation, rien par-dessus)
  const seeing = !document.hidden && nearBottom() && $('ytHome').hidden && (!party || party.min) && $('joinModal').hidden && (!call || call.min);
  if (seeing) noteSeen();
  if (dv > myDv) myDv = dv;
  if (seeing && dv > myRd) myRd = dv;
  if (`${myDv}|${myRd}` === rcptSent || !myDv) return;
  clearTimeout(rcptT);
  rcptT = setTimeout(() => {
      rcptSent = `${myDv}|${myRd}`;
    publish(sign(KIND_RECEIPT, { dv: myDv, rd: myRd }, [['d', ROOM]])).catch(() => { rcptSent = ''; });
  }, 800);
}
function ticksHtml(m) {
  if (m.status === 'failed') return '';
  if (m.status === 'pending') return `<span class="ticks wait" title="Envoi en cours…">${ICON.clock}</span>`;
  let got = false;
  const seen = new Set();
  for (const [p, r] of receipts) {
    if (isMe(p)) continue;
    if (r.dv >= m.at) got = true;
    if (r.rd >= m.at) seen.add(who(p).n);
  }
  const t = seen.size ? `Vu par ${[...seen].join(', ')}` : got ? 'Reçu' : 'Envoyé';
  return `<span class="ticks${seen.size ? ' read' : ''}" title="${esc(t)}">${seen.size || got ? ICON.check2 : ICON.check1}</span>`;
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) bumpReceipts(); });

// ---------- bouton d'urgence : Spotify (Loïc Nottet) tout de suite, le site se ferme ----------
const LOIC = ['22juTts8TAnJYwGnlxB87e', '63qapUS8yLKz0tb0eOgOTF', '3O2MsMZHCgSbRGEca5ML1N', '4wDHw0ZvVqz5mbiMbbFFPZ', '5dakIpMDoxTN1kNHgmsrVL',
  '2j7g2ug1llC7e5F1Qzxw57', '3NcLlnZlosU6q9UXg442gA', '31pVIAzSraGD26uL4bhj3H', '0XmKSSMLnfihN83oQIPAvz', '2djprrGfjmdyrDPgNR2zXB',
  '2Qxcbc5Qxz5WoZwSSqA6Gg', '5UBiFqLlciZmimtkrETTqW', '5gFnBeu7bpgemyY7HlNCwi', '16cbIfmQ2cTXssqZWiEu5z', '0M0jgER3Cuij7JXMkQVAyY'];
let panicked = false;
function panic(e) {
  e?.preventDefault?.();
  if (panicked) return;
  panicked = true;
  // autoplay=true : l'appli Spotify (ou le lecteur web connecté) lance la chanson toute seule
  const url = `https://open.spotify.com/track/${LOIC[Math.floor(Math.random() * LOIC.length)]}?autoplay=true`;
  // Plus rien à l'écran, tout de suite
  try { document.body.innerHTML = ''; document.body.style.background = '#000'; } catch {}
  try {
    if (chatOn && profile.nick) {
      const evt = sign(KIND_ACTION, { type: 'panic', n: profile.nick });
      publish(evt).catch(() => {});
      notifyOthers(evt);
    }
  } catch {}
  // « replace » : le chat disparaît de l'historique, le bouton Retour ne le ramène pas
  location.replace(url);
}
// Si le navigateur nous ramène quand même ici (application installée…) : on repart du mot de passe
window.addEventListener('pageshow', (e) => { if (panicked && e.persisted) location.reload(); });
document.addEventListener('visibilitychange', () => { if (panicked && !document.hidden) location.reload(); });
$('panicBtn').addEventListener('pointerdown', panic);
$('panicBtn').addEventListener('click', panic);
const panicOn = () => store.get('bavard.panic') !== '0';
// Mode léger : moins d'effets visuels (flous, contours animés…) pour les téléphones modestes. Automatique si peu de mémoire.
const liteAuto = matchMedia('(hover: none)').matches || (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
const liteOn = () => { const v = store.get('bavard.lite'); return v === null ? liteAuto : v === '1'; };
function applyLite() { document.documentElement.classList.toggle('lite', liteOn()); $('liteToggle').checked = liteOn(); }
$('liteToggle').addEventListener('change', () => { store.set('bavard.lite', $('liteToggle').checked ? '1' : '0'); applyLite(); });
applyLite();
function updatePanicBtn() { $('panicBtn').hidden = !chatOn || !panicOn(); $('panicToggle').checked = panicOn(); }
$('panicToggle').addEventListener('change', () => { store.set('bavard.panic', $('panicToggle').checked ? '1' : '0'); updatePanicBtn(); });
// Chez les autres : « X a déclenché le bouton d'urgence » + Compris
const panicSeen = new Set((() => { try { return JSON.parse(store.get('bavard.panicSeen') || '[]'); } catch { return []; } })());
function onPanic(e, d) {
  if (isMe(e.pubkey) || now() - e.created_at > 600 || panicSeen.has(e.id)) return;
  $('panicText').textContent = `${who(e.pubkey, { n: cleanNick(d.n) }).n} a déclenché le bouton d’urgence`;
  $('panicAlert').dataset.id = e.id;
  $('panicAlert').hidden = false;
  vibrate([200, 100, 200]);
}
$('panicOk').addEventListener('click', () => {
  const id = $('panicAlert').dataset.id;
  if (id) { panicSeen.add(id); store.set('bavard.panicSeen', JSON.stringify([...panicSeen].slice(-50))); }
  $('panicAlert').hidden = true;
});

// ---------- mémoire locale : la conversation s'affiche tout de suite au lancement (comme WhatsApp) ----------
// Les évènements reçus sont gardés sur l'appareil (IndexedDB) ; au lancement on les rejoue avant même d'attendre le réseau.
const CACHE_KINDS = new Set([KIND_MSG, KIND_REACT, KIND_EDIT, KIND_ACTION, KIND_DELETE, KIND_VOTE, KIND_PROFILE, KIND_RECEIPT]);
const CACHE_REPLACE = new Set([KIND_PROFILE, KIND_RECEIPT]);   // un seul exemplaire par personne (le plus récent)

let cacheDb = null, cacheT = 0;
const cacheBuf = new Map();
function cacheOpen() {
  return new Promise((res) => {
    try {
      const r = indexedDB.open('bavard-' + ROOM, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('ev', { keyPath: 'key' }).createIndex('at', 'created_at');
      r.onsuccess = () => res(r.result);
      r.onerror = r.onblocked = () => res(null);
    } catch { res(null); }
  });
}
async function cacheLoad() {
  cacheDb = await Promise.race([cacheOpen(), new Promise((r) => setTimeout(() => r(null), 1500))]);
  if (!cacheDb) return [];
  return new Promise((res) => {
    try {
      const q = cacheDb.transaction('ev').objectStore('ev').getAll();
      q.onsuccess = () => res(q.result || []);
      q.onerror = () => res([]);
    } catch { res([]); }
  });
}
function cachePut(e) {
  if (!cacheDb || !CACHE_KINDS.has(e.kind)) return;
  const key = CACHE_REPLACE.has(e.kind) ? `r:${e.kind}:${e.pubkey}` : e.id;
  const prev = cacheBuf.get(key);
  if (prev && prev.created_at > e.created_at) return;
  cacheBuf.set(key, { key, id: e.id, pubkey: e.pubkey, kind: e.kind, created_at: e.created_at, tags: e.tags, content: e.content, sig: e.sig });
  clearTimeout(cacheT);
  cacheT = setTimeout(cacheFlush, 1200);
}
function cacheFlush() {
  if (!cacheDb || !cacheBuf.size) return;
  try {
    const st = cacheDb.transaction('ev', 'readwrite').objectStore('ev');
    for (const e of cacheBuf.values()) st.put(e);
    cacheBuf.clear();
  } catch {}
}
window.addEventListener('pagehide', cacheFlush);
document.addEventListener('visibilitychange', () => { if (document.hidden) cacheFlush(); });

// ---------- conversations : le menu ne montre que celles débloquées sur cet appareil ----------
const convs = (() => {   // salon -> nom affiché
  const saved = parseJson(store.get('bavard.convs') || '') || {}, o = {};
  for (const { room } of CONVS) if (typeof saved[room] === 'string') o[room] = saved[room].slice(0, 24);
  return o;
})();
function unlockConv(room, name) {
  if (name) convs[room] = name; else convs[room] ??= 'général';
  store.set('bavard.convs', JSON.stringify(convs), true);
}
// La conversation principale garde les anciennes clés, pour ne rien perdre
function roomKey(k) { return ROOM === MAIN_ROOM ? k : `${k}.${ROOM}`; }
function openRoom(room) {
  ROOM = room;
  store.set('bavard.lastConv', room);
  ordMap.clear();
  for (const [k, v] of Object.entries(parseJson(store.get(roomKey('bavard.ord')) || '') || {})) ordMap.set(k, v);
  readMark = +(store.get(roomKey('bavard.lastSeen')) || 0);
  $('input').value = store.get(roomKey('bavard.draft')) || '';
  requestAnimationFrame(autosize);
  renderConvs();
}
const session = {
  take(k) { try { const v = sessionStorage.getItem(k); sessionStorage.removeItem(k); return v; } catch { return null; } },
  set(k, v) { try { sessionStorage.setItem(k, v); } catch {} },
};
// Changer de conversation = page neuve (rien ne se mélange), sans redemander le mot de passe
function leaveTo(key, value, sure = false) {
  if (!sure && (call || party) && !confirm('Ça va couper l’appel ou la vidéo en cours. Continuer ?')) return;
  clearTimeout(draftTimer);
  if (mode?.type !== 'edit') store.set(roomKey('bavard.draft'), $('input').value);
  if (call) hangup();
  if (party) leaveParty();
  session.set(key, value);
  location.reload();
}
// Messages arrivés dans les autres conversations débloquées
const otherNew = new Map();   // salon -> ids non lus
let otherSub = null;
function watchOthers() {
  otherSub?.close();
  otherSub = null;
  const rooms = Object.keys(convs).filter((r) => r !== ROOM);
  if (!rooms.length) return;
  const seen = (r) => +(store.get(r === MAIN_ROOM ? 'bavard.lastSeen' : `bavard.lastSeen.${r}`) || 0);
  otherSub = pool.subscribeMany(RELAYS, rooms.map((r) => ({ kinds: [KIND_MSG], '#t': [r], since: seen(r) + 1, limit: 10 })), {
    onevent(e) {
      const r = e.tags.find((t) => t[0] === 't')?.[1];
      if (e.pubkey === pk || !rooms.includes(r) || e.created_at <= seen(r)) return;
      if (!otherNew.has(r)) otherNew.set(r, new Set());
      otherNew.get(r).add(e.id);
      renderConvs();
    },
  });
}
function renderConvs() {
  const rooms = CONVS.map((c) => c.room).filter((r) => convs[r]);
  const stay = store.get('bavard.stay') === '1';
  // Appareil jamais verrouillé : il faut un accès au mot de passe ; conversation secondaire : on doit pouvoir l'oublier
  const many = rooms.length > 1 || stay || ROOM !== MAIN_ROOM;
  $('convName').textContent = rooms.length < 2 && ROOM === MAIN_ROOM ? 'général' : convs[ROOM] || 'général';
  $('convBtn').disabled = !many;
  $('convBtn').classList.toggle('has-new', rooms.some((r) => r !== ROOM && otherNew.get(r)?.size));
  $('convMenu').innerHTML = rooms.map((r) => {
    const n = r === ROOM ? 0 : otherNew.get(r)?.size || 0;
    const row = `<button type="button" data-room="${r}"${r === ROOM ? ' class="on" aria-current="true"' : ''}><span>${esc(convs[r])}</span>${n ? `<b>${n > 9 ? '9+' : n}</b>` : r === ROOM ? '<i>✓</i>' : ''}</button>`;
    return r === MAIN_ROOM ? row : `<div class="conv-row">${row}<button type="button" class="conv-x" data-forget="${r}" title="Oublier cette conversation" aria-label="Oublier ${esc(convs[r])}">✕</button></div>`;
  }).join('') + (stay ? '<button type="button" data-ask="1"><span>🔒 Mot de passe…</span></button>' : '');
}
// Prévient la conversation que ce compte n'en fait plus partie : il disparaît des membres chez tout le monde.
// Gardé en attente tant que plusieurs relais ne l'ont pas accepté (réessayé à la prochaine ouverture).
const leftRooms = () => parseJson(store.get('bavard.left') || '') || {};
function markLeft(room, done) { const l = leftRooms(); if (done) l[room] = 1; else delete l[room]; store.set('bavard.left', JSON.stringify(l)); }
async function announceLeft(room) {
  if (!sk || room === MAIN_ROOM) return;
  const ev = (kind, d, tags, at) => finalizeEvent({ kind, created_at: at, tags: [['t', room], ...tags], content: JSON.stringify(d) }, sk);
  pool.publish(RELAYS, ev(KIND_PRESENCE, { off: 1 }, [], now())).forEach((p) => p.catch(() => {}));
  const r = await Promise.allSettled(pool.publish(RELAYS, ev(KIND_PROFILE, { left: 1 }, [['d', room]], now() + 1)).map((p) => Promise.race([p, new Promise((_, no) => setTimeout(no, 6000))])));
  if (r.filter((x) => x.status === 'fulfilled').length >= 3 && !convs[room]) markLeft(room, true);
}
// Conversations oubliées sans que l'annonce soit passée
async function checkLeft() {
  try {
    const had = new Set((await indexedDB.databases()).map((d) => d.name)), done = leftRooms();
    for (const { room } of CONVS) if (room !== MAIN_ROOM && !convs[room] && !done[room] && had.has('bavard-' + room)) announceLeft(room);
  } catch {}
}
// La conversation disparaît du menu ; il faudra son mot de passe pour la revoir. Les messages restent rangés sur l'appareil.
async function forgetConv(room) {
  if (room === MAIN_ROOM || !convs[room]) return;
  if (!confirm(`Oublier « ${convs[room]} » sur cet appareil ?\nIl faudra remettre son mot de passe pour y revenir. Tes messages ne sont pas effacés.`)) return;
  if (room === ROOM && (call || party) && !confirm('Ça va couper l’appel ou la vidéo en cours. Continuer ?')) return;
  delete convs[room];
  store.set('bavard.convs', JSON.stringify(convs), true);
  if (store.get('bavard.lastConv') === room) store.set('bavard.lastConv', MAIN_ROOM);
  otherNew.delete(room);
  renderConvs();
  const left = announceLeft(room).catch(() => {});
  // Plus de notifications de cette conversation sur cet appareil
  const stop = (async () => {
    const sub = await swReg?.pushManager.getSubscription();
    if (sub) await postPush('/subscribe', { pk, sub: sub.toJSON(), rooms: Object.keys(convs) });
  })().catch(() => toast('Notifications pas encore coupées : ce sera fait à la prochaine ouverture'));
  if (room !== ROOM) { watchOthers(); toast('Conversation oubliée'); return; }
  await Promise.race([Promise.all([stop, left]), new Promise((r) => setTimeout(r, 2500))]);
  const next = CONVS.map((c) => c.room).find((r) => convs[r]);
  leaveTo(next ? 'bavard.go' : 'bavard.ask', next || '1', true);
}
function toggleConvs(on) { $('convMenu').hidden = !on; $('convBtn').setAttribute('aria-expanded', String(on)); }
$('convBtn').addEventListener('click', () => toggleConvs($('convMenu').hidden));
$('convMenu').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  toggleConvs(false);
  if (b.dataset.forget) forgetConv(b.dataset.forget);
  else if (b.dataset.ask) leaveTo('bavard.ask', '1');
  else if (b.dataset.room !== ROOM) leaveTo('bavard.go', b.dataset.room);
});
document.addEventListener('pointerdown', (e) => { if (!$('convMenu').hidden && !e.target.closest?.('.conv')) toggleConvs(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') toggleConvs(false); });

// ---------- mot de passe (redemandé à chaque ouverture / rechargement) ----------
async function sha256(s) { return toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))); }
// Faux site de révisions, affiché à la place du chat (même adresse, même style) : rien du chat n'est chargé
function showDecoy() {
  document.title = 'Bavard — révisions';
  const fav = $('favicon');
  if (fav) fav.href = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>📒</text></svg>";
  document.body.innerHTML = '<iframe src="cours.html" title="Révisions" style="position:fixed;inset:0;width:100%;height:100%;border:0;display:block"></iframe>';
}
async function startChat() {
  chatOn = true;
  updateTitle();
  $('partyBtn').hidden = false;
  updatePanicBtn();
  // La conversation gardée sur l'appareil s'affiche d'abord, déjà en bas ; le réseau complète ensuite
  navigator.storage?.persist?.().catch(() => {});   // demande au téléphone de ne pas effacer l'historique
  restoreCall();
  const cached = await cacheLoad();
  cached.sort((a, b) => a.created_at - b.created_at);
  let cacheTop = 0;
  const known = new Set();
  for (const e of cached) {
    try { onEvent(e); } catch {}
    known.add(e.id);
    if (!CACHE_REPLACE.has(e.kind) && e.created_at > cacheTop) cacheTop = e.created_at;
  }
  if (cached.length) render();
  connect(cacheTop, known);
  resumeSaved();
  markLeft(ROOM, false);
  setTimeout(checkLeft, 4000);
  initPush();
  if (profile.nick) { sendPresence(); sendProfile(); } else openProfile();
  renderMembers();
}
// Ancien mot de passe admin : ne donne aucun droit, mais reste connecté sur cet appareil
const STAY_HASH = '6b3115fa375e5296362e570cbb33f670f4b4335572cc6ebd2daf96ea459e1975';
function enter(room) {
  openRoom(room);
  $('gate').hidden = true;
  if (sk) startChat(); else $('accountModal').hidden = false;
}
async function deriveKey(name, code) {
  const enc = new TextEncoder();
  const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
  return toHex(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('bavard-acct:' + name), iterations: 600000 }, base, 256)));
}
let confirmNew = '';
$('accountForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const nick = cleanNick($('accName').value), name = nick.toLowerCase(), code = $('accCode').value.trim();
  const msg = $('accMsg'), btn = $('accBtn');
  if (!name || code.length < 6) { msg.textContent = 'Mets un pseudo et un code d’au moins 6 caractères.'; return; }
  btn.disabled = true; msg.textContent = 'Connexion…';
  try {
    const hex = await deriveKey(name, code);
    const id = getPublicKey(fromHex(hex));
    const all = await pool.querySync(RELAYS, { kinds: [KIND_PROFILE], '#t': CONVS.map((c) => c.room) }, { maxWait: 5000 });
    const same = all.map((x) => ({ x, d: parseJson(x.content) })).filter((o) => o.d?.l === name);
    const mine = same.filter((o) => o.x.pubkey === id).sort((a, b) => !!a.d.np - !!b.d.np || b.x.created_at - a.x.created_at)[0];
    if (!mine && same.length) { msg.textContent = 'Mauvais code pour ce pseudo.'; btn.disabled = false; return; }
    if (!mine && confirmNew !== id) {
      confirmNew = id; btn.disabled = false; btn.textContent = 'Créer le compte';
      msg.textContent = `Aucun compte « ${nick} » trouvé. Appuie encore pour le créer (retiens bien ton code).`;
      return;
    }
    useKey(hex, name);
    store.set('bavard.account', JSON.stringify({ k: hex, l: name }), true);
    if (mine) { profile.ed = -1; applyOwn({ ...mine.d, np: 0, ed: +mine.d.ed || 0 }); }
    else { profile.nick = nick; profile.ed = now(); }
    store.set('bavard.profile', JSON.stringify(profile));
    $('accountModal').hidden = true;
    startChat();
  } catch { msg.textContent = 'Problème de réseau, réessaie.'; btn.disabled = false; }
});
{
  const go = session.take('bavard.go'), ask = session.take('bavard.ask');
  const kept = savedCall(true);   // rechargée en plein appel : on y retourne directement
  if (go && convs[go]) enter(go);
  else if (kept && convs[kept.room]) enter(kept.room);
  else if (store.get('bavard.stay') === '1' && !ask) {
    unlockConv(MAIN_ROOM);
    const last = store.get('bavard.lastConv');
    enter(convs[last] ? last : MAIN_ROOM);
  } else { $('gate').hidden = false; $('gateInput').focus(); }
  document.documentElement.classList.remove('going');
  $('gateForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if ($('gateInput').disabled) return;
    // Code « leurre » : on part sur un faux site de notes de cours (sans retour possible vers le chat)
    if (['1234', '0000'].includes($('gateInput').value.trim())) { showDecoy(); return; }
    const typed = $('gateInput').value.toLowerCase().replace(/\s+/g, '');
    const h = await sha256(typed);
    const conv = CONVS.find((c) => c.h === h);
    if (conv || h === STAY_HASH) {
      if (h === STAY_HASH) store.set('bavard.stay', '1', true);   // cet appareil ne redemandera plus
      const room = conv ? conv.room : MAIN_ROOM;
      unlockConv(room, conv ? typed[0].toUpperCase() + typed.slice(1) : '');
      enter(room);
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
