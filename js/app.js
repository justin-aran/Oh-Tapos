// Runs the site: language, screens, resolutions and check-ins.

const MAX_RESOLUTIONS = 5;

// Growing: how many check-ins a plant needs for its second and third drawing.
const GROWS_AT = [5, 15];

// A plant falls asleep after this many days without a check-in.
// It never shrinks or dies.
const SLEEPS_AFTER_DAYS = 7;

// When letters open: New Year's Eve, unless people pick another day.
// Letters sealed before people could pick open on OLD_LETTER_OPENS.
const LETTER_OPENS = "2027-12-31";
const OLD_LETTER_OPENS = "2027-12-01";

// The 12 round fruits, January to December. Each needs a drawing in assets/
// (fruit-NAME.svg) and a name in translations.js.
const FRUIT_YEAR = 2027;
const FRUITS = [
  "ponkan", "apple", "grapes", "watermelon", "duhat", "santol",
  "guava", "rambutan", "pomelo", "lanzones", "chico", "melon"
];

const loaded = TinyStorage.load();
let data = loaded.data;
let problem = loaded.problem;

// Shortcut: find("goal") gets the element with id="goal".
const find = (id) => document.getElementById(id);

// ---------- Language ----------

// Use the saved choice, or guess from the browser on a first visit.
function startingLanguage() {
  if (data.language) return data.language;
  return /^(fil|tl)\b/i.test(navigator.language || "") ? "fil" : "en";
}

let language = startingLanguage();

// Gets a sentence from translations.js and fills in parts like {goal}.
function t(name, values = {}) {
  const text = TRANSLATIONS[language][name] ?? TRANSLATIONS.en[name] ?? name;
  return text.replace(/\{(\w+)\}/g, (part, key) => values[key] ?? part);
}

function showLanguage() {
  document.documentElement.lang = language;

  document.querySelectorAll("[data-text]").forEach((element) => {
    element.textContent = t(element.dataset.text);
  });
  document.querySelectorAll("[data-alt]").forEach((element) => {
    element.alt = t(element.dataset.alt);
  });
  document.querySelectorAll("[data-label]").forEach((element) => {
    element.setAttribute("aria-label", t(element.dataset.label));
  });
  document.querySelectorAll("[data-hint]").forEach((element) => {
    element.placeholder = t(element.dataset.hint);
  });
  document.querySelectorAll("[data-language]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.language === language));
  });

  showNotice();
  showMessage(null);
  showScreen();
}

document.querySelectorAll("[data-language]").forEach((button) => {
  button.addEventListener("click", () => {
    language = button.dataset.language;
    data.language = language;
    saveData();
    showLanguage();
  });
});

// ---------- Saving and messages ----------

// Returns true if it worked. If not, a notice appears at the top.
function saveData() {
  const saved = TinyStorage.save(data);
  if (!saved) problem = "cannotSave";
  else if (problem === "cannotSave") problem = null;
  showNotice();
  return saved;
}

function showNotice() {
  find("notice").hidden = !problem;
  find("notice").textContent = problem ? t(problem) : "";
}

// Shows a short message for a few seconds. Use null to clear it.
let messageTimer;
function showMessage(text) {
  clearTimeout(messageTimer);
  find("message").textContent = text ?? "";
  if (text) messageTimer = setTimeout(() => showMessage(null), 5000);
}

// Asks a yes or no question. onYes runs only if the answer is yes.
// The safer answer gets the yellow button, unless yesIsMain is true.
let onYes = null;
function askFirst({ title, text, no, yes, yesIsMain = false }, action) {
  find("question-title").textContent = title;
  find("question-text").textContent = text;
  find("question-no").textContent = no;
  find("question-yes").textContent = yes;
  find("question-no").classList.toggle("button-quiet", yesIsMain);
  find("question-yes").classList.toggle("button-quiet", !yesIsMain);
  find("question").returnValue = "no";
  onYes = action;
  find("question").showModal();
}

find("question").addEventListener("close", () => {
  const action = onYes;
  onYes = null;
  if (find("question").returnValue === "yes") action?.();
});

// If the site is open in two tabs, pick up changes made in the other one.
window.addEventListener("storage", (event) => {
  if (event.key !== TinyStorage.KEY && event.key !== null) return;
  data = TinyStorage.load().data;
  showScene();
  showScreen();
});

// ---------- Which screen to show ----------

