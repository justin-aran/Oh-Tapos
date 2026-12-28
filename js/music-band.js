// The band: composes the background music, note by note. js/music.js plays it.
//
// This file is used twice. The page asks a helper (a "worker") to run it in the
// background, so the music is ready early and nothing on the screen has to wait.
// Where a browser allows no helper, the page runs it by itself.

const Band = (() => {
  const SPEED = 114;       // beats in a minute
  const BEAT = 60 / SPEED, BARS = 32, LONG = BEAT * 4 * BARS;  // a little over a minute
  const SWING = 0.62;      // where the "and" between two beats falls. 0.5 is straight, more is bouncier.
  const TAIL = 2;          // what still rings at the end is laid over the beginning
  const RATE = 22050;

  // The chords, as a ukulele plays them, and the two low notes of the bass
  const C = { uke: [67, 60, 64, 72], bass: [48, 43] }, A7 = { uke: [67, 61, 64, 69], bass: [45, 52] };
  const D7 = { uke: [69, 62, 66, 72], bass: [50, 45] }, G7 = { uke: [67, 62, 65, 71], bass: [43, 50] };
  const F = { uke: [69, 60, 65, 69], bass: [41, 48] }, DIM = { uke: [66, 60, 63, 69], bass: [42, 48] };
  const CHORDS = [
    C, C, A7, A7, D7, G7, C, G7,
    C, C, A7, A7, D7, G7, C, C,
    F, DIM, C, A7, D7, D7, G7, G7,
    C, C, A7, A7, D7, G7, C, G7
  ];
  // The tune, one line for each bar: [beat, note]. A half beat is the "and".
  const START = [
    [[0, 76], [0.5, 79], [1.5, 76], [2, 72], [3, 74]],
    [[0, 75], [0.5, 76], [2, 79]],
    [[0, 73], [0.5, 76], [1.5, 79], [2, 81], [3, 79]],
    [[0, 76], [2, 73]],
    [[0, 74], [0.5, 78], [1.5, 81], [2, 84], [3, 81]]
  ];
  const ASK = [  // ends like a question
    [[0, 83], [0.5, 81], [1.5, 79], [2, 77], [3, 74]],
    [[0, 72], [1, 76], [1.5, 75], [2, 76], [3, 79]],
    [[0, 74], [2, 79], [2.5, 78], [3, 79]]
  ];
  const ANSWER = [  // ends like an answer
    [[0, 79], [0.5, 81], [1.5, 83], [2, 86]],
    [[0, 84], [1, 79], [2, 76], [2.5, 75], [3, 76]],
    [[0, 72]]
  ];
  const PEEK = [  // the whistle, looking behind every door
    [[0, 81], [1, 77], [1.5, 81], [2, 84]],
    [[0, 81], [1, 78], [1.5, 81], [2, 84]],
    [[0, 79], [1, 76], [1.5, 79], [2, 84]],
    [[0, 85], [1, 81], [2, 79], [3, 76]],
    [[0, 78], [1, 74], [2, 78], [3, 81]],
    [[0, 84], [1.5, 81], [2, 78]],
    [[0, 79], [0.5, 79], [1, 79], [2, 83]],
    [[0, 86], [1, 83], [1.5, 81], [2, 79], [2.5, 77], [3, 74], [3.5, 71]]
  ];
  const TUNE = [...START, ...ASK, ...START, ...ANSWER, ...PEEK, ...START, ...ASK];

  // Always the same "random" numbers, so the loop is always the good one
  function dice(seed) {
    return () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  const pitchOf = (note) => 440 * 2 ** ((note - 69) / 12);

  // Each note is worked out once and kept, because the tune uses most of them many times.
  let kept = new Map();
  function play(wave, at, loud, name, long, make) {
    if (!kept.has(name)) kept.set(name, make(new Float32Array(Math.floor(long * RATE))));
    const sound = kept.get(name), from = Math.floor(at * RATE), size = Math.min(sound.length, wave.length - from);
    for (let i = 0; i < size; i++) wave[from + i] += sound[i] * loud;
  }
  // Fills a sound: "shape" gives its height at each moment, in seconds. The end is always soft.
  const draw = (shape) => (sound) => sound.map((x, i) => shape(i / RATE) * Math.min(1, (sound.length - i) / 120));

  // A plucked string: a short burst of noise that goes round and round, and gets softer.
  // "bright" is 0 for a dull string, 1 for a sharp one.
  function pluck(wave, at, note, loud, random, { rings = 1, bright = 0.5 } = {}) {
    play(wave, at, loud, `pluck ${note} ${rings} ${bright}`, rings, (sound) => {
      const round = RATE / pitchOf(note), size = Math.round(round + 0.48), dull = 0.8 - bright * 0.5;
      const string = new Float32Array(size);
      let last = 0;
      for (let i = 0; i < size; i++) string[i] = last = last * dull + (random() * 2 - 1) * (1 - dull);
      // A string can only be a whole number of steps long, so it is played a little
      // faster or slower to be exactly in tune with the marimba.
      const step = (size - 0.48) / round;
      let now = 0, before = 0, p = 0, done = 0;
      for (let i = 0; i < sound.length; i++) {
        while (done <= i * step) {
          const next = (p + 1) % size;
          before = now;
          now = string[p];
          string[p] = (string[p] * 0.52 + string[next] * 0.48) * 0.9975;
          p = next;
          done++;
        }
        const part = i * step - (done - 1);
        sound[i] = (before + (now - before) * part) * Math.min(1, i / 30) * (1 - i / sound.length);
      }
      return sound;
    });
  }
  // A wooden bar and a soft mallet
  function marimba(wave, at, note, loud) {
    const turn = pitchOf(note) * Math.PI * 2;
    play(wave, at, loud, `marimba ${note}`, 0.6, draw((s) =>
      Math.min(1, s * 900) * (Math.sin(turn * s) * Math.exp(-s * 8) + Math.sin(turn * 3.93 * s) * 0.28 * Math.exp(-s * 26))));
  }
  // Someone whistling, with a little slide into each note
  function whistle(wave, at, note, loud, long) {
    const pitch = pitchOf(note) * Math.PI * 2;
    let turn = 0;
    play(wave, at, loud, `whistle ${note} ${long.toFixed(2)}`, long, draw((s) => {
      turn += pitch * (1 - 0.05 * Math.exp(-s * 38) + 0.006 * Math.sin(s * 34) * Math.min(1, s * 4)) / RATE;
      return Math.min(1, s * 45) * Math.min(1, (long - s) * 14) * (Math.sin(turn) + Math.sin(turn * 2) * 0.06);
    }));
  }
  function shaker(wave, at, loud, random) {
    let last = 0;
    play(wave, at, loud, `shaker ${Math.floor(random() * 6)}`, 0.055, draw((s) => {
      const now = random() * 2 - 1, high = now - last;
      last = now;
      return high * Math.min(1, s * 160) * Math.exp(-s * 62);
    }));
  }
  function woodblock(wave, at, loud, pitch) {
    play(wave, at, loud, `wood ${pitch}`, 0.09, draw((s) => Math.sin(pitch * Math.PI * 2 * s) * Math.exp(-s * 55)));
  }
  function clap(wave, at, loud, random) {
    [0, 0.011, 0.023].forEach((late) => {
      let last = 0;
      play(wave, at + late, loud, `clap ${late}`, 0.09, draw((s) => {
        last = last * 0.45 + (random() * 2 - 1) * 0.55;
        return last * Math.exp(-s * (late > 0.02 ? 38 : 160));
      }));
    });
  }

  const average = (wave) => Math.sqrt(wave.reduce((sum, x) => sum + x * x, 0) / wave.length);
  // Lays the end over the beginning, and makes it as loud as asked
  function fold(wave, loud) {
    const size = Math.round(LONG * RATE), all = wave.slice(0, size);
    for (let i = size; i < wave.length; i++) all[i - size] += wave[i];
    const much = loud / (average(all) || 1);
    return all.map((x) => x * much);
  }

  function make() {
    const random = dice(2027), size = Math.round((LONG + TAIL) * RATE);
    const band = new Float32Array(size);
    // When a beat is played. Real hands are never exactly on time.
    const when = (bar, beat) => (bar * 4 + Math.floor(beat) + (beat % 1 ? SWING : 0)) * BEAT + random() * 0.008;

    for (const [bar, { uke, bass }] of CHORDS.entries()) {
      const part = Math.floor(bar / 8), isStop = bar === 23, isEnd = bar === 15;
      // The bass walks on 1 and 3. In bar 24 everyone stops, and only the whistle runs down the stairs.
      pluck(band, when(bar, 0), bass[0], 1, random, { rings: 0.42, bright: 0.25 });
      if (!isStop) pluck(band, when(bar, 2), bass[1], 0.85, random, { rings: 0.36, bright: 0.25 });
      // The ukulele answers on 2 and 4, with a small stroke back up
      const strokes = isStop ? [] : isEnd ? [[1, 0.3]] : [[1, 0.3], [1.5, 0.15], [3, 0.32], ...(bar % 2 ? [[3.5, 0.17]] : [])];
      for (const [beat, loud] of strokes) {
        const isUp = beat % 1 > 0, at = when(bar, beat);
        (isUp ? [...uke].reverse().slice(0, 3) : uke).forEach((note, i) =>
          pluck(band, at + i * 0.011, note, loud * (0.85 + random() * 0.3), random, { rings: isUp ? 0.16 : 0.26, bright: 0.85 }));
      }
      if (!isStop) {
        [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].forEach((beat) => shaker(band, when(bar, beat), beat % 1 ? 0.05 : beat % 2 ? 0.1 : 0.065, random));
      }
      if (part && bar % 2) [[2.5, 1150], [3, 860]].forEach(([beat, pitch]) => { if (!isStop && !isEnd) woodblock(band, when(bar, beat), 0.13, pitch); });
      if (isEnd) [2, 3].forEach((beat) => clap(band, when(bar, beat), 0.6, random));

      // First the ukulele has the tune, then the marimba, then the whistle, then all of them
      for (const [i, [beat, note]] of TUNE[bar].entries()) {
        const line = TUNE[bar], at = when(bar, beat), long = ((line[i + 1]?.[0] ?? 4) - beat) * BEAT;
        if (part === 0) pluck(band, at, note, 0.62, random, { rings: 0.8, bright: 0.6 });
        if (part === 1 || part === 3) marimba(band, at, note, 0.34);
        if (part === 0) marimba(band, at, note - 12, 0.1);
        if (part === 2) { whistle(band, at, note, 0.17, Math.min(long * 0.86, 0.62)); marimba(band, at, note - 12, 0.13); }
        if (part === 3) whistle(band, at, note, 0.07, Math.min(long * 0.8, 0.4));
      }
    }
    kept = new Map();  // not needed any more
    return fold(band, 0.05);
  }

  return { make, dice, fold, LONG, TAIL, RATE };
})();

// Only inside the helper: compose, and hand it over to the page.
if (typeof document === "undefined") {
  const wave = Band.make();
  postMessage(wave, [wave.buffer]);
}
