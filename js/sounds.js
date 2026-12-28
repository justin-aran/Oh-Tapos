// The radio: every sound is made by the browser, so there are no sound files.

// Each sound fits in "seconds". Sounds marked "stays" go on until tapped again.
const SOUNDS = [
  { name: "torotot", seconds: 1.6 },
  { name: "kwitis", seconds: 2.6 },
  { name: "kaldero", seconds: 1.8 },
  { name: "videoke", seconds: 6.4, stays: true },
  { name: "taho", seconds: 2.4 },
  { name: "balut", seconds: 2.4 },
  { name: "fan", seconds: 4, stays: true },
  { name: "manok", seconds: 2.4 },
  { name: "ulan", seconds: 4, stays: true },
  { name: "jeep", seconds: 3.6 },
  { name: "pinggan", seconds: 3 },
  { name: "kampana", seconds: 3.2 }
];
const MIDNIGHT_MIX = ["kwitis", "torotot", "kaldero", "videoke"];

const Sound = (() => {
  let context = null;
  let main = null;
  let noise = null;
  let volume = 0.7;
  const playing = new Map();  // name -> { output, timer }

  // Browsers only allow sound after a tap, so this is made on first use.
  function start() {
    if (!context) {
      const Kind = window.AudioContext ?? window.webkitAudioContext;
      if (!Kind) return false;
      context = new Kind();
      context.onstatechange = () => Music.refresh();  // some phones need a moment to start
      const limit = context.createDynamicsCompressor();
      main = context.createGain();
      main.gain.value = volume;
      main.connect(limit).connect(context.destination);
      getMeow();
    }
    context.resume();
    return true;
  }

  // The only recorded sound (see LICENSE.md)
  let meow = null;
  async function getMeow() {
    try {
      const answer = await fetch("assets/cat-meow.wav");
      if (answer.ok) meow = await context.decodeAudioData(await answer.arrayBuffer());
    } catch (error) { /* the drawn-out one is there instead */ }
  }
  function playMeow(c, out, at, speed, loud = 0.6) {
    if (!meow) return false;
    const source = c.createBufferSource(), gain = c.createGain();
    source.buffer = meow;
    source.playbackRate.value = speed;
    gain.gain.value = loud;
    source.connect(gain).connect(out);
    source.start(at);
    return true;
  }

  function noiseSource(c) {
    if (!noise || noise.sampleRate !== c.sampleRate) {
      noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const wave = noise.getChannelData(0);
      for (let i = 0; i < wave.length; i++) wave[i] = Math.random() * 2 - 1;
    }
    const source = c.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    return source;
  }

  // points: [[seconds, value], ...]. Glides from one to the next.
  function shape(param, at, points) {
    points.forEach(([time, value], index) => {
      if (index === 0) param.setValueAtTime(value, at + time);
      else param.linearRampToValueAtTime(value, at + time);
    });
  }

  function tone(c, out, at, { type = "sine", pitch, loud, filter }) {
    const source = c.createOscillator();
    source.type = type;
    shape(source.frequency, at, pitch);
    connect(c, source, out, at, loud, filter);
  }

  function hiss(c, out, at, { loud, filter }) {
    connect(c, noiseSource(c), out, at, loud, filter);
  }

  function connect(c, source, out, at, loud, filter) {
    const gain = c.createGain();
    gain.gain.value = 0;
    shape(gain.gain, at, loud);
    let last = source;
    if (filter) {
      const box = c.createBiquadFilter();
      box.type = filter.type;
      box.Q.value = filter.q ?? 1;
      shape(box.frequency, at, filter.pitch);
      last = last.connect(box);
    }
    last.connect(gain).connect(out);
    source.start(at + loud[0][0]);
    source.stop(at + loud.at(-1)[0] + 0.05);
  }

  // A cartoon voice: a buzz pushed through the three hums that make a vowel.
  const VOWELS = { a: [800, 1250, 2600], o: [480, 850, 2500], u: [330, 750, 2300], i: [340, 2100, 3000], e: [560, 1750, 2600] };
  function voice(c, out, at, { pitch, loud, vowels }) {
    [1, 0.6, 0.18].forEach((strength, hum) => {
      tone(c, out, at, {
        type: "sawtooth",
        pitch,
        loud: loud.map(([time, value]) => [time, value * strength]),
        filter: { type: "bandpass", q: 7, pitch: vowels.map(([time, vowel]) => [time, VOWELS[vowel][hum]]) }
      });
    });
  }

  function clang(c, out, at, base, loud, length, parts = [1, 2.76, 4.1, 5.4]) {
    parts.forEach((part, index) => tone(c, out, at, {
      pitch: [[0, base * part]],
      loud: [[0, loud / (index + 1)], [length / (index + 1), 0]]
    }));
  }

  const recipes = {
    torotot(c, out, at) {
      [[0, 0.35], [0.45, 1.05]].forEach(([from, to]) => {
        [310, 466].forEach((pitch) => tone(c, out, at, {
          type: "sawtooth",
          pitch: [[from, pitch * 0.9], [from + 0.06, pitch], [to, pitch * 0.94]],
          loud: [[from, 0], [from + 0.03, 0.22], [to - 0.08, 0.2], [to, 0]],
          filter: { type: "lowpass", q: 3, pitch: [[0, 1900]] }
        }));
      });
    },
    kwitis(c, out, at) {
      tone(c, out, at, { pitch: [[0, 700], [0.9, 2600]], loud: [[0, 0], [0.1, 0.09], [0.85, 0.05], [0.9, 0]] });
      hiss(c, out, at, { loud: [[0, 0], [0.1, 0.1], [0.9, 0]], filter: { type: "highpass", pitch: [[0, 2500]] } });
      hiss(c, out, at, { loud: [[1.15, 0.6], [1.3, 0.3], [2.1, 0]], filter: { type: "lowpass", pitch: [[1.15, 1300], [2.1, 120]] } });
      tone(c, out, at, { pitch: [[1.15, 130], [1.5, 40]], loud: [[1.15, 0.5], [1.6, 0]] });
      for (let i = 0; i < 14; i++) {
        const from = 1.4 + Math.random();
        hiss(c, out, at, { loud: [[from, 0.16], [from + 0.03, 0]], filter: { type: "highpass", pitch: [[0, 3500]] } });
      }
    },
    kaldero(c, out, at) {
      [0, 0.28, 0.5, 0.72, 1.05].forEach((from, index) => {
        clang(c, out, at + from, index % 2 ? 620 : 540, 0.26, 0.5, [1, 1.5, 2.9, 4.7, 6.3]);
        hiss(c, out, at + from, { loud: [[0, 0.25], [0.04, 0]], filter: { type: "bandpass", pitch: [[0, 3000]] } });
      });
    },
    // A made-up tune with the wobble of a far-off singer
    videoke(c, out, at) {
      [392, 440, 494, 587, 494, 440, 392, 330].forEach((pitch, index) => {
        const from = index * 0.8;
        [0, 0.24].forEach((late) => tone(c, out, at, {
          type: "triangle",
          pitch: Array.from({ length: 9 }, (x, i) => [from + late + i * 0.08, pitch * (i % 2 ? 1.012 : 0.992)]),
          loud: [[from + late, 0], [from + late + 0.1, late ? 0.05 : 0.11], [from + late + 0.64, 0]],
          filter: { type: "lowpass", pitch: [[0, 900]] }
        }));
        tone(c, out, at, { pitch: [[from, 98]], loud: [[from, 0.16], [from + 0.3, 0]] });
      });
    },
    taho(c, out, at) {
      hiss(c, out, at, { loud: [[0, 0.3], [0.03, 0]], filter: { type: "bandpass", pitch: [[0, 3500]] } });
      voice(c, out, at, {
        pitch: [[0.03, 190], [0.3, 215], [0.5, 300], [1.6, 310], [2.1, 235]],
        loud: [[0.03, 0], [0.08, 0.6], [0.32, 0.45], [0.4, 0.15], [0.5, 0.65], [1.7, 0.6], [2.1, 0]],
        vowels: [[0, "a"], [0.32, "a"], [0.5, "o"]]
      });
    },
    balut(c, out, at) {
      tone(c, out, at, { pitch: [[0, 120]], loud: [[0, 0.3], [0.06, 0]] });
      voice(c, out, at, {
        pitch: [[0.04, 170], [0.3, 175], [0.5, 235], [1.5, 245], [1.9, 180]],
        loud: [[0.04, 0], [0.08, 0.6], [0.34, 0.4], [0.45, 0.6], [1.6, 0.6], [1.9, 0]],
        vowels: [[0, "a"], [0.32, "a"], [0.5, "u"]]
      });
      hiss(c, out, at, { loud: [[1.95, 0.3], [1.99, 0]], filter: { type: "bandpass", pitch: [[0, 3800]] } });
    },
    fan(c, out, at) {
      const swing = [[0, 0.1], [1, 0.2], [2, 0.1], [3, 0.2], [4, 0.1]];
      hiss(c, out, at, { loud: swing, filter: { type: "lowpass", pitch: [[0, 420], [1, 800], [2, 420], [3, 800], [4, 420]] } });
      tone(c, out, at, { type: "triangle", pitch: [[0, 118]], loud: [[0, 0.05], [4, 0.05]] });
    },
    manok(c, out, at) {
      const crow = (from, to, low, high, loud) => tone(c, out, at, {
        type: "sawtooth",
        pitch: [[from, low], [from + (to - from) * 0.3, high], [to, low * 0.95]],
        loud: [[from, 0], [from + 0.03, loud], [to - 0.05, loud * 0.8], [to, 0]],
        filter: { type: "bandpass", q: 2, pitch: [[0, 1500]] }
      });
      crow(0, 0.18, 430, 560, 0.4);
      crow(0.24, 0.42, 480, 640, 0.4);
      crow(0.5, 0.82, 560, 760, 0.5);
      crow(0.86, 1.95, 620, 860, 0.55);
    },
    ulan(c, out, at) {
      hiss(c, out, at, { loud: [[0, 0.14], [4, 0.14]], filter: { type: "bandpass", q: 0.4, pitch: [[0, 2600]] } });
      for (let i = 0; i < 46; i++) {
        const from = Math.random() * 3.9;
        tone(c, out, at, { type: "triangle", pitch: [[from, 900 + Math.random() * 1500]], loud: [[from, 0.05], [from + 0.04, 0]] });
      }
    },
    jeep(c, out, at) {
      [1, 1.5].forEach((part) => tone(c, out, at, {
        type: "sawtooth",
        pitch: [[0, 78 * part], [1.7, 92 * part], [2, 74 * part], [3.5, 60 * part]],
        loud: [[0, 0], [1.6, 0.32], [2, 0.32], [3.5, 0]],
        filter: { type: "lowpass", pitch: [[0, 260], [1.8, 700], [3.5, 200]] }
      }));
      [[1.1, 1.22], [1.3, 1.6]].forEach(([from, to]) => [440, 554].forEach((pitch) =>
        tone(c, out, at, { type: "square", pitch: [[from, pitch]], loud: [[from, 0.07], [to, 0.07], [to + 0.02, 0]] })));
    },
    // Plates knocking together. The words are spoken by the phone's own voice.
    pinggan(c, out, at) {
      [0, 0.16, 0.42].forEach((from, index) => clang(c, out, at + from, 1700 + index * 260, 0.13, 0.35));
    },
    kampana(c, out, at) {
      [0, 1.3].forEach((from) => clang(c, out, at + from, 523, 0.34, 1.8, [0.5, 1, 1.19, 1.5, 2]));
    },
    // Not on the radio: used by the other corners of the house
    pop(c, out, at) {
      tone(c, out, at, { pitch: [[0, 320], [0.07, 900]], loud: [[0, 0.5], [0.09, 0]] });
      hiss(c, out, at, { loud: [[0.05, 0.12], [0.16, 0]], filter: { type: "bandpass", pitch: [[0, 1800]] } });
    },
    // The wind in your ears while you fly to the house: a gust, then it settles.
    // As long as the flight in js/entrance.js.
    swoosh(c, out, at) {
      hiss(c, out, at, { loud: [[0, 0], [0.28, 0.95], [0.8, 0.5], [1.7, 0.2], [2.7, 0]], filter: { type: "bandpass", q: 0.8, pitch: [[0, 260], [0.35, 1250], [1.1, 620], [2.7, 220]] } });
      hiss(c, out, at, { loud: [[0, 0], [0.4, 0.55], [1.4, 0.3], [2.8, 0]], filter: { type: "lowpass", pitch: [[0, 160], [0.4, 420], [2.8, 130]] } });
      // Thin whistling air, rising and falling
      hiss(c, out, at, { loud: [[0.05, 0], [0.45, 0.16], [0.9, 0.06], [1.3, 0.1], [2.2, 0]], filter: { type: "bandpass", q: 7, pitch: [[0, 900], [0.45, 2300], [0.95, 1500], [1.35, 1800], [2.2, 800]] } });
    },
    // The cat. A recording, never quite the same twice. Until it is loaded, a drawn-out "miao".
    meow(c, out, at) {
      if (playMeow(c, out, at, 0.94 + Math.random() * 0.16)) return;
      voice(c, out, at, {
        pitch: [[0, 430], [0.12, 640], [0.4, 700], [0.75, 420]],
        loud: [[0, 0], [0.07, 0.5], [0.4, 0.75], [0.6, 0.35], [0.75, 0]],
        vowels: [[0, "i"], [0.14, "e"], [0.4, "a"], [0.75, "u"]]
      });
    },
    // A short, small "mrrp?" when it is lifted or bumped: the same cat, but quicker
    mrrp(c, out, at) {
      if (playMeow(c, out, at, 1.55, 0.35)) return;
      voice(c, out, at, { pitch: [[0, 330], [0.3, 610]], loud: [[0, 0], [0.03, 0.55], [0.2, 0.5], [0.32, 0]], vowels: [[0, "u"], [0.16, "e"], [0.32, "i"]] });
    },
    purr(c, out, at) {
      [0, 0.95, 1.9].forEach((from, breath) => {
        const beats = 22, long = 0.85;
        const loud = Array.from({ length: beats * 2 + 1 }, (x, i) => [from + i * long / beats / 2, (i % 2 ? 0.75 : 0.06) * Math.sin(Math.PI * i / beats / 2)]);
        hiss(c, out, at, { loud, filter: { type: "lowpass", q: 2, pitch: [[0, breath % 2 ? 330 : 240]] } });
        tone(c, out, at, { type: "sawtooth", pitch: [[from, breath % 2 ? 58 : 50]], loud: loud.map(([time, value]) => [time, value * 0.45]), filter: { type: "lowpass", pitch: [[0, 260]] } });
      });
    },
    // The dog in the yard
    arf(c, out, at) {
      [0, 0.24].forEach((from) => {
        voice(c, out, at + from, { pitch: [[0, 260], [0.04, 420], [0.15, 190]], loud: [[0, 0], [0.015, 0.9], [0.07, 0.7], [0.16, 0]], vowels: [[0, "a"], [0.15, "u"]] });
        hiss(c, out, at + from, { loud: [[0, 0.25], [0.06, 0]], filter: { type: "bandpass", pitch: [[0, 1100]] } });
      });
    },
    clink(c, out, at) {
      clang(c, out, at, 2100, 0.24, 0.5, [1, 1.48, 2.3]);
      clang(c, out, at + 0.13, 2500, 0.18, 0.4, [1, 1.48, 2.3]);
    },
    fanfare(c, out, at) {
      [[0, 392], [0.16, 523], [0.32, 659], [0.48, 784], [0.8, 659], [0.96, 1047]].forEach(([from, pitch], index) =>
        [1, 1.26].forEach((part) => tone(c, out, at, {
          type: "square",
          pitch: [[from, pitch * part]],
          loud: [[from, 0], [from + 0.02, 0.1], [from + (index === 5 ? 0.9 : 0.15), 0]],
          filter: { type: "lowpass", pitch: [[0, 2600]] }
        })));
      hiss(c, out, at, { loud: [[0.96, 0.25], [1.9, 0]], filter: { type: "highpass", pitch: [[0, 5000]] } });
    }
  };

  function speak() {
    if (!window.speechSynthesis) return;
    speechSynthesis.cancel();
    const words = new SpeechSynthesisUtterance("Maghugas ka na ng pinggan!");
    const voices = speechSynthesis.getVoices();
    words.lang = "fil-PH";
    words.voice = voices.find((item) => /^(fil|tl)/i.test(item.lang)) ??
      voices.find((item) => /^(id|es)/i.test(item.lang)) ?? null;
    words.pitch = 1.3;
    words.volume = volume;
    speechSynthesis.speak(words);
  }

  // "loud" is 1 or less, for things that are further away.
  function once(name, loud = 1) {
    if (!start()) return;
    const output = context.createGain();
    output.gain.value = loud;
    output.connect(main);
    recipes[name](context, output, context.currentTime + 0.03);
    setTimeout(() => output.disconnect(), 8000);
    if (name === "pinggan") speak();
  }

  // Plays a sound again and again until stop(name).
  function repeat(name) {
    if (playing.has(name) || !start()) return;
    const { seconds, stays } = SOUNDS.find((sound) => sound.name === name);
    const output = context.createGain();
    output.connect(main);
    const layer = { output, timer: 0 };
    playing.set(name, layer);
    let next = context.currentTime + 0.03;
    const play = () => {
      // After the page has been asleep, start again from now.
      next = Math.max(next, context.currentTime + 0.03);
      recipes[name](context, output, next);
      if (name === "pinggan") speak();
      // The others leave a little silence, never quite the same
      next += stays ? seconds : seconds + 0.6 + Math.random() * 2.5;
      layer.timer = setTimeout(play, Math.max(50, (next - context.currentTime) * 1000 - 250));
    };
    play();
    showSounds();
  }

  // Your steps while you walk. The settings have a switch for these.
  let foot = 0;
  function footstep(floor, strength = 1) {
    if (!data.steps || context?.state !== "running") return;
    const at = context.currentTime + 0.005, side = foot++ % 2 ? 1 : 0.88, power = strength * (0.85 + Math.random() * 0.3);
    if (floor === "grass") {
      // Grass: a soft press, then the blades brush past
      hiss(context, main, at, { loud: [[0, 0], [0.015, 0.8 * power], [0.09, 0]], filter: { type: "lowpass", pitch: [[0, 520 * side], [0.09, 260]] } });
      hiss(context, main, at + 0.02, { loud: [[0, 0], [0.03, 0.42 * power], [0.08, 0.15], [0.19, 0]], filter: { type: "bandpass", q: 0.8, pitch: [[0, 2900 * side], [0.19, 1700]] } });
      return;
    }
    // Bare feet on a wood floor: the heel, the hollow boards, then the toes.
    // The middle notes are there because small speakers cannot play the low one.
    tone(context, main, at, { pitch: [[0, 150 * side], [0.1, 72]], loud: [[0, 0], [0.006, 0.3 * power], [0.13, 0]] });
    tone(context, main, at, { type: "triangle", pitch: [[0, 330 * side], [0.07, 210]], loud: [[0, 0], [0.004, 0.13 * power], [0.075, 0]] });
    hiss(context, main, at, { loud: [[0, 0.3 * power], [0.045, 0]], filter: { type: "bandpass", q: 1.1, pitch: [[0, 760 * side]] } });
    hiss(context, main, at + 0.085, { loud: [[0, 0], [0.006, 0.1 * power], [0.04, 0]], filter: { type: "bandpass", q: 1, pitch: [[0, 1150 * side]] } });
  }

  function stop(name) {
    const layer = playing.get(name);
    if (!layer) return;
    clearTimeout(layer.timer);
    layer.output.gain.setTargetAtTime(0, context.currentTime, 0.06);
    setTimeout(() => layer.output.disconnect(), 500);
    playing.delete(name);
    if (name === "pinggan") window.speechSynthesis?.cancel();
    showSounds();
  }

  return {
    once, repeat, stop, footstep, recipes, tools: { tone, hiss, voice, clang },
    stopAll: () => [...playing.keys()].forEach(stop),
    context: () => context,
    // Gives true if sound can play now.
    async wake() {
      const nap = (time) => new Promise((done) => setTimeout(done, time));
      // Before the first tap, most browsers allow no sound. Try with a spare one,
      // because one that is refused stays slow to wake up later.
      if (!context && navigator.userActivation?.hasBeenActive === false) {
        const Kind = window.AudioContext ?? window.webkitAudioContext;
        if (!Kind) return false;
        const spare = new Kind();
        await Promise.race([spare.resume(), nap(900)]);
        const isAllowed = spare.state === "running";
        spare.close();
        if (!isAllowed) return false;
      }
      if (!start()) return false;
      await Promise.race([context.resume(), nap(900)]);
      return context.state === "running";
    },
    isAwake: () => context?.state === "running",
    isPlaying: (name) => playing.has(name),
    count: () => playing.size,
    setVolume(value) {
      volume = value;
      if (main) main.gain.value = value;
    }
  };
})();

