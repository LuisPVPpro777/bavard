// Bot d'archivage : récupère les messages et réactions sur les relais Nostr
// et les ajoute au dépôt pour qu'ils ne disparaissent jamais.
//   chat.txt                 -> lisible :  DDMMYY HHMMSS : Nick : Message : (Replies to : "Message")
//   archive/messages.jsonl   -> utilisé par le site pour recharger tout l'historique
//   archive/reactions.jsonl
import fs from 'node:fs';
import { verifyEvent } from 'nostr-tools/pure';

// Plusieurs relais, dont certains hors Cloudflare (bloqué par moments en Espagne)
const RELAYS = ['wss://relay.damus.io', 'wss://nos.lol', 'wss://relay.primal.net', 'wss://relay.snort.social', 'wss://nostr.data.haus', 'wss://nostr.sathoarder.com', 'wss://relay.angor.io'];
const ROOM = 'bavard-global-chat-v2';
const KIND_MSG = 4269;
const KIND_REACT = 4270;
const KIND_EDIT = 4271;
const KIND_DELETE = 4273;
const KIND_VOTE = 4274;
const KIND_MERGE = 4275;   // fusion de deux comptes (signée par chacun)
const KIND_PROFILE = 34269;
const MSG_FILE = 'archive/messages.jsonl';
const REACT_FILE = 'archive/reactions.jsonl';
const EDIT_FILE = 'archive/edits.jsonl';
const DEL_FILE = 'archive/deletions.jsonl';
const VOTE_FILE = 'archive/votes.jsonl';
const MERGE_FILE = 'archive/merges.jsonl';
const PROFILE_FILE = 'archive/profiles.json';
const TXT_FILE = 'chat.txt';

const isId = (s) => typeof s === 'string' && /^[0-9a-f]{64}$/.test(s);
const readJsonl = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean) : []);

const messages = new Map(readJsonl(MSG_FILE).map((m) => [m.id, m]));
const reactions = new Map(readJsonl(REACT_FILE).map((r) => [`${r.msg}|${r.pk}|${r.x}`, r]));
const edits = new Map(readJsonl(EDIT_FILE).map((x) => [x.msg, x]));
const votes = new Map(readJsonl(VOTE_FILE).map((x) => [`${x.poll}|${x.pk}`, x]));
const deletions = new Map(readJsonl(DEL_FILE).map((x) => [`${x.msg}|${x.pk}`, x]));
const merges = new Map(readJsonl(MERGE_FILE).map((x) => [x.id, x]));
let profiles = {};
try { profiles = JSON.parse(fs.readFileSync(PROFILE_FILE, 'utf8')); } catch {}

// On relit 12 h en arrière à chaque passage pour ne rien rater.
const lastAt = Math.max(0, ...[...messages.values()].map((m) => m.at), ...[...reactions.values()].map((r) => Math.floor(r.at)));
const since = lastAt ? lastAt - 12 * 3600 : 0;

function fetchRelay(url) {
  return new Promise((resolve) => {
    const events = [];
    let ws;
    let until = null;
    let pages = 0;
    let batch = 0;
    const finish = () => { clearTimeout(timer); try { ws.close(); } catch {} resolve(events); };
    const timer = setTimeout(finish, 45000);
    const req = () => {
      batch = 0;
      const f = { kinds: [KIND_MSG, KIND_REACT, KIND_EDIT, KIND_DELETE, KIND_VOTE, KIND_MERGE], '#t': [ROOM], since, limit: 500 };
      if (until) f.until = until;
      ws.send(JSON.stringify(['REQ', 'a' + pages, f]));
    };
    try { ws = new WebSocket(url); } catch { resolve(events); return; }
    ws.onopen = req;
    ws.onerror = finish;
    ws.onclose = finish;
    ws.onmessage = (m) => {
      let d; try { d = JSON.parse(m.data); } catch { return; }
      if (d[0] === 'EVENT' && d[2]) {
        events.push(d[2]);
        batch++;
        until = until === null ? d[2].created_at : Math.min(until, d[2].created_at);
      } else if (d[0] === 'EOSE' || d[0] === 'CLOSED') {
        try { ws.send(JSON.stringify(['CLOSE', d[1]])); } catch {}
        pages++;
        if (batch >= 100 && pages < 30) req(); else finish();
      }
    };
  });
}

