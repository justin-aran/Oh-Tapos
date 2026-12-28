// The 12 grapes, the videoke and the calendar.

// ---------- 12 grapes: Never Have I Ever ----------

// The questions are in words.js: "grape1" to "grape12", each with a
// "wish1" to "wish12", the goal that can be kept for the year.
const GRAPES = Array.from({ length: 12 }, (x, index) => index);

// Where each grape hangs, in percent of the bunch
const BUNCH = [[39, 12], [61, 12], [28, 30], [50, 29], [72, 30], [17, 49], [39, 48], [61, 48], [83, 49], [28, 66], [50, 68], [72, 66]];

let openGrape = null;  // the one whose question is showing

const answered = () => data.house.answers.filter(Boolean).length;

// Sino ka sa isang handaan? Each person has three answers that fit them:
// the number of the grape, and "have" or "never". The first one counts more.
// Their words are in words.js: "who_<name>" and "who_<name>Text".
const WHO = [
  { name: "mic", icon: "birit-hour", fits: [[5, "have"], [4, "have"], [1, "have"]] },
  { name: "dots", icon: "one-more-dot", fits: [[10, "have"], [7, "have"], [4, "have"]] },
  { name: "way", icon: "just-walked", fits: [[11, "have"], [3, "have"], [8, "never"]] },
  { name: "tupperware", icon: "missing-lid", fits: [[2, "never"], [6, "have"], [7, "have"]] },
  { name: "phone", icon: "video-call", fits: [[9, "have"], [12, "have"], [11, "never"]] },
  { name: "list", icon: "name-on-it", fits: [[8, "have"], [3, "never"], [11, "never"]] },
  { name: "story", icon: "old-joke", fits: [[1, "have"], [12, "have"], [6, "have"]] },
  { name: "dishes", icon: "own-glass", fits: [[12, "have"], [5, "never"], [2, "have"]] },
  { name: "room", icon: "hotspot", fits: [[9, "never"], [5, "never"], [10, "never"]] },
  { name: "food", icon: "just-a-taste", fits: [[2, "never"], [4, "never"], [10, "never"]] }
];

// The one who fits your answers best. The same answers always give the same person.
function whoYouAre(answers) {
  const points = WHO.map(({ fits }) => fits.reduce((sum, [grape, answer], i) => sum + (answers[grape - 1] === answer ? (i ? 2 : 3) : 0), 0));
  const best = WHO.filter((who, i) => points[i] === Math.max(...points));
  const mix = answers.reduce((sum, answer, i) => sum + (answer === "have" ? i * i + 1 : 0), 0);
  return best[mix % best.length];
}

function drawGrapes() {
  const count = answered();
  const isDone = count === 12 && openGrape === null;
  find("grape-count").textContent = t("grapeCount", { n: count });

  find("bunch").replaceChildren(...GRAPES.map((index) => {
    const answer = data.house.answers[index];
    const grape = makeButton("grape", "", () => {
      openGrape = index;
      if (!answer) Sound.once("pop");
      drawGrapes();
      find("grape-question").focus();
    });
    grape.style.left = `${BUNCH[index][0]}%`;
    grape.style.top = `${BUNCH[index][1]}%`;
    grape.classList.toggle("is-eaten", Boolean(answer));
    grape.classList.toggle("is-open", openGrape === index);
    grape.setAttribute("aria-label", t(answer ? "grapeEaten" : "grapeName", { n: index + 1 }));
    return grape;
  }));

  find("grape-card").hidden = isDone;
  find("grape-summary").hidden = !isDone;

  const answer = data.house.answers[openGrape];
  const isOpen = openGrape !== null;
  find("grape-title").textContent = t(isOpen ? "neverEver" : count ? "grapeNext" : "grapeStart");
  find("grape-question").textContent = isOpen ? t(`grape${openGrape + 1}`) : t("grapeHow");
  find("grape-buttons").hidden = !isOpen;
  find("grape-have").setAttribute("aria-pressed", String(answer === "have"));
  find("grape-never").setAttribute("aria-pressed", String(answer === "never"));
  find("grape-wish").hidden = answer !== "never";
  find("grape-next").hidden = !answer;
  find("grape-next").textContent = t(count === 12 ? "grapeSee" : "grapeAnother");
  if (answer === "never") {
    const isKept = data.house.wishes.includes(openGrape);
    find("grape-wish-text").textContent = t("wishAsk", { wish: t(`wish${openGrape + 1}`) });
    find("grape-pin").textContent = t(isKept ? "wishRemove" : "wishKeep");
    find("grape-pin").setAttribute("aria-pressed", String(isKept));
  }

  if (isDone) {
    const { name, icon } = whoYouAre(data.house.answers);
    find("who-picture").src = `assets/icons/${icon}.png`;
    find("vibe-name").textContent = t(`who_${name}`);
    find("vibe-text").textContent = t(`who_${name}Text`);
    find("vibe-count").textContent = t("vibeCount", {
      have: data.house.answers.filter((item) => item === "have").length,
      never: data.house.answers.filter((item) => item === "never").length
    });
    drawWishes(find("grape-wishes"));
  }
}

