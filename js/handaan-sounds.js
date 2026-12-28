// The sounds of Handaang Any-any. Like the ones in sounds.js, they are made by
// the browser while you play. Only the cat's meow is a recording.
//
// VOICES has one short sound for each thing in assets/data/elements.json, under
// the same "id". A result sounds like the thing in its "as".

const GameSound = (() => {
  const { tone, hiss, voice, clang } = Sound.tools;

  // ---------- Small parts that many sounds share ----------

  // Someone says something short. "notes" are pitches, "vowels" are the letters.
  const say = (long, notes, vowels, loud = 0.6) => (c, out, at) => {
    const spread = (list) => list.map((value, i) => [list.length > 1 ? i * long / (list.length - 1) : 0, value]);
    voice(c, out, at, { pitch: spread(notes), loud: [[0, 0], [0.025, loud], [long * 0.7, loud * 0.8], [long, 0]], vowels: spread([...vowels]) });
  };
  const all = (...parts) => (c, out, at) => parts.forEach((part) => part(c, out, at));
  const later = (time, part) => (c, out, at) => part(c, out, at + time);
  const note = (pitch, long, loud = 0.25, type = "sine") => (c, out, at) =>
    tone(c, out, at, { type, pitch: [[0, pitch]], loud: [[0, 0], [0.006, loud], [long, 0]] });
  const slide = (from, to, long, loud = 0.35, type = "sine") => (c, out, at) =>
    tone(c, out, at, { type, pitch: [[0, from], [long, to]], loud: [[0, 0], [0.01, loud], [long * 0.6, loud * 0.8], [long, 0]] });
  const puff = (pitch, long, loud = 0.4, type = "bandpass", q = 1) => (c, out, at) =>
    hiss(c, out, at, { loud: [[0, loud], [long, 0]], filter: { type, q, pitch: [[0, pitch]] } });
  // Small brass gongs, like a kulintang
  const gong = (pitch, loud = 0.22, long = 0.9) => (c, out, at) => clang(c, out, at, pitch, loud, long, [1, 2.02, 2.9]);
  const horn = (long, pitches = [440, 554]) => (c, out, at) => pitches.forEach((pitch) =>
    tone(c, out, at, { type: "square", pitch: [[0, pitch]], loud: [[0, 0], [0.01, 0.1], [long, 0.1], [long + 0.03, 0]], filter: { type: "lowpass", pitch: [[0, 2400]] } }));
  const crunch = (bites, low = 2200) => (c, out, at) => {
    for (let i = 0; i < bites * 5; i++) {
      const from = Math.floor(i / 5) * 0.17 + (i % 5) * 0.014;
      hiss(c, out, at + from, { loud: [[0, 0.55], [0.018, 0]], filter: { type: "bandpass", q: 1.4, pitch: [[0, low + (i * 733) % 1900]] } });
    }
  };
  const slurp = (long) => (c, out, at) => {
    hiss(c, out, at, { loud: [[0, 0], [long * 0.3, 0.3], [long * 0.92, 0.5], [long, 0]], filter: { type: "bandpass", q: 5, pitch: [[0, 600], [long, 2600]] } });
    tone(c, out, at, { pitch: [[long * 0.95, 500], [long + 0.07, 1300]], loud: [[long * 0.95, 0.35], [long + 0.08, 0]] });
  };
  const sizzle = (long) => (c, out, at) => {
    hiss(c, out, at, { loud: [[0, 0.32], [0.08, 0.16], [long, 0]], filter: { type: "highpass", pitch: [[0, 3800]] } });
    for (let i = 0; i < 9; i++) puff(2600 + (i * 911) % 2500, 0.02, 0.3)(c, out, at + long * ((i * 0.37) % 0.85));
  };
  const jiggle = (c, out, at) => tone(c, out, at, {
    pitch: Array.from({ length: 13 }, (x, i) => [i * 0.05, 300 + (i % 2 ? 1 : -1) * 130 * (1 - i / 13)]),
    loud: [[0, 0], [0.02, 0.45], [0.6, 0]]
  });
  const pop = (pitch = 1) => (c, out, at) => tone(c, out, at, { pitch: [[0, 320 * pitch], [0.07, 900 * pitch]], loud: [[0, 0.5], [0.09, 0]] });
  const radio = (name) => (c, out, at) => Sound.recipes[name](c, out, at);

  // ---------- Every thing on the tray ----------

  const VOICES = {
    // People. Nobody says real words, but you know the tone.
    tita: say(0.42, [330, 520, 380], "ai"),
    ninang: say(0.5, [300, 300, 460, 340], "uui"),
    inaanak: all(say(0.16, [520, 600], "eo", 0.5), later(0.2, say(0.22, [600, 480], "oo", 0.5))),
    pinsan: say(0.28, [210, 290, 230], "oi"),
    mama: say(0.4, [260, 430, 300], "aoi", 0.7),
    papa: all(say(0.2, [120, 110], "uo"), later(0.26, say(0.3, [125, 95], "ou"))),
    tito: all(...[0, 0.15, 0.3, 0.45].map((from, i) => later(from, say(0.12, [175 - i * 9, 150 - i * 9], "aa", 0.65)))),
    lola: say(0.62, [300, 340, 305, 335, 290, 300, 240], "aai", 0.55),
    kapitbahay: all(puff(5200, 0.16, 0.4), later(0.07, puff(6200, 0.2, 0.3)), later(0.32, say(0.24, [280, 390], "ui", 0.5))),
    balikbayan: say(0.55, [190, 320, 200], "uau", 0.65),
    // Food
    shanghai: crunch(2),
    lechon: all(crunch(3, 1300), later(0.05, puff(300, 0.12, 0.5, "lowpass"))),
    hamon: all(puff(900, 0.05, 0.6), later(0.16, puff(900, 0.05, 0.6)), later(0.32, all(puff(700, 0.06, 0.7), slide(240, 120, 0.12)))),
    spaghetti: slurp(0.42),
    pancit: slurp(0.62),
    "leche-flan": jiggle,
    "fruit-salad": all(gong(1500, 0.18, 0.4), later(0.13, gong(1900, 0.16, 0.4)), later(0.24, pop(0.8))),
    "queso-de-bola": all(...[0, 0.17, 0.3, 0.39, 0.45].map((from, i) => later(from, slide(240 - i * 12, 130, 0.09, 0.5 - i * 0.07)))),
    puto: all(pop(0.7), later(0.11, pop(0.9)), later(0.22, pop(1.15))),
    "12-round-fruits": all(...[262, 330, 392, 523, 659, 784].map((pitch, i) => later(i * 0.065, note(pitch, 0.2, 0.3, "triangle")))),
    bibingka: sizzle(0.6),
    kanin: all(gong(520, 0.2, 0.3), later(0.14, puff(1500, 0.14, 0.35)), later(0.32, puff(1300, 0.14, 0.35))),
    adobo: all(sizzle(0.75), slide(170, 120, 0.2, 0.25)),
    "halo-halo": all(crunch(2, 3600), later(0.33, gong(2100, 0.2, 0.5)), later(0.45, gong(2600, 0.16, 0.5))),
    balut: all(puff(2400, 0.02, 0.7), later(0.15, puff(2400, 0.02, 0.7)), later(0.32, crunch(1, 1700))),
    bangus: all(puff(500, 0.07, 0.7, "lowpass"), later(0.14, puff(560, 0.07, 0.6, "lowpass")), later(0.2, sizzle(0.5))),
    taho: say(0.62, [215, 300, 305, 240], "aoo", 0.65),
    sorbetes: all(...[0, 0.13, 0.26, 0.39].map((from, i) => later(from, gong(i % 2 ? 2350 : 2100, 0.2, 0.35)))),
    // Things
    tupperware: all(puff(1800, 0.03, 0.7), later(0.13, all(puff(1300, 0.04, 0.7), pop(0.8)))),
    kwitis: all(slide(800, 2700, 0.36, 0.13), later(0.4, all(puff(900, 0.3, 0.7, "lowpass"), slide(150, 45, 0.25, 0.5)))),
    coins: all(...[0, 0.05, 0.12, 0.2, 0.25, 0.36].map((from, i) => later(from, gong(2700 + (i * 617) % 1500, 0.13, 0.28)))),
    videoke: all(...[523, 659, 784].map((pitch, i) => later(i * 0.12, note(pitch, i === 2 ? 0.5 : 0.16, 0.16, "square")))),
    tsinelas: all(puff(1400, 0.06, 0.9), slide(260, 110, 0.08, 0.5), later(0.2, puff(1100, 0.05, 0.45))),
    jeepney: all(horn(0.1), later(0.18, horn(0.3))),
    aspin: radio("arf"),
    puspin: (c, out, at) => Sound.recipes.meow(c, out, at),
    "electric-fan": (c, out, at) => {
      hiss(c, out, at, { loud: [[0, 0], [0.3, 0.35], [0.55, 0.3], [0.85, 0]], filter: { type: "bandpass", q: 0.8, pitch: [[0, 300], [0.4, 900], [0.85, 420]] } });
      tone(c, out, at, { type: "triangle", pitch: [[0, 60], [0.4, 128], [0.85, 90]], loud: [[0, 0], [0.3, 0.22], [0.85, 0]] });
    },
    "polka-dots": all(...[784, 988, 784, 1175].map((pitch, i) => later(i * 0.09, note(pitch, 0.1, 0.3)))),
    torotot: (c, out, at) => [310, 466].forEach((pitch) => tone(c, out, at, {
      type: "sawtooth", pitch: [[0, pitch * 0.88], [0.06, pitch], [0.45, pitch * 0.93]], loud: [[0, 0], [0.03, 0.22], [0.38, 0.2], [0.45, 0]], filter: { type: "lowpass", q: 3, pitch: [[0, 1900]] }
    })),
    parol: all(...[1047, 1319, 1568, 2093, 2637].map((pitch, i) => later(i * 0.055, note(pitch, 0.4, 0.15)))),
    ampao: all(puff(4300, 0.07, 0.5), later(0.1, puff(5200, 0.1, 0.45)), later(0.24, gong(2900, 0.14, 0.35))),
    "13th-month-pay": all(puff(2400, 0.04, 0.6), later(0.1, all(gong(1760, 0.2, 0.8), gong(2217, 0.18, 0.8)))),
    traffic: all(horn(0.14, [392, 494]), later(0.2, horn(0.1, [523, 622])), later(0.28, horn(0.32, [330, 415]))),
    diet: all(...[392, 370, 349].map((pitch, i) => later(i * 0.17, slide(pitch, pitch * 0.94, 0.16, 0.12, "sawtooth"))), later(0.51, slide(330, 270, 0.4, 0.13, "sawtooth"))),
    "balikbayan-box": all((c, out, at) => hiss(c, out, at, { loud: [[0, 0.2], [0.28, 0.45], [0.3, 0]], filter: { type: "bandpass", q: 1.5, pitch: [[0, 1800], [0.3, 3600]] } }), later(0.36, all(slide(130, 55, 0.18, 0.7), puff(400, 0.08, 0.5, "lowpass")))),
    cellphone: all(...[1319, 1175, 740, 831, 1319].map((pitch, i) => later(i * 0.1, note(pitch, 0.12, 0.12, "square")))),
    walis: all(puff(3000, 0.2, 0.5, "bandpass", 0.6), later(0.26, puff(3500, 0.22, 0.5, "bandpass", 0.6))),
    sampaguita: all(...[659, 784, 988, 1319].map((pitch, i) => later(i * 0.09, note(pitch, 0.6, 0.2, "triangle"))))
  };

  // ---------- The moments of the game ----------

  const MOMENTS = {
    // Lifting something from the tray, and taking it off the bilao again
    lift: slide(420, 620, 0.06, 0.2),
    off: slide(700, 280, 0.1, 0.35),
    // The bilao shakes: rice on woven bamboo, faster and faster
    shake: (c, out, at) => {
      [0, 0.12, 0.23, 0.33, 0.42, 0.49, 0.55, 0.6].forEach((from, i) =>
        hiss(c, out, at + from, { loud: [[0, 0], [0.012, 0.3 + i * 0.04], [0.075, 0]], filter: { type: "bandpass", q: 0.9, pitch: [[0, i % 2 ? 2100 : 3000]] } }));
      tone(c, out, at, { type: "triangle", pitch: [[0, 180], [0.65, 620]], loud: [[0, 0], [0.55, 0.16], [0.66, 0]] });
    },
    // Something you already have: the bilao shrugs
    again: all(note(392, 0.14, 0.32, "triangle"), later(0.13, note(311, 0.24, 0.32, "triangle"))),
    // Something new
    common: all(gong(523), later(0.13, gong(784, 0.24))),
    rare: all(...[523, 659, 784, 1047, 1319].map((pitch, i) => later(i * 0.085, gong(pitch, 0.2, 0.9)))),
    chaotic: all(slide(260, 1150, 0.28, 0.3, "triangle"), later(0.3, jiggle), later(0.34, all(gong(415, 0.22, 0.7), gong(587, 0.2, 0.6), gong(623, 0.18, 0.6))), later(0.62, horn(0.12, [330, 466]))),
    legendary: (c, out, at) => {
      for (let i = 0; i < 16; i++) puff(260, 0.05, 0.16 + i * 0.03, "lowpass")(c, out, at + i * 0.035);  // drum roll
      [262, 392, 523, 659].forEach((pitch) => gong(pitch, 0.2, 2)(c, out, at + 0.6));
      slide(110, 48, 0.5, 0.5)(c, out, at + 0.6);
      [523, 659, 784, 1047, 1319, 1568].forEach((pitch, i) => gong(pitch, 0.17, 1)(c, out, at + 0.72 + i * 0.09));
      [1.45, 1.9, 2.35].forEach((from, i) => {  // the fireworks on the screen
        puff(1100, 0.5, 0.4 - i * 0.07, "lowpass")(c, out, at + from);
        for (let j = 0; j < 8; j++) puff(4200, 0.03, 0.16)(c, out, at + from + 0.12 + ((j * 0.37) % 0.5));
      });
    },
    // A new thing for the tray
    unlock: all(...[784, 1047, 1568].map((pitch, i) => later(i * 0.08, note(pitch, 0.35, 0.2, "triangle")))),
    // Bisita sa Pinto: "Tao po!", the door, a happy guest, and one who wanted something else
    knock: all(...[0, 0.16, 0.32].map((from) => later(from, all(slide(210, 120, 0.09, 0.6), puff(900, 0.04, 0.5)))), later(0.62, say(0.42, [230, 270, 330, 250], "aoo", 0.6))),
    door: (c, out, at) => {
      tone(c, out, at, { type: "sawtooth", pitch: Array.from({ length: 12 }, (x, i) => [i * 0.03, 210 + i * 17 + (i % 2) * 34]), loud: [[0, 0], [0.05, 0.16], [0.28, 0.12], [0.35, 0]], filter: { type: "bandpass", q: 3, pitch: [[0, 900], [0.35, 1500]] } });
      puff(500, 0.06, 0.4, "lowpass")(c, out, at);
    },
    fed: all(...[523, 659, 784, 659, 1047].map((pitch, i) => later(i * 0.1, gong(pitch, 0.2, 0.7))), later(0.6, say(0.3, [300, 420, 340], "aa", 0.45))),
    picky: later(0.35, all(say(0.16, [250, 240], "uu", 0.5), later(0.2, say(0.26, [225, 175], "uu", 0.5)))),
    // Lola: a wise "hmmm?", an "ay, sige na" when you beg, and another riddle
    lola: say(0.6, [205, 190, 215, 290], "uuu", 0.6),
    beg: all(say(0.3, [330, 370, 290], "ai", 0.55), later(0.36, say(0.42, [270, 285, 210], "aoo", 0.5))),
    riddle: all(puff(3600, 0.09, 0.4), later(0.12, say(0.4, [210, 260, 300], "uu", 0.5)))
  };
  // How long each reveal takes before the thing itself is heard, in milliseconds
  const REVEALS = { common: 420, rare: 640, chaotic: 860, legendary: 2700 };

  // Some come out too soft or too loud. These numbers make them even (1 changes nothing).
  const LEVELS = {
    papa: 1.7, tito: 2.2, lola: 2, shanghai: 1.8, lechon: 2, balut: 2, "electric-fan": 2.2, ampao: 1.6, diet: 2, cellphone: 2,
    "leche-flan": 0.55, "fruit-salad": 0.65, puto: 0.65, tupperware: 0.65, rare: 0.75, chaotic: 0.5, legendary: 0.65, beg: 1.7, riddle: 2, door: 3, picky: 2
  };
  const level = (name, sound) => (c, out, at) => {
    const gain = c.createGain();
    gain.gain.value = LEVELS[name] ?? 1;
    gain.connect(out);
    sound(c, gain, at);
  };
  Object.entries(VOICES).forEach(([id, sound]) => { Sound.recipes[`thing-${id}`] = level(id, sound); });
  Object.entries(MOMENTS).forEach(([name, sound]) => { Sound.recipes[`game-${name}`] = level(name, sound); });

  // ---------- Playing them ----------

  let timers = [];
  const isOn = () => data.handaan.sounds;
  const hush = () => { timers.forEach(clearTimeout); timers = []; };
  const soon = (time, action) => timers.push(setTimeout(action, time));

  function moment(name) {
    if (isOn()) Sound.once(`game-${name}`);
  }
  // The sound of one thing. A result sounds like what it is "as".
  function thing({ id, as }, loud = 1) {
    if (!isOn()) return;
    const name = `thing-${as ?? id}`;
    Sound.once(Sound.recipes[name] ? name : "pop", loud);
  }
  // A discovery: how rare it is, then the thing itself, then what you unlocked
  function reveal(recipe, extra) {
    if (!isOn()) return;
    hush();
    moment(recipe.rarity);
    soon(REVEALS[recipe.rarity], () => thing(recipe, 0.9));
    if (extra) soon(REVEALS[recipe.rarity] + 950, () => moment("unlock"));
  }

  const afterwards = (time, action) => { if (isOn()) soon(time, action); };

  return { moment, thing, reveal, hush, later: afterwards, VOICES, MOMENTS };
})();
