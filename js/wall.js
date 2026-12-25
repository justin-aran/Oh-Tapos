// The posts everyone shares: little wins in the cookie tin, blessings in the
// rice bin, achievements in the coin bank, and resolutions planted in the yard.
// The words are in words.js. Sending and getting posts is in share.js.

const WALLS = ["jar", "rice", "coins"];

// Shown only until the site is connected to Google, and marked as examples.
const EXAMPLES = {
  jar: [["The rice was cooked just right today.", "Sample"], ["Lola laughed at my joke.", ""], ["Found a seat on the jeep on the first try.", "Sample"]],
  rice: [["Everyone was home for Noche Buena this year.", "Sample"], ["Papa is healthy again.", ""], ["We have a new baby in the family!", "Sample"]],
  coins: [["Finished my thesis after two years.", "Sample"], ["Paid off my first loan.", ""], ["Learned to drive at 45.", "Sample"]],
  yard: [["Walk every morning before work", "Sample", "kalamansi"], ["Call Mama every Sunday", "", "sampaguita"], ["Learn to cook adobo like Lola", "Sample", "gumamela"], ["Save a little every payday", "", "kalamansi"]]
};

const problemText = (error) => {
  const name = `problem_${error.message}`;
  return t(name) === name ? t("problem_failed") : t(name);
};
const writer = (post) => post.name || t("anonymous");
const isSeen = (post) => !data.hidden.includes(post.id);
const PAGE_SIZE = 24;

// ---------- One list of posts: used by the walls and by the yard ----------

// Shows a place's posts, first the ones we have and then the newest.
function makeList({ box, status, more, makeItem, onDraw }) {
  let place = "", shown = PAGE_SIZE, turn = 0, newest = null;

  function draw(list, state = "") {
    const posts = (list?.posts ?? []).filter(isSeen);
    box.replaceChildren(...posts.slice(0, shown).map((post, i) => {
      const item = makeItem(post, i);
      item.classList.toggle("is-new", post.id === newest);
      return item;
    }));
    onDraw?.(posts);
    more.hidden = posts.length <= shown;
    const words = { loading: posts.length ? "" : t("postsLoading"), failed: t("postsFailed") }[state] ?? (posts.length ? "" : t("postsEmpty"));
    status.replaceChildren(...(words ? [make("p", "", words)] : []));
    if (state === "failed") status.append(makeButton("chip", t("tryAgain"), () => open(place, true)));
    return posts.length;
  }

  async function open(name, isForced = false) {
    if (name !== place) { shown = PAGE_SIZE; newest = null; }
    place = name;
    const mine = ++turn;  // an answer that comes too late is not shown
    draw(Share.known(place), "loading");
    try {
      const list = await Share.list(place, isForced);
      if (mine === turn) draw(list);
    } catch (error) {
      if (mine === turn) draw(Share.known(place), "failed");
    }
  }

  more.addEventListener("click", () => {
    const next = shown;
    shown += PAGE_SIZE;
    draw(Share.known(place));
    (box.children[next]?.querySelector("button") ?? box.children[next])?.focus();
  });

  return {
    open,
    redraw() { draw(Share.known(place)); },
    showNew(post) {
      newest = post.id;
      turn++;
      draw(Share.known(place));
      box.querySelector(".is-new")?.scrollIntoView({ block: "center", behavior: data.still ? "instant" : "smooth" });
    }
  };
}

// Sends what is written in a form. "names" are the ids of its fields.
async function sendForm(place, names, button, extra = {}) {
  const text = find(names.text).value.trim().replace(/\s+/g, " ");
  const error = find(names.error);
  error.hidden = Boolean(text);
  error.textContent = t("problem_empty");
  if (!text) {
    find(names.text).focus();
    return null;
  }
  button.disabled = true;
  button.textContent = t("sending");
  try {
    const post = await Share.post(place, { text, name: find(names.name).value.trim(), trap: find(names.trap).value, ...extra });
    find(names.text).value = "";
    return post;
  } catch (problem) {
    error.textContent = problemText(problem);
    error.hidden = false;
    find(names.text).focus();
    return null;
  } finally {
    button.disabled = false;
  }
}

// ---------- Reading one post ----------

let openPost = null;
function showPost(place, post) {
  openPost = { place, post };
  find("post-picture").replaceChildren(...(place === "yard" ? [plantPicture(post)] : []));
  find("post-text").textContent = post.text;
  find("post-by").textContent = post.isExample ? t("exampleBy") : t("postBy", { name: writer(post), date: showDate(Dates.toDate(post.day), { month: "long", day: "numeric", year: "numeric" }) });
  const isMine = data.mine.includes(post.id);
  find("post-remove").hidden = !isMine;
  find("post-report").hidden = isMine || Boolean(post.isExample);
  find("post-error").textContent = "";
  find("post").showModal();
}

function changePost(button, action, message) {
  find(button).addEventListener("click", async () => {
    const { place, post } = openPost;
    find(button).disabled = true;
    try {
      await action(place, post.id);
      find("post").close();
      showMessage(t(message));
      if (place === "yard") yardList.redraw();
      else wallList.redraw();
    } catch (error) {
      find("post-error").textContent = problemText(error);
    }
    find(button).disabled = false;
  });
}
changePost("post-remove", Share.remove, "postRemoved");
changePost("post-report", Share.report, "postReported");

// ---------- The tin, the rice bin and the coin bank ----------