// Screens whose address is the same as their name
const HOUSE_SCREENS = [
  "sala", "letter", "about", "grapes", "videoke", "sounds", "calendar",
  "window", "rice", "jar", "coins", "story", "bilao", "book"
];

// The part of the address after # says where we are:
//   #welcome   #sala   #bilao   #book   #home   #add   #edit/ID   #resolution/ID   #letter   #about
function currentPlace() {
  const [name, id] = location.hash.slice(1).split("/");
  const resolution = data.resolutions.find((item) => item.id === id);

  if (name === "add") return { screen: "form", name };
  if (name === "edit" && resolution) return { screen: "form", name, resolution };
  if (name === "resolution" && resolution) return { screen: "resolution", name, resolution };
  if (HOUSE_SCREENS.includes(name)) return { screen: name, name };
  if (name === "home") return { screen: "home", name };
  if (name && name !== "welcome" && hasStarted()) return { screen: "sala", name: "sala" };
  return { screen: "welcome", name: "welcome" };
}

// True once the visitor has saved something, so we can skip Welcome.
function hasStarted() {
  const { house } = data;
  return data.handaan.found.length > 0 || data.resolutions.length > 0 || data.keptFruits.length > 0 || Boolean(data.letter) ||
    house.answers.some(Boolean) || house.songs.length > 0 || house.stars.length > 0 ||
    Boolean(house.anthem) || house.rice.goal > 0 || house.jar.length > 0 ||
    house.habit.days.length > 0 || house.candles.length > 0;
}

// After coming in, Back buttons lead to the house and not to the landing page.
let hasComeIn = false;
const startPage = () => (hasStarted() || hasComeIn ? "#sala" : "#welcome");

// Every screen starts at its top, so the browser need not remember the place.
history.scrollRestoration = "manual";

const drawScreen = {
  welcome() {},
  home: () => drawHome(),
  form: drawForm,
  letter: drawLetter,
  about: drawAbout,
  resolution: drawResolution
};

