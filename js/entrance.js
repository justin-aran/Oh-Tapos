// The landing page: scrolling walks you up to the house, through the curtains
// and into the sala, which then becomes the real one with things to tap.
//
// "p" is how far the visitor has scrolled: 0 at the start, 1 inside the sala.
// To make the walk longer or shorter, change .walk in css/style.css.

const Entrance = (() => {
  // Where things are in the 504 x 430 drawing of the house (assets/house.svg)
  const HOUSE = { width: 504, height: 430 };
  const DOOR = { left: 216, top: 226, width: 76, height: 102 };

  const get = (id) => document.getElementById(id);
  const calmSetting = window.matchMedia("(prefers-reduced-motion: reduce)");

  let sizes = null;      // measured positions, or null when there is no walk
  let place = 0;         // the p being shown, which glides after the scrollbar
  let frame = 0;         // the waiting animation frame, if any
  let autoWalk = false;  // true while the page scrolls by itself
  let lastTime = 0;

  // 0 before "from", 1 after "to", and a soft curve in between
  function part(p, from, to) {
    const x = Math.min(1, Math.max(0, (p - from) / (to - from)));
    return x * x * (3 - 2 * x);
  }

  const mix = (a, b, x) => a + (b - a) * x;

  // Called whenever a screen is shown. isWelcome is true for the landing page.
  function refresh(isWelcome) {
    stop();
    const isCalm = data.still || calmSetting.matches;
    const hasWalk = isWelcome && !isCalm;
    get("landing").classList.toggle("has-walk", hasWalk);
    get("come-in").textContent = t(isCalm ? "comeIn" : "scrollIn");
    sizes = null;
    if (!hasWalk) {
      tidyUp();
      return;
    }
    measure();
    place = scrolled();
    draw(place);
  }

  // Puts everything back as it was before the walk.
  function tidyUp() {
    get("stage").removeAttribute("style");
    get("stage").classList.remove("is-cleared");
    get("yard").removeAttribute("style");
  }

  function measure() {
    const stage = get("stage");
    const room = get("room");
    const yard = get("yard");
    yard.style.transform = "none";
    stage.style.top = "0px";

    // On very small screens or with large text, the page scrolls a little first.
    const extra = Math.max(0, stage.offsetHeight - room.offsetHeight);
    stage.style.top = `${-extra}px`;

    const roomBox = room.getBoundingClientRect();
    const yardBox = yard.getBoundingClientRect();
    const house = get("house").getBoundingClientRect();
    const scale = Math.min(house.width / HOUSE.width, house.height / HOUSE.height);
    const houseLeft = house.left + (house.width - HOUSE.width * scale) / 2 - roomBox.left;
    const houseTop = house.bottom - HOUSE.height * scale - roomBox.top;
    const door = {
      x: houseLeft + (DOOR.left + DOOR.width / 2) * scale,
      y: houseTop + (DOOR.top + DOOR.height / 2) * scale,
      width: DOOR.width * scale,
      height: DOOR.height * scale
    };

    sizes = {
      extra,
      door,
      width: roomBox.width,
      height: roomBox.height,
      walk: get("walk").offsetHeight,
      zoom: 1.15 * Math.max(roomBox.width / door.width, roomBox.height / door.height)
    };

    yard.style.transformOrigin =
      `${door.x - (yardBox.left - roomBox.left)}px ${door.y - (yardBox.top - roomBox.top)}px`;
    document.querySelectorAll(".curtain").forEach((curtain) => {
      curtain.style.width = `${door.width * sizes.zoom / 2}px`;
      curtain.style.height = `${door.height * sizes.zoom}px`;
    });
  }

  function scrolled() {
    const top = get("landing").getBoundingClientRect().top;
    return Math.min(1, Math.max(0, (-top - sizes.extra) / sizes.walk));
  }

  function draw(p) {
    const { door, width, height, zoom } = sizes;

    // 1. The words and decorations move aside
    const aside = part(p, 0, 0.26);
    const stage = get("stage");
    stage.style.setProperty("--aside", aside);
    stage.classList.toggle("is-cleared", aside === 1);

    // 2. The house comes closer, until its door fills the screen
    const near = part(p, 0, 0.58);
    const size = Math.exp(Math.log(zoom) * near);
    const x = mix(door.x, width / 2, part(p, 0, 0.4));
    const y = mix(door.y, height / 2, part(p, 0, 0.4));
    const yard = get("yard");
    yard.style.transform = `translate(${x - door.x}px, ${y - door.y}px) scale(${size})`;
    yard.style.visibility = near === 1 ? "hidden" : "";
    yard.style.setProperty("--near", near);

    // 3. The room shows through the doorway
    const doorWidth = door.width * size;
    const doorHeight = door.height * size;
    const left = x - doorWidth / 2;
    const top = y - doorHeight / 2;
    get("room").style.clipPath = near === 1 ? "none" :
      `inset(${Math.max(0, top)}px ${Math.max(0, width - left - doorWidth)}px ` +
      `${Math.max(0, height - top - doorHeight)}px ${Math.max(0, left)}px)`;
    const roomSize = Math.min(1, Math.max(0.55 + 0.45 * near, doorWidth / width, doorHeight / height));
    get("room-inside").style.transform =
      `translate(${x - width / 2}px, ${y - height / 2}px) scale(${roomSize})`;
    get("room-shade").style.opacity = 0.6 * (1 - part(p, 0.25, 0.55));

    // 4. The curtains part
    const open = part(p, 0.24, 0.56);
    const curtainSize = size / zoom;
    const away = part(p, 0.5, 0.72) * doorWidth * 0.2;  // then out of sight
    const [leftCurtain, rightCurtain] = document.querySelectorAll(".curtain");
    leftCurtain.style.transform =
      `translate(${left - away}px, ${top}px) scale(${curtainSize * mix(1, 0.16, open)}, ${curtainSize})`;
    rightCurtain.style.transform =
      `translate(${left + doorWidth + away}px, ${top}px) scale(${-curtainSize * mix(1, 0.16, open)}, ${curtainSize})`;

    // 5. Into the sala. Near things grow faster than the walls behind them,
    // and the plants by the door slide in from the sides.
    const inside = part(p, 0.4, 0.95);
    Sala3D.walkIn(part(p, 0.2, 0.97), p > 0.12);  // the 3D room, if this device shows it
    const scene = get("walk-scene");
    scene.querySelector(".near").style.transform = `scale(${mix(0.78, 1, inside)})`;
    scene.querySelector(".plant-left").style.transform = `translateX(${mix(-14, 0, inside)}%)`;
    scene.querySelector(".plant-right").style.transform = `translateX(${mix(14, 0, inside)}%)`;
  }

  // Runs before each screen refresh while there is something to move
  function step(time) {
    frame = 0;
    if (!sizes) return;
    const passed = Math.min(50, time - lastTime);
    lastTime = time;

    if (autoWalk) window.scrollBy(0, sizes.walk * passed / 3800);

    const goal = scrolled();
    place += (goal - place) * (1 - Math.exp(-passed / 90));
    if (Math.abs(goal - place) < 0.0005) place = goal;
    draw(place);

    if (place > 0.99) enter();
    else if (autoWalk || place !== goal) wake();
  }

  function wake() {
    if (frame || !sizes) return;
    if (performance.now() - lastTime > 100) lastTime = performance.now() - 16;
    frame = requestAnimationFrame(step);
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    autoWalk = false;
  }

  function enter() {
    stop();
    sizes = null;
    // Leftover scrolling should not carry on down the next page.
    const block = (event) => event.cancelable && event.preventDefault();
    const kinds = ["wheel", "touchmove"];
    kinds.forEach((kind) => window.addEventListener(kind, block, { passive: false }));
    setTimeout(() => kinds.forEach((kind) => window.removeEventListener(kind, block)), 700);
    location.hash = "#sala";
  }

  // Tapping the hint does the scrolling for you.
  get("come-in").addEventListener("click", (event) => {
    if (!sizes) return;  // no animations: just follow the link
    event.preventDefault();
    autoWalk = true;
    wake();
  });
  ["wheel", "touchstart", "keydown"].forEach((kind) =>
    window.addEventListener(kind, () => { autoWalk = false; }, { passive: true }));

  function again() {
    if (sizes) {
      measure();
      place = scrolled();
      draw(place);
    }
  }

  // Phones change the window height while scrolling, as their address bar hides.
  // Only a new width or a big change in height needs measuring again.
  let known = [window.innerWidth, window.innerHeight];
  window.addEventListener("resize", () => {
    const [width, height] = known;
    if (width === window.innerWidth && Math.abs(height - window.innerHeight) < 130) return;
    known = [window.innerWidth, window.innerHeight];
    again();
  });
  window.addEventListener("scroll", wake, { passive: true });
  document.fonts?.ready.then(again);
  calmSetting.addEventListener?.("change", () => refresh(!get("landing").hidden));

  return { refresh, redraw: again };
})();
