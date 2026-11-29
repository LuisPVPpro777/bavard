// Effets d'emojis : un message qui ne contient QU'UN emoji (de la 1re page du sélecteur) déclenche une animation.
// L'emoji s'anime à sa place dans le message (à sa taille) ; les effets autour peuvent prendre tout l'écran. Cliquer l'emoji dans le chat la rejoue (seulement chez soi).
//
// Chaque effet s'écrit "animation | effet args | effet args…"
//   args : emojis/caractères, nombre (quantité), #couleur, @délai en ms ; "D3000" = durée totale
const FX_SPECS = {
  '😀': 'bounce | burst ✨ 14 | ring #ffd54a',
  '😃': 'jump | burst 🌟 12',
  '😄': 'jelly | twinkle ✨ 18',
  '😁': 'pop | glow #ffffff | twinkle ✨ 8 | flash #ffffff55',
  '😆': 'laugh | burst ✦ 18 #ffd54a',
  '😅': 'shiver | rain 💧 60 | drip #7fd3ff 6',
  '🤣': 'roll D2800 | sides 💧 44 | shake 6',
  '😂': 'laugh | sides 💧 40',
  '🙂': 'pop | ring #ffd54a 1',
  '🙃': 'upsidedown | stilt',
  '🫠': 'melt D3000 | drip #ffcc33 18 | tint #ff9a2e55',
  '😉': 'wink | burst ⭐ 6',
  '😊': 'pop | rise 🌸 14 | glow #ffb3c7',
  '😇': 'float | halo | rise ✨ 12 | glow #fff6b0',
  '🥰': 'float | orbit 💕 8 | rise 💗 14',
  '😍': 'beat | burst ❤️ 24',
  '🤩': 'spin3d | twinkle ⭐ 24 | twinkle ✨ 16',
  '😘': 'kiss | spit 💋 12',
  '😗': 'sway | zzz 🎵 5',
  '☺️': 'pop | rise 🌷 10 | tint #ffc0cb44',
  '😚': 'kiss | rise 💗 10 | glow #ff8fb1',
  '😙': 'sway | zzz 🎶 6',
  '🥲': 'tilt | sides 💧 6 | tint #6aa9ff33',
  '😋': 'jelly | burst 🍬 🍰 🍩 14',
  '😛': 'wobble | twinkle 👅 6',
  '😜': 'wink | stilt | twinkle ✨ 10',
  '🤪': 'dizzy | hue | burst 🌀 10',
  '😝': 'jelly | spit 💦 12',
  '🤑': 'slam | rain 💸 30 | rain 💵 20 | glow #3ddc84',
  '🤗': 'hug | burst 💛 14 | ring #ffd54a',
  '🤭': 'giggle | rise 🫧 10',
  '🫢': 'gasp | ring #ffffff 2',
  '🫣': 'peek | dark',
  '🤫': 'lean | dark | twinkle ✨ 4',
  '🤔': 'tiltlook | twinkle ❓ 8',
  '🫡': 'salute | ring #8fb0ff | burst ⭐ 6',
  '🤐': 'zip | shake 3',
  '🤨': 'raise | twinkle ❗ 5',
  '😐': 'pop | ring #9aa0b4',
  '😑': 'flat | tint #00000033',
  '😶': 'fade | dark',
  '🫥': 'vanish | ring #ffffff88 3',
  '😶‍🌫️': 'float | fog | drift ☁️ 10',
  '😏': 'smirk | glow #ff9a2e',
  '😒': 'side | tint #00000044',
  '🙄': 'roll2 | twinkle 💫 6',
  '😬': 'grit | twinkle ⚡ 8',
  '😮‍💨': 'exhale | drift 💨 12',
  '🤥': 'liar | burst 💬 6',
  '🫨': 'vibrounce D2800 | sbounce | quake',
  '🙂‍↔️': 'headshake | burst ❌ 4',
  '🙂‍↕️': 'nod | burst ✔️ 4',
  '😌': 'float | rise 🍃 10 | tint #9be7a055',
  '😔': 'droop | tint #33446666',
  '😪': 'sleep | zzz 🫧 4',
  '🤤': 'jelly | drip #7fd3ff 10',
  '😴': 'sleep D3000 | zzz 💤 6 | dark',
  '🫩': 'droop | tint #3a2d5c66 | zzz 💤 2',
  '😷': 'pop | burst 🦠 10 | ring #6fd3ff',
  '🤒': 'shiver | tint #ff444444 | rise 🌡️ 4',
  '🤕': 'wobble | orbit ⭐ 5',
  '🤢': 'sway | tint #3ddc8466 | blur',
  '🤮': 'sneeze | spray #7bd657 40 | tint #3ddc8455',
  '🤧': 'sneeze | spit 💦 18 | shake 5 @700',
  '🥵': 'heat | rise 🔥 22 | tint #ff3d0066',
  '🥶': 'shiver | snow ❄️ 40 | tint #6ad1ff66',
  '🥴': 'dizzy | stilt | blur',
  '😵': 'knock | orbit ⭐ 6',
  '😵‍💫': 'dizzy | orbit 💫 8 | blur | stilt',
  '🤯': 'explode | quake | burst 💥 16 | flash #ffffff',
  '🤠': 'jump | rain 🌵 8',
  '🥳': 'jump | confetti 90 | burst 🎉 6',
  '🥸': 'smirk | twinkle 🔍 5',
  '😎': 'slidein | glow #ffd54a | twinkle ✨ 10',
  '🤓': 'nod | twinkle ∑ π √ ∞ ≈ 14 #8fb0ff',
  '🧐': 'tiltlook | ring #ffffff | twinkle 🔍 3',
  '😕': 'tilt | twinkle ❔ 4',
  '🫤': 'flat2 | tint #00000033',
  '😟': 'shiver | tint #4a5a8a44',
  '🙁': 'droop | ring #6a7aa8',
  '☹️': 'droop | rain 🌧️ 8',
  '😮': 'gasp | ring #ffffff 1',
  '😯': 'gasp2 | twinkle ❕ 4',
  '😲': 'zoomin | burst ❗ 8 | shake 4',
  '😳': 'pop | tint #ff6b8a55 | glow #ff6b8a',
  '🫪': 'glitch | scan',
  '🥺': 'swell | twinkle ✨ 10 | glow #9fd0ff',
  '🥹': 'swell | sides 💧 8 | glow #9fd0ff',
  '😦': 'gasp | dark',
  '😧': 'shiver | dark | ring #ffffff66',
  '😨': 'shiver | tint #6a8cff55 | flash #ffffff44',
  '😰': 'shiver | rain 💦 40 | tint #6a8cff44',
  '😥': 'droop | drip #7fd3ff 6',
  '😢': 'droop | sides 💧 10',
  '😭': 'shake D3000 | sides 💧 80 | rain 💧 20',
  '😱': 'zoomin | quake | flash #ffffff | tint #6a8cff66',
  '😖': 'squeeze | shake 4',
  '😣': 'squeeze | twinkle 💢 4',
  '😞': 'droop | dark',
  '😓': 'droop | drip #7fd3ff 4 | tint #00000033',
  '😩': 'flail | rain 💧 15',
  '😫': 'flail | sides 💦 12',
  '🥱': 'yawn | zzz 💤 3',
  '😤': 'puff | steam 💨 12 | shake 4',
  '😡': 'heat | tint #ff000066 | quake | rise 🔥 12',
  '😠': 'shake | twinkle 💢 8 | tint #ff3b3b44',
  '🤬': 'shake | burst # @ $ % ! 24 #ff3b3b | tint #ff000066 | shake 8',
  '😈': 'sway | rise 🔥 16 | tint #8b00ff55',
  '👿': 'shake | rise 🔥 20 | tint #ff000055 | dark',
  '💀': 'rattle | dark | rain 🦴 14',
  '☠️': 'spin3d | dark | twinkle ⚡ 6',
  '💩': 'drop | rain 💩 30 | twinkle 🪰 8',
  '🤡': 'jump | confetti 50 | burst 🎈 8',
  '👹': 'roar | quake | tint #ff000055',
  '👺': 'roar | flash #ff000055 | shake 6',
  '👻': 'ghost D3000 | dark | drift 👻 6',
  '👽': 'float | beam #6aff8a | twinkle 🛸 3',
  '👾': 'glitch | scan | twinkle 👾 10',
  '🤖': 'robot | scan | twinkle ⚙️ 8',
  '😺': 'bounce | twinkle 🐾 10',
  '😸': 'jelly | burst 🐟 10',
  '😹': 'laugh | sides 💧 30',
  '😻': 'beat | burst 💖 18',
  '😼': 'smirk | twinkle 🐾 6',
  '😽': 'kiss | spit 💋 8',
  '🙀': 'zoomin | quake | flash #ffffff',
  '😿': 'droop | sides 💧 14',
  '😾': 'shake | twinkle 💢 6',
  '🙈': 'shiver | morph 🐵 @900 | morph 🙈 @1600 | dark',
  '🙉': 'headshake | ring #ffffff 3',
  '🙊': 'gasp | morph 🐵 @1000 | morph 🙊 @1500',
  '💌': 'flip | rise 💗 10',
  '💘': 'beat | drift 💘 6 | burst 💗 12',
  '💝': 'spin3d | burst 🎀 8 | confetti 30',
  '💖': 'pulse | twinkle ✨ 26 | glow #ff69b4',
  '💗': 'swell | ring #ff69b4 3',
  '💓': 'beat | ring #ff4d8d 4',
  '💞': 'spin | orbit 💗 6',
  '💕': 'float | rise 💕 20',
  '💟': 'flip | burst 💜 12',
  '❣️': 'drop | burst ❤️ 10',
  '💔': 'beat D2800 | morph ❤️ @0 | morph 💔 @1100 | shake 6 @1100 | burst ✦ 14 #ff3355 @1100 | tint #33000077 @1100',
  '❤️‍🔥': 'beat | rise 🔥 24 | tint #ff4d0055 | glow #ff6d00',
  '❤️‍🩹': 'pop D2800 | morph 💔 @0 | morph ❤️‍🩹 @1100 | twinkle ✨ 14 @1100',
  '❤️': 'beat | glow #ff3355',
  '🩷': 'beat | rise 🩷 12',
  '🧡': 'beat | burst 🧡 12',
  '💛': 'beat | twinkle ✨ 12 | glow #ffd54a',
  '💚': 'beat | rise 🍀 10',
  '💙': 'beat | ring #4a9dff 3',
  '🩵': 'beat | rise 🫧 14',
  '💜': 'beat | twinkle 💜 10',
  '🤎': 'beat | rain 🍫 10',
  '🖤': 'beat | dark',
  '🩶': 'beat | tint #88888855',
  '🤍': 'beat | flash #ffffff88 | twinkle 🕊️ 3',
  '💋': 'kiss | spit 💋 14',
  '💯': 'slam | quake @300 | ring #ff3b3b @300',
  '💢': 'jelly | twinkle 💢 10 | shake 4',
  '🫯': 'shake | burst 💥 10 | drift 💨 8 | quake',
  '💥': 'explode | flash #ffffff | quake | burst 💥 10',
  '💫': 'spin | orbit ⭐ 8 | twinkle ✨ 10',
  '💦': 'jelly | fountain 💦 26',
  '💨': 'dash | drift 💨 16',
  '🕳️': 'sink | dark',
  '💬': 'pop | rise 💬 10',
  '👁️‍🗨️': 'pop | dark | ring #ffffff 2',
  '🗨️': 'pop | twinkle 💬 6',
  '🗯️': 'shake | burst ❗ 10 | flash #ffffff44',
  '💭': 'float | rise 🫧 10 | rise 💭 4',
  '💤': 'sleep | zzz 💤 8 | dark',
};

