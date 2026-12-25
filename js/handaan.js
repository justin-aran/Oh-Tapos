// Handaang Any-any: mix two things on the bilao and see what comes out.
//
// The things and the combos are in assets/data/elements.json and recipes.json.
// The pictures are in assets/icons/, with the same names as the "id" there.
// Any other mix makes an "invention" out of word parts: see js/inventions.js.
// To change a name or a joke, edit those files. Do not change an "id" after
// launch, because people's saved discoveries use it.

const Handaan = (() => {
  const RARITIES = { common: "#86C450", rare: "#8FD8E8", chaotic: "#F5836C", legendary: "#FFD04F" };
  const MIX_TIME = 650;  // how long the bilao shakes, in milliseconds

  let elements = [], recipes = [];
  let state = "waiting";       // then "loading", then "ready" or "failed"
  let slots = [null, null];    // the ids on the bilao
  let isMixing = false;
  let shown = null;            // the combo on the card
  let picture = null;          // its picture for sharing
  const fresh = new Set();     // things you have not tried yet

  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const isCalm = () => data.still || calm.matches;
  const iconOf = (id) => `assets/icons/${id}.png`;
  const items = new Map();  // everything the game has shown so far, by id
  function itemOf(id) {
    if (!items.has(id) && Inventions.isInvention(id)) items.set(id, Inventions.describe(id));
    return items.get(id);
  }

  // What you have, in the order it was found: special recipes, inventions, or both
  const isSpecial = (id) => recipes.some((recipe) => recipe.id === id);
  const found = () => data.handaan.found.filter(isSpecial);
  const inventions = () => data.handaan.found.filter(Inventions.isInvention);
  const discoveries = () => data.handaan.found.filter((id) => isSpecial(id) || Inventions.isInvention(id));
  const isFound = (id) => data.handaan.found.includes(id);

  // Each special recipe unlocks one more thing, in the order of elements.json.
  function unlocked() {
    const later = elements.filter((item) => !item.start);
    return [...elements.filter((item) => item.start), ...later.slice(0, found().length)];
  }

  const recipeOf = (a, b) => recipes.find(({ mix }) =>
    (mix[0] === a && mix[1] === b) || (mix[0] === b && mix[1] === a));

  // The picture of a thing. An invention stacks the pictures of its parts.
  function makeIcon(id, className = "icon") {
    const icon = make("span", className);
    const isStack = Inventions.isInvention(id);
    icon.classList.toggle("is-stack", isStack);
    icon.append(...Inventions.pictures(id).map((part) => {
      const image = make("img");
      image.src = iconOf(part.id);
      image.alt = "";
      image.draggable = false;
      if (isStack) Object.assign(image.style, { left: `${part.x / 0.48}%`, top: `${part.y / 0.48}%` });
      return image;
    }));
    return icon;
  }

  // ---------- Getting the lists ----------

  async function load() {
    if (state === "loading" || state === "ready") return;
    state = "loading";
    showState();
    try {
      let parts;
      [elements, recipes, parts] = await Promise.all(["elements", "recipes", "parts"].map(async (name) => {
        const answer = await fetch(`assets/data/${name}.json`);
        if (!answer.ok) throw new Error(`${name}.json: ${answer.status}`);
        return answer.json();
      }));
      Inventions.setParts(parts);
      [...elements, ...recipes].forEach((item) => items.set(item.id, item));
      state = "ready";
    } catch (error) {
      state = "failed";
    }
    if (["bilao", "book"].includes(currentPlace().screen)) showScreen();
    if (state === "ready") getPictures();
  }

  // Gets the other pictures ready, so a discovery never pops out empty.
  // One after the other, so that they never keep the page itself waiting.
  async function getPictures() {
    await loadPicture("assets/paper.svg").catch(() => null);
    for (const { id } of [...elements, ...recipes]) await loadPicture(iconOf(id)).catch(() => null);
  }

  function showState() {
    const isReady = state === "ready";
    find("handaan-game").hidden = find("handaan-count").hidden = !isReady;
    find("handaan-problem").hidden = isReady;
    find("handaan-retry").hidden = state !== "failed";
    find("handaan-problem-text").textContent = state !== "failed" ? t("handaanLoading")
      : t(location.protocol === "file:" ? "handaanFile" : "handaanFailed");
  }

  // ---------- The bilao ----------

  function drawGame() {
    if (state === "waiting") load();
    showState();
    if (state !== "ready") return;
    const count = found().length;
    find("handaan-count").textContent = t("handaanFound", { n: count, all: recipes.length });
    find("clue-open").hidden = !secrets().length;
    drawSlots();
    drawTray();
    if (!isMixing) say();
  }

  // What the bilao says. Without words, it tells you what to do next.
  let isShouting = false;
  function say(words = null) {
    isShouting = Boolean(words);
    const count = slots.filter(Boolean).length;
    find("handaan-say").textContent = words ??
      t(count ? "handaanOneMore" : found().length === recipes.length ? "handaanAll" : "handaanHow");
    find("handaan-say").classList.toggle("is-loud", isShouting);
  }

  function drawSlots() {
    slots.forEach((id, index) => {
      const slot = find(`slot-${index + 1}`);
      slot.replaceChildren(...(id ? [makeIcon(id)] : []));
      slot.classList.toggle("is-full", Boolean(id));
      slot.setAttribute("aria-label", id ? t("slotFull", { name: itemOf(id).name }) : t("slotEmpty", { n: index + 1 }));
    });
  }

  [0, 1].forEach((index) => find(`slot-${index + 1}`).addEventListener("click", () => {
    if (isMixing || !slots[index]) return;
    slots[index] = null;
    drawSlots();
    say();
  }));

  function put(id) {
    const empty = slots.indexOf(null);
    if (isMixing || empty < 0) return;
    slots[empty] = id;
    if (fresh.delete(id)) find("tray").querySelector(`[data-id="${id}"]`)?.classList.remove("is-fresh");
    if (data.handaan.sound) Sound.once("pop");
    drawSlots();
    if (slots.includes(null)) say();
    else mix();
  }

  const wait = (time) => new Promise((done) => setTimeout(done, isCalm() ? Math.min(time, 150) : time));

  async function mix() {
    isMixing = true;
    const bilao = find("handaan-bilao");
    bilao.classList.add("is-mixing");
    await wait(MIX_TIME);
    bilao.classList.remove("is-mixing");
    const mixed = slots;
    const recipe = recipeOf(...mixed) ?? itemOf(Inventions.mix(...mixed));  // so there is always a result
    slots = [null, null];
    isMixing = false;
    if (!isFound(recipe.id)) {
      discover(recipe, mixed);
      return;
    }
    say(t("alreadyFound", { name: recipe.name }));
    drawSlots();
    if (currentPlace().screen === "bilao") showInTray(recipe.id, true);
  }

  function discover(recipe, mixed) {
    const before = unlocked();
    data.handaan.found.push(recipe.id);
    saveData();
    const extra = unlocked().find((item) => !before.includes(item));
    fresh.add(recipe.id);
    if (extra) fresh.add(extra.id);
    if (data.handaan.sound) Sound.once(recipe.rarity === "legendary" ? "kwitis" : "pop");
    drawGame();
    // Leaving the page in the middle of a mix still keeps the discovery.
    if (currentPlace().screen === "bilao") showCard(recipe, { isNew: true, extra, mixed });
  }

  // ---------- The tray ----------

  function drawTray() {
    const hadFocus = document.activeElement?.closest?.("#tray") && document.activeElement.dataset.id;
    const mine = discoveries().reverse().map(itemOf);  // the newest first
    const everything = [...unlocked(), ...mine];
    // The search box appears only when there is a lot to look through.
    find("tray-search").hidden = everything.length < 40;
    const wanted = everything.length < 40 ? "" : find("tray-search").value.trim().toLowerCase();
    const things = everything.filter(({ name }) => name.toLowerCase().includes(wanted));
    find("tray").replaceChildren(...things.map(({ id, name }) => {
      const button = make("button", "tray-item");
      button.type = "button";
      button.dataset.id = id;
      button.classList.toggle("is-fresh", fresh.has(id));
      button.classList.toggle("is-long", name.length > 19);
      button.append(makeIcon(id), make("span", "", name));
      const item = make("li");
      item.append(button);
      return item;
    }));
    if (hadFocus) find("tray").querySelector(`[data-id="${hadFocus}"]`)?.focus({ preventScroll: true });
  }

  find("tray-search").addEventListener("input", drawTray);

  // Brings something into view in the tray, and can make it jump.
  function showInTray(id, isJumping = false) {
    const item = find("tray").querySelector(`[data-id="${id}"]`);
    if (!item) return;
    if (isJumping) {
      item.classList.add("is-jumping");
      setTimeout(() => item.classList.remove("is-jumping"), 1000);
    }
    const tray = find("tray");
    const from = tray.getBoundingClientRect(), to = item.getBoundingClientRect();
    tray.scrollBy({ left: to.left - from.left - tray.clientWidth / 2 + 40, top: to.top - from.top - tray.clientHeight / 2 + 50, behavior: isCalm() ? "instant" : "smooth" });
  }

  // A mouse wheel moves the tray sideways.
  find("tray").addEventListener("wheel", (event) => {
    const tray = find("tray");
    if (event.deltaX || tray.scrollWidth <= tray.clientWidth) return;
    event.preventDefault();
    tray.scrollLeft += event.deltaY;
  }, { passive: false });

  // Tap a thing, or drag it onto the bilao. On phones, sideways moves scroll the tray.
  // A tap counts when the finger lifts, because some browsers skip the "click"
  // after a drag. "click" is still there for keyboards and screen readers.
  let drag = null, liftedAt = -1000;
  find("tray").addEventListener("click", (event) => {
    const item = event.target.closest(".tray-item");
    if (item && performance.now() - liftedAt > 600) put(item.dataset.id);
  });
  find("tray").addEventListener("pointerdown", (event) => {
    const item = event.target.closest(".tray-item");
    if (!item || event.button || drag) return;
    drag = { item, pointer: event.pointerId, x: event.clientX, y: event.clientY, isTouch: event.pointerType !== "mouse", ghost: null };
  });
  window.addEventListener("pointermove", (event) => {
    if (drag?.pointer !== event.pointerId) return;
    if (!drag.ghost) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 9) return;
      drag.ghost = makeIcon(drag.item.dataset.id, "icon drag-ghost");
      document.body.append(drag.ghost);
      drag.item.classList.add("is-dragged");
    }
    // A little above the finger, so you can see it
    drag.ghost.style.translate = `${event.clientX}px ${event.clientY - (drag.isTouch ? 44 : 0)}px`;
    find("handaan-bilao").classList.toggle("is-over", isOverBilao(event));
  });
  function isOverBilao(event) {
    const box = find("handaan-bilao").getBoundingClientRect();
    const y = event.clientY - (drag.isTouch ? 44 : 0);
    return event.clientX > box.left && event.clientX < box.right && y > box.top && y < box.bottom;
  }
  function drop(event) {
    if (drag?.pointer !== event.pointerId) return;
    const { ghost, item } = drag;
    const isGood = event.type === "pointerup" && (!ghost || isOverBilao(event));
    ghost?.remove();
    item.classList.remove("is-dragged");
    find("handaan-bilao").classList.remove("is-over");
    drag = null;
    liftedAt = performance.now();
    if (isGood) put(item.dataset.id);
  }
  window.addEventListener("pointerup", drop);
  window.addEventListener("pointercancel", drop);

  // ---------- Lola's clues ----------

  // Special recipes you did not find yet, but already have both parts of
  function secrets() {
    const have = new Set([...unlocked().map((item) => item.id), ...found()]);
    return recipes.filter(({ id, mix }) => !isFound(id) && mix.every((part) => have.has(part)));
  }

  let clue = null;  // { id, known }: which secret, and how many of its parts Lola told you about
  function drawClue() {
    const list = secrets();
    if (!list.some(({ id }) => id === clue?.id)) clue = { id: list[0].id, known: 0 };
    const recipe = itemOf(clue.id), [first, second] = recipe.mix.map(itemOf);
    find("clue-count").textContent = t("clueCount", { n: found().length, all: recipes.length });
    find("clue-icon").replaceChildren(makeIcon(recipe.id));
    find("clue-line").textContent = recipe.line.startsWith("'") ? recipe.line : `“${recipe.line}”`;
    const told = [
      [makeIcon(first.id), t("clueFirst", { name: first.name })],
      [make("b", "", "?"), t(`clueSecond_${second.group ?? "found"}`, { letter: second.name.replace(/^The /, "")[0] })]
    ];
    find("clue-list").replaceChildren(...told.slice(0, clue.known).map(([picture, words]) => {
      const item = make("li");
      item.append(picture, make("span", "", words));
      return item;
    }));
    find("clue-more").hidden = clue.known === told.length;
    find("clue-other").hidden = list.length < 2;
  }

  find("clue-open").addEventListener("click", () => {
    if (isMixing || !secrets().length) return;
    drawClue();
    find("clue").showModal();
    find("clue-try").focus();
  });
  find("clue-more").addEventListener("click", () => {
    clue.known++;
    drawClue();
    if (find("clue-more").hidden) find("clue-try").focus();
  });
  find("clue-other").addEventListener("click", () => {
    const list = secrets();
    clue = { id: list[(list.findIndex(({ id }) => id === clue.id) + 1) % list.length].id, known: 0 };
    drawClue();
  });
  find("clue-try").addEventListener("click", () => find("clue").close());
  // The part Lola told you about jumps in the tray.
  find("clue").addEventListener("close", () => { if (clue?.known) showInTray(itemOf(clue.id).mix[0], true); });

  // After an ordinary mix: was one of the two part of a secret?
  function nearWords(mixed) {
    const best = mixed.map((id) => ({ id, n: secrets().filter(({ mix }) => mix.includes(id)).length })).sort((a, b) => b.n - a.n)[0];
    return best.n ? t(best.n === 1 ? "nearSecret" : "nearSecrets", { name: itemOf(best.id).name, n: best.n }) : "";
  }

  // ---------- The card ----------

  function showCard(recipe, { isNew = false, extra = null, mixed = null } = {}) {
    shown = { recipe, isNew, extra, mixed };
    drawCard();
    picture = paintPicture(recipe).catch(() => null);  // ready before "Share" is tapped
    find("reveal").showModal();
    find("reveal").scrollTop = 0;
    if (isNew && recipe.rarity === "legendary") Party.start();
  }

  function drawCard() {
    const { recipe, isNew, extra, mixed } = shown;
    const card = find("reveal");
    card.dataset.rarity = recipe.rarity;
    card.classList.toggle("is-new", isNew);
    find("reveal-rarity").textContent = t(`rarity_${recipe.rarity}`);
    find("reveal-icon").replaceChildren(makeIcon(recipe.id));
    find("reveal-name").textContent = recipe.name;
    find("reveal-line").textContent = recipe.line;
    // An invention opened from the collection shows what it is made of.
    find("reveal-mix").textContent = (mixed ?? recipe.mix ?? Inventions.partsOf(recipe.id))
      .map((id) => itemOf(id)?.name ?? Inventions.nameOf(id)).join(" + ");
    find("reveal-note").textContent = "";
    find("reveal-near").textContent = !isNew ? "" : recipe.isInvention ? nearWords(mixed) : t("secretFound", { n: found().length, all: recipes.length });

    find("reveal-extra").hidden = !extra;
    find("reveal-extra").replaceChildren(...(extra ? [makeIcon(extra.id), make("span", "", t("unlockedNow", { name: extra.name }))] : []));
  }

  // A tap beside the card closes it, so you can keep mixing quickly.
  find("reveal").addEventListener("click", (event) => {
    if (event.target !== find("reveal")) return;
    const box = find("reveal").getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) find("reveal").close();
  });

  find("reveal").addEventListener("close", () => {
    Party.stop();
    if (!shown) return;
    const { recipe, isNew, extra } = shown;
    shown = null;
    if (currentPlace().screen !== "bilao" || !isNew) return;
    showInTray(extra?.id ?? recipe.id);
    find("slot-1").focus({ preventScroll: true });
  });

  // ---------- Sharing: a square picture ----------

  const loadPicture = (address) => new Promise((done, fail) => {
    const image = new Image();
    image.onload = () => done(image);
    image.onerror = fail;
    image.src = address;
  });

  async function paintPicture(recipe) {
    const parts = Inventions.pictures(recipe.id);
    const [icons, bilao] = await Promise.all([Promise.all(parts.map((part) => loadPicture(iconOf(part.id)))), loadPicture("assets/bilao.svg"),
      ...['400 90px "Yeseva One"', '700 90px "Londrina Solid"', '600 40px "Londrina Solid"', '500 40px "Inter"'].map((font) => document.fonts?.load(font).catch(() => null))]);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1080;
    const c = canvas.getContext("2d");
    const ink = "#4F2B1B";

    // A checked tablecloth in a wooden frame
    c.fillStyle = "#8A4F31";
    c.fillRect(0, 0, 1080, 1080);
    c.fillStyle = "#5A3222";
    c.fillRect(28, 28, 1024, 1024);
    c.fillStyle = "#FFF3DC";
    c.fillRect(40, 40, 1000, 1000);
    c.fillStyle = "rgb(245 131 108 / 0.2)";
    for (let i = 0; i < 10; i++) {
      c.fillRect(40 + i * 100, 40, 50, 1000);
      c.fillRect(40, 40 + i * 100, 1000, 50);
    }

    c.drawImage(bilao, 270, 120, 540, 556);
    c.imageSmoothingEnabled = false;
    // Eight or ten times bigger, so the dots stay sharp
    if (recipe.isInvention) icons.forEach((icon, i) => c.drawImage(icon, 348 + parts[i].x * 8, 194 + parts[i].y * 8, 256, 256));
    else c.drawImage(icons[0], 380, 226, 320, 320);

    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineJoin = "round";
    const words = (text, y, size, font, color, most, edge = 0) => {
      do { c.font = font.replace("SIZE", `${size}px`); size -= 2; } while (c.measureText(text).width > most && size > 26);
      if (edge) { c.lineWidth = edge; c.strokeStyle = ink; c.strokeText(text, 540, y); }
      c.fillStyle = color;
      c.fillText(text, 540, y);
    };
    const HEAD = 'SIZE "Londrina Solid", "Inter", sans-serif';
    c.font = `600 ${HEAD.replace("SIZE", "44px")}`;
    const rarity = t(`rarity_${recipe.rarity}`);
    const wide = c.measureText(rarity).width + 70;
    c.beginPath();
    c.roundRect(540 - wide / 2, 640, wide, 70, 35);
    c.fillStyle = RARITIES[recipe.rarity];
    c.fill();
    c.lineWidth = 7;
    c.strokeStyle = ink;
    c.stroke();
    words(rarity, 678, 44, `600 ${HEAD}`, ink, 700);
    words(recipe.name, 782, 100, `700 ${HEAD}`, "#FFF6E0", 920, 22);
    // A long joke goes on two lines, split near the middle
    const TEXT = '500 SIZE "Inter", system-ui, sans-serif';
    c.font = TEXT.replace("SIZE", "42px");
    if (c.measureText(recipe.line).width <= 900) words(recipe.line, 872, 42, TEXT, ink, 900);
    else {
      const half = recipe.line.length / 2;
      const spaces = [...recipe.line.matchAll(/ /g)].map((space) => space.index);
      const cut = spaces.reduce((best, at) => (Math.abs(at - half) < Math.abs(best - half) ? at : best));
      words(recipe.line.slice(0, cut), 864, 35, TEXT, ink, 920);
      words(recipe.line.slice(cut + 1), 906, 35, TEXT, ink, 920);
    }
    words("Oh, Tapos?", 968, 74, '400 SIZE "Yeseva One", Georgia, serif', "#FFF6E0", 700, 20);

    return new Promise((done) => canvas.toBlob((blob) =>
      done(blob && new File([blob], `handaan-${recipe.id.replaceAll("~", "-")}.png`, { type: "image/png" })), "image/png"));
  }

  find("reveal-share").addEventListener("click", async () => {
    const file = await picture;
    if (!file) {
      find("reveal-note").textContent = t("shareFailed");
      return;
    }
    const save = () => {
      savePicture(file);
      find("reveal-note").textContent = t("storySaved");
    };
    if (!navigator.canShare?.({ files: [file] })) return save();
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if (error.name !== "AbortError") save();  // AbortError: they changed their mind
    }
  });

  // ---------- The collection book ----------

  // One thing in the mix, as a hint. It is something you already have, if possible.
  function hintFor(recipe) {
    const have = [...unlocked().map((item) => item.id), ...found()];
    const base = elements.map((item) => item.id);
    return itemOf(recipe.mix.find((id) => have.includes(id)) ?? recipe.mix.find((id) => base.includes(id)) ?? recipe.mix[0]);
  }

  function bookButton(item) {
    const button = makeButton("book-item", "", () => showCard(item));
    button.dataset.rarity = item.rarity;
    button.append(makeIcon(item.id), make("b", "", item.name), make("span", "", item.line));
    return button;
  }

  // Your inventions, the newest first, some at a time
  const PAGE = 30;
  let pages = 1;
  function drawInventions() {
    const mine = inventions().reverse();
    const list = make("ul", "book-list");
    const add = (from, to) => list.append(...mine.slice(from, to).map((id) => {
      const item = make("li");
      item.append(bookButton(itemOf(id)));
      return item;
    }));
    add(0, pages * PAGE);
    const more = makeButton("button button-quiet button-small book-more", t("showMore"), () => {
      const from = pages * PAGE;
      pages++;
      add(from, pages * PAGE);
      more.hidden = pages * PAGE >= mine.length;
      list.children[from].firstChild.focus({ preventScroll: true });
    });
    more.hidden = pages * PAGE >= mine.length;
    return [make("h2", "", t("bookInventions", { n: mine.length })), ...(mine.length ? [list, more] : [make("p", "", t("inventionsHow"))])];
  }

  function drawBook() {
    if (state === "waiting") load();
    find("book-count").hidden = find("book-reset").hidden = find("handaan-sound").hidden = state !== "ready";
    if (state !== "ready") {
      find("book-levels").replaceChildren(make("p", "", t(state === "failed" ? "handaanFailed" : "handaanLoading")));
      return;
    }
    const count = found().length;
    find("book-count").textContent = t("handaanCount", { n: count, all: recipes.length });
    find("book-reset").hidden = discoveries().length === 0;
    find("handaan-sound").setAttribute("aria-pressed", String(data.handaan.sound));
    find("book-levels").replaceChildren(...[1, 2, 3].flatMap((level) => {
      const list = make("ul", "book-list");
      list.append(...recipes.filter((recipe) => recipe.level === level).map((recipe) => {
        const item = make("li");
        if (isFound(recipe.id)) {
          item.append(bookButton(recipe));
        } else {
          const box = make("div", "book-item is-hidden");
          box.append(makeIcon(recipe.id), make("b", "", "???"), make("span", "", t("bookHint", { name: hintFor(recipe).name })));
          item.append(box);
        }
        return item;
      }));
      return [make("h2", "", t(`bookLevel${level}`)), list];
    }), ...drawInventions());
  }

  find("book-reset").addEventListener("click", () => askFirst({
    title: t("resetTitle"), text: t("resetWarning", { n: discoveries().length }), no: t("keep"), yes: t("resetGame")
  }, () => {
    data.handaan.found = [];
    fresh.clear();
    pages = 1;
    slots = [null, null];
    const saved = saveData();
    showScreen();
    window.scrollTo(0, 0);
    currentHeading().focus({ preventScroll: true });
    if (saved) showMessage(t("resetDone"));
  }));

  find("handaan-sound").addEventListener("click", () => {
    data.handaan.sound = !data.handaan.sound;
    saveData();
    find("handaan-sound").setAttribute("aria-pressed", String(data.handaan.sound));
    if (data.handaan.sound) Sound.once("pop");
  });
  find("handaan-retry").addEventListener("click", load);

  // ---------- Confetti and fireworks, for the legendary ones ----------

  const Party = (() => {
    const canvas = find("party");
    const COLORS = ["#FFD04F", "#F5836C", "#86C450", "#8FD8E8", "#FFF3DC", "#D63F3A"];
    let bits = [], frame = 0, last = 0, bursts = 0;

    function start() {
      if (isCalm()) return;
      canvas.width = Math.ceil(innerWidth / 2);   // big square dots, like the icons
      canvas.height = Math.ceil(innerHeight / 2);
      canvas.showPopover?.();  // above the card
      canvas.classList.add("is-on");
      bits = Array.from({ length: 90 }, (x, i) => ({
        x: Math.random() * canvas.width, y: -Math.random() * canvas.height * 0.8, vx: (Math.random() - 0.5) * 30,
        vy: 70 + Math.random() * 70, size: 2 + i % 3, color: COLORS[i % 6], life: 4, sway: Math.random() * 6
      }));
      bursts = 0;
      last = performance.now();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    }

    function burst() {
      const x = canvas.width * (0.12 + Math.random() * 0.76), y = canvas.height * (0.1 + Math.random() * 0.3);
      const color = COLORS[bursts % 6];
      for (let i = 0; i < 34; i++) {
        const turn = i * Math.PI / 17, speed = i % 2 ? 95 : 55;
        bits.push({ x, y, vx: Math.cos(turn) * speed, vy: Math.sin(turn) * speed, size: 2, color, life: 0.9, isSpark: true });
      }
    }

    function draw(now) {
      const passed = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      bits.seconds = (bits.seconds ?? 0) + passed;
      if (bursts < 6 && bits.seconds > bursts * 0.42) { burst(); bursts++; }
      const c = canvas.getContext("2d");
      c.clearRect(0, 0, canvas.width, canvas.height);
      const { seconds } = bits;
      bits = bits.filter((bit) => bit.life > 0 && bit.y < canvas.height);
      bits.seconds = seconds;
      bits.forEach((bit) => {
        bit.life -= passed;
        bit.vy += (bit.isSpark ? 60 : 0) * passed;
        bit.x += (bit.vx + (bit.isSpark ? 0 : Math.sin(seconds * 3 + bit.sway) * 25)) * passed;
        bit.y += bit.vy * passed;
        c.fillStyle = bit.color;
        c.fillRect(Math.round(bit.x), Math.round(bit.y), bit.size, bit.size);
      });
      if (bits.length) frame = requestAnimationFrame(draw);
      else stop();
    }

    function stop() {
      cancelAnimationFrame(frame);
      canvas.classList.remove("is-on");
      if (canvas.matches(":popover-open")) canvas.hidePopover();
    }
    return { start, stop };
  })();

  // A change of screen while the card is open
  function refreshCard() {
    if (!find("reveal").open || !shown) return;
    if (["bilao", "book"].includes(currentPlace().screen)) drawCard();
    else find("reveal").close();
  }
  window.addEventListener("hashchange", () => { if (find("clue").open) find("clue").close(); });
  window.addEventListener("hashchange", refreshCard);

  return { drawGame, drawBook, recipeOf, get recipes() { return recipes; }, get elements() { return elements; } };
})();

Object.assign(drawScreen, { bilao: Handaan.drawGame, book: Handaan.drawBook });
