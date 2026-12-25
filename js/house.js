// The sala: the room you land in, with things to tap.

// Each thing in the room. Where it stands is in PLACES in sala3d.js.
// Its name is in words.js: "thingVideoke", "thingSounds" and so on.
const THINGS = ["grapes", "bilao", "videoke", "sounds", "window", "jar", "rice", "calendar", "letter", "coins"];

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

// The list of everything, in the menu and on devices without 3D.
function drawSala() {
  ["sala-list", "house-list"].forEach((id) => find(id).replaceChildren(...THINGS.map((name) => {
    const link = make("a", "", thingLabel(name));
    link.href = name === "window" ? "#home" : `#${name}`;
    link.append(make("small", "", t(`${name}About`)));
    const item = make("li");
    item.append(link);
    return item;
  })));
}

// A finger cannot point without touching, so a tap also calls the dog.
let peekTimer;
find("site-sign").addEventListener("click", () => {
  clearTimeout(peekTimer);
  find("site-sign").classList.add("is-peeking");
  peekTimer = setTimeout(() => find("site-sign").classList.remove("is-peeking"), 2200);
});

Object.assign(drawScreen, { sala: drawSala });
