// The landing page: scrolling walks you up to the house, through the curtains
// and into the sala, which then becomes the real one with things to tap.
//
// "p" is how far the visitor has scrolled: 0 at the start, 1 inside the sala.
// To make the walk longer or shorter, change .walk in css/style.css.

const Entrance = (() => {
  // assets/house-3d.webp is a picture of the 3D house. It is shown until the real
  // 3D is ready, and when a visitor does not use 3D. This is where the door is in it.
  const HOUSE = { width: 1500, height: 1178 };
  const DOOR = { left: 643, top: 621, width: 214, height: 326 };

  // The 3D camera outside: how wide it sees (in degrees), how high it is, and
  // which part of the yard the picture above shows, in meters.
  const VIEW = 50, EYES = 1.6;
  const FRAME = { width: 10, middle: 2.475, z: 5 };
  const ARRIVE = 2.5, DOOR_Z = 3.72, DOOR_MIDDLE = 1.15;
  const WAIT_Z = 8.7;    // you wait here if the sala is not ready yet

  const get = (id) => document.getElementById(id);
  const calmSetting = window.matchMedia("(prefers-reduced-motion: reduce)");

  let sizes = null;      // measured positions, or null when there is no walk
  let place = 0;         // the p being shown, which glides after the scrollbar
  let frame = 0;         // the waiting animation frame, if any
  let autoWalk = false;  // true while the page scrolls by itself
  let lastTime = 0;
  let is3d = false;      // the 3D walk, or the drawn one

  // The flight to the house when the site opens: 1 is far away, 0 is done.
  // It happens once, and only on the first page.
  const FLIGHT = 2600;   // how long it takes, in milliseconds
  const FAR = 125;       // how far away it starts, in meters
  let flight = 1;
  let hurry = 1;         // it goes faster when someone already scrolls or taps
  let tellArrived;
  const arrival = new Promise((done) => { tellArrived = done; });

  // For the drawn walk: the picture of the house, and a copy on a canvas.
  // Making a picture bigger on every frame is slow in some browsers. A canvas is not.
  let copy = null;
  function showPicture() {
    if (copy) return;
    copy = document.createElement("canvas");
    copy.className = "house-copy";
    copy.setAttribute("aria-hidden", "true");
    const house = get("house");
    house.src = house.dataset.src;
    house.decode().then(() => {
      copy.width = house.naturalWidth;
      copy.height = house.naturalHeight;
      copy.getContext("2d").drawImage(house, 0, 0);
      get("yard").classList.add("has-copy");
      house.after(copy);
    }).catch(() => {});  // without it, the picture itself comes closer
  }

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
    is3d = hasWalk && Sala3D.isWanted();
    get("landing").classList.toggle("has-walk", hasWalk);
    get("stage").classList.toggle("wants-3d", is3d);
    if (!is3d) {
      get("stage").classList.remove("is-3d");
      if (isWelcome) showPicture();
    }
    if (!is3d) land();  // no flight
    get("stage").classList.toggle("is-loading", is3d && !Sala3D.yard);
    get("come-in").textContent = t(isCalm ? "comeIn" : "scrollIn");
    sizes = null;
    if (!hasWalk) {
      tidyUp();
      return;
    }
    measure();
    place = goal();
    draw(place);
  }

  // Puts everything back as it was before the walk.
  function tidyUp() {
    get("stage").removeAttribute("style");
    get("stage").classList.remove("is-cleared", "is-walking");
    get("yard").removeAttribute("style");
    get("door-wait").hidden = true;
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

    if (copy) Object.assign(copy.style, {
      left: `${houseLeft - (yardBox.left - roomBox.left)}px`,
      top: `${houseTop - (yardBox.top - roomBox.top)}px`,
      width: `${HOUSE.width * scale}px`,
      height: `${HOUSE.height * scale}px`
    });
    // How far away the 3D house must stand to look as big as its picture
    if (is3d) {
      const dots = HOUSE.width * scale / FRAME.width;  // for each meter
      const toDots = roomBox.height / 2 / Math.tan(VIEW / 2 * Math.PI / 180);
      sizes.toDots = toDots;
      sizes.away = FRAME.z + toDots / dots;
      sizes.shiftX = roomBox.width / 2 - (houseLeft + HOUSE.width * scale / 2);
      sizes.shiftY = roomBox.height / 2 - (FRAME.middle - EYES) * dots - (houseTop + HOUSE.height * scale / 2);
      sizes.wait = 0;
      while (sizes.wait < 1 && distance(sizes.wait) > WAIT_Z) sizes.wait += 0.005;
    }
    yard.style.transformOrigin =
      `${door.x - (yardBox.left - roomBox.left)}px ${door.y - (yardBox.top - roomBox.top)}px`;
    document.querySelectorAll(".curtain").forEach((curtain) => {
      curtain.style.width = `${door.width * sizes.zoom / 2}px`;
      curtain.style.height = `${door.height * sizes.zoom}px`;
    });
  }

  // How far the page is scrolled, from 0 to 1
  function scrolled() {
    const top = get("landing").getBoundingClientRect().top;
    return Math.min(1, Math.max(0, (-top - sizes.extra) / sizes.walk));
  }

  // Where the visitor should be now
  function goal() {
    const p = scrolled();
    if (is3d && (flight || !Sala3D.yard)) return 0;
    return is3d && Sala3D.state !== "ready" ? Math.min(p, sizes.wait) : p;
  }

  // How far away you stand in the 3D yard. Each bit of scrolling takes away
  // the same share of the distance, so the walk feels even all the way.
  function distance(p) {
    const q = mix(p, part(p, 0, 1), 0.5), end = 2;
    const all = sizes.away - ARRIVE + end;
    return ARRIVE - end + all * (end / all) ** q;
  }

  function draw(p) {
    const stage = get("stage");
    const aside = part(p, 0, 0.3);
    stage.style.setProperty("--aside", aside);
    stage.classList.toggle("is-cleared", aside === 1);
    stage.classList.toggle("is-walking", p > 0.004);
    if (is3d) draw3d(p);
    else drawFlat(p);
  }

  // One camera goes from the yard, through the curtains, into the 3D sala.
  function draw3d(p) {
    const { width, height, extra, shiftX, shiftY } = sizes;
    // In the air, each moment takes away the same share of the distance too.
    const z = distance(p) * (FAR / sizes.away) ** flight;
    const left = 1 - part(p, 0, 0.5);
    const x = shiftX * left, y = shiftY * left;
    get("door-wait").hidden = Sala3D.state === "ready" || p < sizes.wait - 0.01;
    if (!Sala3D.approach({ z, width, height, full: height + extra, x, y: y - extra, fly: flight })) return;
    get("stage").classList.remove("is-loading");
    if (!flight) return;
    // Whatever happens, nobody stays up in the air.
    if (!landing) landing = setTimeout(() => { if (flight) { land(); again(); } }, FLIGHT + 1500);
    wake();
  }

  // Flies a little closer. It starts fast and lands softly.
  let flown = 0;
  let landing = 0;
  function fly(passed) {
    flown = Math.min(1, flown + passed * hurry / FLIGHT);
    flight = (1 - flown ** 1.2) ** 3;
    if (flown > 0.84) get("stage").classList.remove("is-arriving");  // the title drops in
    if (flown === 1) land();
  }

  function land() {
    flight = 0;
    flown = 1;
    clearTimeout(landing);
    get("stage").classList.remove("is-arriving");
    tellArrived();
  }

  // The drawn walk, for devices without 3D and for the simple version
  function drawFlat(p) {
    const { door, width, height, zoom } = sizes;

    // 1. The house comes closer, until its door fills the screen
    const near = part(p, 0, 0.66);
    const size = Math.exp(Math.log(zoom) * near);
    const x = mix(door.x, width / 2, part(p, 0, 0.45));
    const y = mix(door.y, height / 2, part(p, 0, 0.45));
    const yard = get("yard");
    yard.style.transform = `translate(${x - door.x}px, ${y - door.y}px) scale(${size})`;
    yard.style.visibility = near === 1 ? "hidden" : "";

    // 2. The room shows through the doorway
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
    get("room-shade").style.opacity = 0.6 * (1 - part(p, 0.28, 0.6));

    // 3. The curtains part
    const open = part(p, 0.28, 0.64);
    const curtainSize = size / zoom;
    const away = part(p, 0.56, 0.78) * doorWidth * 0.2;  // then out of sight
    const [leftCurtain, rightCurtain] = document.querySelectorAll(".curtain");
    leftCurtain.style.transform =
      `translate(${left - away}px, ${top}px) scale(${curtainSize * mix(1, 0.16, open)}, ${curtainSize})`;
    rightCurtain.style.transform =
      `translate(${left + doorWidth + away}px, ${top}px) scale(${-curtainSize * mix(1, 0.16, open)}, ${curtainSize})`;

    // 4. Into the sala. Near things grow faster than the walls behind them,
    // and the plants by the door slide in from the sides.
    const inside = part(p, 0.4, 0.95);
    const scene = get("walk-scene");
    scene.querySelector(".near").style.transform = `scale(${mix(0.78, 1, inside)})`;
    scene.querySelector(".plant-left").style.transform = `translateX(${mix(-14, 0, inside)}%)`;
    scene.querySelector(".plant-right").style.transform = `translateX(${mix(14, 0, inside)}%)`;
  }

  // Runs before each screen refresh while there is something to move
  function step(time) {
    frame = 0;
    if (!sizes) return;
    // On a busy device a frame can carry a time from before the last one.
    const passed = Math.max(0, Math.min(100, time - lastTime)) || 0;
    lastTime = time;

    if (is3d && flight !== 0 && Sala3D.yard) fly(passed);
    if (autoWalk && scrolled() < 1) window.scrollBy(0, sizes.walk * passed / 2600);

    const next = goal();
    // It follows softly. Even after a fast flick, the whole walk takes over a second.
    const most = is3d ? passed / 1300 : 1;
    place += Math.max(-most, Math.min(most, (next - place) * (1 - Math.exp(-passed / 70))));
    if (Math.abs(next - place) < 0.0005) place = next;
    draw(place);

    if (place > 0.99) enter();
    else if (autoWalk || flight || place !== goal()) wake();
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
    window.addEventListener(kind, () => { autoWalk = false; if (Sala3D.yard) hurry = 3; }, { passive: true }));

  function again() {
    if (sizes) {
      if (is3d && !Sala3D.isWanted()) return refresh(true);  // the 3D stopped working
      measure();
      draw(place);
      wake();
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

  return { refresh, redraw: again, VIEW, EYES, arrived: () => arrival };
})();
