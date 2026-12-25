// Runs the site: words, dark mode, screens, and the About page.

const loaded = TinyStorage.load();
let data = loaded.data;
let problem = loaded.problem;

// Shortcut: find("goal") gets the element with id="goal".
const find = (id) => document.getElementById(id);

// ---------- Words ----------

// Gets a sentence from words.js and fills in parts like {name}.
function t(name, values = {}) {
  return (WORDS[name] ?? name).replace(/\{(\w+)\}/g, (part, key) => values[key] ?? part);
}

// Fills in every data-text, data-alt, data-label and data-hint of index.html.
function showWords() {
  document.querySelectorAll("[data-text]").forEach((element) => { element.textContent = t(element.dataset.text); });
  document.querySelectorAll("[data-alt]").forEach((element) => { element.alt = t(element.dataset.alt); });
  document.querySelectorAll("[data-label]").forEach((element) => { element.setAttribute("aria-label", t(element.dataset.label)); });
  document.querySelectorAll("[data-hint]").forEach((element) => { element.placeholder = t(element.dataset.hint); });
  showNotice();
  showScreen();
}

function showDate(date, parts = { year: "numeric", month: "long", day: "numeric" }) {
  return new Date(date).toLocaleDateString("en-PH", parts);
}

// ---------- Dark mode ----------

// The colors are in css/dark.css. In the 3D sala, js/sala3d.js turns off the lights.
function showDark() {
  document.documentElement.classList.toggle("dark", data.dark);
  document.querySelector('meta[name="theme-color"]').content = data.dark ? "#1E1720" : "#FFF3DC";
  find("light-switch").setAttribute("aria-pressed", String(data.dark));
  find("light-switch").title = t("darkMode");
}

find("light-switch").addEventListener("click", () => {
  data.dark = !data.dark;
  saveData();
  showDark();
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

// Shows or hides the red line under a field.
function showError(field, isMissing) {
  find(`${field}-error`).hidden = !isMissing;
  find(field).setAttribute("aria-invalid", String(isMissing));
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
  "sala", "home", "letter", "about", "grapes", "videoke", "sounds", "calendar", "story", "bilao", "book"
];
// Older addresses that now lead to the yard
const YARD_NAMES = ["window", "add", "edit", "resolution"];

// The part of the address after # says where we are:
//   #welcome   #sala   #bilao   #book   #home (the yard)   #jar   #rice   #coins   #letter   #about
function currentPlace() {
  const name = location.hash.slice(1).split("/")[0];
  if (["jar", "rice", "coins"].includes(name)) return { screen: "wall", name };
  if (YARD_NAMES.includes(name)) return { screen: "home", name: "home" };
  if (HOUSE_SCREENS.includes(name)) return { screen: name, name };
  if (name && name !== "welcome" && hasStarted()) return { screen: "sala", name: "sala" };
  return { screen: "welcome", name: "welcome" };
}

// True once the visitor has saved something, so we can skip Welcome.
function hasStarted() {
  const { house } = data;
  return data.handaan.found.length > 0 || data.mine.length > 0 || Boolean(data.letter || data.draft) ||
    data.resolutions.length > 0 || house.answers.some(Boolean) || house.songs.length > 0 ||
    house.stars.length > 0 || Boolean(house.anthem);
}

// After coming in, Back buttons lead to the house and not to the landing page.
let hasComeIn = false;
const startPage = () => (hasStarted() || hasComeIn ? "#sala" : "#welcome");

// Every screen starts at its top, so the browser need not remember the place.
history.scrollRestoration = "manual";

const drawScreen = { welcome() {}, about: drawAbout };  // the other files add theirs

function showScreen() {
  const place = currentPlace();
  document.documentElement.classList.toggle("still", data.still);
  showDark();
  drawScreen[place.screen]();

  document.querySelectorAll("[data-screen]").forEach((screen) => {
    screen.hidden = screen.dataset.screen !== place.screen;
  });

  find("menu").hidden = ["welcome", "bilao"].includes(place.screen);
  find("menu").querySelectorAll("a").forEach((link) => {
    if (link.hash === `#${place.name}`) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

  if (place.screen !== "welcome" && place.screen !== "about") hasComeIn = true;
  showSounds();
  Sala3D.refresh();
  Entrance.refresh(place.screen === "welcome");

  const heading = currentHeading().textContent;
  document.title = heading === "Oh, Tapos?" ? heading : `${heading} | Oh, Tapos?`;
}

function currentHeading() {
  return document.querySelector("[data-screen]:not([hidden]) h1");
}

// Goes to a screen without leaving the old one in the Back button's history,
// so Back does not reopen a finished page.
// A message, if given, is shown once the new screen is open.
let nextMessage = null;
function goTo(hash, message = null) {
  nextMessage = message;
  location.replace(hash);
}

window.addEventListener("hashchange", () => {
  if (find("question").open) find("question").close("no");
  showScreen();
  window.scrollTo(0, 0);
  // Tell screen readers that the screen changed.
  currentHeading().focus({ preventScroll: true });
  showMessage(nextMessage);
  nextMessage = null;
  if (currentPlace().screen === "home") petWags();
});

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
  link.download = `oh-tapos-${Dates.today()}.json`;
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
  const isTooBig = file.size > 2000000;  // a real copy is much smaller
  const copy = isTooBig ? null : TinyStorage.readCopy(await file.text().catch(() => ""));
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
  data = copy.data;
  if (!saveData()) {
    data = before;  // could not save, so keep what was here
    return;
  }
  showScene();
  showDark();
  Music.refresh();
  goTo("#sala", t(copy.isComplete ? "restored" : "partlyRestored"));
}
