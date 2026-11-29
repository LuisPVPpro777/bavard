// Bavard — décodage du son et des sous-titres des films (ffmpeg en WebAssembly), hors du fil principal.
// Le fichier n'est jamais copié en mémoire : il est lu à la demande depuis le disque (WORKERFS).
const CORE = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd/ffmpeg-core.js';
let ff = null;
let loading = null;
let mounted = false;
let logs = [];

function load() {
  if (ff) return Promise.resolve();
  if (!loading) {
    loading = (async () => {
      importScripts(CORE);
      const wasmURL = CORE.replace(/\.js$/, '.wasm');
      ff = await self.createFFmpegCore({ mainScriptUrlOrBlob: `${CORE}#${btoa(JSON.stringify({ wasmURL, workerURL: '' }))}` });
      ff.setLogger((d) => { if (logs.length < 100) logs.push(d.message); });
    })();
  }
  return loading;
}
function run(args) {
  logs = [];
  ff.setTimeout(-1);
  ff.exec(...args);
  const r = ff.ret;
  ff.reset();
  return r;
}
function take(path, encoding) {
  try { const d = ff.FS.readFile(path, encoding ? { encoding } : undefined); ff.FS.unlink(path); return d; } catch { return null; }
}
// Ouvre le fichier et décrit ses pistes (son, sous-titres…)
function open(file) {
  if (mounted) { try { ff.FS.unmount('/in'); } catch {} }
  try { ff.FS.mkdir('/in'); } catch {}
  ff.FS.mount(ff.FS.filesystems.WORKERFS, { blobs: [{ name: 'input', data: file }] }, '/in');
  mounted = true;
  ff.setTimeout(-1);
  ff.ffprobe('-v', 'error', '-show_streams', '-show_format', '-of', 'json', '/in/input', '-o', '/probe.json');
  ff.reset();
  const txt = take('/probe.json', 'utf8');
  if (!txt) throw new Error('probe');
  return JSON.parse(txt);
}
// Une tranche de son : stéréo, 48 kHz, en nombres flottants entrelacés
function pcm(start, dur, track) {
  run(['-hide_banner', '-loglevel', 'error', '-ss', String(start), '-i', '/in/input', '-t', String(dur),
    '-map', `0:a:${track}`, '-vn', '-sn', '-dn', '-ac', '2', '-ar', '48000', '-f', 'f32le', '/o.pcm']);
  const d = take('/o.pcm') || new Uint8Array(0);
  return new Float32Array(d.buffer, d.byteOffset, Math.floor(d.byteLength / 4));
}
// Une piste de sous-titres texte, convertie en .srt
function subs(track) {
  run(['-hide_banner', '-loglevel', 'error', '-i', '/in/input', '-map', `0:s:${track}`, '-vn', '-an', '-f', 'srt', '/o.srt']);
  return take('/o.srt', 'utf8') || '';
}
self.onmessage = async ({ data }) => {
  const { id, type } = data;
  try {
    await load();
    let res = null;
    const transfer = [];
    if (type === 'open') res = open(data.file);
    else if (type === 'pcm') { res = pcm(data.start, data.dur, data.track); transfer.push(res.buffer); }
    else if (type === 'subs') res = subs(data.track);
    self.postMessage({ id, ok: true, res }, transfer);
  } catch (e) {
    self.postMessage({ id, ok: false, err: String(e?.message || e), logs: logs.slice(-10) });
  }
};