// ---------- animations de l'emoji principal ----------
const T = (t, o) => (o === undefined ? { transform: t } : { transform: t, offset: o });
const A = {
  pop: [[T('scale(1)'), T('scale(1.1)'), T('scale(1)')], 2],
  bounce: [[T('translateY(0) scale(1,1)'), T('translateY(0) scale(1.2,.8)', .1), T('translateY(-30%) scale(.9,1.1)', .45), T('translateY(0) scale(1.15,.85)', .8), T('translateY(0) scale(1,1)')], 3],
  jump: [[T('translateY(0) scale(1)'), T('translateY(0) scale(1.25,.75)', .15), T('translateY(-60%) scale(.9,1.1) rotate(-8deg)', .5), T('translateY(0) scale(1.2,.8)', .85), T('translateY(0) scale(1)')], 2],
  jelly: [[T('scale(1,1)'), T('scale(1.25,.75)'), T('scale(.8,1.2)'), T('scale(1.12,.88)'), T('scale(.95,1.05)'), T('scale(1,1)')], 2],
  laugh: [[T('rotate(0) translateY(0)'), T('rotate(-12deg) translateY(-6%)'), T('rotate(8deg) translateY(0)'), T('rotate(-12deg) translateY(-6%)'), T('rotate(8deg) translateY(0)'), T('rotate(0)')], 2],
  shiver: [[T('translate(0,0)'), T('translate(-3%,1%)'), T('translate(3%,-1%)'), T('translate(-2%,-1%)'), T('translate(2%,1%)'), T('translate(0,0)')], 8, 'linear'],
  roll: [[T('translateX(0) rotate(0)'), T('translateX(45vw) rotate(1080deg)', .42), T('translateX(45vw) rotate(1080deg)', .52), T('translateX(0) rotate(0)')], 1, 'ease-in-out'],
  upsidedown: [[T('rotate(0)'), T('rotate(180deg)', .3), T('rotate(180deg)', .7), T('rotate(360deg)')], 1, 'ease-in-out'],
  melt: [[T('translateY(0) scale(1,1)'), T('translateY(10%) scale(1.1,.85) skewX(-4deg)', .3), T('translateY(30%) scale(1.3,.45) skewX(4deg)', .7), T('translateY(38%) scale(1.45,.3)')], 1, 'ease-in'],
  wink: [[T('rotate(0) scale(1)'), T('rotate(-10deg) scale(1.1,.92)', .2), T('rotate(-10deg) scale(1.1,.92)', .5), T('rotate(0) scale(1)')], 2],
  float: [[T('translateY(0)'), T('translateY(-10%)'), T('translateY(0)')], 2, 'ease-in-out'],
  beat: [[T('scale(1)'), T('scale(1.3)', .15), T('scale(1)', .3), T('scale(1.22)', .45), T('scale(1)', .65), T('scale(1)')], 2, 'ease-out'],
  spin3d: [[T('rotateY(0)'), T('rotateY(720deg)')], 1, 'cubic-bezier(.3,.1,.3,1)'],
  kiss: [[T('scale(1)'), T('scale(.85) rotate(-6deg)', .3), T('scale(1.5) rotate(4deg)', .5), T('scale(1)')], 1],
  sway: [[T('rotate(-10deg)'), T('rotate(10deg)'), T('rotate(-10deg)')], 2, 'ease-in-out'],
  tilt: [[T('rotate(0)'), T('rotate(-18deg)', .3), T('rotate(-18deg)', .8), T('rotate(0)')], 1],
  wobble: [[T('rotate(0)'), T('rotate(-15deg)'), T('rotate(12deg)'), T('rotate(-8deg)'), T('rotate(5deg)'), T('rotate(0)')], 2],
  dizzy: [[T('rotate(0) translate(0,0)'), T('rotate(20deg) translate(8%,-4%)'), T('rotate(-15deg) translate(-8%,4%)'), T('rotate(15deg) translate(6%,6%)'), T('rotate(0) translate(0,0)')], 2, 'ease-in-out'],
  headshake: [[T('translateX(0) rotateY(0)'), T('translateX(-8%) rotateY(-25deg)'), T('translateX(8%) rotateY(25deg)'), T('translateX(-8%) rotateY(-25deg)'), T('translateX(8%) rotateY(25deg)'), T('translateX(0) rotateY(0)')], 2],
  nod: [[T('translateY(0) rotateX(0)'), T('translateY(8%) rotateX(25deg)'), T('translateY(0) rotateX(0)')], 4],
  slam: [[{ transform: 'scale(3) rotate(-10deg)', opacity: 0 }, { transform: 'scale(.9) rotate(0)', opacity: 1, offset: .18 }, T('scale(1.05)', .25), T('scale(1)', .3), T('scale(1)')], 1, 'ease-in'],
  hug: [[T('scale(1,1)'), T('scale(1.35,.9)', .3), T('scale(1.3,.92)', .7), T('scale(1,1)')], 1],
  giggle: [[T('translateY(0) rotate(0)'), T('translateY(-3%) rotate(-4deg)'), T('translateY(0) rotate(4deg)')], 6],
  gasp: [[T('scale(1)'), T('scale(1.35)', .15), T('scale(1.25)', .6), T('scale(1)')], 1, 'ease-out'],
  gasp2: [[T('scale(1)'), T('scale(1.15) translateY(-5%)', .2), T('scale(1.15) translateY(-5%)', .7), T('scale(1)')], 1],
  peek: [[T('translateY(60%) scale(.9)'), T('translateY(15%)', .3), T('translateY(25%)', .5), T('translateY(10%)', .75), T('translateY(60%)')], 1, 'ease-in-out'],
  lean: [[T('translateX(0) rotate(0)'), T('translateX(-6%) rotate(-8deg) scale(1.1)', .3), T('translateX(-6%) rotate(-8deg) scale(1.1)', .8), T('translateX(0)')], 1],
  tiltlook: [[T('rotate(0) translateX(0)'), T('rotate(-14deg) translateX(-6%)'), T('rotate(-14deg) translateX(-6%)'), T('rotate(10deg) translateX(6%)'), T('rotate(10deg) translateX(6%)'), T('rotate(0)')], 1, 'ease-in-out'],
  salute: [[T('rotate(0)'), T('rotate(12deg) translateY(-5%)', .15), T('rotate(12deg) translateY(-5%)', .85), T('rotate(0)')], 1],
  zip: [[T('scaleX(1)'), T('scaleX(.6)', .2), T('scaleX(1.15)', .35), T('scaleX(1)', .5), T('scaleX(1)')], 1],
  raise: [[T('translateY(0) rotate(0)'), T('translateY(-6%) rotate(8deg)', .2), T('translateY(-6%) rotate(8deg)', .8), T('translateY(0)')], 1],
  flat: [[T('scale(1,1)'), T('scale(1.1,.8)', .3), T('scale(1.1,.8)', .8), T('scale(1,1)')], 1],
  flat2: [[T('skewX(0)'), T('skewX(-10deg)'), T('skewX(8deg)'), T('skewX(0)')], 1],
  fade: [[{ opacity: 1 }, { opacity: .3 }, { opacity: 1 }, { opacity: .3 }, { opacity: 1 }], 1],
  vanish: [[{ opacity: 1, transform: 'scale(1)' }, { opacity: .1, transform: 'scale(.95)', offset: .5 }, { opacity: .6, transform: 'scale(.95)', offset: .7 }, { opacity: 0, transform: 'scale(.9)' }], 1],
  smirk: [[T('translateX(0) rotate(0)'), T('translateX(8%) rotate(6deg)', .3), T('translateX(8%) rotate(6deg)', .8), T('translateX(0)')], 1],
  side: [[T('translateX(0)'), T('translateX(-12%) rotate(-4deg)', .25), T('translateX(-12%) rotate(-4deg)', .85), T('translateX(0)')], 1],
  roll2: [[T('rotate(0) translateY(0)'), T('rotate(-30deg) translateY(-8%)', .4), T('rotate(-30deg) translateY(-8%)', .6), T('rotate(0)')], 1],
  grit: [[T('scale(1,1)'), T('scale(1.1,.92)'), T('scale(1.08,.94) translateX(1%)'), T('scale(1.1,.92) translateX(-1%)'), T('scale(1,1)')], 2],
  exhale: [[T('scale(1.15)'), T('scale(.85)', .6), T('scale(1)')], 1, 'ease-out'],
  liar: [[T('scaleX(1)'), T('scaleX(1.35) translateX(10%)', .6), T('scaleX(1.35) translateX(10%)', .85), T('scaleX(1)')], 1],
  vibrounce: [[T('translate(0,0)'), T('translate(-4%,-25%) rotate(-5deg)'), T('translate(4%,0) rotate(5deg) scale(1.1,.9)'), T('translate(-3%,-15%) rotate(-3deg)'), T('translate(0,0) scale(1.08,.92)')], 6, 'linear'],
  droop: [[T('translateY(0) rotate(0)'), T('translateY(10%) rotate(-6deg) scale(.95)', .4), T('translateY(10%) rotate(-6deg) scale(.95)', .9), T('translateY(0)')], 1],
  sleep: [[T('rotate(0) scale(1)'), T('rotate(-14deg) scale(1.04)'), T('rotate(-14deg) scale(.98)'), T('rotate(-14deg) scale(1.04)'), T('rotate(0) scale(1)')], 1, 'ease-in-out'],
  sneeze: [[T('scale(1) rotate(0)'), T('scale(.9) rotate(-14deg) translateY(-5%)', .35), T('scale(1.3) rotate(10deg) translateY(4%)', .45), T('scale(1) rotate(0)', .7), T('scale(1)')], 1],
  heat: [[T('scale(1)'), T('scale(1.06) translateX(-1%)'), T('scale(1.06) translateX(1%)'), T('scale(1)')], 6, 'linear'],
  knock: [[T('rotate(0)'), T('rotate(-25deg) translateX(-6%)', .2), T('rotate(15deg)', .4), T('rotate(-10deg)', .6), T('rotate(0)')], 1],
  explode: [[T('scale(1)'), T('scale(.8)', .3), T('scale(1.3)', .45), T('scale(1.2)', .6), { transform: 'scale(3)', opacity: 0 }], 1, 'ease-in'],
  slidein: [[T('translateY(-110vh) rotate(-20deg)'), T('translateY(0) rotate(0)', .3), T('translateY(0) rotate(0) scale(1.05)', .4), T('scale(1)')], 1, 'ease-out'],
  zoomin: [[T('scale(.5)'), T('scale(1.8)', .25), T('scale(1.6) translateX(2%)', .4), T('scale(1.65) translateX(-2%)', .55), T('scale(1.6)', .7), T('scale(1)')], 1, 'ease-out'],
  swell: [[T('scale(1)'), T('scale(1.4)', .7), T('scale(1.3)')], 1, 'ease-in-out'],
  squeeze: [[T('scale(1,1)'), T('scale(.75,1.1)', .2), T('scale(.8,1.05)', .7), T('scale(1,1)')], 1],
  flail: [[T('rotate(0)'), T('rotate(-10deg) translateY(-4%)'), T('rotate(10deg) translateY(2%)')], 5],
  yawn: [[T('scale(1,1)'), T('scale(.95,1.3) translateY(-6%)', .4), T('scale(.95,1.3) translateY(-6%)', .7), T('scale(1,1)')], 1, 'ease-in-out'],
  puff: [[T('scale(1)'), T('scale(1.25,1.1)'), T('scale(1)'), T('scale(1.25,1.1)'), T('scale(1)')], 2],
  shake: [[T('translateX(0)'), T('translateX(-6%)'), T('translateX(6%)'), T('translateX(-6%)'), T('translateX(6%)'), T('translateX(0)')], 3, 'linear'],
  rattle: [[T('translateY(0) rotate(0)'), T('translateY(-4%) rotate(-6deg)'), T('translateY(0) rotate(6deg)')], 8, 'linear'],
  drop: [[T('translateY(-110vh)'), T('translateY(0) scale(1.3,.7)', .3), T('translateY(-15%) scale(.9,1.1)', .45), T('translateY(0) scale(1.1,.9)', .6), T('translateY(0) scale(1)')], 1, 'ease-in'],
  roar: [[T('scale(1)'), T('scale(.9)', .15), T('scale(1.6)', .3), T('scale(1.55) translateX(2%)', .5), T('scale(1.6) translateX(-2%)', .7), T('scale(1)')], 1],
  ghost: [[{ transform: 'translate(0,0)', opacity: 1 }, { transform: 'translate(-15%,-10%)', opacity: .4 }, { transform: 'translate(15%,-5%)', opacity: .9 }, { transform: 'translate(0,0)', opacity: .5 }, { transform: 'translate(0,0)', opacity: 1 }], 1, 'ease-in-out'],
  robot: [['translate(0,0) rotate(0)', 'translate(0,0) rotate(-10deg)', 'translate(10%,0) rotate(-10deg)', 'translate(10%,0) rotate(10deg)', 'translate(-10%,0) rotate(10deg)', 'translate(0,0) rotate(0)']
    .map((t) => ({ transform: t, easing: 'steps(1, end)' })), 1, 'linear'],
  glitch: [[{ transform: 'translate(0,0)', filter: 'none' }, { transform: 'translate(-5%,2%) skewX(10deg)', filter: 'hue-rotate(90deg)' }, { transform: 'translate(4%,-1%)', filter: 'none' },
    { transform: 'translate(2%,3%) skewX(-12deg)', filter: 'hue-rotate(-90deg) saturate(3)' }, { transform: 'translate(0,0)', filter: 'none' }].map((k) => ({ ...k, easing: 'steps(1, end)' })), 4, 'linear'],
  spin: [[T('rotate(0)'), T('rotate(720deg)')], 1, 'cubic-bezier(.4,0,.2,1)'],
  pulse: [[T('scale(1)'), T('scale(1.12)'), T('scale(1)')], 3],
  flip: [[T('rotateX(0)'), T('rotateX(360deg)')], 2, 'ease-in-out'],
  dash: [[{ transform: 'translateX(0)', opacity: 1 }, { transform: 'translateX(-20%)', opacity: 1, offset: .15 }, { transform: 'translateX(105vw)', opacity: 1, offset: .42 },
    { transform: 'translateX(105vw)', opacity: 0, offset: .43 }, { transform: 'translateX(-105vw)', opacity: 0, offset: .44 }, { transform: 'translateX(-105vw)', opacity: 1, offset: .45 },
    { transform: 'translateX(8%)', opacity: 1, offset: .8 }, { transform: 'translateX(0)', opacity: 1 }], 1, 'ease-in-out'],
  sink: [[T('scale(1) rotate(0)'), T('scale(1.1) rotate(90deg)', .3), T('scale(0) rotate(720deg)')], 1, 'ease-in'],
};