// Profils (événements remplaçables : on demande toujours la dernière version)
function fetchProfiles(url) {
  return new Promise((resolve) => {
    const events = [];
    let ws;
    const finish = () => { clearTimeout(timer); try { ws.close(); } catch {} resolve(events); };
    const timer = setTimeout(finish, 20000);
    try { ws = new WebSocket(url); } catch { resolve(events); return; }
    ws.onopen = () => ws.send(JSON.stringify(['REQ', 'p', { kinds: [KIND_PROFILE], '#t': [ROOM] }]));
    ws.onerror = finish;
    ws.onclose = finish;
    ws.onmessage = (m) => {
      let d; try { d = JSON.parse(m.data); } catch { return; }
      if (d[0] === 'EVENT' && d[2]) events.push(d[2]);
      else if (d[0] === 'EOSE' || d[0] === 'CLOSED') finish();
    };
  });
}

const [results, profileResults] = await Promise.all([Promise.all(RELAYS.map(fetchRelay)), Promise.all(RELAYS.map(fetchProfiles))]);
for (const e of profileResults.flat()) {
  if (!e || e.kind !== KIND_PROFILE || (profiles[e.pubkey]?.at || 0) >= e.created_at || !verifyEvent(e)) continue;
  let d; try { d = JSON.parse(e.content); } catch { continue; }
  if (!d || typeof d !== 'object') continue;
  const img = typeof d.img === 'string' && d.img.startsWith('data:image/') && d.img.length < 150000 ? d.img : '';
  profiles[e.pubkey] = { n: String(d.n || '').slice(0, 24), c: String(d.c || '').slice(0, 7), e: String(d.e || '').slice(0, 16), img, a: d.a ? 1 : 0, at: e.created_at };
  if (typeof d.f === 'string' && /^[a-z]{1,12}$/.test(d.f)) profiles[e.pubkey].f = d.f;
  if (typeof d.fr === 'string' && /^[a-z]{1,12}$/.test(d.fr)) profiles[e.pubkey].fr = d.fr;
  if (typeof d.st === 'string' && d.st.trim()) profiles[e.pubkey].st = d.st.trim().slice(0, 40);
}
let added = 0;
for (const e of results.flat()) {
  if (!e || !e.tags?.some((t) => t[0] === 't' && t[1] === ROOM)) continue;
  if (e.kind === KIND_MSG && messages.has(e.id)) continue;
  if (!verifyEvent(e)) continue;
  let d; try { d = JSON.parse(e.content); } catch { continue; }
  if (!d || typeof d !== 'object') continue;
  if (e.kind === KIND_MSG) {
    const text = typeof d.m === 'string' ? d.m.slice(0, 2000) : '';
    const mm = typeof d.img === 'string' && d.img.match(/^data:image\/(webp|jpeg|png|gif);base64,([A-Za-z0-9+/=]+)$/);
    const gif = typeof d.gif === 'string' && /^https:\/\/(media\d*|i)\.giphy\.com\/[^\s"'<>]+$/.test(d.gif) ? d.gif : '';
    const am = typeof d.aud === 'string' && d.aud.match(/^data:audio\/(webm|ogg|mp4|mpeg)(?:;codecs=[\w.]+)?;base64,([A-Za-z0-9+/=]+)$/);
    if (!text.trim() && !mm && !gif && !am) continue;
    const m = { id: e.id, pk: e.pubkey, at: e.created_at, n: String(d.n || 'anonyme').slice(0, 24), m: text };
    if (d.poll && typeof d.poll.q === 'string' && Array.isArray(d.poll.o)) {
      const o = d.poll.o.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim().slice(0, 60)).slice(0, 6);
      if (o.length >= 2) m.poll = { q: d.poll.q.trim().slice(0, 140), o };
    }
    if (am) {
      // Le vocal devient un vrai fichier dans le dépôt : archive/media/<id>.<ext>
      const ext = { webm: 'webm', ogg: 'ogg', mp4: 'm4a', mpeg: 'mp3' }[am[1]];
      fs.mkdirSync('archive/media', { recursive: true });
      fs.writeFileSync(`archive/media/${e.id}.${ext}`, Buffer.from(am[2], 'base64'));
      m.aud = `media/${e.id}.${ext}`;
      m.dur = Math.max(0, Math.min(600, Math.round(+d.dur || 0)));
      if (typeof d.wf === 'string' && /^[0-9]{1,64}$/.test(d.wf)) m.wf = d.wf;
    }
    if (mm) {
      // L'image devient un vrai fichier dans le dépôt : archive/media/<id>.<ext>
      const ext = mm[1] === 'jpeg' ? 'jpg' : mm[1];
      fs.mkdirSync('archive/media', { recursive: true });
      fs.writeFileSync(`archive/media/${e.id}.${ext}`, Buffer.from(mm[2], 'base64'));
      m.img = `media/${e.id}.${ext}`;
    } else if (gif) {
      // Le GIF est aussi copié dans le dépôt pour ne jamais disparaître
      m.gif = gif;
      try {
        const r = await fetch(gif);
        const buf = Buffer.from(await r.arrayBuffer());
        if (r.ok && buf.length < 8e6) {
          fs.mkdirSync('archive/media', { recursive: true });
          fs.writeFileSync(`archive/media/${e.id}.gif`, buf);
          m.img = `media/${e.id}.gif`;
        }
      } catch {}
    }
    if (typeof d.c === 'string') m.c = d.c.slice(0, 7);
    if (typeof d.e === 'string') m.e = d.e.slice(0, 16);
    if (isId(d.r)) { m.r = d.r; m.rq = String(d.rq || '').slice(0, 140); }
    messages.set(e.id, m);
    added++;
  } else if (e.kind === KIND_REACT) {
    const msg = (e.tags.find((t) => t[0] === 'e') || [])[1];
    if (!isId(msg) || typeof d.x !== 'string' || d.x.length > 16) continue;
    const key = `${msg}|${e.pubkey}|${d.x}`;
    const prev = reactions.get(key);
    if (prev && prev.at >= e.created_at) continue;
    reactions.set(key, { msg, pk: e.pubkey, x: d.x, on: d.on !== false, at: e.created_at });
    added++;
  } else if (e.kind === KIND_EDIT) {
    const msg = (e.tags.find((t) => t[0] === 'e') || [])[1];
    if (!isId(msg) || typeof d.m !== 'string' || !d.m.trim()) continue;
    const prev = edits.get(msg);
    if (prev && prev.at >= e.created_at) continue;
    edits.set(msg, { msg, pk: e.pubkey, m: d.m.slice(0, 2000), at: e.created_at });
    added++;
  } else if (e.kind === KIND_VOTE) {
    const poll = (e.tags.find((t) => t[0] === 'e') || [])[1];
    if (!isId(poll) || !Number.isInteger(d.o) || d.o < -1 || d.o > 5) continue;
    const key = `${poll}|${e.pubkey}`;
    if (votes.get(key)?.at >= e.created_at) continue;
    votes.set(key, { poll, pk: e.pubkey, o: d.o, at: e.created_at });
    added++;
  } else if (e.kind === KIND_MERGE) {
    const into = isId(d.into) ? d.into : '', ok = isId(d.ok) ? d.ok : '';
    if ((!into && !ok) || merges.has(e.id)) continue;
    merges.set(e.id, { id: e.id, pk: e.pubkey, ...(into ? { into } : { ok }), at: e.created_at });
    added++;
  } else if (e.kind === KIND_DELETE) {
    const msg = (e.tags.find((t) => t[0] === 'e') || [])[1];
    const prev = deletions.get(`${msg}|${e.pubkey}`);
    if (!isId(msg) || (prev && prev.at >= e.created_at)) continue;
    // { r: 1 } = la personne annule sa suppression
    deletions.set(`${msg}|${e.pubkey}`, { msg, pk: e.pubkey, at: e.created_at, ...(d.r ? { on: false } : {}) });
    added++;
  }
}

