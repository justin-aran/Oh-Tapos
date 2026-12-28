// Handaang Any-any: mix two things on the bilao and see what comes out.
//
// The things are in assets/data/elements.json. What comes out is in recipes.json,
// and every line there was written by hand. The pictures are in assets/icons/,
// with the same names as the "id" there. To change a name or a joke, edit those
// files. Do not change an "id" after launch, because saved discoveries use it.
//
// The goal of the game is the one with "top": true. Only one pair makes it.

const Handaan = (() => {
  const RARITIES = { common: "#86C450", rare: "#8FD8E8", chaotic: "#F5836C", legendary: "#FFD04F" };
  const MIX_TIME = 650;  // how long the bilao shakes, in milliseconds

  let elements = [], recipes = [];
  let state = "waiting";       // then "loading", then "ready" or "failed"
  let slots = [null, null];    // the ids on the bilao
  let isMixing = false;
  let shown = null;            // the combo on the card
  const fresh = new Set();     // things you have not tried yet

  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const isCalm = () => data.still || calm.matches;
  const iconOf = (id) => `assets/icons/${id}.png`;
  const items = new Map();  // every thing and every result, by id
  const itemOf = (id) => items.get(id);

  // What you have found, in the order it was found
  const isResult = (id) => Boolean(itemOf(id)?.mix);
  const found = () => data.handaan.found.filter(isResult);
  const isFound = (id) => data.handaan.found.includes(id);
  const topmost = () => recipes.find(({ top }) => top);
  const rarityOf = ({ top, rarity }) => t(top ? "rarity_top" : `rarity_${rarity}`);

  // Each discovery unlocks one more thing, in the order of elements.json.
  function unlocked() {
    const later = elements.filter((item) => !item.start);
    return [...elements.filter((item) => item.start), ...later.slice(0, found().length)];
  }

  // ---------- What comes out ----------
  //
  // Every mix gives something. The game looks in three places, in this order:
  // 1. recipes.json: the "mix" lists say which two things make a result.
  // 2. usual.json: what usually happens with a thing. Tita + any food, for example.
  // 3. A result can be mixed again. It then acts like the thing in its "as":
  //    "Marites" acts like the kapitbahay, so it mixes like the kapitbahay.
  let pairs = new Map(), usual = {};
  const pairName = (a, b) => [a, b].sort().join("+");

  // Picks one from a list. The same mix always gives the same one, for everyone.
  function pick(list, words) {
    let number = 2166136261;
    for (const letter of words) number = Math.imul(number ^ letter.charCodeAt(0), 16777619);
    number = Math.imul(number ^ (number >>> 15), 2246822507);
    return list[((number ^ (number >>> 13)) >>> 0) % list.length];
  }

  // Everything that two basic things can make, the best answers first
  function answersFor(a, b) {
    const exact = pairs.get(pairName(a, b));
    const [one, two] = [itemOf(a), itemOf(b)];
    const kinds = ({ group, taste }) => [taste, group].filter(Boolean);
    const habits = [[one, two], [two, one]].flatMap(([thing, other]) =>
      kinds(other).map((kind) => usual[thing.id]?.[kind]).filter(Boolean).slice(0, 1));
    const meal = one.taste && two.taste ? usual[[one.taste, two.taste].sort()[0]]?.[[one.taste, two.taste].sort()[1]] : null;
    return [exact ? [exact] : [], habits, meal ? [meal] : []];
  }

  function resultOf(a, b) {
    const words = pairName(a, b);
    const exact = pairs.get(words);
    if (exact) return itemOf(exact);
    const [one, two] = [a, b].sort().map((id) => itemOf(id).as ?? id);
    // It should never be one of the two things that went in.
    const isNew = (id) => id !== a && id !== b;
    const near = recipes.filter(({ as, top }) => !top && (as === one || as === two)).map(({ id }) => id);
    const list = [...answersFor(one, two), near].map((ids) => ids.filter(isNew)).find((ids) => ids.length);
    return itemOf(pick(list, words));
  }

  function makeIcon(id, className = "icon") {
    const icon = make("span", className), image = make("img");
    image.src = iconOf(id);
    image.alt = "";
    image.draggable = false;
    icon.append(image);
    return icon;
  }

  // ---------- Getting the lists ----------

  async function load() {
    if (state === "loading" || state === "ready") return;
    state = "loading";
    showState();
    try {
      let guests;
      [elements, recipes, usual, guests] = await Promise.all(["elements", "recipes", "usual", "guests"].map(async (name) => {
        const answer = await fetch(`assets/data/${name}.json`);
        if (!answer.ok) throw new Error(`${name}.json: ${answer.status}`);
        return answer.json();
      }));
      [...elements, ...recipes].forEach((item) => items.set(item.id, item));
      pairs = new Map(recipes.flatMap(({ id, mix }) => mix.map((pair) => [pairName(...pair), id])));
      Guests.setup(guests, {
        itemOf, makeIcon, showHints, say: () => { if (!isMixing) say(); }, count: () => found().length, celebrate: () => Party.start(),
        // The two things that make a result, if you have both. Otherwise nothing.
        pairFor(id) {
          const have = new Set([...unlocked().map((item) => item.id), ...found()]);
          return itemOf(id).mix.find((pair) => pair.every((part) => have.has(part)))?.map(itemOf);
        }
      });
      state = "ready";
    } catch (error) {
      console.error(error);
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
    find("handaan-game").hidden = find("handaan-top").hidden = !isReady;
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
    find("clue-open").hidden = !ideas().length;
    drawGoal();
    drawSwitch();
    drawSlots();
    drawTray();
    if (!isMixing) say();
  }

  // The page opens
  function openGame() {
    GameSound.load();
    drawGame();
    if (state === "ready") Guests.arrive();
  }

  // What the bilao says. Without words, it tells you what to do next.
  let isShouting = false;
  function say(words = null) {
    isShouting = Boolean(words);
    const count = slots.filter(Boolean).length;
    find("handaan-say").textContent = words ??
      (count ? t("handaanOneMore") : Guests.name ? t("guestMix", { name: Guests.name }) : t(found().length === recipes.length ? "handaanAll" : "handaanHow"));
    find("handaan-say").classList.toggle("is-loud", isShouting);
  }

  const drawSwitch = () => find("handaan-sound").setAttribute("aria-pressed", String(data.handaan.sounds));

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
    GameSound.moment("off");
    drawSlots();
    say();
  }));

  function put(id) {
    const empty = slots.indexOf(null);
    if (isMixing || empty < 0) return;
    find("handaan-bilao").querySelector(".again")?.remove();
    slots[empty] = id;
    if (fresh.delete(id)) find("tray").querySelector(`[data-id="${id}"]`)?.classList.remove("is-fresh");
    Guests.moveOn();
    GameSound.hush();
    GameSound.thing(itemOf(id));
    drawSlots();
    if (slots.includes(null)) say();
    else mix();
  }

  const wait = (time) => new Promise((done) => setTimeout(done, isCalm() ? Math.min(time, 150) : time));

  async function mix() {
    isMixing = true;
    const bilao = find("handaan-bilao");
    bilao.classList.add("is-mixing");
    const mixed = slots;
    if (!isCalm()) GameSound.moment("shake");
    const recipe = resultOf(...mixed);
    // Keep shaking until the picture is here, but never longer than 4 seconds
    const picture = loadPicture(iconOf(recipe.id)).catch(() => null);
    await Promise.all([wait(MIX_TIME), Promise.race([picture, new Promise((done) => setTimeout(done, 4000))])]);
    bilao.classList.remove("is-mixing");
    slots = [null, null];
    isMixing = false;
    if (!isFound(recipe.id)) {
      discover(recipe, mixed);
      return;
    }
    drawSlots();
    say(t("alreadyFound", { name: recipe.name }));
    if (currentPlace().screen !== "bilao") return;
    GameSound.moment("again");
    showAgain(recipe.id);
    showInTray(recipe.id, true);
    Guests.serve(recipe);
  }

  // Something you already have pops up on the bilao for a moment.
  function showAgain(id) {
    find("handaan-bilao").querySelector(".again")?.remove();
    const again = makeIcon(id, "icon again");
    again.addEventListener("animationend", () => again.remove());
    find("handaan-bilao").append(again);
  }

  function discover(recipe, mixed) {
    const before = unlocked();
    data.handaan.found.push(recipe.id);
    saveData();
    const extra = unlocked().find((item) => !before.includes(item));
    fresh.add(recipe.id);
    if (extra) fresh.add(extra.id);
    drawGame();
    // Leaving the page in the middle of a mix still keeps the discovery.
    if (currentPlace().screen !== "bilao") return;
    showCard(recipe, { isNew: true, extra, mixed });
    GameSound.reveal(recipe, extra);
  }

  // ---------- The tray ----------

  function drawTray() {
    const hadFocus = document.activeElement?.closest?.("#tray") && document.activeElement.dataset.id;
    const mine = found().reverse().map(itemOf);  // the newest first
    // What a guest is hinting at comes first, and shines.
    const hints = Guests.hints, all = [...unlocked(), ...mine];
    const everything = [...all.filter(({ id }) => hints.includes(id)), ...all.filter(({ id }) => !hints.includes(id))];
    // The search box appears only when there is a lot to look through.
    find("tray-search").hidden = everything.length < 40;
    const wanted = everything.length < 40 ? "" : find("tray-search").value.trim().toLowerCase();
    const things = everything.filter(({ name }) => name.toLowerCase().includes(wanted));
    find("tray").replaceChildren(...things.map(({ id, name }) => {
      const button = make("button", "tray-item");
      button.type = "button";
      button.dataset.id = id;
      button.classList.toggle("is-fresh", fresh.has(id));
      button.classList.toggle("is-hinted", hints.includes(id));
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
  let hinted = "";
  function showHints() {
    const now = Guests.hints.join();
    if (now !== hinted) {
      hinted = now;
      drawTray();
    }
    if (now) find("tray").scrollTo({ left: 0, top: 0, behavior: isCalm() ? "instant" : "smooth" });
  }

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
      GameSound.moment("lift");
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

  // What you did not find yet, but could make right now, and the two things that make it
  function ideas() {
    const have = new Set([...unlocked().map((item) => item.id), ...found()]);
    // Lola keeps quiet about the topmost one, until it is the only one left.
    const left = recipes.filter(({ id }) => !isFound(id)), others = left.filter(({ top }) => !top);
    return (others.length ? others : left)
      .map(({ id, mix }) => ({ id, mix: mix.find((pair) => pair.every((part) => have.has(part))) }))
      .filter(({ mix }) => mix);
  }

  let clue = null;  // { id, known }: which result, and how many of its parts Lola told you about
  function drawClue() {
    const list = ideas();
    if (!list.some(({ id }) => id === clue?.id)) clue = { id: list[0].id, known: 0 };
    const recipe = itemOf(clue.id), [first, second] = list.find(({ id }) => id === clue.id).mix.map(itemOf);
    clue.first = first.id;
    find("clue-count").textContent = Guests.wants(clue.id) ? t("guestClue", { name: Guests.name }) : t("clueCount", { n: found().length, all: recipes.length });
    find("clue-icon").replaceChildren(makeIcon(recipe.id));
    find("clue-line").textContent = recipe.line.includes('"') ? recipe.line : `“${recipe.line}”`;
    const told = [
      [makeIcon(first.id), t("clueFirst", { name: first.name })],
      [make("b", "", "?"), t(`clueSecond_${isResult(second.id) ? "found" : second.group}`, { letter: second.name[0] })]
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
    if (isMixing || !ideas().length) return;
    // If somebody is waiting, Lola thinks of them first.
    const forGuest = ideas().find(({ id }) => Guests.wants(id));
    if (forGuest && !Guests.wants(clue?.id)) clue = { id: forGuest.id, known: 0 };
    drawClue();
    find("clue").showModal();
    GameSound.moment("lola");
    find("clue-try").focus();
  });
  find("clue-more").addEventListener("click", () => {
    clue.known++;
    GameSound.moment("beg");
    drawClue();
    if (find("clue-more").hidden) find("clue-try").focus();
  });
  find("clue-other").addEventListener("click", () => {
    const list = ideas();
    clue = { id: list[(list.findIndex(({ id }) => id === clue.id) + 1) % list.length].id, known: 0 };
    GameSound.moment("riddle");
    drawClue();
  });
  find("clue-try").addEventListener("click", () => find("clue").close());
  // The part Lola told you about jumps in the tray.
  find("clue").addEventListener("close", () => { if (clue?.known) showInTray(clue.first, true); });

  // ---------- The goal: the topmost secret ----------

  function drawGoal() {
    const top = topmost(), isDone = isFound(top.id);
    find("goal-icon").replaceChildren(makeIcon(top.id));
    find("goal-open").classList.toggle("is-done", isDone);
    find("goal-name").textContent = isDone ? top.name : t("goalOpen");
  }

  // Before you find it: two riddles, one for each half. After: the card itself.
  function openGoal() {
    const top = topmost();
    if (isFound(top.id)) {
      showCard(top);
      GameSound.thing(top);
      return;
    }
    const parts = top.mix[0].map(isFound);
    find("goal-secret").replaceChildren(makeIcon(top.id));
    find("goal-list").replaceChildren(...parts.map((isMine, index) => {
      const item = make("li", isMine ? "is-mine" : "");
      item.append(make("b", "", isMine ? "\u2713" : "?"), make("span", "", t(`goalHalf${index + 1}`)), make("small", "", t(isMine ? "goalHave" : "goalMissing")));
      return item;
    }));
    find("goal-note").textContent = t(parts.every(Boolean) ? "goalReady" : "goalNote");
    find("goal").showModal();
    GameSound.moment("riddle");
  }
  find("goal-open").addEventListener("click", () => { if (!isMixing) openGoal(); });

  // ---------- The card ----------

  function showCard(recipe, { isNew = false, extra = null, mixed = null } = {}) {
    shown = { recipe, isNew, extra, mixed };
    drawCard();
    find("reveal").showModal();
    find("reveal").scrollTop = 0;
    if (isNew && recipe.rarity === "legendary") Party.start();
  }

  // One way to make it, from things you have if possible
  function mixFor(recipe) {
    const have = [...unlocked().map((item) => item.id), ...found()];
    return recipe.mix.find((pair) => pair.every((id) => have.includes(id))) ?? recipe.mix[0];
  }

  function drawCard() {
    const { recipe, isNew, extra, mixed } = shown;
    const card = find("reveal");
    card.dataset.rarity = recipe.rarity;
    card.classList.toggle("is-new", isNew);
    card.classList.toggle("is-top", Boolean(recipe.top));
    find("reveal-rarity").textContent = rarityOf(recipe);
    find("reveal-icon").replaceChildren(makeIcon(recipe.id));
    find("reveal-name").textContent = recipe.name;
    find("reveal-line").textContent = recipe.line;
    find("reveal-mix").textContent = (mixed ?? mixFor(recipe)).map((id) => itemOf(id).name).join(" + ");
    find("reveal-note").textContent = "";
    find("reveal-near").textContent = !isNew ? "" : recipe.top ? t("goalFound") : t("foundSoFar", { n: found().length, all: recipes.length });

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
    GameSound.hush();
    if (!shown) return;
    const { recipe, isNew, extra } = shown;
    shown = null;
    if (currentPlace().screen !== "bilao" || !isNew) return;
    Guests.serve(recipe);
    if (!Guests.hints.length) showInTray(extra?.id ?? recipe.id);
    find("slot-1").focus({ preventScroll: true });
  });

  // ---------- Sharing: a tall picture ----------

  const loadPicture = (address) => new Promise((done, fail) => {
    const image = new Image();
    image.onload = () => done(image);
    image.onerror = fail;
    image.src = address;
  });

  const HEAD = 'SIZE "Londrina Solid", "Inter", sans-serif';
  const TEXT = '500 SIZE "Inter", system-ui, sans-serif';

  // Draws a picture of 1080 x 1350: who mixed what, what came out, and how to find the site.
  async function paintPicture({ recipe, mixed }, name) {
    const mix = mixed ?? mixFor(recipe);
    const need = [...new Set([recipe.id, ...mix])];
    const [bilao, ...pictures] = await Promise.all([loadPicture("assets/bilao.svg"), ...need.map((id) => loadPicture(iconOf(id))), Picture.fonts()]);
    const iconFor = (id) => pictures[need.indexOf(id)];

    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    const c = canvas.getContext("2d");
    const ink = "#4F2B1B", cream = "#FFF6E0", color = RARITIES[recipe.rarity];
    c.textBaseline = "middle";
    c.lineJoin = "round";

    // The biggest letters that fit
    const fit = (text, font, size, most, least = 20) => {
      do { c.font = font.replace("SIZE", `${size}px`); size -= 2; } while (c.measureText(text).width > most && size >= least);
      return c.measureText(text).width;
    };
    const words = (text, x, y, font, size, fill, most, edge = 0) => {
      fit(text, font, size, most);
      if (edge) { c.lineWidth = edge; c.strokeStyle = ink; c.strokeText(text, x, y); }
      c.fillStyle = fill;
      c.fillText(text, x, y);
    };
    // Long words go on two lines, split near the middle
    const split = (text, font, size, most) => {
      c.font = font.replace("SIZE", `${size}px`);
      const spaces = [...text.matchAll(/ /g)].map((space) => space.index);
      if (c.measureText(text).width <= most || !spaces.length) return [text];
      const cut = spaces.reduce((best, at) => (Math.abs(at - text.length / 2) < Math.abs(best - text.length / 2) ? at : best));
      return [text.slice(0, cut), text.slice(cut + 1)];
    };
    const thing = (id, x, y, dot) => c.drawImage(iconFor(id), x, y, 32 * dot, 32 * dot);

    // Paper with light rays, in a wooden frame
    c.fillStyle = "#8A4F31";
    c.fillRect(0, 0, 1080, 1350);
    c.fillStyle = "#5A3222";
    c.fillRect(24, 24, 1032, 1302);
    c.save();
    c.beginPath();
    c.rect(36, 36, 1008, 1278);
    c.clip();
    c.fillStyle = "#FFF3DC";
    c.fillRect(36, 36, 1008, 1278);
    c.fillStyle = color;
    c.globalAlpha = 0.32;
    for (let i = 0; i < 16; i++) {
      c.beginPath();
      c.moveTo(540, 540);
      c.arc(540, 540, 1100, (i * Math.PI) / 8, (i * Math.PI) / 8 + Math.PI / 16);
      c.fill();
    }
    c.globalAlpha = 1;

    // Who mixed what
    c.textAlign = "center";
    words(name ? t("cardMixed", { name }) : t("cardMixedNoName"), 540, 108, `700 ${HEAD}`, 76, ink, 920);
    const names = mix.map((id) => itemOf(id).name);
    const isLong = fit(names.join(""), `600 ${HEAD}`, 42, 600, 28) > 600;  // then the pictures say it alone
    const wides = names.map((one) => (isLong ? 0 : c.measureText(one).width + 14));
    const wide = wides.reduce((sum, one) => sum + one + 72, 0) + 60 * (mix.length - 1) + 64;
    const font = c.font;
    c.beginPath();
    c.roundRect(540 - wide / 2, 164, wide, 96, 48);
    c.fillStyle = cream;
    c.fill();
    c.lineWidth = 6;
    c.strokeStyle = ink;
    c.stroke();
    c.imageSmoothingEnabled = false;
    c.fillStyle = ink;
    c.textAlign = "left";
    let x = 540 - wide / 2 + 32;
    mix.forEach((id, i) => {
      if (i) { c.fillText("+", x + 30 - c.measureText("+").width / 2, 213); x += 60; }
      thing(id, x + 4, 180, 2);
      c.font = font;
      if (!isLong) c.fillText(names[i], x + 82, 213);
      x += 72 + wides[i];
    });

    // What came out
    c.textAlign = "center";
    c.imageSmoothingEnabled = true;
    c.drawImage(bilao, 296, 290, 488, 502);
    c.imageSmoothingEnabled = false;
    thing(recipe.id, 540 - 144, 530 - 144, 9);

    const rarity = rarityOf(recipe);
    const tag = fit(rarity, `600 ${HEAD}`, 42, 600) + 68;
    c.beginPath();
    c.roundRect(540 - tag / 2, 752, tag, 66, 33);
    c.fillStyle = color;
    c.fill();
    c.lineWidth = 6;
    c.strokeStyle = ink;
    c.stroke();
    words(rarity, 540, 787, `600 ${HEAD}`, 42, ink, 600);

    const title = split(recipe.name, `700 ${HEAD}`, 84, 930);
    const isTight = title.length > 1;
    const small = isTight ? 32 : 36, gap = isTight ? 40 : 46;
    const joke = split(recipe.line, TEXT, small, 900);
    const big = isTight ? 64 : 104, step = isTight ? 68 : 104;
    const tall = title.length * step + 14 + joke.length * gap;
    let y = 942 - tall / 2 + step / 2;  // in the middle of the space above the wood
    title.forEach((line) => { words(line, 540, y, `700 ${HEAD}`, big, cream, 930, 20); y += step; });
    y += 14 - step / 2 + gap / 2;
    joke.forEach((line) => { words(line, 540, y, TEXT, small, ink, 940); y += gap; });

    // The wood below: the name of the site, and the code to get there
    c.fillStyle = "#6E3D28";
    c.fillRect(36, 1070, 1008, 244);
    c.fillStyle = "#5A3222";
    c.fillRect(36, 1064, 1008, 12);
    c.fillStyle = "rgb(255 220 170 / 0.09)";
    [1171, 1216, 1262, 1302].forEach((line, i) => c.fillRect(36 + i * 90, line, 760 - i * 60, 5));
    const hasCode = Picture.drawCode(c, 800, 1084, 222);
    const room = hasCode ? 710 : 920;
    c.textAlign = "left";
    words("Oh, Tapos?", 78, 1128, '400 SIZE "Yeseva One", Georgia, serif', 78, cream, room, 14);
    const number = found().indexOf(recipe.id) + 1;
    words([number && t("cardNumber", { n: number }), showDate(new Date())].filter(Boolean).join("  \u00B7  "), 78, 1194, TEXT, 29, "#FFE3B8", room);
    if (hasCode) words(t("cardScan"), 78, 1240, `600 ${HEAD}`, 38, "#FFD04F", room);
    words(Picture.shortAddress(), 78, 1283, TEXT, 26, "#FFE3B8", room);
    c.restore();

    return new Promise((done) => canvas.toBlob((blob) =>
      done(blob && new File([blob], `oh-tapos-${recipe.id}.png`, { type: "image/png" })), "image/png"));
  }

  find("reveal-share").addEventListener("click", () => {
    if (!shown) return;
    const card = shown;
    Picture.open((name) => paintPicture(card, name), { hasName: true });
  });

  // ---------- The collection book ----------

  // One thing in the mix, as a hint. It is something you already have, if possible.
  function hintFor(recipe) {
    const have = [...unlocked().map((item) => item.id), ...found()];
    const pair = mixFor(recipe);
    return itemOf(pair.find((id) => have.includes(id)) ?? pair[0]);
  }

  function bookButton(item) {
    const button = makeButton("book-item", "", () => { showCard(item); GameSound.thing(item); });
    button.dataset.rarity = item.rarity;
    button.append(makeIcon(item.id), make("b", "", item.name), make("span", "", item.line));
    return button;
  }

  const CHAPTERS = ["family", "food", "home", "road", "money", "noise", "newyear"];
  const openChapters = new Set(["family"]);  // they stay open while you look around

  function drawChapter(name) {
    const all = recipes.filter(({ group }) => group === name);
    const mine = all.filter(({ id }) => isFound(id));
    const chapter = make("details", "book-chapter"), title = make("summary");
    title.append(make("h2", "", t(`book_${name}`)), make("span", "tag", t("handaanCount", { n: mine.length, all: all.length })));
    const list = make("ul", "book-list");
    // The list is made only when you open it, so the page stays quick.
    const fill = () => list.replaceChildren(...[...mine, ...all.filter(({ id }) => !isFound(id))].map((recipe) => {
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
    chapter.open = openChapters.has(name);
    if (chapter.open) fill();
    chapter.addEventListener("toggle", () => {
      if (chapter.open && !list.children.length) fill();
      openChapters[chapter.open ? "add" : "delete"](name);
    });
    chapter.append(title, list);
    return chapter;
  }

  // The topmost secret has its own place, above all the chapters.
  function topShelf() {
    const top = topmost(), shelf = make("section", "book-top");
    const card = isFound(top.id) ? bookButton(top) : makeButton("book-item is-hidden", "", openGoal);
    if (!isFound(top.id)) card.append(makeIcon(top.id), make("b", "", "???"), make("span", "", t("goalShelf")));
    shelf.append(make("h2", "", t("goalTitle")), card);
    return shelf;
  }

  function drawBook() {
    if (state === "waiting") load();
    find("book-count").hidden = find("book-reset").hidden = state !== "ready";
    if (state !== "ready") {
      find("book-levels").replaceChildren(make("p", "", t(state === "failed" ? "handaanFailed" : "handaanLoading")));
      return;
    }
    const count = found().length;
    find("book-count").textContent = t("handaanCount", { n: count, all: recipes.length });
    find("book-reset").hidden = found().length === 0;
    find("book-levels").replaceChildren(topShelf(), Guests.chapter(), ...CHAPTERS.map(drawChapter));
  }

  find("book-reset").addEventListener("click", () => askFirst({
    title: t("resetTitle"), text: t("resetWarning", { n: found().length }), no: t("keep"), yes: t("resetGame")
  }, () => {
    Object.assign(data.handaan, { found: [], guest: "", guests: {} });
    Guests.forget();
    fresh.clear();
    slots = [null, null];
    const saved = saveData();
    showScreen();
    window.scrollTo(0, 0);
    currentHeading().focus({ preventScroll: true });
    if (saved) showMessage(t("resetDone"));
  }));

  find("handaan-sound").addEventListener("click", () => {
    data.handaan.sounds = !data.handaan.sounds;
    saveData();
    drawSwitch();
    GameSound.hush();
    GameSound.moment("common");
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
  window.addEventListener("hashchange", () => { ["clue", "goal"].forEach((id) => { if (find(id).open) find(id).close(); }); });
  window.addEventListener("hashchange", refreshCard);

  return { openGame, drawBook, resultOf, get recipes() { return recipes; }, get elements() { return elements; } };
})();

Object.assign(drawScreen, { bilao: Handaan.openGame, book: Handaan.drawBook });