// ---------- The radio screen ----------

let keepsRepeating = false;

function drawSounds() {
  find("pads").replaceChildren(...SOUNDS.map(({ name, stays }) => {
    const pad = makeButton("pad", "", () => {
      if (Sound.isPlaying(name)) Sound.stop(name);
      else if (stays || keepsRepeating) Sound.repeat(name);
      else {
        Sound.once(name);
        pad.classList.remove("is-hit");
        void pad.offsetWidth;  // lets the browser restart the animation
        pad.classList.add("is-hit");
      }
      find("sound-caption").textContent = t(`caption_${name}`);
    });
    pad.dataset.sound = name;
    const picture = make("img");
    picture.src = `assets/sound-${name}.svg`;
    picture.alt = "";
    pad.append(make("i", "lamp"), picture, make("span", "", t(`sound_${name}`)));
    return pad;
  }));
  showSounds();
}

// Lights up what is playing, here and on the small stop button elsewhere.
function showSounds() {
  document.querySelectorAll("[data-sound]").forEach((pad) =>
    pad.setAttribute("aria-pressed", String(Sound.isPlaying(pad.dataset.sound))));
  find("sound-repeat").setAttribute("aria-pressed", String(keepsRepeating));
  find("sound-stop").disabled = Sound.count() === 0;
  find("radio").classList.toggle("is-on", Sound.count() > 0);
  find("hush").hidden = Sound.count() === 0 || ["sounds", "welcome"].includes(currentPlace().screen);
  Music.refresh();
}

find("sound-repeat").addEventListener("click", () => {
  keepsRepeating = !keepsRepeating;
  showSounds();
});
find("sound-mix").addEventListener("click", () => {
  MIDNIGHT_MIX.forEach(Sound.repeat);
  find("sound-caption").textContent = t("captionMix");
});
find("sound-stop").addEventListener("click", () => {
  Sound.stopAll();
  find("sound-caption").textContent = t("soundReady");
  find("sound-repeat").focus();
});
find("hush").addEventListener("click", () => Sound.stopAll());
find("sound-volume").addEventListener("input", (event) => Sound.setVolume(event.target.value / 100));

Object.assign(drawScreen, { sounds: drawSounds });
