// The quiet background of the whole site: a soft guitar, and people talking
// somewhere in the house. You can never make out the words, because there are
// none. The browser makes it all, once, and then plays it in a loop.

const Music = (() => {
  const BEAT = 0.84, BARS = 16, LONG = BEAT * 3 * BARS;  // a slow waltz, about 40 seconds
  const TAIL = 3;          // what still rings at the end is laid over the beginning
  const RATE = 22050;
  const LOUD = 0.5;        // how loud all of it is, from 0 to 1
  const TALK = 1;          // how loud the people are

  // One chord for each bar: the low note, then the notes above it
  const C = [48, 55, 60, 64], AM = [45, 52, 57, 60], DM = [50, 57, 62, 65], G = [43, 50, 59, 62], F = [41, 53, 57, 60], EM = [40, 52, 59, 64];
  const CHORDS = [C, AM, DM, G, C, EM, F, G, F, G, EM, AM, DM, G, C, G];
  // The tune over it: [bar, beat, note]
  const TUNE = [
    [0, 0, 67], [0, 2, 69], [1, 0, 72], [2, 0, 69], [2, 2, 67], [3, 0, 62],
    [4, 0, 64], [4, 2, 67], [5, 0, 71], [6, 0, 69], [6, 1.5, 67], [6, 2, 65], [7, 0, 67],
    [8, 0, 72], [8, 2, 74], [9, 0, 71], [10, 0, 67], [10, 2, 71], [11, 0, 69],
    [12, 0, 65], [12, 1.5, 67], [12, 2, 69], [13, 0, 67], [13, 2, 62], [14, 0, 64], [14, 1, 60]
  ];

  // Always the same "random" numbers, so the loop is always the good one
  function dice(seed) {
    return () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  // A plucked string: a short burst of noise that goes round and round, and gets softer.
  function pluck(wave, at, note, loud, random) {
    const size = Math.round(RATE / (440 * 2 ** ((note - 69) / 12)));
    const string = new Float32Array(size);
    let last = 0;
    for (let i = 0; i < size; i++) string[i] = last = last * 0.72 + (random() * 2 - 1) * 0.28;  // dull, like nylon
    const from = Math.floor(at * RATE), long = Math.floor(2.6 * RATE);
    for (let i = 0, p = 0; i < long && from + i < wave.length; i++) {
      const next = (p + 1) % size;
      wave[from + i] += string[p] * loud * Math.min(1, i / 60) * (1 - i / long);
      string[p] = (string[p] * 0.52 + string[next] * 0.48) * 0.9975;
      p = next;
    }
  }

  // Someone talking: a humming throat, and a mouth that keeps changing shape
  function talker(c, out, random, { pitch, loud, side }) {
    const throat = c.createOscillator(), gain = c.createGain(), place = c.createGain();
    throat.type = "sawtooth";
    throat.frequency.value = pitch;
    gain.gain.value = 0;
    const mouths = [[480, 5, 1], [1250, 7, 0.45]].map(([middle, q, much]) => {
      const mouth = c.createBiquadFilter(), part = c.createGain();
      mouth.type = "bandpass";
      mouth.frequency.value = middle;
      mouth.Q.value = q;
      part.gain.value = much;
      throat.connect(mouth).connect(part).connect(gain);
      return { mouth, middle };
    });
    place.gain.value = loud;
    gain.connect(place).connect(out);
    let time = random() * 3 + side;
    while (time < LONG - 0.5) {
      const count = 4 + Math.floor(random() * 11);  // syllables in one sentence
      const mood = 0.9 + random() * 0.25;
      for (let i = 0; i < count && time < LONG; i++) {
        const long = 0.11 + random() * 0.13;
        const top = (0.5 + random() * 0.5) * (1 - i / count * 0.4);
        gain.gain.setValueAtTime(i ? 0.12 : 0, time);
        gain.gain.linearRampToValueAtTime(top, time + long * 0.35);
        gain.gain.linearRampToValueAtTime(i === count - 1 ? 0 : 0.12, time + long);
        throat.frequency.linearRampToValueAtTime(pitch * mood * (1.12 - i / count * 0.25 + (random() - 0.5) * 0.16), time + long * 0.6);
        mouths.forEach(({ mouth, middle }) => mouth.frequency.linearRampToValueAtTime(middle * (0.62 + random() * 0.8), time + long * 0.5));
        time += long;
      }
      time += 0.7 + random() * 3.4;  // someone else's turn
    }
    throat.start(0);
  }

  // Someone whispering: only breath
  function whisperer(c, out, random, noise) {
    const breath = c.createBufferSource(), mouth = c.createBiquadFilter(), gain = c.createGain();
    breath.buffer = noise;
    breath.loop = true;
    mouth.type = "bandpass";
    mouth.Q.value = 1.6;
    mouth.frequency.value = 1500;
    gain.gain.value = 0;
    breath.connect(mouth).connect(gain).connect(out);
    let time = 2 + random() * 4;
    while (time < LONG - 1) {
      for (let i = 0, count = 5 + random() * 8; i < count && time < LONG; i++) {
        const long = 0.1 + random() * 0.14;
        gain.gain.setValueAtTime(0.01, time);
        gain.gain.linearRampToValueAtTime(0.1 + random() * 0.12, time + long * 0.3);
        gain.gain.linearRampToValueAtTime(0.01, time + long);
        mouth.frequency.linearRampToValueAtTime(1100 + random() * 1300, time + long * 0.5);
        time += long;
      }
      gain.gain.linearRampToValueAtTime(0, time + 0.1);
      time += 3 + random() * 5;
    }
    breath.start(0);
  }

  const average = (wave) => Math.sqrt(wave.reduce((sum, x) => sum + x * x, 0) / wave.length);
  // Lays the end over the beginning, and makes it as loud as asked
  function fold(wave, loud) {
    const size = Math.round(LONG * RATE), all = wave.slice(0, size);
    for (let i = size; i < wave.length; i++) all[i - size] += wave[i];
    const much = loud / (average(all) || 1);
    return all.map((x) => x * much);
  }

  async function record() {
    const random = dice(2027), size = Math.round((LONG + TAIL) * RATE);
    const guitar = new Float32Array(size);
    // A little at a time, so the page never stops for it
    const rest = () => new Promise((done) => setTimeout(done, 12));
    for (const [bar, chord] of CHORDS.entries()) {
      await rest();
      const from = bar * BEAT * 3;
      [[0, 0, 0.55], [0.5, 1, 0.24], [1, 2, 0.3], [1.5, 3, 0.26], [2, 2, 0.27], [2.5, 1, 0.2]].forEach(([beat, i, loud]) =>
        pluck(guitar, from + beat * BEAT + random() * 0.02, chord[i], loud * (0.85 + random() * 0.3), random));
    }
    for (const [i, [bar, beat, note]] of TUNE.entries()) {
      if (i % 6 === 0) await rest();
      pluck(guitar, (bar * 3 + beat) * BEAT + random() * 0.025, note, 0.62, random);
    }

    const Kind = window.OfflineAudioContext ?? window.webkitOfflineAudioContext;
    const c = new Kind(1, size, RATE);
    // Heard through a wall: only the low part of the voices, and the echo of a room
    const wall = c.createBiquadFilter(), wall2 = c.createBiquadFilter(), echo = c.createConvolver(), dry = c.createGain();
    wall.type = wall2.type = "lowpass";
    wall.frequency.value = 1300;
    wall2.frequency.value = 1900;
    dry.gain.value = 0.35;
    const room = c.createBuffer(1, Math.round(RATE * 0.8), RATE), noise = c.createBuffer(1, RATE * 2, RATE);
    room.getChannelData(0).forEach((x, i, wave) => { wave[i] = (random() * 2 - 1) * Math.exp(-i / RATE * 7); });
    noise.getChannelData(0).forEach((x, i, wave) => { wave[i] = random() * 2 - 1; });
    echo.buffer = room;
    wall.connect(wall2);
    wall2.connect(echo).connect(c.destination);
    wall2.connect(dry).connect(c.destination);
    [[108, 1], [196, 0.8], [124, 0.7], [221, 0.62], [172, 0.55], [96, 0.6], [246, 0.4]].forEach(([pitch, loud], i) =>
      talker(c, wall, random, { pitch, loud, side: i * 0.8 }));
    whisperer(c, wall2, random, noise);
    const people = await new Promise((done, failed) => {
      c.oncomplete = (event) => done(event.renderedBuffer);
      c.startRendering()?.catch?.(failed);
    });

    const music = fold(guitar, 0.05), talk = fold(people.getChannelData(0), 0.026 * TALK);
    return music.map((x, i) => x + talk[i]);
  }

  // ---------- Playing it ----------
  let making = null, playing = null;  // playing: { source, gain }
  const isWanted = () => data.music && !document.hidden && currentPlace().screen !== "videoke";

  // Called after every change: starts it, stops it, or makes it softer.
  async function refresh() {
    find("music-switch").setAttribute("aria-pressed", String(data.music));
    find("music-switch").title = t("music");
    const context = Sound.context();
    if (!context || context.state !== "running") return;
    if (isWanted() && !playing) {
      try {
        await Entrance.arrived();  // not during the flight, so that stays smooth
        const wave = await (making ??= record());
        if (!isWanted() || playing) return;
        const buffer = context.createBuffer(1, wave.length, RATE);
        buffer.getChannelData(0).set(wave);
        const source = context.createBufferSource(), gain = context.createGain();
        source.buffer = buffer;
        source.loop = true;
        gain.gain.value = 0;
        source.connect(gain).connect(context.destination);
        source.start();
        playing = { source, gain };
      } catch (error) {
        console.error(error);  // no music, but everything else works
        return;
      }
    }
    if (!playing) return;
    if (isWanted()) {
      // Softer while the radio plays
      playing.gain.gain.setTargetAtTime(Sound.count() ? LOUD * 0.3 : LOUD, context.currentTime, 0.9);
      return;
    }
    const { source, gain } = playing;
    playing = null;
    gain.gain.setTargetAtTime(0, context.currentTime, 0.15);
    source.stop(context.currentTime + 0.9);
  }

  // Browsers keep a page silent until you tap or press something.
  const FIRST = ["pointerup", "keydown", "click"];
  async function wake() {
    if (!data.music || !(await Sound.wake())) return;
    FIRST.forEach((name) => window.removeEventListener(name, wake, true));
    refresh();
  }
  FIRST.forEach((name) => window.addEventListener(name, wake, true));

  find("music-switch").addEventListener("click", async () => {
    data.music = !data.music;
    saveData();
    if (data.music) await Sound.wake();
    refresh();
  });
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("hashchange", refresh);

  return { refresh, record, get isPlaying() { return Boolean(playing); } };
})();
