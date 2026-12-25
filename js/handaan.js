// Handaan Alchemy: mix two things on the bilao and see what comes out.
//
// The things and the combos are in assets/data/elements.json and recipes.json.
// The pictures are in assets/icons/, with the same names as the "id" there.
// To change a name or a joke, edit those files. Do not change an "id" after
// launch, because people's saved discoveries use it.

const Handaan = (() => {
  const RARITIES = { common: "#86C450", rare: "#8FD8E8", chaotic: "#F5836C", legendary: "#FFD04F" };
  const MIX_TIME = 650;  // how long the bilao shakes, in milliseconds

  let elements = [], recipes = [];
  let state = "waiting";       // then "loading", then "ready" or "failed"
  let slots = [null, null];    // the ids on the bilao
  let isMixing = false;
  let filter = "all";
  let shown = null;            // the combo on the card
  let picture = null;          // its picture for sharing
  const fresh = new Set();     // things you have not tried yet

  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const isCalm = () => data.still || calm.matches;
  const iconOf = (id) => `assets/icons/${id}.png`;
  const itemOf = (id) => elements.find((item) => item.id === id) ?? recipes.find((item) => item.id === id);

  // Only what is really in the list, in the order it was found
  const found = () => data.handaan.found.filter((id) => recipes.some((recipe) => recipe.id === id));
  const isFound = (id) => data.handaan.found.includes(id);

  // Each discovery unlocks one more thing, in the order of elements.json.
  function unlocked() {
    const later = elements.filter((item) => !item.start);
    return [...elements.filter((item) => item.start), ...later.slice(0, found().length)];
  }

  const recipeOf = (a, b) => recipes.find(({ mix }) =>
    (mix[0] === a && mix[1] === b) || (mix[0] === b && mix[1] === a));

  function makeIcon(id, className = "icon") {
    const icon = make("img", className);
    icon.src = iconOf(id);
    icon.alt = "";
    icon.draggable = false;
    return icon;
  }

  // ---------- Getting the lists ----------

  async function load() {
    if (state === "loading" || state === "ready") return;
    state = "loading";
    showState();
    try {
      [elements, recipes] = await Promise.all(["elements", "recipes"].map(async (name) => {
        const answer = await fetch(`assets/data/${name}.json`);
        if (!answer.ok) throw new Error(`${name}.json: ${answer.status}`);
        return answer.json();
      }));
      state = "ready";
    } catch (error) {
      state = "failed";
    }
    if (["bilao", "book"].includes(currentPlace().screen)) showScreen();
    // Get the other pictures ready, so a discovery never pops out empty.
    if (state === "ready") [...elements, ...recipes].forEach(({ id }) => { new Image().src = iconOf(id); });
  }

  function showState() {
    const isReady = state === "ready";
    find("handaan-game").hidden = !isReady;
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
    find("handaan-count").textContent = t("handaanCount", { n: count, all: recipes.length });
    find("handaan-progress").style.transform = `scaleX(${count / recipes.length})`;
    find("handaan-sound").setAttribute("aria-pressed", String(data.handaan.sound));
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
      t(found().length === recipes.length ? "handaanAll" : count ? "handaanOneMore" : "handaanHow");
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
    const recipe = recipeOf(...slots);
    const isNew = recipe && !isFound(recipe.id);

    if (!recipe) {
      say(t("walaPa"));
      bilao.classList.add("is-wrong");
      await wait(500);
      bilao.classList.remove("is-wrong");
    } else if (!isNew) {
      say(t("alreadyFound", { name: recipe.name }));
    }
    slots = [null, null];
    isMixing = false;
    if (isNew) discover(recipe);
    else drawSlots();
  }

  function discover(recipe) {
    const before = unlocked();
    data.handaan.found.push(recipe.id);
    saveData();
    const extra = unlocked().find((item) => !before.includes(item));
    fresh.add(recipe.id);
    if (extra) fresh.add(extra.id);
    if (data.handaan.sound) Sound.once(recipe.rarity === "legendary" ? "kwitis" : "pop");
    drawGame();
    // Leaving the page in the middle of a mix still keeps the discovery.
    if (currentPlace().screen === "bilao") showCard(recipe, { isNew: true, extra });
  }

  // ---------- The tray ----------

  function drawTray() {
    const hadFocus = document.activeElement?.closest?.("#tray") && document.activeElement.dataset.id;
    const things = { all: [...unlocked(), ...found().map(itemOf)], base: unlocked(), found: found().map(itemOf) }[filter];
    find("tray").replaceChildren(...things.map(({ id, name }) => {
      const button = make("button", "tray-item");
      button.type = "button";
      button.dataset.id = id;
      button.classList.toggle("is-fresh", fresh.has(id));
      button.append(makeIcon(id), make("span", "", name));
      const item = make("li");
      item.append(button);
      return item;
    }));
    find("tray-empty").hidden = things.length > 0;
    find("tray-filters").replaceChildren(...["all", "base", "found"].map((name) => {
      const chip = makeButton("chip", t(`tray_${name}`), () => {
        filter = name;
        drawTray();
        find("tray").scrollTo(0, 0);
        find("tray-filters").querySelector('[aria-pressed="true"]').focus();
      });
      chip.setAttribute("aria-pressed", String(name === filter));
      return chip;
    }));
    if (hadFocus) find("tray").querySelector(`[data-id="${hadFocus}"]`)?.focus({ preventScroll: true });
  }

  // Brings something into view in the tray.
  function showInTray(id) {
    const item = find("tray").querySelector(`[data-id="${id}"]`);
    if (!item) return;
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

  // ---------- The card ----------

  function showCard(recipe, { isNew = false, extra = null } = {}) {
    shown = { recipe, isNew, extra };
    drawCard();
    picture = paintPicture(recipe).catch(() => null);  // ready before "Share" is tapped
    find("reveal").showModal();
    find("reveal").scrollTop = 0;
    if (isNew && recipe.rarity === "legendary") Party.start();
  }

  function drawCard() {
    const { recipe, isNew, extra } = shown;
    const card = find("reveal");
    card.dataset.rarity = recipe.rarity;
    card.classList.toggle("is-new", isNew);
    find("reveal-rarity").textContent = t(`rarity_${recipe.rarity}`);
    find("reveal-icon").src = iconOf(recipe.id);
    find("reveal-name").textContent = recipe.name;
    find("reveal-line").textContent = recipe.line;
    find("reveal-mix").textContent = recipe.mix.map((id) => itemOf(id).name).join(" + ");
    find("reveal-note").textContent = "";

    find("reveal-extra").hidden = !extra;
    find("reveal-extra").replaceChildren(...(extra ? [makeIcon(extra.id), make("span", "", t("unlockedNow", { name: extra.name }))] : []));

    // Some discoveries suggest a resolution.
    const goal = recipe.resolution;
    const hasIt = goal && data.resolutions.some((item) => Object.values(goal).includes(item.goal));
    const isFull = data.resolutions.length >= MAX_RESOLUTIONS;
    find("reveal-goal").hidden = !goal;
    if (!goal) return;
    find("reveal-goal-text").textContent = goal[language];
    find("reveal-add").hidden = hasIt || isFull;
    find("reveal-goal-note").hidden = !hasIt && !isFull;
    find("reveal-goal-note").textContent = t(hasIt ? "goalAlready" : "fullYard");
  }

  find("reveal-add").addEventListener("click", () => {
    goalToPlant = shown.recipe.resolution[language];
    find("reveal").close();
    location.hash = "#add";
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
    const [icon, bilao] = await Promise.all([loadPicture(iconOf(recipe.id)), loadPicture("assets/bilao.svg"),
      ...['400 90px "Transcity"', '700 90px "Burbank"', '600 40px "Burbank"', '500 40px "SF Pro Display"'].map((font) => document.fonts?.load(font).catch(() => null))]);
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
    c.drawImage(icon, 380, 226, 320, 320);  // ten times bigger, so the dots stay sharp

    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineJoin = "round";
    const words = (text, y, size, font, color, most, edge = 0) => {
      do { c.font = font.replace("SIZE", `${size}px`); size -= 2; } while (c.measureText(text).width > most && size > 26);
      if (edge) { c.lineWidth = edge; c.strokeStyle = ink; c.strokeText(text, 540, y); }
      c.fillStyle = color;
      c.fillText(text, 540, y);
    };
    const HEAD = 'SIZE "Burbank", "SF Pro Display", sans-serif';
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
    words(recipe.line, 872, 42, '500 SIZE "SF Pro Display", system-ui, sans-serif', ink, 900);
    words("Tiny Year", 968, 74, '400 SIZE "Transcity", Georgia, serif', "#FFF6E0", 700, 20);

    return new Promise((done) => canvas.toBlob((blob) =>
      done(blob && new File([blob], `handaan-${recipe.id}.png`, { type: "image/png" })), "image/png"));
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

  function drawBook() {
    if (state === "waiting") load();
    find("book-count").hidden = find("book-reset").hidden = state !== "ready";
    if (state !== "ready") {
      find("book-levels").replaceChildren(make("p", "", t(state === "failed" ? "handaanFailed" : "handaanLoading")));
      return;
    }
    const count = found().length;
    find("book-count").textContent = t("handaanCount", { n: count, all: recipes.length });
    find("book-reset").hidden = count === 0;
    find("book-levels").replaceChildren(...[1, 2, 3].flatMap((level) => {
      const list = make("ul", "book-list");
      list.append(...recipes.filter((recipe) => recipe.level === level).map((recipe) => {
        const item = make("li");
        if (isFound(recipe.id)) {
          const button = makeButton("book-item", "", () => showCard(recipe));
          button.dataset.rarity = recipe.rarity;
          button.append(makeIcon(recipe.id), make("b", "", recipe.name), make("span", "", recipe.line));
          item.append(button);
        } else {
          const box = make("div", "book-item is-hidden");
          box.append(makeIcon(recipe.id), make("b", "", "???"), make("span", "", t("bookHint", { name: hintFor(recipe).name })));
          item.append(box);
        }
        return item;
      }));
      return [make("h2", "", t(`bookLevel${level}`)), list];
    }));
  }

  find("book-reset").addEventListener("click", () => askFirst({
    title: t("resetTitle"), text: t("resetWarning", { n: found().length }), no: t("keep"), yes: t("resetGame")
  }, () => {
    data.handaan.found = [];
    fresh.clear();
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
    drawGame();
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

  // A change of language or of screen, while the card is open
  function refreshCard() {
    if (!find("reveal").open || !shown) return;
    if (["bilao", "book"].includes(currentPlace().screen)) drawCard();
    else find("reveal").close();
  }
  window.addEventListener("hashchange", refreshCard);

  return { drawGame, drawBook, recipeOf, get recipes() { return recipes; }, get elements() { return elements; } };
})();

Object.assign(drawScreen, { bilao: Handaan.drawGame, book: Handaan.drawBook });
