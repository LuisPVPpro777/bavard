// Effets d'emojis (façon WhatsApp / iMessage) : un message qui ne contient QU'UN emoji (1re page du sélecteur)
// s'anime à sa place, à sa taille. Les petits effets restent autour de lui (dans la zone des messages) ;
// seuls quelques-uns (pluie, neige, confettis, teinte) couvrent l'écran, en restant légers.
// Toucher l'emoji dans le chat rejoue l'effet (seulement chez soi).
//
// Syntaxe : "animation [D1800] | effet args | effet args…"
//   args : emojis/caractères · nombre (quantité) · #couleur · @délai(ms)
const FX_SPECS = {
  '😀': 'bounce | burst ✨ 8',
  '😃': 'jump | burst 🌟 8',
  '😄': 'jelly | twinkle ✨ 8',
  '😁': 'pop | glow #fff3a0 | twinkle ✨ 5',
  '😆': 'laugh | burst ✦ 10 #ffd54a',
  '😅': 'shiver | tears 💧 10 | rain 💧 22',
  '🤣': 'roll D2200 | tears 💧 18',
  '😂': 'laugh | tears 💧 20',
  '🙂': 'pop | ring #ffd54a',
  '🙃': 'upsidedown',
  '🫠': 'melt D2400 | drip #ffcc33 8',
  '😉': 'wink | burst ⭐ 5',
  '😊': 'pop | rise 🌸 6 | glow #ffb3c7',
  '😇': 'float | halo | twinkle ✨ 5',
  '🥰': 'float | orbit 💕 5 | rise 💗 6',
  '😍': 'beat | burst ❤️ 10',
  '🤩': 'spin3d | twinkle ⭐ ✨ 12',
  '😘': 'kiss | spit 💋 4 @300',
  '😗': 'sway | zzz 🎵 3',
  '☺️': 'pop | rise 🌷 5 | glow #ffc0cb',
  '😚': 'kiss | rise 💗 5',
  '😙': 'sway | zzz 🎶 4',
  '🥲': 'tilt | tears 💧 4',
  '😋': 'jelly | burst 🍬 🍰 🍩 8',
  '😛': 'wobble | twinkle 👅 3',
  '😜': 'wink | twinkle ✨ 6',
  '🤪': 'dizzy | burst 🌀 6',
  '😝': 'jelly | spit 💦 6',
  '🤑': 'slam | rain 💸 💵 18 | glow #3ddc84',
  '🤗': 'hug | burst 💛 8',
  '🤭': 'giggle | rise 🫧 6',
  '🫢': 'gasp | ring #ffffff',
  '🫣': 'peek | dim',
  '🤫': 'lean | dim',
  '🤔': 'tiltlook | twinkle ❓ 4',
  '🫡': 'salute | burst ⭐ 4',
  '🤐': 'zip | shake 3',
  '🤨': 'raise | twinkle ❗ 3',
  '😐': 'pop | ring #9aa0b4',
  '😑': 'flat',
  '😶': 'vanish',
  '🫥': 'vanish | ring #ffffff88',
  '😶‍🌫️': 'float | drift ☁️ 6',
  '😏': 'smirk | glow #ff9a2e',
  '😒': 'side | tint #00000033',
  '🙄': 'roll2 | twinkle 💫 3',
  '😬': 'grit | twinkle ⚡ 4',
  '😮‍💨': 'exhale | steam 💨 4',
  '🤥': 'liar | twinkle 💬 2',
  '🫨': 'vibrate | bounce | shake 5',
  '🙂‍↔️': 'headshake',
  '🙂‍↕️': 'nod',
  '😌': 'float | rise 🍃 5',
  '😔': 'droop | tint #33446655',
  '😪': 'sleep | zzz 🫧 3',
  '🤤': 'jelly | drip #7fd3ff 6',
  '😴': 'sleep D2400 | zzz 💤 4 | dim',
  '🫩': 'droop | zzz 💤 2',
  '😷': 'pop | burst 🦠 6',
  '🤒': 'shiver | tint #ff444433 | rise 🌡️ 2',
  '🤕': 'wobble | orbit ⭐ 4',
  '🤢': 'sway | tint #3ddc8444',
  '🤮': 'sneeze | spray #7bd657 16',
  '🤧': 'sneeze | spit 💦 8 @500',
  '🥵': 'heat | rise 🔥 8 | tint #ff3d0044',
  '🥶': 'shiver | snow ❄️ 18 | tint #6ad1ff44',
  '🥴': 'dizzy | orbit 💫 3',
  '😵': 'knock | orbit ⭐ 5',
  '😵‍💫': 'dizzy | orbit 💫 6',
  '🤯': 'explode | burst 💥 8 @300 | quake @300',
  '🤠': 'jump | twinkle 🌵 3',
  '🥳': 'jump | confetti 40 | burst 🎉 4',
  '🥸': 'smirk | twinkle 🔍 2',
  '😎': 'slidein | twinkle ✨ 5 @600',
  '🤓': 'nod | twinkle ∑ π √ ∞ 8 #8fb0ff',
  '🧐': 'tiltlook | twinkle 🔍 2',
  '😕': 'tilt | twinkle ❔ 2',
  '🫤': 'flat2',
  '😟': 'shiver | tint #4a5a8a33',
  '🙁': 'droop',
  '☹️': 'droop | tint #4a5a8a33',
  '😮': 'gasp | ring #ffffff',
  '😯': 'gasp2 | twinkle ❕ 2',
  '😲': 'zoom | burst ❗ 5 | shake 4',
  '😳': 'pop | glow #ff6b8a | tint #ff6b8a22',
  '🫪': 'glitch',
  '🥺': 'swell | glow #9fd0ff | twinkle ✨ 4',
  '🥹': 'swell | tears 💧 6 | glow #9fd0ff',
  '😦': 'gasp | dim',
  '😧': 'shiver | ring #ffffff66',
  '😨': 'shiver | tint #6a8cff44',
  '😰': 'shiver | rain 💦 18 | tint #6a8cff33',
  '😥': 'droop | drip #7fd3ff 4',
  '😢': 'droop | tears 💧 8',
  '😭': 'shake D2400 | tears 💧 34',
  '😱': 'zoom | shake 6 | flash #ffffff | tint #6a8cff44',
  '😖': 'squeeze | shake 3',
  '😣': 'squeeze | twinkle 💢 3',
  '😞': 'droop | dim',
  '😓': 'droop | drip #7fd3ff 3',
  '😩': 'flail | tears 💧 8',
  '😫': 'flail | tears 💦 10',
  '🥱': 'yawn | zzz 💤 2',
  '😤': 'puff | steam 💨 6',
  '😡': 'heat | tint #ff000044 | shake 5 | rise 🔥 6',
  '😠': 'shake | twinkle 💢 5',
  '🤬': 'shake | burst # @ $ % ! 12 #ff3b3b | tint #ff000044',
  '😈': 'sway | rise 🔥 6 | tint #8b00ff33',
  '👿': 'shake | rise 🔥 8 | tint #ff000033',
  '💀': 'rattle | burst 🦴 6 | dim',
  '☠️': 'spin3d | dim | twinkle ⚡ 4',
  '💩': 'drop | rain 💩 16 | twinkle 🪰 4',
  '🤡': 'jump | confetti 30 | burst 🎈 4',
  '👹': 'zoom | shake 6 | tint #ff000033',
  '👺': 'zoom | flash #ff000044',
  '👻': 'ghost | dim | drift 👻 3',
  '👽': 'float | beam #6aff8a | twinkle 🛸 2',
  '👾': 'glitch | twinkle 👾 5',
  '🤖': 'robot | twinkle ⚙️ 4',
  '😺': 'bounce | twinkle 🐾 5',
  '😸': 'jelly | burst 🐟 6',
  '😹': 'laugh | tears 💧 16',
  '😻': 'beat | burst 💖 8',
  '😼': 'smirk | twinkle 🐾 3',
  '😽': 'kiss | spit 💋 4 @300',
  '🙀': 'zoom | shake 5 | flash #ffffff',
  '😿': 'droop | tears 💧 8',
  '😾': 'shake | twinkle 💢 4',
  '🙈': 'shiver | morph 🐵 @700 | morph 🙈 @1300',
  '🙉': 'headshake | ring #ffffff 2',
  '🙊': 'gasp | morph 🐵 @700 | morph 🙊 @1200',
  '💌': 'flip | rise 💗 5',
  '💘': 'beat | drift 💘 2 | burst 💗 6',
  '💝': 'spin3d | burst 🎀 6 | confetti 20',
  '💖': 'pulse | twinkle ✨ 10 | glow #ff69b4',
  '💗': 'swell | ring #ff69b4 2',
  '💓': 'beat | ring #ff4d8d 2',
  '💞': 'spin | orbit 💗 4',
  '💕': 'float | rise 💕 8',
  '💟': 'flip | burst 💜 6',
  '❣️': 'drop | burst ❤️ 6 @500',
  '💔': 'beat D2000 | morph ❤️ @0 | morph 💔 @800 | shake 4 @800 | burst ✦ 8 #ff3355 @800',
  '❤️‍🔥': 'beat | rise 🔥 8 | glow #ff6d00',
  '❤️‍🩹': 'pop D2200 | morph 💔 @0 | morph ❤️‍🩹 @900 | twinkle ✨ 6 @900',
  '❤️': 'beat | glow #ff3355',
  '🩷': 'beat | rise 🩷 5',
  '🧡': 'beat | burst 🧡 6',
  '💛': 'beat | twinkle ✨ 6',
  '💚': 'beat | rise 🍀 5',
  '💙': 'beat | ring #4a9dff 2',
  '🩵': 'beat | rise 🫧 6',
  '💜': 'beat | twinkle 💜 5',
  '🤎': 'beat | burst 🍫 5',
  '🖤': 'beat | dim',
  '🩶': 'beat | tint #88888833',
  '🤍': 'beat | twinkle 🕊️ 2 | glow #ffffff',
  '💋': 'kiss | spit 💋 6 @300',
  '💯': 'slam | shake 5 @250 | ring #ff3b3b @250',
  '💢': 'jelly | twinkle 💢 5',
  '🫯': 'shake | burst 💥 6 | steam 💨 4',
  '💥': 'explode | flash #ffffff @300 | burst 💥 6 @300 | quake @300',
  '💫': 'spin | orbit ⭐ 5',
  '💦': 'jelly | fountain 💦 12',
  '💨': 'dash | steam 💨 6',
  '🕳️': 'sink | dim',
  '💬': 'pop | rise 💬 4',
  '👁️‍🗨️': 'pop | ring #ffffff 2',
  '🗨️': 'pop | twinkle 💬 3',
  '🗯️': 'shake | burst ❗ 6',
  '💭': 'float | rise 🫧 6',
  '💤': 'sleep | zzz 💤 5 | dim',
};