const wallList = makeList({
  box: find("notes"),
  status: find("wall-status"),
  more: find("wall-more"),
  makeItem(post) {
    const note = makeButton("note", "", () => showPost(currentPlace().name, post));
    note.append(make("span", "note-text", post.text), make("span", "note-by", post.isExample ? t("example") : writer(post)));
    const item = make("li");
    item.append(note);
    return item;
  }
});

let shownWall = "";
function drawWall() {
  const { name } = currentPlace();
  document.querySelector('[data-screen="wall"]').dataset.wall = name;
  find("wall-title").textContent = t(`${name}Title`);
  find("wall-about").textContent = t(`${name}Intro`);
  find("wall-label").textContent = t(`${name}Ask`);
  find("wall-text").placeholder = t(`${name}Hint`);
  find("wall-send").textContent = t(`${name}Send`);
  find("wall-test").hidden = Share.isOn();
  if (name !== shownWall) {
    shownWall = name;
    find("wall-text").value = "";
    find("wall-error").hidden = true;
  }
  find("wall-others").replaceChildren(...WALLS.map((other) => {
    const link = make("a", "chip", thingLabel(other));
    link.href = `#${other}`;
    if (other === name) link.setAttribute("aria-current", "page");
    return link;
  }));
  wallList.open(name);
}

find("wall-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const { name } = currentPlace();
  const post = await sendForm(name, { text: "wall-text", name: "wall-name", trap: "wall-trap", error: "wall-error" }, find("wall-send"));
  if (currentPlace().name === name) find("wall-send").textContent = t(`${name}Send`);
  if (!post || currentPlace().name !== name) return;
  Sound.once(name === "jar" ? "pop" : "clink");
  const art = find("wall-art");
  art.classList.remove("is-shaking");
  void art.offsetWidth;  // lets the browser restart the animation
  art.classList.add("is-shaking");
  wallList.showNew(post);
  showMessage(t(Share.isOn() ? "posted" : "postedTest"));
});

// ---------- The yard ----------

// Plants grow by themselves: a sprout at first, then bigger after 3 and 14 days.
function plantPicture(post) {
  const age = post.isExample ? 99 : Dates.daysBetween(post.day, Dates.today());
  const picture = make("img", "plot-plant");
  picture.src = `assets/plant-${post.plant}-${age >= 14 ? 3 : age >= 3 ? 2 : 1}.svg`;
  picture.alt = t(post.plant);
  return picture;
}

const yardList = makeList({
  box: find("plots"),
  status: find("yard-status"),
  more: find("yard-more"),
  onDraw: (posts) => Sala3D.showPosts(posts),  // the same plants, in the 3D yard
  makeItem(post, i) {
    const plot = makeButton("plot", "", () => showPost("yard", post));
    plot.style.setProperty("--wait", `${-(i * 1.37) % 5}s`);  // so they do not all sway together
    plot.append(plantPicture(post), make("span", "plot-sign", post.text), make("span", "plot-by", post.isExample ? t("example") : writer(post)));
    const item = make("li");
    item.append(plot);
    return item;
  }
});

find("plants").append(...PLANTS.map((plant) => {
  const picture = make("img");
  picture.src = `assets/plant-${plant}-3.svg`;
  picture.alt = "";
  const choice = make("input");
  choice.type = "radio";
  choice.name = "plant";
  choice.value = plant;
  const label = make("label");
  label.append(choice, picture, make("span", "", t(plant)));
  return label;
}));

let goalToPlant = "";  // a wish from the grapes arrives already written
function openPlanting(goal = "") {
  if (goal) find("plant-text").value = goal.slice(0, 140);
  find("plant-form").elements.plant.value ||= PLANTS[Math.floor(Math.random() * PLANTS.length)];
  find("plant-error").hidden = true;
  find("plant-test").hidden = Share.isOn();
  find("plant-send").textContent = t("plantIt");
  find("planting").showModal();
}

function drawYard() {
  find("yard-test").hidden = Share.isOn();
  yardList.open("yard");
  if (!goalToPlant) return;
  const goal = goalToPlant;
  goalToPlant = "";
  setTimeout(() => openPlanting(goal));  // after the yard itself is open
}

find("plant-open").addEventListener("click", () => openPlanting());
find("plant-close").addEventListener("click", () => find("planting").close());
find("plant-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const post = await sendForm("yard", { text: "plant-text", name: "plant-name", trap: "plant-trap", error: "plant-error" },
    find("plant-send"), { plant: find("plant-form").elements.plant.value });
  find("plant-send").textContent = t("plantIt");
  if (!post) return;
  find("planting").close();
  Sound.once("pop");
  if (currentPlace().screen !== "home") return;
  yardList.showNew(post);
  Sala3D.showPosts(Share.known("yard").posts.filter(isSeen), post.id);
  petWags();
  showMessage(t(Share.isOn() ? "planted" : "postedTest"));
});

// A short blink and tail wag, then the pet sits still again.
function petWags() {
  const pet = find("pet");
  pet.classList.remove("is-wagging");
  void pet.offsetWidth;  // lets the browser restart the animation
  pet.classList.add("is-wagging");
}
find("pet").addEventListener("animationend", (event) => {
  if (event.target.className === "pet-blink") find("pet").classList.remove("is-wagging");
});

// Leaving a screen closes what was open on it.
window.addEventListener("hashchange", () => ["post", "planting"].forEach((id) => { if (find(id).open) find(id).close(); }), { capture: true });

Object.assign(drawScreen, { wall: drawWall, home: drawYard });
