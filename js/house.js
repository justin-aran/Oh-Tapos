// The sala: the room you land in, with things to tap.

// Each thing in the room. Where it stands is in PLACES in sala3d.js.
// Its name is in words.js: "thingVideoke", "thingSounds" and so on.
const THINGS = ["grapes", "bilao", "videoke", "sounds", "window", "calendar", "letter"];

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

const thingLink = (name) => {
  const link = make("a", "", thingLabel(name));
  link.href = name === "window" ? "#home" : `#${name}`;
  return link;
};
const inList = (link) => {
  const item = make("li");
  item.append(link);
  return item;
};

// The list of everything, for devices without 3D
function drawSala() {
  find("sala-list").replaceChildren(...THINGS.map((name) => {
    const link = thingLink(name);
    link.append(make("small", "", t(`${name}About`)));
    return inList(link);
  }));
}

// The same places with a picture, in the settings of the 3D sala and yard
const THING_PICTURES = {
  bilao: "icons/shanghai.png", grapes: "grapes.svg", videoke: "icons/videoke.png", sounds: "icons/torotot.png",
  window: "plant-kalamansi-3.svg", calendar: "calendar.svg", letter: "menu-letter.svg", sala: "menu-home.svg"
};
function drawPlaces(isYard) {
  const names = ["bilao", ...THINGS.filter((name) => name !== "bilao" && !(isYard && name === "window"))];
  if (isYard) names.splice(1, 0, "sala");
  find("house-list").replaceChildren(...names.map((name) => {
    const link = name === "sala" ? make("a", "", t("menuSala")) : thingLink(name);
    if (name === "sala") link.href = "#sala";
    const picture = make("img", THING_PICTURES[name].startsWith("icons") ? "icon" : "");
    picture.src = `assets/${THING_PICTURES[name]}`;
    picture.alt = "";
    link.prepend(picture);
    return inList(link);
  }));
}

Object.assign(drawScreen, { sala: drawSala });