function answerGrape(answer) {
  data.house.answers[openGrape] = answer;
  if (answer === "have") data.house.wishes = data.house.wishes.filter((wish) => wish !== openGrape);
  if (answered() === 12) Sound.once("fanfare");
  saveData();
  drawGrapes();
  find(answer === "never" ? "grape-pin" : "grape-next").focus();
}

find("grape-have").addEventListener("click", () => answerGrape("have"));
find("grape-never").addEventListener("click", () => answerGrape("never"));

find("grape-pin").addEventListener("click", () => {
  const { wishes } = data.house;
  const isKept = wishes.includes(openGrape);
  data.house.wishes = isKept ? wishes.filter((wish) => wish !== openGrape) : [...wishes, openGrape];
  if (saveData()) showMessage(t(isKept ? "wishGone" : "wishKept"));
  drawGrapes();
});

find("grape-next").addEventListener("click", () => {
  openGrape = null;
  drawGrapes();
  const next = answered() === 12 ? find("vibe-name") : find("bunch").querySelector(".grape:not(.is-eaten)");
  next.focus();
});

find("grape-again").addEventListener("click", () => askFirst({
  title: t("grapeAgainTitle"),
  text: t("grapeAgainText"),
  no: t("notYet"),
  yes: t("grapeAgain")
}, () => {
  data.house.answers = Array(12).fill(null);
  openGrape = null;
  saveData();
  drawGrapes();
  currentHeading().focus();
}));

// The wishes kept from the grapes, each ready to be planted in the yard.
function drawWishes(place) {
  place.hidden = data.house.wishes.length === 0;
  const list = make("ul", "wishes");
  list.append(...data.house.wishes.map((wish) => {
    const goal = t(`wish${wish + 1}`);
    const link = make("a", "", t("plantThis"));
    link.href = "#home";
    link.setAttribute("aria-label", `${t("plantThis")}: ${goal}`);
    link.addEventListener("click", () => { goalToPlant = goal; });
    const remove = makeButton("text-button", t("wishRemove"), () => {
      data.house.wishes = data.house.wishes.filter((other) => other !== wish);
      saveData();
      showScreen();
      currentHeading().focus({ preventScroll: true });
    });
    remove.setAttribute("aria-label", `${t("wishRemove")}: ${goal}`);
    const item = make("li");
    item.append(make("span", "", goal), link, remove);
    return item;
  }));
  place.replaceChildren(make("h2", "", t("wishTitle")), list);
}

// ---------- Videoke ----------

