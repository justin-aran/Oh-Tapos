// The background of the whole site: a bouncy little tune, as if somebody is
// tiptoeing around the house to see what is in the pots. The band is composed by
// js/music-band.js. This file adds people talking softly in the next room, and
// plays it all in a loop.

const Music = (() => {
  const { dice, fold, LONG, TAIL, RATE } = Band;
  const LOUD = 0.5;        // how loud all of it is, from 0 to 1
  const TALK = 0.5;        // how loud the people are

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

  // The people, made by the sound part of the browser
  async function talk() {
    const random = dice(2027), size = Math.round((LONG + TAIL) * RATE);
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

    return fold(people.getChannelData(0), 0.026 * TALK);
  }

  // The band starts composing as soon as the site opens, so it is ready before you
  // are inside. The people come a little later, softly, whenever they are ready.
  const band = new Promise((done) => {
    const alone = () => setTimeout(() => done(Band.make()), 0);  // no helper: the page does it
    try {
      const helper = new Worker("js/music-band.js");
      helper.onmessage = ({ data: wave }) => { done(wave); helper.terminate(); };
      helper.onerror = alone;
    } catch (error) { alone(); }
  });
  let people = null;

  // ---------- Playing it ----------
  let playing = null;  // { sources, gain }
  const isWanted = () => data.music && !document.hidden && currentPlace().screen !== "videoke";

  function loop(context, wave, out, at, offset) {
    const buffer = context.createBuffer(1, wave.length, RATE), source = context.createBufferSource();
    buffer.getChannelData(0).set(wave);
    source.buffer = buffer;
    source.loop = true;
    source.connect(out);
    source.start(at, offset);
    return source;
  }

  async function addPeople(context, mine) {
    try {
      const wave = await (people ??= talk());
      if (playing !== mine) return;
      const soft = context.createGain(), now = context.currentTime;
      soft.gain.setValueAtTime(0, now);
      soft.gain.linearRampToValueAtTime(1, now + 2);
      soft.connect(mine.gain);
      mine.sources.push(loop(context, wave, soft, now, 0));
    } catch (error) { console.error(error); }  // nobody talks, but the band plays
  }

  // Called after every change: starts it, stops it, or makes it softer.
  async function refresh() {
    find("music-switch").setAttribute("aria-pressed", String(data.music));
    find("music-switch").title = t("music");
    const context = Sound.context();
    if (!context || context.state !== "running") return;
    if (isWanted() && !playing) {
      try {
        await Entrance.arrived();  // first the wind of the flight, then the band
        const wave = await band;
        if (!isWanted() || playing) return;
        const gain = context.createGain(), now = context.currentTime;
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(Sound.count() ? LOUD * 0.3 : LOUD, now + 0.06);
        gain.connect(context.destination);
        playing = { gain, sources: [loop(context, wave, gain, now, 0)] };
        addPeople(context, playing);
      } catch (error) {
        console.error(error);  // no music, but everything else works
      }
      return;
    }
    if (!playing) return;
    if (isWanted()) {
      // Softer while the radio plays
      playing.gain.gain.setTargetAtTime(Sound.count() ? LOUD * 0.3 : LOUD, context.currentTime, 0.9);
      return;
    }
    const { sources, gain } = playing;
    playing = null;
    gain.gain.setTargetAtTime(0, context.currentTime, 0.15);
    sources.forEach((source) => source.stop(context.currentTime + 0.9));
  }

  // Browsers keep a page silent until you tap or press something. Phones may also
  // stop the sound after a call or another app, so this keeps listening.
  async function wake() {
    if (Sound.isAwake() && (playing || !isWanted())) return;
    if (await Sound.wake()) refresh();
  }
  ["mousedown", "pointerup", "touchend", "keydown", "click"].forEach((name) => window.addEventListener(name, wake, true));

  find("music-switch").addEventListener("click", async () => {
    data.music = !data.music;
    saveData();
    if (data.music) await Sound.wake();
    refresh();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) Sound.context()?.resume();
    refresh();
  });
  window.addEventListener("hashchange", refresh);

  return { refresh, band, get isPlaying() { return Boolean(playing); } };
})();