// Returns false if it sent the visitor to another screen instead.
function showScreen() {
  const place = currentPlace();

  // A full yard has no room for a new resolution.
  if (place.name === "add" && data.resolutions.length >= MAX_RESOLUTIONS) {
    goTo("#home", t("fullYard"));
    return false;
  }

  document.documentElement.classList.toggle("still", data.still);
  drawScreen[place.screen](place.resolution);

  document.querySelectorAll("[data-screen]").forEach((screen) => {
    screen.hidden = screen.dataset.screen !== place.screen;
  });

  find("menu").hidden = ["welcome", "form", "bilao"].includes(place.screen);
  find("menu").querySelectorAll("a").forEach((link) => {
    if (link.hash === `#${place.name}`) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

  if (place.screen !== "welcome" && place.screen !== "about") hasComeIn = true;
  showSounds();
  Sala3D.refresh();
  Entrance.refresh(place.screen === "welcome");

  const heading = currentHeading().textContent;
  document.title = heading === "Tiny Year" ? heading : `${heading} | Tiny Year`;
  return true;
}

function currentHeading() {
  return document.querySelector("[data-screen]:not([hidden]) h1");
}

// Goes to a screen without leaving the old one in the Back button's history,
// so Back does not reopen a finished form or a deleted resolution.
// A message, if given, is shown once the new screen is open.
let nextMessage = null;
function goTo(hash, message = null) {
  nextMessage = message;
  location.replace(hash);
}

let cameFrom = "";  // the address of the screen before this one
window.addEventListener("hashchange", (event) => {
  cameFrom = new URL(event.oldURL).hash;
  if (find("question").open) find("question").close("no");
  if (currentPlace().screen === "form") startForm();
  if (!showScreen()) return;
  window.scrollTo(0, 0);
  // Tell screen readers that the screen changed.
  currentHeading().focus({ preventScroll: true });
  showMessage(nextMessage);
  nextMessage = null;
  if (currentPlace().screen === "home") petWags();
  if (currentPlace().screen === "sala") faceThing();
});

// ---------- Plants and check-ins ----------

// 1, 2 or 3
function plantStage(resolution) {
  return 1 + GROWS_AT.filter((goal) => resolution.checkIns.length >= goal).length;
}

function isDoneToday(resolution) {
  return resolution.checkIns.includes(Dates.today());
}

function isSleeping(resolution) {
  const lastDay = resolution.checkIns.at(-1) ??
    (resolution.createdAt && Dates.toDay(new Date(resolution.createdAt)));
  return Boolean(lastDay) && Dates.daysBetween(lastDay, Dates.today()) >= SLEEPS_AFTER_DAYS;
}

// For example: "3 check-ins, 2 more to grow"
function growthText(resolution) {
  const n = resolution.checkIns.length;
  const count = n === 1 ? t("oneCheckIn") : t("manyCheckIns", { n });
  const nextGoal = GROWS_AT.find((goal) => goal > n);
  return nextGoal ? t("moreToGrow", { count, n: nextGoal - n }) : t("fullyGrown", { count });
}

// The plant drawing, with a "zzz" if asleep or a sparkle after a check-in.
function makePlant(resolution, justCheckedIn = false) {
  const plant = document.createElement("span");
  plant.className = "plant";

  const addPicture = (className, file) => {
    const picture = document.createElement("img");
    picture.className = className;
    picture.src = `assets/${file}.svg`;
    picture.alt = "";
    plant.append(picture);
  };

  addPicture("plant-picture", `plant-${resolution.plant}-${plantStage(resolution)}`);
  if (isSleeping(resolution)) {
    plant.classList.add("is-sleeping");
    addPicture("plant-sleeping", "sleeping");
  }
  if (justCheckedIn) {
    plant.classList.add("is-happy");
    addPicture("plant-sparkle", "sparkle");
  }
  return plant;
}

function checkIn(resolution) {
  if (!isDoneToday(resolution)) {
    const wasSleeping = isSleeping(resolution);
    const oldStage = plantStage(resolution);
    const hadFruit = hasFruit(thisMonth());
    resolution.checkIns = [...resolution.checkIns, Dates.today()].sort();

    let message = "checkedIn";
    if (wasSleeping) message = "plantWoke";
    if (plantStage(resolution) > oldStage) message = "plantGrew";
    const words = [t(message)];
    if (!hadFruit && hasFruit(thisMonth())) {
      words.push(t("fruitEarned", { fruit: t(fruitOf(thisMonth())) }));
      newFruit = thisMonth();
    }
    if (saveData()) showMessage(words.join(" "));
  }
  drawHome(resolution.id);
  petWags();
  focusRowButton(resolution.id);
}

// Only today's check-in can be undone.
function undoCheckIn(resolution) {
  if (isDoneToday(resolution)) {
    resolution.checkIns = resolution.checkIns.filter((day) => day !== Dates.today());
    if (saveData()) showMessage(t("checkInUndone"));
  }
  drawHome();
  focusRowButton(resolution.id);
}

// ---------- The 12 round fruits ----------

// Months are saved as text, like "2027-01".
function thisMonth() {
  return Dates.today().slice(0, 7);
}

function fruitMonths() {
  return FRUITS.map((fruit, index) => `${FRUIT_YEAR}-${String(index + 1).padStart(2, "0")}`);
}

function fruitOf(month) {
  return FRUITS[fruitMonths().indexOf(month)];
}

// The fruits a resolution has earned: one per month with a check-in.
function monthsEarnedBy(resolution) {
  return fruitMonths().filter((month) =>
    resolution.checkIns.some((day) => day.startsWith(month)));
}

function hasFruit(month) {
  return fruitMonths().includes(month) && (data.keptFruits.includes(month) ||
    data.resolutions.some((resolution) => monthsEarnedBy(resolution).includes(month)));
}

function countFruits() {
  return fruitMonths().filter((month) => hasFruit(month)).length;
}

// The month of a fruit earned just now, so it can pop onto the bilao.
let newFruit = null;

// Fills a <div class="bilao"> with the 12 spots.
function drawBilao(bilao) {
  const center = document.createElement("p");
  center.className = "bilao-center";
  center.textContent = t("fruitCountShort", { n: countFruits() });

  const list = document.createElement("ol");
  list.append(...fruitMonths().map((month, index) => {
    const date = Dates.toDate(`${month}-01`);
    const fruit = fruitOf(month);
    const monthName = showDate(date, { month: "long" });
    const isEarned = hasFruit(month);

    const label = document.createElement("span");
    label.className = "fruit-month";
    label.textContent = showDate(date, { month: "short" });
    label.setAttribute("aria-hidden", "true");

    const picture = document.createElement(isEarned ? "img" : "span");
    picture.className = isEarned ? "fruit" : "fruit fruit-empty";
    if (isEarned) {
      picture.src = `assets/fruit-${fruit}.svg`;
      picture.alt = t("filledSpot", { month: monthName, fruit: t(fruit) });
      picture.title = picture.alt;
      if (month === newFruit) picture.classList.add("fruit-new");
    } else {
      picture.setAttribute("role", "img");
      picture.setAttribute("aria-label", t("emptySpot", { month: monthName }));
    }

    // Placed like a clock: January at 1, December at 12.
    const spot = document.createElement("li");
    spot.style.setProperty("--hour", index + 1);
    spot.append(picture, label);
    return spot;
  }));

  bilao.replaceChildren(list, center);
}

function drawFruits() {
  find("fruit-link").textContent = t("fruitCount", { n: countFruits() });
  find("fruit-link").classList.toggle("is-new", Boolean(newFruit));
  drawBilao(find("home-bilao"));
  newFruit = null;

  const month = thisMonth();
  let now = "fruitWaiting";
  if (hasFruit(month)) now = "fruitHave";
  else if (month < fruitMonths()[0]) now = "fruitsNotYet";
  else if (month > fruitMonths().at(-1)) now = "fruitsOver";
  find("fruit-now").textContent = t(now, { fruit: t(fruitOf(month) ?? "") });
}

function goToFruits() {
  find("fruits-title").focus({ preventScroll: true });
  find("fruits-title").scrollIntoView();
}
find("fruit-link").addEventListener("click", goToFruits);

// ---------- Pet ----------

// A short blink and tail wag, then the pet sits still again.
function petWags() {
  const pet = find("pet");
  pet.classList.remove("is-wagging");
  void pet.offsetWidth;  // lets the browser restart the animation
  pet.classList.add("is-wagging");
}

// When the happy wag ends, go back to the quiet everyday one.
find("pet").addEventListener("animationend", (event) => {
  if (event.target.className === "pet-blink") find("pet").classList.remove("is-wagging");
});

// ---------- My home ----------

// justCheckedInId is the plant that should sparkle, if any.
function drawHome(justCheckedInId = null) {
  const count = data.resolutions.length;
  const isFull = count >= MAX_RESOLUTIONS;

  find("home-count").textContent = count === 0
    ? t("emptyYard")
    : t("plantCount", { n: count, max: MAX_RESOLUTIONS });
  find("home-add").hidden = isFull;
  find("home-full").hidden = !isFull;

  // Invite people to write a letter, or to open it when the day comes.
  const isWaiting = Boolean(data.letter?.sealedAt) && !data.letter.openedAt;
  const isReady = isWaiting && canOpenLetter();
  find("home-letter").hidden = !(isReady || (!data.letter?.sealedAt && !canOpenLetter()));
  find("home-letter").textContent = t(isReady ? "letterReady" : "homeWriteLetter");

  find("home-plants").replaceChildren(...data.resolutions.map((resolution) => {
    const plant = makePlant(resolution, resolution.id === justCheckedInId);
    const name = document.createElement("span");
    name.className = "plant-name";
    name.textContent = t(resolution.plant);
    plant.append(name);
    return plant;
  }));
  find("home-list").replaceChildren(...data.resolutions.map((resolution) =>
    makeRow(resolution, resolution.id === justCheckedInId)));
  drawWishes(find("home-wishes"));
  drawFruits();
}

function makeRow(resolution, justCheckedIn) {
  // textContent shows what people typed as plain text, never as code.
  const goal = document.createElement("a");
  goal.className = "goal";
  goal.id = `goal-${resolution.id}`;
  goal.href = `#resolution/${resolution.id}`;
  goal.textContent = resolution.goal;

  const status = document.createElement("p");
  status.className = "status";
  status.textContent = isSleeping(resolution) ? t("sleeping") : growthText(resolution);

  const words = document.createElement("div");
  words.className = "row-words";
  words.append(goal, status);

  const button = document.createElement("button");
  button.type = "button";
  // Screen readers also hear which resolution the button is for.
  button.setAttribute("aria-describedby", goal.id);

  const action = document.createElement("div");
  action.className = "row-action";
  if (isDoneToday(resolution)) {
    const done = document.createElement("span");
    done.className = "done";
    done.textContent = t("doneToday");
    button.className = "text-button";
    button.textContent = t("undo");
    button.addEventListener("click", () => undoCheckIn(resolution));
    action.append(done, button);
  } else {
    button.className = "button button-small";
    button.textContent = t("checkIn");
    button.addEventListener("click", () => checkIn(resolution));
    action.append(button);
  }

  const row = document.createElement("li");
  row.dataset.id = resolution.id;
  row.append(makePlant(resolution, justCheckedIn), words, action);
  return row;
}

// The row is redrawn after a tap, so put the keyboard focus back on it.
function focusRowButton(id) {
  const row = [...find("home-list").children].find((item) => item.dataset.id === id);
  row?.querySelector("button").focus({ preventScroll: true });
}

// If the page was left open overnight, show the new day when it is seen again.
let shownDay = Dates.today();
document.addEventListener("visibilitychange", () => {
  if (document.hidden || shownDay === Dates.today()) return;
  shownDay = Dates.today();
  showScreen();
});

// ---------- Add and edit form ----------

// Build the plant choices once, from the PLANTS list in storage.js.
find("plants").append(...PLANTS.map((plant) => {
  const picture = document.createElement("img");
  picture.src = `assets/plant-${plant}-3.svg`;
  picture.alt = "";

  const name = document.createElement("span");
  name.dataset.text = plant;

  const choice = document.createElement("input");
  choice.type = "radio";
  choice.name = "plant";
  choice.value = plant;

  const label = document.createElement("label");
  label.append(picture, name, choice);
  return label;
}));

// Fills the form when it opens: empty for adding, filled in for editing.
function startForm() {
  const { resolution } = currentPlace();
  // A wish from the grapes arrives already filled in.
  find("goal").value = resolution ? resolution.goal : goalToPlant;
  goalToPlant = "";
  find("step").value = resolution ? resolution.step : "";
  find("form").elements.plant.value = resolution ? resolution.plant : PLANTS[0];
  showError("goal", false);
  showError("step", false);
}

function drawForm(resolution) {
  find("form-title").textContent = t(resolution ? "editTitle" : "addTitle");
  find("form-save").textContent = t(resolution ? "saveChanges" : "plantIt");
  if (resolution) find("form-back").href = `#resolution/${resolution.id}`;
  else find("form-back").href = ["#bilao", "#book"].includes(cameFrom) ? cameFrom : startPage();
}

function showError(field, isMissing) {
  find(`${field}-error`).hidden = !isMissing;
  find(field).setAttribute("aria-invalid", String(isMissing));
}

["goal", "step"].forEach((field) => {
  find(field).addEventListener("input", () => {
    if (find(field).value.trim()) showError(field, false);
  });
});

find("form").addEventListener("submit", (event) => {
  event.preventDefault();

  const goal = find("goal").value.trim();
  const step = find("step").value.trim();
  const plant = find("form").elements.plant.value;

  showError("goal", !goal);
  showError("step", !step);
  if (!goal || !step) {
    find(goal ? "step" : "goal").focus();
    return;
  }

  const { resolution } = currentPlace();
  if (resolution) {
    Object.assign(resolution, { goal, step, plant });
  } else {
    data.resolutions.push({
      id: newId(),
      goal,
      step,
      plant,
      createdAt: Dates.now().toISOString(),
      checkIns: []
    });
  }

  const saved = saveData();
  if (resolution) goTo(`#resolution/${resolution.id}`, saved ? t("justSaved") : null);
  else goTo("#home", saved ? t("justPlanted") : null);
});

function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// ---------- One resolution ----------

function drawResolution(resolution) {
  find("resolution-plant").replaceChildren(makePlant(resolution));
  find("resolution-status").textContent = isSleeping(resolution)
    ? `${growthText(resolution)}. ${t("sleeping")}`
    : growthText(resolution);
  drawHistory(resolution);
  find("resolution-plant-name").textContent = t(resolution.plant);
  find("resolution-goal").textContent = resolution.goal;
  find("resolution-step").textContent = resolution.step;
  find("resolution-edit").href = `#edit/${resolution.id}`;
  find("resolution-date").textContent = resolution.createdAt
    ? t("plantedOn", { date: showDate(resolution.createdAt) })
    : "";
}

// Lists the days of each month, newest month first.
function drawHistory(resolution) {
  const history = find("resolution-history");
  if (resolution.checkIns.length === 0) {
    history.textContent = t("noHistory");
    return;
  }

  const months = new Map();
  resolution.checkIns.forEach((day) => {
    const month = day.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), day]);
  });

  history.replaceChildren(...[...months.values()].reverse().map((days) => {
    const name = document.createElement("h3");
    name.textContent = showDate(Dates.toDate(days[0]), { year: "numeric", month: "long" });

    const list = document.createElement("ul");
    list.className = "days";
    list.append(...days.map((day) => {
      const item = document.createElement("li");
      item.textContent = Number(day.slice(8));
      return item;
    }));

    const month = document.createElement("div");
    month.append(name, list);
    return month;
  }));
}

