// Saves and loads everything in the browser's localStorage.
// If the saved data is missing or broken, the site still opens.

// The plants people can pick. Each needs three drawings in assets/
// (plant-NAME-1.svg, -2 and -3, from smallest to full grown) and a name in words.js.
const PLANTS = ["sampaguita", "kalamansi", "gumamela"];

// What the window can show. Its words are in words.js.
const SCENE_NAMES = ["salubong", "simbang", "semana", "tagaraw", "tagulan", "undas"];

const TinyStorage = (() => {
  // The site was first called Tiny Year. Keep this old name: saved data lives under it.
  const KEY = "tiny-year";
  const BROKEN_COPY_KEY = "tiny-year-broken-copy";

  // What a brand new visitor starts with.
  function emptyData() {
    return {
      version: 1,
      me: "",         // a secret number, so you can take back your own posts
      mine: [],       // the ids of what you posted
      myPosts: [],    // and their words, so you can find them again: { id, text, name, plant, day }
      hidden: [],     // the ids of posts you reported
      cardName: "",   // the name on the pictures you share. It stays on this device.
      draft: null,    // the letter being written: { text, to, day, email }
      // From before the yard was shared. Kept, but not shown.
      resolutions: [],
      // Months like "2027-01" whose fruit was earned by a resolution that
      // has since been deleted. Deleting never takes a fruit away.
      keptFruits: [],
      // null, or a sealed letter kept here: { text, to, opensOn, sealedAt, openedAt }
      letter: null,
      still: false,   // true if animations are turned off
      dark: false,    // true in dark mode, with the lights of the sala off
      music: true,    // the ukulele tune and voices in the background
      counted: false, // true once this browser was counted as a visitor
      steps: true,    // the sound of your steps in 3D
      look: 3,        // how fast you look around in 3D, from 1 to 5
      house: emptyHouse(),
      // Handaang Any-any: what was discovered, in order. guests: who came, and what you served.
      handaan: { found: [], sounds: true, guest: "", guests: {} }
    };
  }

  // Everything kept in the things around the sala.
  function emptyHouse() {
    return {
      scene: "salubong",                          // what the window shows
      answers: Array(12).fill(null),              // grapes: null, "have" or "never"
      wishes: [],                                 // grapes kept as goals, 0 to 11
      songs: [], stars: [], anthem: null,         // videoke
      rice: { name: "", goal: 0, added: [] },     // savings, in pesos
      places: {},                                 // furniture you moved: { name: [x, z, turn] }
      // From older versions. Kept, but not shown.
      jar: [], habit: { name: "", days: [] },
      candles: []                                 // names, for Undas
    };
  }

  function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  // Only real days, no repeats, oldest first.
  function cleanCheckIns(list) {
    if (!Array.isArray(list)) return [];
    return [...new Set(list.filter(Dates.isDay))].sort();
  }

  // Checks one saved resolution. Returns a clean copy, or null if unusable.
  function cleanResolution(item) {
    if (!isObject(item)) return null;
    if (typeof item.id !== "string" || !item.id) return null;
    if (typeof item.goal !== "string" || !item.goal.trim()) return null;
    return {
      ...item,
      step: typeof item.step === "string" ? item.step : "",
      plant: PLANTS.includes(item.plant) ? item.plant : PLANTS[0],
      createdAt: Number.isNaN(Date.parse(item.createdAt)) ? null : item.createdAt,
      checkIns: cleanCheckIns(item.checkIns)
    };
  }

  const isText = (value) => typeof value === "string" && value.trim() !== "";
  const isAmount = (value) => Number.isFinite(value) && value > 0;
  const listOf = (value, isGood) => (Array.isArray(value) ? value.filter(isGood) : []);

  // Keeps what is usable. Anything odd goes back to empty.
  function cleanHouse(saved) {
    const house = emptyHouse();
    if (!isObject(saved)) return house;
    if (SCENE_NAMES.includes(saved.scene)) house.scene = saved.scene;
    if (Array.isArray(saved.answers)) {
      house.answers = house.answers.map((empty, index) =>
        ["have", "never"].includes(saved.answers[index]) ? saved.answers[index] : null);
    }
    house.wishes = [...new Set(listOf(saved.wishes, (wish) => Number.isInteger(wish) && wish >= 0 && wish < 12))];
    house.songs = listOf(saved.songs, (song) => isObject(song) && /^9\d{4}$/.test(song.code) &&
      isText(song.title) && isText(song.artist) && /^[\w-]{11}$/.test(song.video));
    house.stars = listOf(saved.stars, (code) => /^\d{5}$/.test(code));
    if (isObject(saved.anthem) && isText(saved.anthem.title) && isText(saved.anthem.artist) && isAmount(saved.anthem.score)) {
      house.anthem = saved.anthem;
    }
    if (isObject(saved.rice) && isText(saved.rice.name) && isAmount(saved.rice.goal)) {
      house.rice = { name: saved.rice.name, goal: saved.rice.goal, added: listOf(saved.rice.added, isAmount) };
    }
    house.jar = listOf(saved.jar, (note) => isObject(note) && isText(note.text) && Dates.isDay(note.day));
    if (isObject(saved.habit)) {
      house.habit = { name: isText(saved.habit.name) ? saved.habit.name : "", days: cleanCheckIns(saved.habit.days) };
    }
    house.candles = listOf(saved.candles, isText);
    if (isObject(saved.places)) {
      Object.entries(saved.places).forEach(([name, place]) => {
        const isGood = /^(table|videoke|radio|aparador|rice|desk|plant[1-3]|chair[1-4])$/.test(name) && Array.isArray(place) &&
          place.length === 3 && place.every(Number.isFinite) && Math.abs(place[0]) < 4 && Math.abs(place[1]) < 3.5;
        if (isGood) house.places[name] = place;
      });
    }
    return house;
  }

  function cleanLetter(letter) {
    if (!isObject(letter) || typeof letter.text !== "string" || !letter.text) return null;
    const dateOrNull = (date) => Number.isNaN(Date.parse(date)) ? null : date;
    return {
      text: letter.text,
      sealedAt: dateOrNull(letter.sealedAt),
      openedAt: dateOrNull(letter.openedAt),
      // Who it is for, and the first day it can be opened
      to: typeof letter.to === "string" ? letter.to : "",
      opensOn: Dates.isDay(letter.opensOn) ? letter.opensOn : null
    };
  }

  // Turns saved text back into data, leaving out anything unusable.
  // Returns { data, isComplete }. Throws an error if the text is unreadable.
  function read(text) {
    const saved = JSON.parse(text);
    if (!isObject(saved) || !Array.isArray(saved.resolutions)) {
      throw new Error("Saved data has the wrong shape");
    }

    const data = { ...emptyData(), ...saved };
    delete data.language;  // from when the site was also in Filipino
    data.me = /^[a-f0-9]{32}$/.test(saved.me) ? saved.me : "";
    data.cardName = typeof saved.cardName === "string" ? saved.cardName.trim().slice(0, 20) : "";
    data.mine = listOf(saved.mine, isText);
    data.myPosts = listOf(saved.myPosts, (post) => isObject(post) && isText(post.id) && isText(post.text) && Dates.isDay(post.day) && PLANTS.includes(post.plant))
      .map(({ id, text, name, plant, day }) => ({ id, text, name: typeof name === "string" ? name : "", plant, day }));
    data.hidden = listOf(saved.hidden, isText);
    data.keptFruits = Array.isArray(data.keptFruits)
      ? data.keptFruits.filter((month) => /^\d{4}-(0[1-9]|1[0-2])$/.test(month))
      : [];
    data.resolutions = saved.resolutions.map(cleanResolution).filter(Boolean);
    data.letter = cleanLetter(saved.letter);
    data.draft = isObject(saved.draft) && isText(saved.draft.text) ? {
      text: saved.draft.text,
      to: typeof saved.draft.to === "string" ? saved.draft.to : "",
      day: Dates.isDay(saved.draft.day) ? saved.draft.day : "",
      email: typeof saved.draft.email === "string" ? saved.draft.email : ""
    } : null;
    // Unfinished letters used to be kept as letters that were not sealed yet.
    if (data.letter && !data.letter.sealedAt) {
      data.draft ??= { text: data.letter.text, to: data.letter.to, day: data.letter.opensOn ?? "", email: "" };
      data.letter = null;
    }
    data.house = cleanHouse(saved.house);
    data.handaan = {
      found: [...new Set(listOf(saved.handaan?.found, (id) => typeof id === "string" && /^[a-z0-9-]+$/.test(id)))],
      sounds: saved.handaan?.sounds !== false,
      guest: isText(saved.handaan?.guest) ? saved.handaan.guest : "",
      guests: isObject(saved.handaan?.guests) ? Object.fromEntries(Object.entries(saved.handaan.guests)
        .filter((pair) => pair.every((id) => typeof id === "string" && /^[a-z0-9-]+$/.test(id)))) : {}
    };
    data.still = saved.still === true;
    data.dark = saved.dark === true;
    data.music = saved.music !== false;
    data.steps = saved.steps !== false;
    data.counted = saved.counted === true;
    data.look = [1, 2, 3, 4, 5].includes(saved.look) ? saved.look : 3;
    delete data.simple;  // from when there was also a drawn sala

    const lostLetter = Boolean(saved.letter) && !data.letter && !data.draft;
    const isComplete = data.resolutions.length === saved.resolutions.length && !lostLetter;
    return { data, isComplete };
  }

  // Returns { data, problem }.
  // problem is null, "cannotSave", "brokenData" or "partlyBroken"
  // (the messages are in words.js).
  function load() {
    let text;
    try {
      text = localStorage.getItem(KEY);
    } catch (error) {
      return { data: emptyData(), problem: "cannotSave" };
    }

    if (text === null) return { data: emptyData(), problem: null };

    let result = null;
    try {
      result = read(text);
    } catch (error) {
      // Unreadable: start fresh below.
    }
    if (result?.isComplete) return { data: result.data, problem: null };

    // Keep a copy of the old data as it was before anything replaces it.
    const data = result ? result.data : emptyData();
    try {
      localStorage.setItem(BROKEN_COPY_KEY, text);
      if (result) localStorage.setItem(KEY, JSON.stringify(data));
      else localStorage.removeItem(KEY);
    } catch (copyError) {
      return { data, problem: "cannotSave" };
    }
    return { data, problem: result ? "partlyBroken" : "brokenData" };
  }

  // Returns true if the data was saved, false if the browser refused.
  function save(data) {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      return true;
    } catch (error) {
      return false;
    }
  }

  // The text inside a "Save a copy" file.
  function makeCopy(data) {
    return JSON.stringify({ app: KEY, copiedAt: Dates.now().toISOString(), ...data }, null, 2);
  }

  // Reads a copy. Returns { data, isComplete, copiedAt }, or null if the
  // file is damaged or did not come from this site.
  function readCopy(text) {
    try {
      const { app, copiedAt, ...saved } = JSON.parse(text);
      if (app !== KEY || Number.isNaN(Date.parse(copiedAt))) return null;
      return { ...read(JSON.stringify(saved)), copiedAt };
    } catch (error) {
      return null;
    }
  }

  return { KEY, load, save, makeCopy, readCopy };
})();