// Fusions de comptes valables (signées par les deux comptes) : ancien -> gardé
const mergeOf = new Map();
{
  const recs = new Map();
  for (const x of merges.values()) {
    const key = x.into ? `${x.pk}>${x.into}` : `${x.ok}>${x.pk}`;
    const r = recs.get(key) || {};
    if (x.into) r.into = true; else r.ok = true;
    recs.set(key, r);
  }
  for (const [key, r] of recs) if (r.into && r.ok) { const [a, b] = key.split('>'); if (a !== b) mergeOf.set(a, b); }
}
const canon = (p) => { let x = p, i = 0; while (mergeOf.has(x) && i++ < 6) x = mergeOf.get(x); return x; };

// Messages supprimés (par leur auteur ou un admin) : marqués, et masqués dans chat.txt
const deletedIds = new Set();
for (const x of deletions.values()) {
  const m = messages.get(x.msg);
  if (m && x.on !== false && (canon(x.pk) === canon(m.pk) || profiles[x.pk]?.a)) deletedIds.add(m.id);
}
for (const m of messages.values()) {
  // Le message reste dans l'archive (les admins peuvent encore le voir), marqué comme supprimé
  if (deletedIds.has(m.id)) { if (!m.del) messages.set(m.id, { ...m, del: 1 }); }
  // Restauré : on enlève la marque (sauf les très anciens supprimés dont le contenu a été effacé)
  else if (m.del && (m.m || m.img || m.gif || m.aud || m.poll)) { const { del, ...rest } = m; messages.set(m.id, rest); }
}
const textOf = (m) => { const ed = edits.get(m.id); return ed && canon(ed.pk) === canon(m.pk) ? ed.m : m.m; };
const isEdited = (m) => edits.has(m.id) && canon(edits.get(m.id).pk) === canon(m.pk);