// To change a song's video, replace the letters after "video". They are the
// last part of its YouTube address: youtube.com/watch?v=THIS_PART
const SONGS = [
  { code: "00143", title: "Luha", artist: "Aegis", video: "fbk5bwNCIng" },
  { code: "00777", title: "Ang Huling El Bimbo", artist: "Eraserheads", video: "1hAmBPNhaFs" },
  { code: "01144", title: "Nandito Ako", artist: "Ogie Alcasid", video: "SrE38_6BuBc" },
  { code: "02341", title: "Jopay", artist: "Mayonnaise", video: "sxMsnOTfM_w" },
  { code: "03520", title: "Halik", artist: "Aegis", video: "AN5_Zi0nLGU" },
  { code: "04892", title: "Torete", artist: "Moonstar88", video: "tBvLeaU411w" },
  { code: "05123", title: "Harana", artist: "Parokya ni Edgar", video: "2QcJ8lwbtsE" },
  { code: "06111", title: "Kahit Maputi Na ang Buhok Ko", artist: "Rey Valera", video: "Ym38LjJsE7Q" },
  { code: "07432", title: "Beautiful Girl", artist: "Jose Mari Chan", video: "5EVxgLGKQx8" },
  { code: "12250", title: "Christmas in Our Hearts", artist: "Jose Mari Chan", video: "b-xCA_ZWcag" }
];

const allSongs = () => [...SONGS, ...data.house.songs];
let song = null;     // the one on the TV
let score = null;    // its score, once sung
let typed = "";      // numbers pressed on the machine
let onlyStars = false;

function drawVideoke() {
  find("tv-idle").hidden = Boolean(song);
  find("tv-score").hidden = score === null;
  find("led").textContent = (typed || song?.code || "").padEnd(5, "-");
  find("song-now").textContent = song ? `${song.code}  ${song.title} – ${song.artist}` : t("songPick");
  find("song-done").hidden = !song || score !== null;
  find("song-stop").hidden = !song;
  find("song-link").hidden = !song;
  find("song-file").hidden = !song || location.protocol !== "file:";
  if (song) find("song-link").href = `https://www.youtube.com/watch?v=${song.video}`;
  if (score !== null) {
    find("score-number").textContent = `${score}!`;
    find("score-badge").textContent = t(score >= 95 ? "scoreTop" : score >= 88 ? "scoreGood" : "scoreFun");
  }
  const { anthem } = data.house;
  find("song-anthem").textContent = anthem ? t("anthemNow", { song: `${anthem.title} – ${anthem.artist}` }) : "";
  find("song-anthem").hidden = !anthem;
  drawSongbook();
}

function drawSongbook() {
  find("only-stars").setAttribute("aria-pressed", String(onlyStars));
  find("all-songs").setAttribute("aria-pressed", String(!onlyStars));
  const words = find("song-search").value.trim().toLowerCase();
  const songs = allSongs().filter((item) =>
    (!onlyStars || data.house.stars.includes(item.code)) &&
    `${item.code} ${item.title} ${item.artist}`.toLowerCase().includes(words));

  find("no-songs").hidden = songs.length > 0;
  find("songs").replaceChildren(...songs.map((item) => {
    const isStar = data.house.stars.includes(item.code);
    const words = make("div", "song-words");
    words.append(make("b", "", item.title), make("span", "", item.artist));

    const play = makeButton("chip", t("songPlay"), () => playSong(item));
    play.setAttribute("aria-label", `${t("songPlay")}: ${item.title}`);
    const star = makeButton("star", "", () => {
      data.house.stars = isStar
        ? data.house.stars.filter((code) => code !== item.code)
        : [...data.house.stars, item.code];
      saveData();
      drawSongbook();
      (document.querySelector(`[data-star="${item.code}"]`) ?? find("only-stars")).focus();
    });
    star.dataset.star = item.code;
    star.setAttribute("aria-pressed", String(isStar));
    star.setAttribute("aria-label", t("songStar", { song: item.title }));

    const row = make("li", item === song ? "is-playing" : "");
    row.append(make("span", "code", item.code), words, play, star);
    if (data.house.songs.includes(item)) {
      const remove = makeButton("text-button", t("delete"), () => {
        data.house.songs = data.house.songs.filter((other) => other !== item);
        data.house.stars = data.house.stars.filter((code) => code !== item.code);
        if (song === item) stopSong();
        saveData();
        drawVideoke();
        find("song-search").focus();
      });
      remove.setAttribute("aria-label", `${t("delete")}: ${item.title}`);
      row.append(remove);
    }
    return row;
  }));
}