// ---------- moteur ----------
const norm = (s) => s.replace(/️/g, '');
const SPECS = new Map(Object.entries(FX_SPECS).map(([k, v]) => [norm(k), v]));
const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;

// Renvoie la clé d'effet si le texte est exactement UN emoji connu (espaces et retours ignorés), sinon null.
export function fxKey(text) {
  const s = String(text || '').replace(/\s+/g, '');
  if (!s || s.length > 16 || !segmenter) return null;
  let n = 0;
  for (const _ of segmenter.segment(s)) if (++n > 1) return null;
  const k = norm(s);
  return SPECS.has(k) ? s : null;
}

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
let layer = null;
let timers = [];
let appAnims = [];
let trackRaf = 0;
let hidden = null;   // emoji du message masqué pendant que sa copie animée joue
function getLayer() {
  if (!layer) { layer = document.createElement('div'); layer.id = 'fxLayer'; document.body.appendChild(layer); }
  return layer;
}
let follow = null;   // groupe déplacé pour suivre le message (clavier qui se ferme, défilement…)
function add(cls, parent = follow || getLayer()) { const d = document.createElement('div'); d.className = cls; parent.appendChild(d); return d; }
function later(ms, fn) { timers.push(setTimeout(fn, ms)); }
function clearFx() {
  timers.forEach(clearTimeout); timers = [];
  appAnims.forEach((a) => { try { a.cancel(); } catch {} }); appAnims = [];
  if (layer) layer.replaceChildren();
  follow = null;
  cancelAnimationFrame(trackRaf);
  if (hidden) { hidden.style.visibility = ''; hidden = null; }
}
// Particule : élément positionné en (x, y) via des étapes [x, y, rotation, échelle, opacité, offset?]
function part(content, size, steps, dur, delay, easing = 'linear', color = '') {
  const p = add('fx-p');
  if (content) p.textContent = content;
  p.style.fontSize = size + 'px';
  if (color && content) p.style.color = color;
  const frames = steps.map(([x, y, r = 0, s = 1, o = 1, off]) => {
    const f = { transform: `translate(${x}px,${y}px) translate(-50%,-50%) rotate(${r}deg) scale(${s})`, opacity: o };
    if (off !== undefined) f.offset = off;
    return f;
  });
  p.animate(frames, { duration: dur, delay, easing, fill: 'both' }).onfinish = () => p.remove();
  return p;
}
function shapePart(color, w, h, steps, dur, delay, easing) {
  const p = part('', 10, steps, dur, delay, easing);
  p.classList.add('fx-blob'); p.style.background = color; p.style.width = w + 'px'; p.style.height = h + 'px';
  return p;
}
function overlay(style, frames, dur, delay) {
  const o = add('fx-ov', getLayer());
  Object.assign(o.style, style);
  o.animate(frames, { duration: dur, delay, fill: 'both', easing: 'ease-in-out' }).onfinish = () => o.remove();
  return o;
}
function app() { return document.querySelector('.layout') || document.body; }
function appAnim(frames, opts) { const a = app().animate(frames, { ...opts, fill: 'none' }); appAnims.push(a); return a; }