const sortedMsgs = [...messages.values()].sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
const sortedReacts = [...reactions.values()].sort((a, b) => a.at - b.at);

// DDMMYY HHMMSS à l'heure de Paris
const fmt = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', year: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});
function stamp(sec) {
  const p = Object.fromEntries(fmt.formatToParts(new Date(sec * 1000)).map((x) => [x.type, x.value]));
  return `${p.day}${p.month}${p.year} ${p.hour}${p.minute}${p.second}`;
}
const oneLine = (s) => String(s).replace(/\s*\n\s*/g, ' ⏎ ');

const txt = sortedMsgs.map((m) => {
  const parts = [];
  if (m.del) return `${stamp(m.at)} : ${oneLine(m.n)} : (message supprimé)`;
  if (m.poll) {
    const n = m.poll.o.map(() => 0);
    for (const v of votes.values()) if (v.poll === m.id && v.o >= 0 && v.o < n.length) n[v.o]++;
    parts.push(`Sondage : ${oneLine(m.poll.q)} [${m.poll.o.map((o, i) => `${oneLine(o)} : ${n[i]}`).join(' · ')}]`);
  } else if (textOf(m)) parts.push(oneLine(textOf(m)) + (isEdited(m) ? ' (modifié)' : ''));
  if (m.aud) parts.push(`Vocal(${stamp(m.at).replace(' ', '_')}, ${Math.floor((m.dur || 0) / 60)}:${String((m.dur || 0) % 60).padStart(2, '0')})`);
  if (m.img || m.gif) parts.push(`Media(${stamp(m.at).replace(' ', '_')})`);
  let line = `${stamp(m.at)} : ${oneLine(m.n)} : ${parts.join(' ')}`;
  if (m.r) {
    const q = messages.get(m.r);
    line += ` : (Replies to : "${oneLine(q ? (q.del ? 'message supprimé' : textOf(q) || 'Media') : m.rq)}")`;
  }
  return line;
}).join('\n') + (sortedMsgs.length ? '\n' : '');

fs.mkdirSync('archive', { recursive: true });
fs.writeFileSync(MSG_FILE, sortedMsgs.map((m) => JSON.stringify(m)).join('\n') + (sortedMsgs.length ? '\n' : ''));
fs.writeFileSync(REACT_FILE, sortedReacts.map((r) => JSON.stringify(r)).join('\n') + (sortedReacts.length ? '\n' : ''));
fs.writeFileSync(TXT_FILE, txt);
const sortedEdits = [...edits.values()].sort((a, b) => a.at - b.at);
fs.writeFileSync(EDIT_FILE, sortedEdits.map((x) => JSON.stringify(x)).join('\n') + (sortedEdits.length ? '\n' : ''));
const sortedVotes = [...votes.values()].sort((a, b) => a.at - b.at);
fs.writeFileSync(VOTE_FILE, sortedVotes.map((x) => JSON.stringify(x)).join('\n') + (sortedVotes.length ? '\n' : ''));
const sortedDels = [...deletions.values()].sort((a, b) => a.at - b.at);
fs.writeFileSync(DEL_FILE, sortedDels.map((x) => JSON.stringify(x)).join('\n') + (sortedDels.length ? '\n' : ''));
const sortedMerges = [...merges.values()].sort((a, b) => a.at - b.at);
fs.writeFileSync(MERGE_FILE, sortedMerges.map((x) => JSON.stringify(x)).join('\n') + (sortedMerges.length ? '\n' : ''));
fs.writeFileSync(PROFILE_FILE, JSON.stringify(profiles, null, 1) + '\n');
console.log(`Relais lus: ${results.map((r) => r.length).join(', ')} événements — ${added} nouveaux — total ${sortedMsgs.length} messages.`);