function showDate(date, parts = { year: "numeric", month: "long", day: "numeric" }) {
  return new Date(date).toLocaleDateString(language === "fil" ? "fil-PH" : "en-PH", parts);
}

find("resolution-delete").addEventListener("click", () => {
  const { resolution } = currentPlace();
  const keepsFruits = monthsEarnedBy(resolution).length > 0;
  askFirst({
    title: t("deleteTitle"),
    text: t("deleteWarning", { goal: resolution.goal }) +
      (keepsFruits ? ` ${t("deleteKeepsFruits")}` : ""),
    no: t("keep"),
    yes: t("delete")
  }, () => deleteResolution(resolution.id));
});

function deleteResolution(id) {
  const resolution = data.resolutions.find((item) => item.id === id);
  if (!resolution) return;
  data.keptFruits = [...new Set([...data.keptFruits, ...monthsEarnedBy(resolution)])];
  data.resolutions = data.resolutions.filter((item) => item !== resolution);
  const saved = saveData();
  goTo("#home", saved ? t("justDeleted") : null);
}

// ---------- My letter ----------

// The first day this letter can be opened
function letterOpens() {
  const { letter } = data;
  if (letter?.opensOn) return letter.opensOn;
  if (letter?.sealedAt) return OLD_LETTER_OPENS;
  return Dates.today() < LETTER_OPENS ? LETTER_OPENS : inOneYear();
}