const EFFECTS = {
  burst({ chars, n = 16, color, delay, c }) {
    const R = Math.max(c.W, c.H) * 0.5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(-.3, .3), d = R * rnd(.45, 1), r = rnd(-180, 180);
      const x = c.cx + Math.cos(a) * d, y = c.cy + Math.sin(a) * d;
      part(pick(chars), rnd(22, 40), [[c.cx, c.cy, 0, .2, 1], [x, y, r, 1.1, 1, .7], [x, y + 50, r, 1, 0]], rnd(1100, 1600), delay + rnd(0, 250), 'cubic-bezier(.2,.8,.3,1)', color);
    }
  },
  rain({ chars, n = 40, color, delay, c }) {
    for (let i = 0; i < n; i++) {
      const x = rnd(0, c.W);
      part(pick(chars), rnd(20, 40), [[x, -60, rnd(-20, 20)], [x + rnd(-40, 40), c.H + 60, rnd(-40, 40)]], rnd(1100, 2000), delay + rnd(0, 1400), 'ease-in', color);
    }
  },
  snow({ chars, n = 40, delay, c }) {
    for (let i = 0; i < n; i++) {
      const x = rnd(0, c.W);
      part(pick(chars), rnd(16, 32), [[x, -40, 0], [x + rnd(-60, 60), c.H * .5, 180], [x + rnd(-60, 60), c.H + 40, 360]], rnd(2400, 3600), delay + rnd(0, 1200));
    }
  },
  rise({ chars, n = 14, color, delay, c }) {
    for (let i = 0; i < n; i++) {
      const x = rnd(0, c.W);
      part(pick(chars), rnd(22, 42), [[x, c.H + 50, 0, .8, .9], [x + rnd(-60, 60), c.H * .5, rnd(-20, 20), 1, 1], [x + rnd(-60, 60), -60, rnd(-30, 30), 1.1, 0]], rnd(1800, 2800), delay + rnd(0, 1000), 'ease-out', color);
    }
  },
  sides({ chars, n = 30, delay, c }) {
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      const ex = c.cx + side * c.S * .28, ey = c.cy - c.S * .02;
      const px = ex + side * rnd(50, 130), py = ey - rnd(10, 70);
      const fx = ex + side * rnd(120, 320);
      part(pick(chars), rnd(18, 30), [[ex, ey, 0, .4], [px, py, side * 20, 1, 1, .25], [fx, c.H + 40, side * 40, 1, .9]], rnd(1000, 1400), delay + i * (1500 / n), 'cubic-bezier(.4,0,.9,.6)');
    }
  },
  fountain({ chars, n = 24, delay, c }) {
    for (let i = 0; i < n; i++) {
      const sx = c.cx, sy = c.cy - c.S * .35, px = sx + rnd(-220, 220), py = sy - rnd(120, 300);
      part(pick(chars), rnd(20, 34), [[sx, sy, 0, .4], [px, py, 0, 1, 1, .3], [px + (px - sx) * .6, c.H + 40, 30]], rnd(1300, 1800), delay + rnd(0, 900), 'cubic-bezier(.3,0,.8,.6)');
    }
  },
  orbit({ chars, n = 6, delay, c }) {
    const r = Math.max(46, c.S * .78);
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * 360;
      const steps = [];
      for (let k = 0; k <= 12; k++) {
        const a = (a0 + k * 30) * Math.PI / 180;
        steps.push([c.cx + Math.cos(a) * r, c.cy + Math.sin(a) * r * .45, 0, 1, k === 0 || k === 12 ? 0 : 1]);
      }
      part(chars[i % chars.length], Math.max(18, c.S * .2), steps, 2000, delay, 'linear');
    }
  },
  twinkle({ chars, n = 14, color, delay, c }) {
    for (let i = 0; i < n; i++) {
      const x = rnd(c.W * .05, c.W * .95), y = rnd(c.H * .08, c.H * .92), r = rnd(-30, 30);
      part(pick(chars), rnd(20, 44), [[x, y, r, 0, 0], [x, y, r + 20, 1.2, 1, .5], [x, y, r + 40, 0, 0]], rnd(700, 1100), delay + rnd(0, 1700), 'ease-in-out', color);
    }
  },
  drift({ chars, n = 10, delay, c }) {
    for (let i = 0; i < n; i++) {
      const y = rnd(c.H * .1, c.H * .9);
      part(pick(chars), rnd(26, 48), [[-80, y, 0, .8], [c.W * .5, y + rnd(-40, 40), 0, 1.1], [c.W + 80, y + rnd(-40, 40), 0, .9]], rnd(900, 1600), delay + rnd(0, 1300), 'ease-in-out');
    }
  },
  zzz({ chars, n = 5, delay, c }) {
    for (let i = 0; i < n; i++) {
      const sx = c.cx + c.S * .3, sy = c.cy - c.S * .3;
      part(chars[i % chars.length], Math.max(18, c.S * .18), [[sx, sy, 0, .4, 0], [sx + rnd(30, 70), sy - rnd(60, 110), -10, .9, 1, .4], [sx + rnd(80, 160), sy - rnd(160, 260), 10, 1.4, 0]], 1500, delay + i * 380, 'ease-out');
    }
  },
  spit({ chars, n = 12, delay, c }) {
    for (let i = 0; i < n; i++) {
      const sx = c.cx, sy = c.cy + c.S * .15;
      part(pick(chars), rnd(20, 30), [[sx, sy, 0, .3], [sx + rnd(-c.W * .5, c.W * .5), c.H + 60, rnd(-60, 60), 2.4]], rnd(900, 1300), delay + 500 + rnd(0, 500), 'ease-in');
    }
  },
  spray({ n = 30, color = '#7bd657', delay, c }) {
    for (let i = 0; i < n; i++) {
      const sx = c.cx, sy = c.cy + c.S * .2, s = rnd(8, 18);
      shapePart(color, s, s * 1.2, [[sx, sy, 0, .5], [sx + rnd(-c.W * .45, c.W * .45), c.H + 40, 0, 2]], rnd(800, 1200), delay + 450 + rnd(0, 500), 'ease-in');
    }
  },
  drip({ n = 10, color = '#7fd3ff', delay, c }) {
    for (let i = 0; i < n; i++) {
      const x = c.cx + rnd(-c.S * .35, c.S * .35), s = rnd(8, 16);
      shapePart(color, s, s * 1.3, [[x, c.cy + c.S * .3, 0, .4], [x, c.cy + c.S * .45, 0, 1, 1, .2], [x, c.H + 40, 0, 1.1]], rnd(1200, 1800), delay + rnd(200, 1600), 'ease-in');
    }
  },
  steam({ chars, n = 12, delay, c }) {
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1, sx = c.cx + side * c.S * .45, sy = c.cy + c.S * .05;
      const p = part(pick(chars), rnd(26, 40), [[sx, sy, 0, .5, 1], [sx + side * rnd(200, 380), sy - rnd(0, 120), 0, 2, 0]], 900, delay + i * 140, 'ease-out');
      if (side < 0) p.style.scale = '-1 1';
    }
  },
  confetti({ n = 70, delay, c }) {
    const cols = ['#ff5fa2', '#ffd54a', '#3ddc84', '#4a9dff', '#a66cff', '#ff7a59', '#22c3c3'];
    for (let i = 0; i < n; i++) {
      const x = rnd(0, c.W);
      shapePart(pick(cols), rnd(7, 11), rnd(12, 18), [[x, -30, rnd(0, 180)], [x + rnd(-80, 80), c.H * .5, rnd(360, 720)], [x + rnd(-80, 80), c.H + 30, rnd(720, 1080)]], rnd(1600, 2600), delay + rnd(0, 900), 'ease-in');
    }
  },
  ring({ n = 1, color = '#ffffff', delay, c }) {
    for (let i = 0; i < n; i++) {
      const r = add('fx-ring');
      const rs = Math.max(70, c.S);
      Object.assign(r.style, { width: rs + 'px', height: rs + 'px', left: c.cx - rs / 2 + 'px', top: c.cy - rs / 2 + 'px', borderColor: color, borderWidth: Math.max(3, rs * .04) + 'px' });
      r.animate([{ transform: 'scale(.4)', opacity: 1 }, { transform: 'scale(4.5)', opacity: 0 }], { duration: 1000, delay: delay + 150 + i * 280, easing: 'ease-out', fill: 'both' }).onfinish = () => r.remove();
    }
  },
  halo({ delay, c }) {
    const h = add('fx-halo');
    Object.assign(h.style, { width: c.S * .62 + 'px', height: c.S * .17 + 'px', left: c.cx - c.S * .31 + 'px', top: c.cy - c.S * .7 + 'px', borderWidth: Math.max(2, c.S * .05) + 'px' });
    h.animate([{ opacity: 0, transform: 'translateY(-30px)' }, { opacity: 1, transform: 'translateY(0)', offset: .15 }, { opacity: 1, transform: 'translateY(-6px)', offset: .5 }, { opacity: 1, transform: 'translateY(0)', offset: .85 }, { opacity: 0 }],
      { duration: c.D, delay, fill: 'both' }).onfinish = () => h.remove();
  },
  beam({ color = '#6aff8a', delay, c }) {
    const bw = Math.max(110, c.S * 1.4);
    overlay({ left: c.cx - bw / 2 + 'px', width: bw + 'px', right: 'auto', bottom: c.H - c.cy + 'px', background: `linear-gradient(${color}00, ${color}aa)`, clipPath: 'polygon(40% 0, 60% 0, 100% 100%, 0 100%)' },
      [{ opacity: 0 }, { opacity: .9 }, { opacity: .5 }, { opacity: .9 }, { opacity: 0 }], c.D, delay);
  },
  scan({ delay, c }) {
    overlay({ background: 'repeating-linear-gradient(0deg, rgba(0,255,170,.12) 0 2px, transparent 2px 5px)' },
      [0, .9, .3, 1, .2, .8, 0].map((o) => ({ opacity: o, easing: 'steps(1, end)' })), c.D, delay);
  },
  fog({ delay, c }) {
    overlay({ backdropFilter: 'blur(6px)', webkitBackdropFilter: 'blur(6px)', background: 'rgba(255,255,255,.15)' }, [{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 1, offset: .8 }, { opacity: 0 }], c.D, delay);
  },
  flash({ color = '#ffffff', delay }) { overlay({ background: color }, [{ opacity: 0 }, { opacity: .8, offset: .15 }, { opacity: 0 }], 500, delay); },
  tint({ color = '#00000055', delay, c }) {
    overlay({ background: `radial-gradient(circle, transparent 30%, ${color} 100%)` }, [{ opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: 1, offset: .8 }, { opacity: 0 }], c.D, delay);
  },
  dark({ delay, c }) { overlay({ background: 'rgba(0,0,0,.7)' }, [{ opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: 1, offset: .8 }, { opacity: 0 }], c.D, delay); },
  glow({ color = '#ffffff', c }) { c.actor.style.filter = `drop-shadow(0 0 ${Math.round(c.S * .12)}px ${color}) drop-shadow(0 0 ${Math.round(c.S * .3)}px ${color})`; },
  morph({ chars, delay, c }) {
    if (!delay) { c.actor.textContent = chars[0]; return; }
    later(delay, () => {
      c.actor.textContent = chars[0];
      c.actor.animate([{ scale: '1.4' }, { scale: '1' }], { duration: 300, easing: 'ease-out', composite: 'add' });
    });
  },
  // Effets sur tout l'écran du chat
  shake({ n = 5, delay }) {
    const a = n * 2;
    appAnim([0, -a, a, -a, a, -a / 2, a / 2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 500, delay });
  },
  quake({ delay }) {
    appAnim([[0, 0], [-14, 6], [12, -8], [-10, -4], [14, 8], [-8, 4], [6, -6], [0, 0]].map(([x, y]) => ({ transform: `translate(${x}px,${y}px)` })), { duration: 600, delay, iterations: 2 });
  },
  sbounce({ delay }) {
    appAnim([0, -26, 0, -14, 0, -6, 0].map((y) => ({ transform: `translateY(${y}px)` })), { duration: 900, delay, iterations: 2, easing: 'ease-out' });
  },
  stilt({ delay, c }) { appAnim([0, -3, 3, -2, 0].map((r) => ({ transform: `rotate(${r}deg)` })), { duration: c.D, delay, easing: 'ease-in-out' }); },
  blur({ delay, c }) { appAnim([{ filter: 'blur(0)' }, { filter: 'blur(4px)' }, { filter: 'blur(1px)' }, { filter: 'blur(4px)' }, { filter: 'blur(0)' }], { duration: c.D, delay }); },
  hue({ delay, c }) { appAnim([{ filter: 'hue-rotate(0deg)' }, { filter: 'hue-rotate(360deg)' }], { duration: c.D, delay }); },
};