function playSong(item) {
  Sound.stopAll();
  song = item;
  score = null;
  typed = "";
  // Nothing comes from YouTube until this moment.
  const video = make("iframe");
  video.src = `https://www.youtube-nocookie.com/embed/${item.video}?autoplay=1&rel=0&playsinline=1`;
  video.title = `${item.title} – ${item.artist}`;
  video.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
  video.referrerPolicy = "strict-origin-when-cross-origin";
  find("tv-video").replaceChildren(video);
  drawVideoke();
  find("tv").scrollIntoView({ block: "center", behavior: data.still ? "instant" : "smooth" });
}

function stopSong() {
  song = null;
  score = null;
  find("tv-video").replaceChildren();
}

find("song-stop").addEventListener("click", () => {
  stopSong();
  drawVideoke();
  find("song-search").focus();
});

find("song-done").addEventListener("click", () => {
  // Like the real machine, the score has little to do with the singing.
  score = 80 + Math.floor(Math.random() * 21);
  find("tv-video").replaceChildren();
  Sound.once("fanfare");
  drawVideoke();
  find("score-number").focus();
});

find("score-anthem").addEventListener("click", () => {
  data.house.anthem = { title: song.title, artist: song.artist, score };
  if (saveData()) showMessage(t("anthemSaved", { song: song.title }));
  drawVideoke();
});

find("score-again").addEventListener("click", () => playSong(song));

// The number buttons on the machine
find("keypad").append(...["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0"].map((key) => {
  const button = makeButton("key", key, () => {
    typed = key === "C" ? "" : (typed + key).slice(-5);
    Sound.once("pop");
    if (typed.length === 5) {
      const found = allSongs().find((item) => item.code === typed);
      if (found) playSong(found);
      else {
        showMessage(t("songNoCode", { code: typed }));
        typed = "";
      }
    }
    drawVideoke();
  });
  if (key === "C") button.dataset.label = "keyClear";
  return button;
}));

find("song-search").addEventListener("input", drawSongbook);
find("all-songs").addEventListener("click", () => { onlyStars = false; drawSongbook(); });
find("only-stars").addEventListener("click", () => { onlyStars = true; drawSongbook(); });

// Finds the video's 11 letters in a YouTube address, or null.
function videoIn(address) {
  return address.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/)([\w-]{11})(?![\w-])/)?.[1] ?? null;
}

find("song-add").addEventListener("submit", (event) => {
  event.preventDefault();
  const title = find("song-title").value.trim();
  const video = videoIn(find("song-address").value.trim());
  showError("song-title", !title);
  showError("song-address", !video);
  if (!title || !video) {
    find(title ? "song-address" : "song-title").focus();
    return;
  }
  let code = 90001;
  while (allSongs().some((item) => item.code === String(code))) code += 1;
  data.house.songs.push({ code: String(code), title, artist: t("mySong"), video });
  if (saveData()) showMessage(t("songAdded", { code }));
  find("song-title").value = "";
  find("song-address").value = "";
  find("song-search").value = "";
  onlyStars = false;
  drawSongbook();
});

// The video stops when you walk away from the machine.
window.addEventListener("hashchange", () => {
  if (currentPlace().screen !== "videoke") stopSong();
  if (currentPlace().screen !== "grapes") openGrape = null;
}, { capture: true });

// ---------- Calendar ----------