function inOneYear() {
  const date = Dates.now();
  date.setFullYear(date.getFullYear() + 1);
  return Dates.toDay(date);
}

// Only a sealed letter can be ready to open.
function canOpenLetter() {
  return Boolean(data.letter?.sealedAt) && Dates.today() >= letterOpens();
}

function drawLetter() {
  const { letter } = data;
  const isSealed = Boolean(letter?.sealedAt);
  const isOpened = isSealed && Boolean(letter.openedAt) && canOpenLetter();
  const opensOn = showDate(Dates.toDate(letterOpens()));
  const to = letter?.to || t("futureSelf");

  find("letter-write").hidden = isSealed;
  find("letter-sealed").hidden = !isSealed || isOpened;
  find("letter-opened").hidden = !isOpened;
  find("letter-delete").hidden = !isSealed;

  // Never put a sealed letter's words on the page before it is opened.
  find("letter-words").textContent = isOpened ? letter.text : "";
  const draft = letter && !isSealed ? letter.text : "";
  if (find("letter-text").value !== draft) find("letter-text").value = draft;

  if (!isSealed) {
    // Do not replace what someone is typing right now.
    if (document.activeElement !== find("letter-to")) find("letter-to").value = letter?.to ?? "";
    if (document.activeElement !== find("letter-day")) find("letter-day").value = letterOpens();
  } else if (isOpened) {
    find("letter-sealed-on").textContent = t("sealedOn", { date: showDate(letter.sealedAt) });
    find("letter-dear").textContent = t("dear", { name: to });
    drawBilao(find("letter-bilao"));
  } else {
    const days = Dates.daysBetween(Dates.today(), letterOpens());
    find("letter-status").textContent = t(canOpenLetter() ? "letterReady" : "letterSealed");
    find("letter-date").textContent = canOpenLetter() ? "" : t("letterOpensFor", { date: opensOn, name: to });
    find("letter-days").textContent = days === 1 ? t("oneDayLeft") : t("manyDaysLeft", { n: days });
    find("letter-days").hidden = canOpenLetter();
    find("letter-open").hidden = !canOpenLetter();
    find("letter-backup").hidden = canOpenLetter();
  }
}

