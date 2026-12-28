// The sounds of the house. The browser makes most of them itself. The cat and the
// vocal stims on the radio are recordings (see LICENSE.md).

// The buttons of the radio. Each plays assets/stims/<name>.wav, and its words are
// in words.js: "stim_<name>" on the button and "caption_<name>" above the buttons.
const STIMS = [
  { name: "kaya-mo-yan", icon: "sample-naman" },
  { name: "hindi-mo-siya-ano", icon: "whose-child" },
  { name: "i-believe", icon: "the-concert-nobody-booked" },
  { name: "bakit", icon: "the-interrogation" },
  { name: "wednesday-na", icon: "kumpleto-ang-siyam" }
];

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

  // A recording (see LICENSE.md)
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

  // "loud" is 1 or less, for things that are further away.
  function once(name, loud = 1) {
    if (!start()) return;
    const output = context.createGain();
    output.gain.value = loud;
    output.connect(main);
    recipes[name](context, output, context.currentTime + 0.03);
    setTimeout(() => output.disconnect(), 8000);
  }

  // The vocal stims, loaded when the radio opens
  const clips = {};
  function getClip(name) {
    return clips[name] ??= (async () => {
      try {
        const Kind = window.OfflineAudioContext ?? window.webkitOfflineAudioContext;
        const answer = await fetch(`assets/stims/${name}.wav`);
        if (!answer.ok) throw new Error(`No sound: ${name}`);
        return await new Kind(1, 1, 44100).decodeAudioData(await answer.arrayBuffer());
      } catch (error) {
        console.error(error);
        delete clips[name];  // so the next tap tries again
        return null;
      }
    })();
  }

  // Plays a stim once, or again and again until stop(name).
  async function stim(name, isRepeating) {
    if (playing.has(name) || !start()) return true;
    const output = context.createGain();
    output.connect(main);
    const layer = { output, timer: 0 };
    playing.set(name, layer);
    showSounds();
    const clip = await getClip(name);
    if (playing.get(name) !== layer) return true;  // stopped while it was loading
    if (!clip) { stop(name); return false; }
    const play = () => {
      const source = context.createBufferSource();
      source.buffer = clip;
      source.connect(output);
      source.start();
      layer.timer = setTimeout(() => (isRepeating ? play() : stop(name)), clip.duration * 1000 + (isRepeating ? 500 : 60));
    };
    play();
    return true;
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
    showSounds();
  }

  return {
    once, stim, stop, loadStims: () => STIMS.forEach(({ name }) => getClip(name)), footstep, recipes, tools: { tone, hiss, voice, clang },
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
  Sound.loadStims();
  find("pads").replaceChildren(...STIMS.map(({ name, icon }) => {
    const pad = makeButton("pad", "", async () => {
      const wasPlaying = Sound.isPlaying(name);
      // One voice at a time, unless you are layering them
      if (wasPlaying) Sound.stop(name);
      else if (!keepsRepeating) Sound.stopAll();
      find("sound-caption").textContent = t(wasPlaying ? "soundReady" : `caption_${name}`);
      if (!wasPlaying && !await Sound.stim(name, keepsRepeating)) find("sound-caption").textContent = t("soundFailed");
    });
    pad.dataset.sound = name;
    const picture = make("img", "icon");
    picture.src = `assets/icons/${icon}.png`;
    picture.alt = "";
    pad.append(make("i", "lamp"), picture, make("span", "", t(`stim_${name}`)));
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
find("sound-stop").addEventListener("click", () => {
  Sound.stopAll();
  find("sound-caption").textContent = t("soundReady");
  find("sound-repeat").focus();
});
find("hush").addEventListener("click", () => Sound.stopAll());
find("sound-volume").addEventListener("input", (event) => Sound.setVolume(event.target.value / 100));

Object.assign(drawScreen, { sounds: drawSounds });