function parse(spec) {
  const segs = spec.split('|').map((s) => s.trim().split(/\s+/));
  const [anim, ...aargs] = segs[0];
  let D = 2400;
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

// origin : l'emoji dans le message, ou une fonction qui le retrouve (le chat se redessine pendant l'animation).
// Sans origine visible, on anime en bas du chat, à la même taille.
export function playFx(key, origin) {
  const spec = SPECS.get(norm(String(key || '')));
  if (!spec) return;
  clearFx();
  const find = typeof origin === 'function' ? origin : () => origin;
  const { anim, D, fx } = parse(spec);
  const W = innerWidth, H = innerHeight;
  let el = find();
  let rect = el?.isConnected ? el.getBoundingClientRect() : null;
  if (rect && (rect.bottom < 0 || rect.top > H || !rect.width)) { rect = null; el = null; }
  const fs = rect ? parseFloat(getComputedStyle(el).fontSize) || 34 : 34;
  if (!rect) rect = { left: W / 2 - fs * .6, top: H * .62, width: fs * 1.2, height: fs * 1.2 };
  follow = add('fx-follow', getLayer());
  // Copie de l'emoji posée exactement sur l'original, qui est masqué pendant l'animation
  const actor = add('fx-actor');
  actor.textContent = key;
  Object.assign(actor.style, { left: rect.left + 'px', top: rect.top + 'px', width: rect.width + 'px', height: rect.height + 'px', fontSize: fs + 'px' });
  const hide = (x) => { if (hidden && hidden !== x) hidden.style.visibility = ''; if (x) x.style.visibility = 'hidden'; hidden = x; };
  if (el) hide(el);
  // Suivi : si le message bouge (clavier, défilement, nouveau rendu), tout le groupe le suit
  const group = follow;
  const x0 = rect.left, y0 = rect.top;
  let done = false;
  const track = () => {
    if (done || !group.isConnected) return;
    const cur = el ? find() : null;
    if (cur && cur.isConnected) {
      if (cur !== hidden) hide(cur);
      const r = cur.getBoundingClientRect();
      group.style.transform = `translate(${r.left - x0}px, ${r.top - y0}px)`;
    }
    trackRaf = requestAnimationFrame(track);
  };
  if (el) trackRaf = requestAnimationFrame(track);
  const S = Math.max(rect.width, rect.height);
  const [kf, iter = 1, easing = 'ease-in-out'] = A[anim] || A.pop;
  const a = actor.animate(kf, { duration: (D * .85) / iter, iterations: iter, easing, fill: 'both' });
  a.onfinish = () => {
    // retour en douceur à sa place, puis on rend l'emoji du message
    actor.animate([{ transform: 'scale(.6)', opacity: .4 }, { transform: 'scale(1)', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.3,1.6,.5,1)' }).onfinish = () => {
      actor.remove();
      if (follow !== group) return;   // un autre effet a pris la main
      hide(null);
      const left = () => { if (!group.childElementCount) { done = true; group.remove(); } else setTimeout(left, 300); };
      left();
    };
  };
  const c = { W, H, cx: rect.left + rect.width / 2, cy: rect.top + rect.height / 2, S, D, actor };
  for (const f of fx) { try { EFFECTS[f.name]?.({ ...f, n: f.n || undefined, c, chars: f.chars.length ? f.chars : [key] }); } catch {} }
}