// Save the draft while typing, so nothing is lost if the page closes.
function saveDraft() {
  const text = find("letter-text").value;
  const day = find("letter-day").value;
  data.letter = text ? {
    text,
    to: find("letter-to").value.trim(),
    opensOn: Dates.isDay(day) ? day : null,
    sealedAt: null,
    openedAt: null
  } : null;
  if (text.trim()) showError("letter-text", false);
  if (day > Dates.today()) showError("letter-day", false);
  saveData();
}

["letter-text", "letter-to", "letter-day"].forEach((field) => find(field).addEventListener("input", saveDraft));

// Buttons that fill in the opening day
find("day-eve").addEventListener("click", () => pickDay(LETTER_OPENS));
find("day-year").addEventListener("click", () => pickDay(inOneYear()));
function pickDay(day) {
  find("letter-day").value = day;
  saveDraft();
}

find("letter-write").addEventListener("submit", (event) => {
  event.preventDefault();
  const isEmpty = !find("letter-text").value.trim();
  const day = find("letter-day").value;
  const isBadDay = !Dates.isDay(day) || day <= Dates.today();
  showError("letter-text", isEmpty);
  showError("letter-day", isBadDay);
  if (isEmpty || isBadDay) {
    find(isEmpty ? "letter-text" : "letter-day").focus();
    return;
  }
  saveDraft();

  askFirst({
    title: t("sealTitle"),
    text: t("sealWarning", { date: showDate(Dates.toDate(day)) }),
    no: t("notYet"),
    yes: t("sealIt"),
    yesIsMain: true
  }, () => {
    if (!data.letter) return;
    data.letter.sealedAt = Dates.now().toISOString();
    const saved = saveData();
    changeLetter(saved ? t("justSealed") : null);
  });
});