// Holidays with fixed dates, as month-day. Names are in words.js.
const HOLIDAYS = {
  "01-01": "dayNewYear", "01-09": "dayTraslacion", "02-14": "dayValentine", "04-09": "dayKagitingan",
  "05-01": "dayLabor", "06-12": "dayIndependence", "06-24": "daySanJuan", "08-21": "dayNinoy",
  "11-01": "dayUndas", "11-02": "daySouls", "11-30": "dayBonifacio", "12-08": "dayConcepcion",
  "12-16": "daySimbang", "12-24": "dayNocheBuena", "12-25": "dayChristmas", "12-30": "dayRizal",
  "12-31": "dayMediaNoche"
};
// These move every year, so they are written in full.
const MOVING_DAYS = {
  "2027-01-17": "daySinulog", "2027-03-25": "dayMaundy", "2027-03-26": "dayGoodFriday",
  "2027-03-28": "dayEaster", "2027-08-30": "dayHeroes"
};
// What the window shows in each month, January to December
const MONTH_SCENES = [
  "salubong", "tagaraw", "semana", "tagaraw", "tagaraw", "tagulan",
  "tagulan", "tagulan", "tagulan", "tagulan", "undas", "simbang"
];
const FIRST_MONTH = "2026-12";
const LAST_MONTH = "2027-12";

let shownMonth = null;

function moveMonth(month, by) {
  const date = Dates.toDate(`${month}-01`);
  date.setMonth(date.getMonth() + by);
  return Dates.toDay(date).slice(0, 7);
}

const holidayOn = (day) => HOLIDAYS[day.slice(5)] ?? MOVING_DAYS[day];

function drawCalendar() {
  shownMonth ??= [FIRST_MONTH, Dates.today().slice(0, 7), LAST_MONTH].sort()[1];
  const first = Dates.toDate(`${shownMonth}-01`);
  const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const number = first.getMonth() + 1;

  find("month-name").textContent = showDate(first, { month: "long", year: "numeric" });
  find("month-before").disabled = shownMonth === FIRST_MONTH;
  find("month-after").disabled = shownMonth === LAST_MONTH;

  // 3 January 2027 is a Sunday, so these seven days give the names.
  const names = [3, 4, 5, 6, 7, 8, 9].map((day) =>
    make("span", "weekday", showDate(Dates.toDate(`2027-01-0${day}`), { weekday: "short" })));
  const days = Array.from({ length }, (x, index) => {
    const day = `${shownMonth}-${String(index + 1).padStart(2, "0")}`;
    const box = make("span", "day", String(index + 1));
    box.classList.toggle("is-holiday", Boolean(holidayOn(day)) || Dates.toDate(day).getDay() === 0);
    box.classList.toggle("is-marked", Boolean(holidayOn(day)));
    box.classList.toggle("is-today", day === Dates.today());
    return box;
  });
  days[0].style.gridColumnStart = first.getDay() + 1;
  find("month-days").replaceChildren(...names, ...days);

  find("month-holidays").replaceChildren(...days.flatMap((box, index) => {
    const name = holidayOn(`${shownMonth}-${String(index + 1).padStart(2, "0")}`);
    if (!name) return [];
    const item = make("li");
    item.append(make("b", "", String(index + 1)), ` ${t(name)}`);
    return [item];
  }));
  find("tradition-title").textContent = t(`tradition${number}`);
  find("tradition-text").textContent = t(`traditionText${number}`);
  find("month-scene").textContent = t("monthScene", { scene: t(`scene_${MONTH_SCENES[number - 1]}`) });
}

function tearMonth(by) {
  shownMonth = moveMonth(shownMonth, by);
  data.house.scene = MONTH_SCENES[Number(shownMonth.slice(5)) - 1];
  saveData();
  showScene();
  drawCalendar();
  const page = find("calendar-page");
  page.classList.remove("is-torn");
  void page.offsetWidth;  // lets the browser restart the animation
  page.classList.add("is-torn");
  const button = find(by > 0 ? "month-after" : "month-before");
  if (button.disabled) find(by > 0 ? "month-before" : "month-after").focus();
}

find("month-before").addEventListener("click", () => tearMonth(-1));
find("month-after").addEventListener("click", () => tearMonth(1));

Object.assign(drawScreen, { grapes: drawGrapes, videoke: drawVideoke, calendar: drawCalendar });
