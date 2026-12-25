// Saves and loads everything in the browser's localStorage.
// If the saved data is missing or broken, the site still opens.

// The plants people can pick. Each needs three drawings in assets/
// (plant-NAME-1.svg, -2 and -3, from smallest to full grown) and a name in translations.js.
const PLANTS = ["sampaguita", "kalamansi", "gumamela"];

const TinyStorage = (() => {
  const KEY = "tiny-year";
  const BROKEN_COPY_KEY = "tiny-year-broken-copy";

  // What a brand new visitor starts with.
  function emptyData() {
    return {
      version: 1,
      language: null,
      resolutions: [],
      // Months like "2027-01" whose fruit was earned by a resolution that
      // has since been deleted. Deleting never takes a fruit away.
      keptFruits: [],
      // null, or { text, sealedAt, openedAt }. A draft has no sealedAt yet.
      letter: null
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

  function cleanLetter(letter) {
    if (!isObject(letter) || typeof letter.text !== "string" || !letter.text) return null;
    const dateOrNull = (date) => Number.isNaN(Date.parse(date)) ? null : date;
    return {
      text: letter.text,
      sealedAt: dateOrNull(letter.sealedAt),
      openedAt: dateOrNull(letter.openedAt)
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
    if (!Object.hasOwn(TRANSLATIONS, data.language)) data.language = null;
    data.keptFruits = Array.isArray(data.keptFruits)
      ? data.keptFruits.filter((month) => /^\d{4}-(0[1-9]|1[0-2])$/.test(month))
      : [];
    data.resolutions = saved.resolutions.map(cleanResolution).filter(Boolean);
    data.letter = cleanLetter(saved.letter);

    const lostLetter = Boolean(saved.letter) && !data.letter;
    const isComplete = data.resolutions.length === saved.resolutions.length && !lostLetter;
    return { data, isComplete };
  }

  // Returns { data, problem }.
  // problem is null, "cannotSave", "brokenData" or "partlyBroken"
  // (the messages are in translations.js).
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
  // file is damaged or did not come from Tiny Year.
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