find("letter-open").addEventListener("click", () => {
  if (!data.letter || !canOpenLetter()) return;
  data.letter.openedAt = Dates.now().toISOString();
  saveData();
  showScreen();
  window.scrollTo(0, 0);
  find("letter-words").focus({ preventScroll: true });
});

find("letter-delete").addEventListener("click", () => {
  askFirst({
    title: t("deleteLetterTitle"),
    text: t("deleteLetterWarning"),
    no: t("keep"),
    yes: t("delete")
  }, () => {
    data.letter = null;
    changeLetter(saveData() ? t("letterDeleted") : null);
  });
});

// Shows the letter screen again after sealing or deleting.
function changeLetter(message) {
  showScreen();
  window.scrollTo(0, 0);
  currentHeading().focus({ preventScroll: true });
  showMessage(message);
}

// ---------- About, and saving a copy ----------

function drawAbout() {
  find("about-back").href = startPage();
  find("backup-save").hidden = !hasStarted();  // nothing to save yet
  find("backup-peek").hidden = !data.letter;
  find("backup-error").textContent = "";
  find("motion").textContent = t(data.still ? "motionPlay" : "motionStop");
}

// Lets people turn the small animations off and on.
find("motion").addEventListener("click", () => {
  data.still = !data.still;
  saveData();
  document.documentElement.classList.toggle("still", data.still);
  find("motion").textContent = t(data.still ? "motionPlay" : "motionStop");
});

// Makes a file in the browser and downloads it. Nothing is sent anywhere.
find("backup-save").addEventListener("click", () => {
  const file = new Blob([TinyStorage.makeCopy(data)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = `tiny-year-${Dates.today()}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  find("backup-error").textContent = "";
  showMessage(t("backupSaved"));
});

find("backup-restore").addEventListener("click", () => find("backup-file").click());

find("backup-file").addEventListener("change", async () => {
  const file = find("backup-file").files[0];
  if (!file) return;
  const copy = TinyStorage.readCopy(await file.text().catch(() => ""));
  find("backup-file").value = "";  // so the same file can be picked again

  find("backup-error").textContent = copy ? "" : t("backupWrongFile");
  if (!copy) return;

  if (!hasStarted()) {
    restoreCopy(copy);
    return;
  }
  askFirst({
    title: t("restoreTitle"),
    text: t("restoreWarning", { date: showDate(copy.copiedAt) }),
    no: t("restoreNo"),
    yes: t("restoreYes")
  }, () => restoreCopy(copy));
});

function restoreCopy(copy) {
  const before = data;
  data = { ...copy.data, language };
  if (!saveData()) {
    data = before;  // could not save, so keep what was here
    return;
  }
  showScene();
  goTo("#home", t(copy.isComplete ? "restored" : "partlyRestored"));
}
