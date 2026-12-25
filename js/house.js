// The sala: the room you land in, with things to tap.
// Also the window's seasons, which change the view outside.

// Each thing in the room. x and y are where it is, in the 1600 x 900 drawing.
// Its name is in translations.js: "thingVideoke", "thingSounds" and so on.
const THINGS = [
  { name: "grapes", x: 800, y: 740 },
  { name: "bilao", x: 800, y: 548 },
  { name: "videoke", x: 222, y: 430 },
  { name: "sounds", x: 545, y: 470 },
  { name: "window", x: 820, y: 330 },
  { name: "jar", x: 1032, y: 366 },
  { name: "rice", x: 1180, y: 560 },
  { name: "calendar", x: 1320, y: 352 },
  { name: "letter", x: 1338, y: 612 },
  { name: "coins", x: 1524, y: 600 }
];

const thingLabel = (name) => t(`thing${name[0].toUpperCase()}${name.slice(1)}`);

// Makes an element. For example: make("p", "tag", "Hello")
function make(tagName, className = "", text = "") {
  const element = document.createElement(tagName);
  element.className = className;
  element.textContent = text;
  return element;
}

function makeButton(className, text, action) {
  const button = make("button", className, text);
  button.type = "button";
  button.addEventListener("click", action);
  return button;
}

// ---------- The sala ----------

function showScene() {
  document.documentElement.dataset.scene = data.house.scene;
}

let lastThing = null;  // the thing opened last, so we come back facing it

function drawSala() {
  find("sala-things").replaceChildren(...THINGS.map((thing, index) => {
    const link = make("a", "thing");
    link.href = `#${thing.name}`;
    link.style.left = `${thing.x / 16}%`;
    link.style.top = `${thing.y / 9}%`;
    link.style.setProperty("--turn", index);
    link.append(make("span", "thing-name", thingLabel(thing.name)), make("span", "thing-ring"));
    link.addEventListener("click", () => { lastThing = thing.name; });
    return link;
  }));

  // The same list is under the drawn sala and in the menu of the 3D one.
  ["sala-list", "house-list"].forEach((id) => find(id).replaceChildren(...THINGS.map((thing) => {
    const link = make("a", "", thingLabel(thing.name));
    link.href = `#${thing.name}`;
    link.append(make("small", "", t(`${thing.name}About`)));
    const item = make("li");
    item.append(link);
    return item;
  })));
}

// On a phone the room is wider than the screen. Start at the table,
// or at the thing you just came back from.
function faceThing() {
  const view = find("sala-view");
  const x = THINGS.find((thing) => thing.name === lastThing)?.x ?? 800;
  view.scrollTo({ left: view.scrollWidth * x / 1600 - view.clientWidth / 2, behavior: "instant" });
  showTurnButtons();
}

function showTurnButtons() {
  const view = find("sala-view");
  const most = view.scrollWidth - view.clientWidth;
  find("look-left").hidden = most < 60 || view.scrollLeft < 8;
  find("look-right").hidden = most < 60 || view.scrollLeft > most - 8;
}

function look(direction) {
  const view = find("sala-view");
  view.scrollBy({ left: direction * view.clientWidth * 0.7, behavior: data.still ? "instant" : "smooth" });
}

find("look-left").addEventListener("click", () => look(-1));
find("look-right").addEventListener("click", () => look(1));
find("sala-view").addEventListener("scroll", showTurnButtons, { passive: true });
window.addEventListener("resize", showTurnButtons);

// ---------- The window ----------

function drawWindow() {
  const { scene } = data.house;
  find("scene-choices").replaceChildren(...SCENE_NAMES.map((name) => {
    const button = makeButton("chip", t(`scene_${name}`), () => {
      data.house.scene = name;
      saveData();
      showScene();
      drawWindow();
      find("scene-choices").querySelector('[aria-pressed="true"]').focus();
    });
    button.setAttribute("aria-pressed", String(name === scene));
    return button;
  }));
  find("scene-title").textContent = t(`scene_${scene}`);
  find("scene-text").textContent = t(`sceneText_${scene}`);
  find("candle-form").hidden = scene !== "undas";
  find("candles").hidden = scene !== "undas";
  find("candles").replaceChildren(...data.house.candles.map((name, index) => {
    const item = make("li");
    item.append(make("i", "candle"), make("span", "", name),
      makeButton("text-button", t("putOut"), () => {
        data.house.candles.splice(index, 1);
        saveData();
        drawWindow();
        find("candle-name").focus();
      }));
    item.querySelector("button").setAttribute("aria-label", t("putOutFor", { name }));
    return item;
  }));
}

find("candle-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = find("candle-name").value.trim();
  if (name) {
    data.house.candles.push(name);
    if (saveData()) showMessage(t("candleLit", { name }));
    find("candle-name").value = "";
    drawWindow();
  }
  find("candle-name").focus();
});

Object.assign(drawScreen, { sala: drawSala, window: drawWindow });
