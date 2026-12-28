// Bisita sa Pinto: guests knock while you play Handaang Any-any, and ask for something.
//
// The guests are in assets/data/guests.json, all written by hand:
//   "ask"     what they say when you open the door
//   "takes"   the results (ids from recipes.json) that make them happy
//   "yes"     what they say then, or "special" for one result
//   "no"      two things they say when you serve something else
//   "hint"    a nudge after the first wrong one. After the second the game names one
//             thing to use, and after the third both of them.
// Do not change an "id" after launch, because the saved guest book uses it.

const Guests = (() => {
  const EVERY = 2;          // how many mixes until the next one knocks
  let game = null;          // what js/handaan.js lends us, see setup() there
  let list = [];
  let stage = "away";       // then "knocking", "open", and "fed" once you served them
  let mixes = 0, tries = 0;
  let words = "", served = null;
  let answer = null;        // the two things that would work, for the hints
  let nudge = "";           // the hint under their words
  let skipped = "";         // the one you sent away last

  const guest = () => list.find(({ id }) => id === data.handaan.guest);
  const book = () => data.handaan.guests;
  const metAll = () => list.every(({ id }) => book()[id]);
  const isHere = () => stage === "open" && Boolean(guest());

  // Someone new, that you can serve with what you have. Mostly in the order of the file.
  function choose() {
    const ready = list.filter(({ id, takes }) => id !== skipped && takes.some((one) => game.pairFor(one)));
    const fresh = ready.filter(({ id }) => !book()[id]).slice(0, 4);
    const from = fresh.length ? fresh : ready;
    return from[Math.floor(Math.random() * from.length)];
  }

  function knock() {
    if (stage !== "away" || currentPlace().screen !== "bilao") return;
    const next = guest() ?? choose();
    if (!next) return;
    data.handaan.guest = next.id;
    saveData();
    stage = "knocking";
    draw();
    GameSound.moment("knock");
  }

  function open() {
    if (stage !== "knocking") return;
    stage = "open";
    tries = 0;
    served = answer = null;
    nudge = "";
    words = guest().ask;
    draw();
    GameSound.moment("door");
    GameSound.later(420, () => GameSound.thing({ id: guest()?.voice ?? guest()?.icon }));
    game.say();
  }

  function leave() {
    if (stage === "away") return;
    skipped = data.handaan.guest;
    data.handaan.guest = "";
    saveData();
    stage = "away";
    mixes = 0;
    draw();
    game.showHints();
    game.say();
  }

  // Every mix goes to the guest at the door. Returns true if they liked it.
  function serve(recipe) {
    if (!isHere()) {
      if (stage === "away" && ++mixes >= EVERY) setTimeout(knock, 900);
      return false;
    }
    const { id, takes, yes, special, no, hint } = guest();
    served = recipe;
    if (takes.includes(recipe.id)) {
      const wasAll = metAll();
      stage = "fed";
      words = special[recipe.id] ?? yes;
      nudge = "";
      game.showHints();
      book()[id] = recipe.id;
      saveData();
      draw("is-happy");
      GameSound.moment("fed");
      GameSound.later(550, () => GameSound.happy(guest()?.voice ?? guest()?.icon));
      if (!wasAll && metAll()) {
        words = t("guestsAll");
        draw("is-happy");
        game.celebrate();
      }
      game.say();
      return true;
    }
    tries++;
    answer ??= takes.map(game.pairFor).find(Boolean);
    words = no[(tries - 1) % 2];
    const [one, two] = answer ?? [];
    nudge = tries === 1 || !answer ? hint : t(tries === 2 ? "guestOne" : "guestPair", { one: one.name, two: two.name });
    draw("is-picky");
    game.showHints();
    GameSound.moment("picky");
    return false;
  }

  function draw(mood = "") {
    const box = find("guest"), who = guest();
    box.hidden = stage === "away" || !who;
    if (box.hidden) return;
    const isOpen = stage !== "knocking";
    box.className = `guest ${isOpen ? "is-open" : "is-knocking"}`;
    void box.offsetWidth;  // so the same little dance can start again
    if (mood) box.classList.add(mood);
    find("guest-door").disabled = isOpen;
    find("guest-door").setAttribute("aria-label", isOpen ? who.name : t("guestOpen"));
    find("guest-who").replaceChildren(...(isOpen ? [game.makeIcon(who.icon)] : []));
    find("guest-name").textContent = isOpen ? who.name : t("guestKnock");
    find("guest-words").textContent = isOpen ? words : t("guestTap");
    find("guest-hint").hidden = !isOpen || !nudge;
    find("guest-hint").textContent = nudge;
    find("guest-dish").replaceChildren(...(isOpen && served ? [game.makeIcon(served.id)] : []));
    find("guest-leave").textContent = t(stage === "fed" ? "guestBye" : "guestLater");
  }

  // The guest book, in the collection
  function chapter() {
    const met = list.filter(({ id }) => book()[id]);
    const box = make("details", "book-chapter"), title = make("summary");
    title.append(make("h2", "", t("guestBook")), make("span", "tag", t("handaanCount", { n: met.length, all: list.length })));
    const cards = make("ul", "book-list guest-list");
    cards.append(...list.map((one) => {
      const dish = game.itemOf(book()[one.id]), item = make("li");
      const card = make("div", `book-item${dish ? "" : " is-hidden"}`);
      card.append(game.makeIcon(one.icon), make("b", "", dish ? one.name : "???"),
        make("span", "", dish ? one.special[dish.id] ?? one.yes : t("guestNotYet")));
      if (dish) card.append(make("small", "", t("guestServed", { name: dish.name })));
      item.append(card);
      return item;
    }));
    box.append(title, cards);
    return box;
  }

  find("guest-door").addEventListener("click", open);
  find("guest").addEventListener("click", (event) => { if (!event.target.closest("button")) open(); });
  find("guest-leave").addEventListener("click", () => {
    if (stage !== "fed") GameSound.moment("off");
    leave();
  });

  return {
    setup(guests, lent) { list = guests; game = lent; },
    // The page of the game opens. Whoever was at the door is still there.
    arrive() {
      if (!guest()) stage = "away";  // after "Restore a copy", they are not there anymore
      draw();
      if (stage === "away" && (guest() || game.count() >= 2)) setTimeout(knock, 1600);
    },
    // You start another mix: a happy guest goes home by themselves.
    moveOn() { if (stage === "fed") leave(); },
    serve, chapter,
    forget() { stage = "away"; mixes = 0; skipped = ""; draw(); },
    // The things that shine in the tray: one after two wrong tries, then both
    get hints() { return isHere() && answer && tries > 1 ? answer.slice(0, tries - 1).map(({ id }) => id) : []; },
    get name() { return isHere() ? guest().name : ""; },
    wants: (id) => isHere() && guest().takes.includes(id)
  };
})();