// ---------- animations de l'emoji (toutes reviennent exactement à leur état de départ) ----------
const K = (t, o, e) => { const k = { transform: t }; if (o !== undefined) k.offset = o; if (e) k.easing = e; return k; };
const P = 'perspective(220px) ';
const BODY = {
  pop: [[K('scale(1)'), K('scale(1.12)'), K('scale(1)')], 2],
  bounce: [[K('translateY(0) scale(1,1)'), K('translateY(0) scale(1.15,.85)', .12), K('translateY(-35%) scale(.92,1.08)', .45), K('translateY(0) scale(1.1,.9)', .78), K('translateY(0) scale(1,1)')], 3],
  jump: [[K('translateY(0) scale(1)'), K('translateY(0) scale(1.2,.8)', .15), K('translateY(-90%) scale(.92,1.08) rotate(-8deg)', .5), K('translateY(0) scale(1.15,.85)', .82), K('translateY(0) scale(1)')], 2],
  jelly: [[K('scale(1,1)'), K('scale(1.2,.8)'), K('scale(.85,1.15)'), K('scale(1.08,.92)'), K('scale(.97,1.03)'), K('scale(1,1)')], 2],
  laugh: [[K('rotate(0) translateY(0)'), K('rotate(-12deg) translateY(-8%)'), K('rotate(8deg) translateY(0)'), K('rotate(-12deg) translateY(-8%)'), K('rotate(8deg) translateY(0)'), K('rotate(0) translateY(0)')], 2],
  shiver: [[K('translate(0,0)'), K('translate(-4%,1%)'), K('translate(4%,-1%)'), K('translate(-3%,-1%)'), K('translate(3%,1%)'), K('translate(0,0)')], 7, 'linear'],
  upsidedown: [[K('rotate(0)'), K('rotate(180deg)', .35), K('rotate(180deg)', .65), K('rotate(360deg)')], 1],
  melt: [[K('translateY(0) scale(1,1)'), K('translateY(12%) scale(1.15,.8) skewX(-4deg)', .3), K('translateY(26%) scale(1.3,.5) skewX(3deg)', .6), K('translateY(26%) scale(1.3,.5)', .75), K('translateY(0) scale(1,1)')], 1],
  wink: [[K('rotate(0) scale(1)'), K('rotate(-10deg) scale(1.1,.9)', .2), K('rotate(-10deg) scale(1.1,.9)', .55), K('rotate(0) scale(1)')], 2],
  float: [[K('translateY(0)'), K('translateY(-14%)'), K('translateY(0)')], 2],
  beat: [[K('scale(1)'), K('scale(1.28)', .14), K('scale(1)', .28), K('scale(1.2)', .42), K('scale(1)', .6), K('scale(1)')], 2, 'ease-out'],
  spin3d: [[K(P + 'rotateY(0)'), K(P + 'rotateY(720deg)')], 1, 'cubic-bezier(.3,.1,.3,1)'],
  flip: [[K(P + 'rotateX(0)'), K(P + 'rotateX(360deg)')], 2],
  kiss: [[K('scale(1)'), K('scale(.85) rotate(-6deg)', .3), K('scale(1.35) rotate(4deg)', .5), K('scale(1)', .8), K('scale(1)')], 1],
  sway: [[K('rotate(0)'), K('rotate(-10deg)'), K('rotate(10deg)'), K('rotate(0)')], 2],
  tilt: [[K('rotate(0)'), K('rotate(-18deg)', .3), K('rotate(-18deg)', .75), K('rotate(0)')], 1],
  wobble: [[K('rotate(0)'), K('rotate(-15deg)'), K('rotate(12deg)'), K('rotate(-8deg)'), K('rotate(5deg)'), K('rotate(0)')], 2],
  dizzy: [[K('rotate(0) translate(0,0)'), K('rotate(18deg) translate(8%,-4%)'), K('rotate(-14deg) translate(-8%,4%)'), K('rotate(14deg) translate(6%,6%)'), K('rotate(0) translate(0,0)')], 2],
  headshake: [[K(P + 'translateX(0) rotateY(0)'), K(P + 'translateX(-10%) rotateY(-30deg)'), K(P + 'translateX(10%) rotateY(30deg)'), K(P + 'translateX(-10%) rotateY(-30deg)'), K(P + 'translateX(10%) rotateY(30deg)'), K(P + 'translateX(0) rotateY(0)')], 2],
  nod: [[K(P + 'translateY(0) rotateX(0)'), K(P + 'translateY(10%) rotateX(30deg)'), K(P + 'translateY(0) rotateX(0)')], 4],
  slam: [[{ transform: 'scale(2.2) rotate(-10deg)', opacity: 0 }, { transform: 'scale(.9) rotate(0)', opacity: 1, offset: .2 }, K('scale(1.06)', .3), K('scale(1)', .38), K('scale(1)')], 1, 'ease-in'],
  hug: [[K('scale(1,1)'), K('scale(1.3,.9)', .3), K('scale(1.25,.92)', .7), K('scale(1,1)')], 1],
  giggle: [[K('translateY(0) rotate(0)'), K('translateY(-4%) rotate(-5deg)'), K('translateY(0) rotate(5deg)'), K('translateY(0) rotate(0)')], 5],
  gasp: [[K('scale(1)'), K('scale(1.3)', .15), K('scale(1.22)', .6), K('scale(1)')], 1, 'ease-out'],
  gasp2: [[K('scale(1)'), K('scale(1.15) translateY(-6%)', .2), K('scale(1.15) translateY(-6%)', .7), K('scale(1)')], 1],
  peek: [[K('translateY(0)'), K('translateY(45%) scale(.9)', .25), K('translateY(15%)', .5), K('translateY(25%)', .7), K('translateY(0)')], 1],
  lean: [[K('translateX(0) rotate(0)'), K('translateX(-8%) rotate(-8deg) scale(1.1)', .3), K('translateX(-8%) rotate(-8deg) scale(1.1)', .8), K('translateX(0) rotate(0)')], 1],
  tiltlook: [[K('rotate(0) translateX(0)'), K('rotate(-14deg) translateX(-8%)'), K('rotate(-14deg) translateX(-8%)'), K('rotate(10deg) translateX(8%)'), K('rotate(10deg) translateX(8%)'), K('rotate(0) translateX(0)')], 1],
  salute: [[K('rotate(0)'), K('rotate(14deg) translateY(-6%)', .15), K('rotate(14deg) translateY(-6%)', .8), K('rotate(0)')], 1],
  zip: [[K('scaleX(1)'), K('scaleX(.6)', .2), K('scaleX(1.15)', .35), K('scaleX(1)', .5), K('scaleX(1)')], 1],
  raise: [[K('translateY(0) rotate(0)'), K('translateY(-8%) rotate(8deg)', .2), K('translateY(-8%) rotate(8deg)', .8), K('translateY(0) rotate(0)')], 1],
  flat: [[K('scale(1,1)'), K('scale(1.12,.8)', .3), K('scale(1.12,.8)', .8), K('scale(1,1)')], 1],
  flat2: [[K('skewX(0)'), K('skewX(-12deg)'), K('skewX(9deg)'), K('skewX(0)')], 1],
  vanish: [[{ opacity: 1, transform: 'scale(1)' }, { opacity: .15, transform: 'scale(.92)', offset: .35 }, { opacity: .15, transform: 'scale(.92)', offset: .7 }, { opacity: 1, transform: 'scale(1)' }], 1],
  smirk: [[K('translateX(0) rotate(0)'), K('translateX(10%) rotate(6deg)', .3), K('translateX(10%) rotate(6deg)', .8), K('translateX(0) rotate(0)')], 1],
  side: [[K('translateX(0)'), K('translateX(-14%) rotate(-4deg)', .25), K('translateX(-14%) rotate(-4deg)', .82), K('translateX(0)')], 1],
  roll2: [[K('rotate(0) translateY(0)'), K('rotate(-28deg) translateY(-8%)', .4), K('rotate(-28deg) translateY(-8%)', .62), K('rotate(0) translateY(0)')], 1],
  grit: [[K('scale(1,1)'), K('scale(1.1,.92)'), K('scale(1.08,.94) translateX(2%)'), K('scale(1.1,.92) translateX(-2%)'), K('scale(1,1)')], 2],
  exhale: [[K('scale(1)'), K('scale(1.18)', .3), K('scale(.88)', .7), K('scale(1)')], 1],
  liar: [[K('scaleX(1)'), K('scaleX(1.35) translateX(10%)', .55), K('scaleX(1.35) translateX(10%)', .8), K('scaleX(1)')], 1],
  vibrate: [[K('translate(0,0)'), K('translate(-5%,-20%) rotate(-6deg)'), K('translate(5%,0) rotate(6deg) scale(1.08,.92)'), K('translate(-4%,-12%) rotate(-4deg)'), K('translate(0,0)')], 6, 'linear'],
  droop: [[K('translateY(0) rotate(0)'), K('translateY(12%) rotate(-7deg) scale(.95)', .35), K('translateY(12%) rotate(-7deg) scale(.95)', .8), K('translateY(0) rotate(0)')], 1],
  sleep: [[K('rotate(0) scale(1)'), K('rotate(-14deg) scale(1.05)'), K('rotate(-14deg) scale(.97)'), K('rotate(-14deg) scale(1.05)'), K('rotate(0) scale(1)')], 1],
  sneeze: [[K('scale(1) rotate(0)'), K('scale(.9) rotate(-14deg) translateY(-6%)', .32), K('scale(1.25) rotate(10deg) translateY(4%)', .42), K('scale(1) rotate(0)', .7), K('scale(1)')], 1],
  heat: [[K('scale(1)'), K('scale(1.07) translateX(-2%)'), K('scale(1.07) translateX(2%)'), K('scale(1)')], 6, 'linear'],
  knock: [[K('rotate(0)'), K('rotate(-25deg) translateX(-8%)', .2), K('rotate(15deg)', .4), K('rotate(-8deg)', .6), K('rotate(0)')], 1],
  explode: [[{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(.82)', opacity: 1, offset: .25 }, { transform: 'scale(1.7)', opacity: .2, offset: .42 }, { transform: 'scale(.6)', opacity: 0, offset: .55 }, { transform: 'scale(1.1)', opacity: 1, offset: .8 }, { transform: 'scale(1)', opacity: 1 }], 1],
  zoom: [[K('scale(1)'), K('scale(1.6)', .2), K('scale(1.5) translateX(3%)', .35), K('scale(1.55) translateX(-3%)', .5), K('scale(1.5)', .65), K('scale(1)')], 1],
  swell: [[K('scale(1)'), K('scale(1.35)', .45), K('scale(1.3)', .7), K('scale(1)')], 1],
  squeeze: [[K('scale(1,1)'), K('scale(.75,1.1)', .2), K('scale(.8,1.05)', .7), K('scale(1,1)')], 1],
  flail: [[K('rotate(0)'), K('rotate(-10deg) translateY(-5%)'), K('rotate(10deg) translateY(2%)'), K('rotate(0)')], 4],
  yawn: [[K('scale(1,1)'), K('scale(.95,1.3) translateY(-8%)', .4), K('scale(.95,1.3) translateY(-8%)', .7), K('scale(1,1)')], 1],
  puff: [[K('scale(1)'), K('scale(1.22,1.08)'), K('scale(1)'), K('scale(1.22,1.08)'), K('scale(1)')], 2],
  shake: [[K('translateX(0)'), K('translateX(-8%)'), K('translateX(8%)'), K('translateX(-8%)'), K('translateX(8%)'), K('translateX(0)')], 3, 'linear'],
  rattle: [[K('translateY(0) rotate(0)'), K('translateY(-5%) rotate(-7deg)'), K('translateY(0) rotate(7deg)'), K('translateY(0) rotate(0)')], 6, 'linear'],
  ghost: [[{ transform: 'translate(0,0)', opacity: 1 }, { transform: 'translate(-15%,-12%)', opacity: .35 }, { transform: 'translate(15%,-6%)', opacity: .85 }, { transform: 'translate(0,-4%)', opacity: .5 }, { transform: 'translate(0,0)', opacity: 1 }], 1],
  robot: [['translate(0,0) rotate(0)', 'translate(0,0) rotate(-12deg)', 'translate(12%,0) rotate(-12deg)', 'translate(12%,0) rotate(12deg)', 'translate(-12%,0) rotate(12deg)', 'translate(0,0) rotate(0)']
    .map((t) => K(t, undefined, 'steps(1, end)')), 1, 'linear'],
  glitch: [['translate(0,0)', 'translate(-8%,3%) skewX(12deg)', 'translate(6%,-2%)', 'translate(3%,4%) skewX(-14deg)', 'translate(0,0)']
    .map((t) => K(t, undefined, 'steps(1, end)')), 4, 'linear'],
  spin: [[K('rotate(0)'), K('rotate(360deg)')], 1, 'cubic-bezier(.45,0,.2,1)'],
  pulse: [[K('scale(1)'), K('scale(1.14)'), K('scale(1)')], 3],
  sink: [[K('scale(1) rotate(0)'), K('scale(1.1) rotate(90deg)', .25), K('scale(0) rotate(540deg)', .55), K('scale(0) rotate(540deg)', .65), K('scale(1) rotate(720deg)')], 1],
};
// Animations qui déplacent l'emoji (bornées à la zone des messages)
const MOVES = {
  roll(b) {
    const dx = Math.max(30, Math.min(150, b.right - 8));
    const deg = Math.round((dx / (b.S / 2)) * 57.3);
    return {
      move: [K('translateX(0)'), K(`translateX(${dx}px)`, .45), K(`translateX(${dx}px)`, .55), K('translateX(0)')],
      body: [K('rotate(0)'), K(`rotate(${deg}deg)`, .45), K(`rotate(${deg}deg)`, .55), K('rotate(0)')],
    };
  },
  dash(b) {
    const out = Math.max(40, Math.min(170, b.right - 4));
    return {
      move: [{ transform: 'translateX(0)', opacity: 1 }, { transform: 'translateX(-10px)', opacity: 1, offset: .14 }, { transform: `translateX(${out}px)`, opacity: 0, offset: .4 },
        { transform: 'translateX(-60px)', opacity: 0, offset: .48 }, { transform: 'translateX(4px)', opacity: 1, offset: .78 }, { transform: 'translateX(0)', opacity: 1 }],
      body: [K('skewX(0)'), K('skewX(-14deg) scaleX(1.15)', .3), K('skewX(0)', .5), K('skewX(10deg)', .75), K('skewX(0)')],
    };
  },
  drop(b) {
    const h = Math.max(30, Math.min(140, b.top - 4));
    return {
      move: [{ transform: `translateY(${-h}px)`, opacity: 0 }, { transform: `translateY(${-h * .6}px)`, opacity: 1, offset: .1 }, K('translateY(0)', .35, 'ease-out'), K('translateY(-14px)', .5, 'ease-in'), K('translateY(0)', .62), K('translateY(0)')],
      body: [K('scale(1,1)'), K('scale(1,1)', .34), K('scale(1.25,.75)', .37), K('scale(.95,1.05)', .5), K('scale(1.08,.92)', .63), K('scale(1,1)', .75), K('scale(1,1)')],
    };
  },
  slidein(b) {
    const h = Math.max(30, Math.min(110, b.top - 4));
    return {
      move: [{ transform: `translateY(${-h}px)`, opacity: 0 }, { transform: 'translateY(0)', opacity: 1, offset: .35 }, K('translateY(0)')],
      body: [K('rotate(-25deg)'), K('rotate(6deg)', .35), K('rotate(-3deg)', .48), K('rotate(0)', .6), K('rotate(0)')],
    };
  },
};

// ---------- moteur ----------
const norm = (s) => s.replace(/️/g, '');
const SPECS = new Map(Object.entries(FX_SPECS).map(([k, v]) => [norm(k), v]));
const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;

// Renvoie l'emoji si le texte est exactement UN emoji connu (espaces et retours ignorés), sinon null.
export function fxKey(text) {
  const s = String(text || '').replace(/\s+/g, '');
  if (!s || s.length > 16 || !segmenter) return null;
  let n = 0;
  for (const _ of segmenter.segment(s)) if (++n > 1) return null;
  return SPECS.has(norm(s)) ? s : null;
}

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const MAX_LIVE = 3;          // effets en même temps
const MAX_PARTICLES = 130;   // particules en même temps (tous effets confondus)
let particles = 0;
const live = [];             // effets en cours

let layer = null;
let hideStyle = null;
function getLayer() {
  if (!layer) { layer = document.createElement('div'); layer.id = 'fxLayer'; document.body.appendChild(layer); }
  return layer;
}
function el(cls, parent) { const d = document.createElement('div'); d.className = cls; parent.appendChild(d); return d; }
// Arrête toutes les animations d'un bloc (les particules libèrent leur place) puis le retire
function kill(node) { try { node.getAnimations({ subtree: true }).forEach((a) => a.cancel()); } catch {} node.remove(); }
// Masque l'emoji d'origine par une règle CSS : survit aux re-rendus du chat et se rétablit à coup sûr.
function refreshHidden() {
  if (!hideStyle) { hideStyle = document.createElement('style'); document.head.appendChild(hideStyle); }
  hideStyle.textContent = live.filter((i) => i.hide && i.hiding).map((i) => `${i.hide}{visibility:hidden!important}`).join('\n');
}

function parse(spec) {
  const segs = spec.split('|').map((s) => s.trim().split(/\s+/));
  const [anim, ...aargs] = segs[0];
  let D = 1800;
  for (const a of aargs) if (/^D\d+$/.test(a)) D = +a.slice(1);
  const fx = segs.slice(1).map(([name, ...args]) => {
    const o = { name, chars: [], delay: 0 };
    for (const a of args) {
      if (/^#[0-9a-f]{3,8}$/i.test(a)) o.color = a;
      else if (/^@\d+$/.test(a)) o.delay = +a.slice(1);
      else if (/^\d+$/.test(a)) o.n = +a;
      else o.chars.push(a);
    }
    return o;
  });
  return { anim, D, fx };
}

class Instance {
  constructor(key, target) {
    this.key = key;
    this.hide = target.hide || '';
    this.getEl = target.el || (() => null);
    this.area = target.area || null;
    this.timers = [];
    this.anims = [];
    this.done = false;
  }
  later(ms, fn) { if (ms <= 0) fn(); else this.timers.push(setTimeout(() => { if (!this.done) fn(); }, ms)); }
  // Particule : étapes [x, y, rotation, échelle, opacité, offset?] en coordonnées écran
  part(parent, content, steps, dur, delay = 0, easing = 'linear', opt = {}) {
    if (particles >= MAX_PARTICLES) return null;
    const p = el('fx-p', parent);
    if (content) p.textContent = content;
    p.style.fontSize = (opt.size || 20) + 'px';
    if (opt.color && content) p.style.color = opt.color;
    if (opt.blob) { p.classList.add('fx-blob'); Object.assign(p.style, { background: opt.blob, width: opt.w + 'px', height: opt.h + 'px' }); }
    const local = parent === this.group;
    const frames = steps.map(([x, y, r = 0, s = 1, o = 1, off]) => {
      const lx = local ? x - this.fdx : x, ly = local ? y - this.fdy : y;
      const f = { transform: `translate3d(${lx}px,${ly}px,0) translate(-50%,-50%) rotate(${r}deg) scale(${s})`, opacity: o };
      if (off !== undefined) f.offset = off;
      return f;
    });
    particles++;
    const a = p.animate(frames, { duration: dur, delay, easing, fill: 'both' });
    let gone = false;
    const end = () => { if (gone) return; gone = true; particles--; p.remove(); };
    a.onfinish = end; a.oncancel = end;
    return p;
  }
  // Centre actuel de l'emoji animé (coordonnées écran) : les effets partent de là où il EST
  center() {
    if (this.move.isConnected) {
      const r = this.move.getBoundingClientRect();
      this.lastC = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
    return this.lastC;
  }
  start() {
    const { anim, D, fx } = parse(SPECS.get(norm(this.key)));
    this.D = D;
    const L = getLayer();
    const W = innerWidth, H = innerHeight;
    const origin = this.getEl();
    let rect = origin?.isConnected ? origin.getBoundingClientRect() : null;
    const clip = this.area?.getBoundingClientRect() || { left: 0, top: 0, right: W, bottom: H, width: W, height: H };
    if (rect && (rect.bottom < clip.top || rect.top > clip.bottom || !rect.width)) rect = null;
    const cs = rect ? getComputedStyle(origin) : null;
    const fs = cs ? parseFloat(cs.fontSize) || 34 : 34;
    if (!rect) rect = { left: clip.left + clip.width / 2 - fs * .6, top: clip.bottom - fs * 2.4, width: fs * 1.2, height: fs * 1.2 };
    this.x0 = rect.left; this.y0 = rect.top; this.fdx = 0; this.fdy = 0;
    this.S = Math.max(rect.width, rect.height);
    this.lastC = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };

    // Zone des messages (les effets locaux n'en débordent pas) + calque écran pour les effets globaux
    this.clip = el('fx-clip', L);
    this.group = el('fx-group', this.clip);
    this.screen = el('fx-screen', L);
    this.placeClip(clip);
    // L'emoji : un conteneur qui se déplace + un corps qui se déforme, posés pile sur l'original
    this.move = el('fx-move', this.group);
    Object.assign(this.move.style, { left: rect.left + 'px', top: rect.top + 'px', width: rect.width + 'px', height: rect.height + 'px', fontSize: fs + 'px' });
    if (cs) Object.assign(this.move.style, { fontFamily: cs.fontFamily, lineHeight: cs.lineHeight });
    this.body = el('fx-body', this.move);
    this.body.textContent = this.key;
    this.hiding = !!(origin && this.hide);
    refreshHidden();

    // Animation de l'emoji
    const mv = MOVES[anim]?.({ right: clip.right - rect.left - rect.width, top: rect.top - clip.top, S: this.S });
    const dBody = D * .85;
    if (reduced()) {
      this.anims.push(this.body.animate(BODY.pop[0], { duration: 700, easing: 'ease-in-out' }));
    } else if (mv) {
      this.anims.push(this.move.animate(mv.move, { duration: dBody, easing: 'ease-in-out', fill: 'both' }));
      this.anims.push(this.body.animate(mv.body, { duration: dBody, easing: 'ease-in-out', fill: 'both' }));
    } else {
      const [kf, iter = 1, easing = 'ease-in-out'] = BODY[anim] || BODY.pop;
      this.anims.push(this.body.animate(kf, { duration: dBody / iter, iterations: iter, easing, fill: 'both' }));
    }
    // Fin : l'emoji du message reprend sa place (même endroit, même taille : aucun saut)
    Promise.all(this.anims.map((a) => a.finished)).then(() => this.release(), () => {});

    // Suivi du message : clavier qui se ferme, défilement, nouveau rendu…
    const track = () => {
      if (this.done) return;
      const o = this.getEl();
      if (o?.isConnected) {
        const r = o.getBoundingClientRect();
        if (r.width) {
          const dx = r.left - this.x0, dy = r.top - this.y0;
          if (dx !== this.fdx || dy !== this.fdy) { this.fdx = dx; this.fdy = dy; this.group.style.transform = `translate3d(${dx}px,${dy}px,0)`; }
        }
      }
      if (this.area) this.placeClip(this.area.getBoundingClientRect());
      this.raf = requestAnimationFrame(track);
    };
    this.raf = requestAnimationFrame(track);

    if (!reduced()) {
      for (const f of fx) {
        const fn = EFFECTS[f.name];
        if (!fn) continue;
        const o = { ...f, n: f.n || undefined, chars: f.chars.length ? f.chars : [this.key] };
        this.later(f.delay, () => { try { fn.call(this, o); } catch {} });
      }
    }
    // Filet de sécurité : tout est nettoyé au plus tard ici
    this.later(D + 2600, () => this.stop());
  }
  placeClip(r) {
    const k = `${r.left},${r.top},${r.width},${r.height}`;
    if (k === this.clipKey) return;
    this.clipKey = k;
    Object.assign(this.clip.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
    Object.assign(this.group.style, { left: -r.left + 'px', top: -r.top + 'px' });
  }
  release() {
    if (this.released || this.done) return;
    this.released = true;
    this.hiding = false;
    refreshHidden();
    this.center();
    this.move.remove();
    // Les particules finissent leur course, puis on nettoie
    const wait = () => {
      if (!this.group.childElementCount && !this.screen.childElementCount) this.stop(true);
      else this.later(250, wait);
    };
    this.later(250, wait);
  }
  stop(quiet) {
    if (this.done) return;
    this.done = true;
    cancelAnimationFrame(this.raf);
    this.timers.forEach(clearTimeout);
    this.hiding = false;
    const i = live.indexOf(this);
    if (i >= 0) live.splice(i, 1);
    refreshHidden();
    for (const p of [this.clip, this.screen]) {
      if (quiet) { kill(p); continue; }
      // Fondu court plutôt qu'une coupure nette
      p.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }).onfinish = () => kill(p);
    }
  }
  overlay(style, max) {
    const o = el('fx-ov', this.screen);
    Object.assign(o.style, style);
    o.animate([{ opacity: 0 }, { opacity: max, offset: .18 }, { opacity: max, offset: .8 }, { opacity: 0 }], { duration: this.D, fill: 'both', easing: 'ease-in-out' }).onfinish = () => o.remove();
  }
  // Secoue la zone des messages (pas tout le site)
  shakeArea(pts, dur) {
    if (this.area) this.area.animate(pts.map(([x, y]) => ({ transform: `translate3d(${x}px,${y}px,0)` })), { duration: dur, easing: 'ease-out' });
  }
}

// ---------- effets (this = l'effet en cours) ----------
const EFFECTS = {
  // --- autour de l'emoji (restent dans la zone des messages) ---
  burst({ chars, n = 8, color }) {
    const { x, y } = this.center();
    const R = this.S * 1.4;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(-.35, .35), d = R * rnd(.9, 1.7), r = rnd(-90, 90);
      const tx = x + Math.cos(a) * d, ty = y + Math.sin(a) * d;
      this.part(this.group, pick(chars), [[x, y, 0, .3, 0], [x + Math.cos(a) * d * .3, y + Math.sin(a) * d * .3, r * .3, .9, 1, .2], [tx, ty, r, 1, .9, .7], [tx, ty + 12, r, .7, 0]],
        rnd(800, 1100), rnd(0, 120), 'cubic-bezier(.2,.7,.3,1)', { color, size: 18 });
    }
  },
  tears({ chars, n = 16 }) {
    const span = this.D * .8;
    for (let i = 0; i < n; i++) {
      this.later((i / n) * span, () => {
        const { x, y } = this.center();
        const side = i % 2 ? 1 : -1;
        const ex = x + side * this.S * .3, ey = y - this.S * .05;
        const px = ex + side * rnd(14, 34), py = ey - rnd(4, 16);
        const fx = ex + side * rnd(30, 60), fy = ey + rnd(50, 95);
        this.part(this.group, pick(chars), [[ex, ey, 0, .35, .9], [px, py, side * 15, .8, 1, .25], [fx, fy, side * 30, .75, 0]], rnd(650, 850), 0, 'cubic-bezier(.35,0,.9,.55)', { size: 16 });
      });
    }
  },
  rise({ chars, n = 6, color }) {
    const span = this.D * .7;
    for (let i = 0; i < n; i++) {
      this.later((i / n) * span, () => {
        const { x, y } = this.center();
        const sx = x + rnd(-this.S * .4, this.S * .4), sy = y - this.S * .3, sw = rnd(-22, 22);
        this.part(this.group, pick(chars), [[sx, sy, 0, .4, 0], [sx + sw, sy - 40, sw * .5, .9, 1, .3], [sx - sw * .5, sy - rnd(80, 120), -sw * .5, 1, 0]], rnd(1100, 1500), 0, 'ease-out', { color, size: 18 });
      });
    }
  },
  fountain({ chars, n = 12 }) {
    const span = this.D * .5;
    for (let i = 0; i < n; i++) {
      this.later((i / n) * span, () => {
        const { x, y } = this.center();
        const sy = y - this.S * .3, px = x + rnd(-60, 60), py = sy - rnd(40, 80);
        this.part(this.group, pick(chars), [[x, sy, 0, .4], [px, py, 0, .9, 1, .35], [px + (px - x) * .7, sy + rnd(40, 80), 20, .8, 0]], rnd(800, 1000), 0, 'cubic-bezier(.3,0,.8,.6)', { size: 16 });
      });
    }
  },
  orbit({ chars, n = 5 }) {
    const r = Math.max(30, this.S * .9);
    const cx = this.move.offsetWidth / 2, cy = this.move.offsetHeight / 2;
    for (let i = 0; i < n; i++) {
      const p = el('fx-p', this.move);
      p.textContent = chars[i % chars.length];
      p.style.fontSize = '14px';
      const a0 = (i / n) * 360, frames = [];
      for (let k = 0; k <= 16; k++) {
        const a = (a0 + k * 22.5) * Math.PI / 180;
        frames.push({ transform: `translate3d(${cx + Math.cos(a) * r}px,${cy + Math.sin(a) * r * .38}px,0) translate(-50%,-50%) scale(${.8 + .25 * Math.sin(a)})`, opacity: k === 0 || k === 16 ? 0 : 1 });
      }
      p.animate(frames, { duration: this.D * .8, easing: 'linear', fill: 'both' });
    }
  },
  twinkle({ chars, n = 6, color }) {
    for (let i = 0; i < n; i++) {
      this.later(rnd(0, this.D * .7), () => {
        const { x, y } = this.center();
        const a = rnd(0, Math.PI * 2), d = this.S * rnd(.75, 1.7);
        const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * .8, r = rnd(-25, 25);
        this.part(this.group, pick(chars), [[px, py, r, 0, 0], [px, py - 6, r + 15, 1, 1, .45], [px, py - 12, r + 30, 0, 0]], rnd(600, 850), 0, 'ease-in-out', { color, size: 16 });
      });
    }
  },
  drift({ chars, n = 4 }) {
    for (let i = 0; i < n; i++) {
      this.later(i * (this.D * .6 / n), () => {
        const { x, y } = this.center();
        const py = y + rnd(-this.S * .6, this.S * .6);
        this.part(this.group, pick(chars), [[x - this.S * 1.8, py, 0, .7, 0], [x - this.S * .6, py - 4, 0, 1, .9, .3], [x + this.S * .9, py + 4, 0, 1, .9, .7], [x + this.S * 2.2, py, 0, .7, 0]], rnd(1100, 1400), 0, 'linear', { size: 20 });
      });
    }
  },
  zzz({ chars, n = 4 }) {
    for (let i = 0; i < n; i++) {
      this.later(i * 380, () => {
        const { x, y } = this.center();
        const sx = x + this.S * .35, sy = y - this.S * .35;
        this.part(this.group, chars[i % chars.length], [[sx, sy, 0, .4, 0], [sx + 14, sy - 26, -10, .8, 1, .35], [sx + rnd(30, 50), sy - rnd(60, 80), 8, 1.1, 0]], 1300, 0, 'ease-out', { size: 16 });
      });
    }
  },
  spit({ chars, n = 6 }) {
    for (let i = 0; i < n; i++) {
      this.later(i * 70, () => {
        const { x, y } = this.center();
        const sy = y + this.S * .15, a = rnd(-1.1, 1.1);
        const tx = x + Math.sin(a) * rnd(50, 90), ty = sy + Math.cos(a) * rnd(20, 60);
        this.part(this.group, pick(chars), [[x, sy, 0, .3, 1], [tx, ty, rnd(-30, 30), 1.2, 1, .7], [tx, ty + 10, 0, 1.1, 0]], rnd(650, 850), 0, 'cubic-bezier(.2,.7,.3,1)', { size: 16 });
      });
    }
  },
  spray({ n = 14, color = '#7bd657' }) {
    for (let i = 0; i < n; i++) {
      this.later(380 + i * 30, () => {
        const { x, y } = this.center();
        const sy = y + this.S * .2, s = rnd(5, 9), tx = x + rnd(-70, 70);
        this.part(this.group, '', [[x, sy, 0, .5], [tx, sy + rnd(10, 25), 0, 1, 1, .35], [tx + rnd(-10, 10), sy + rnd(60, 90), 0, 1.1, 0]], rnd(600, 800), 0, 'cubic-bezier(.3,0,.8,.6)', { blob: color, w: s, h: s * 1.2 });
      });
    }
  },
  drip({ n = 6, color = '#7fd3ff' }) {
    for (let i = 0; i < n; i++) {
      this.later(rnd(150, this.D * .75), () => {
        const { x, y } = this.center();
        const px = x + rnd(-this.S * .3, this.S * .3), s = rnd(5, 8), sy = y + this.S * .35;
        this.part(this.group, '', [[px, sy, 0, .3], [px, sy + 6, 0, 1, 1, .25], [px, sy + rnd(45, 70), 0, 1, 0]], rnd(800, 1000), 0, 'ease-in', { blob: color, w: s, h: s * 1.3 });
      });
    }
  },
  steam({ chars, n = 6 }) {
    for (let i = 0; i < n; i++) {
      this.later(i * 120, () => {
        const { x, y } = this.center();
        const side = i % 2 ? 1 : -1, sx = x + side * this.S * .45, sy = y + this.S * .05;
        const p = this.part(this.group, pick(chars), [[sx, sy, 0, .4, .9], [sx + side * rnd(40, 70), sy - rnd(0, 20), 0, 1.2, 0]], 650, 0, 'ease-out', { size: 18 });
        if (p && side < 0) p.style.scale = '-1 1';
      });
    }
  },
  ring({ n = 1, color = '#ffffff' }) {
    for (let i = 0; i < n; i++) {
      this.later(i * 260, () => {
        const { x, y } = this.center();
        const r = el('fx-ring', this.group), s = this.S * 1.1;
        Object.assign(r.style, { width: s + 'px', height: s + 'px', left: x - this.fdx - s / 2 + 'px', top: y - this.fdy - s / 2 + 'px', borderColor: color });
        r.animate([{ transform: 'scale(.6)', opacity: .8 }, { transform: 'scale(2.6)', opacity: 0 }], { duration: 750, easing: 'ease-out', fill: 'both' }).onfinish = () => r.remove();
      });
    }
  },
  glow({ color = '#ffffff' }) {
    const g = el('fx-glow', this.move), s = this.S * 2.2;
    Object.assign(g.style, { width: s + 'px', height: s + 'px', background: `radial-gradient(circle, ${color}aa 0%, ${color}33 40%, transparent 70%)` });
    g.animate([{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: .6, offset: .5 }, { opacity: 1, offset: .75 }, { opacity: 0 }], { duration: this.D * .85, fill: 'both' });
  },
  halo() {
    const h = el('fx-halo', this.move);
    Object.assign(h.style, { width: this.S * .6 + 'px', height: this.S * .18 + 'px', top: -this.S * .2 + 'px' });
    h.animate([{ opacity: 0, transform: 'translate(-50%, -10px)' }, { opacity: 1, transform: 'translate(-50%, 0)', offset: .2 }, { opacity: 1, transform: 'translate(-50%, -3px)', offset: .5 },
      { opacity: 1, transform: 'translate(-50%, 0)', offset: .8 }, { opacity: 0, transform: 'translate(-50%, 0)' }], { duration: this.D * .85, fill: 'both' });
  },
  beam({ color = '#6aff8a' }) {
    const b = el('fx-beam', this.move);
    Object.assign(b.style, { width: this.S * 1.6 + 'px', height: this.S * 2.2 + 'px', background: `linear-gradient(${color}00, ${color}88)` });
    b.animate([{ opacity: 0 }, { opacity: .9, offset: .2 }, { opacity: .5, offset: .5 }, { opacity: .9, offset: .7 }, { opacity: 0 }], { duration: this.D * .85, fill: 'both' });
  },
  morph({ chars, delay }) {
    this.body.textContent = chars[0];
    if (delay) this.body.animate([{ scale: '1.35' }, { scale: '1' }], { duration: 260, easing: 'ease-out' });
  },
  // --- sur tout l'écran (légers) ---
  rain({ chars, n = 20 }) {
    const W = innerWidth, H = innerHeight;
    for (let i = 0; i < n; i++) {
      const x = rnd(0, W), s = rnd(.7, 1.1);
      this.part(this.screen, pick(chars), [[x, -30, rnd(-15, 15), s, .9], [x + rnd(-30, 30), H + 30, rnd(-30, 30), s, .9]], rnd(1300, 1900), rnd(0, 1200), 'ease-in', { size: 22 });
    }
  },
  snow({ chars, n = 18 }) {
    const W = innerWidth, H = innerHeight;
    for (let i = 0; i < n; i++) {
      const x = rnd(0, W), s = rnd(.6, 1);
      this.part(this.screen, pick(chars), [[x, -30, 0, s], [x + rnd(-40, 40), H * .5, 180, s], [x + rnd(-40, 40), H + 30, 360, s]], rnd(2400, 3200), rnd(0, 1000), 'linear', { size: 18 });
    }
  },
  confetti({ n = 40 }) {
    const W = innerWidth, H = innerHeight;
    const cols = ['#ff5fa2', '#ffd54a', '#3ddc84', '#4a9dff', '#a66cff', '#ff7a59', '#22c3c3'];
    for (let i = 0; i < n; i++) {
      const x = rnd(0, W);
      this.part(this.screen, '', [[x, -20, rnd(0, 180)], [x + rnd(-60, 60), H * .5, rnd(360, 600)], [x + rnd(-60, 60), H + 20, rnd(720, 900)]], rnd(1800, 2500), rnd(0, 700), 'ease-in', { blob: pick(cols), w: rnd(6, 9), h: rnd(10, 14) });
    }
  },
  tint({ color = '#00000033' }) { this.overlay({ background: `radial-gradient(circle, transparent 45%, ${color} 100%)` }, 1); },
  dim() { this.overlay({ background: 'rgba(0,0,0,.3)' }, 1); },
  flash({ color = '#ffffff' }) {
    const o = el('fx-ov', this.screen);
    o.style.background = color;
    o.animate([{ opacity: 0 }, { opacity: .35, offset: .2 }, { opacity: 0 }], { duration: 380, fill: 'both' }).onfinish = () => o.remove();
  },
  shake({ n = 4 }) { this.shakeArea([0, -n, n, -n * .7, n * .7, -n * .3, 0].map((x) => [x, 0]), 420); },
  quake() { this.shakeArea([[0, 0], [-7, 3], [6, -4], [-5, -2], [7, 4], [-4, 2], [3, -3], [0, 0]], 520); },
  bounce() { this.shakeArea([0, -10, 0, -5, 0, -2, 0].map((y) => [0, y]), 700); },
};

// target : { el: () => l'emoji dans le message, hide: sélecteur CSS de cet emoji, area: zone des messages }
export function playFx(key, target = {}) {
  if (!SPECS.has(norm(String(key || '')))) return;
  // Le même message : on relance proprement. Sinon plusieurs effets cohabitent (au plus MAX_LIVE).
  for (const i of [...live]) if (target.hide ? i.hide === target.hide : i.key === key) i.stop(true);
  while (live.length >= MAX_LIVE) live[0].stop();
  const inst = new Instance(key, target);
  live.push(inst);
  inst.start();
}
