// The landing page: scrolling walks you up to the house, through the curtains
// and into the 3D sala.
//
// "p" is how far the visitor has scrolled: 0 at the start, 1 inside the sala.
// To make the walk longer or shorter, change .walk in css/style.css.

const Entrance = (() => {
  // assets/house-3d.webp is a picture of the 3D house. It is shown when there is no
  // walk: with animations off, or on a device without 3D.
  const HOUSE = { width: 1500, height: 1178 };

  // The 3D camera outside: how wide it sees (in degrees), how high it is, and
  // which part of the yard the picture above shows, in meters.
  const VIEW = 50, EYES = 1.6;
  const FRAME = { width: 10, middle: 2.475, z: 5 };
  const ARRIVE = 2.5;
  const WAIT_Z = 8.7;    // you wait here if the sala is not ready yet

  const get = (id) => document.getElementById(id);
  const calmSetting = window.matchMedia("(prefers-reduced-motion: reduce)");

  let sizes = null;      // measured positions, or null when there is no walk
  let place = 0;         // the p being shown, which glides after the scrollbar
  let frame = 0;         // the waiting animation frame, if any
  let autoWalk = false;  // true while the page scrolls by itself
  let lastTime = 0;

  // The flight to the house when the site opens: 1 is far away, 0 is done.
  // It happens once, and only on the first page.
  const FLIGHT = 2600;   // how long it takes, in milliseconds
  const FAR = 125;       // how far away it starts, in meters
  let flight = 1;
  let isFlying = false;
  let hurry = 1;         // it goes faster when someone already scrolls or taps
  let tellArrived;
  const arrival = new Promise((done) => { tellArrived = done; });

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
    const hasWalk = isWelcome && !isCalm && Sala3D.isWanted();
    get("landing").classList.toggle("has-walk", hasWalk);
    if (!hasWalk) {
      get("stage").classList.remove("is-3d");
      if (isWelcome) get("house").src = get("house").dataset.src;
      land();  // no flight
    }
    get("stage").classList.toggle("is-loading", hasWalk && !Sala3D.yard);
    get("come-in").textContent = t(hasWalk ? "scrollIn" : "comeIn");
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
    get("door-wait").hidden = true;
  }

  function measure() {
    const stage = get("stage");
    const room = get("room");
    stage.style.top = "0px";

    // On very small screens or with large text, the page scrolls a little first.
    const extra = Math.max(0, stage.offsetHeight - room.offsetHeight);
    stage.style.top = `${-extra}px`;

    const roomBox = room.getBoundingClientRect();
    const house = get("house").getBoundingClientRect();
    const scale = Math.min(house.width / HOUSE.width, house.height / HOUSE.height);
    const houseLeft = house.left + (house.width - HOUSE.width * scale) / 2 - roomBox.left;
    const houseTop = house.bottom - HOUSE.height * scale - roomBox.top;

    // How far away the 3D house must stand to look as big as its picture
    const dots = HOUSE.width * scale / FRAME.width;  // for each meter
    const toDots = roomBox.height / 2 / Math.tan(VIEW / 2 * Math.PI / 180);
    sizes = {
      extra,
      width: roomBox.width,
      height: roomBox.height,
      walk: get("walk").offsetHeight,
      away: FRAME.z + toDots / dots,
      shiftX: roomBox.width / 2 - (houseLeft + HOUSE.width * scale / 2),
      shiftY: roomBox.height / 2 - (FRAME.middle - EYES) * dots - (houseTop + HOUSE.height * scale / 2),
      wait: 0
    };
    while (sizes.wait < 1 && distance(sizes.wait) > WAIT_Z) sizes.wait += 0.005;
  }

  // How far the page is scrolled, from 0 to 1
  function scrolled() {
    const top = get("landing").getBoundingClientRect().top;
    return Math.min(1, Math.max(0, (-top - sizes.extra) / sizes.walk));
  }

  // Where the visitor should be now
  function goal() {
    const p = scrolled();
    if (flight || !Sala3D.yard) return 0;
    return Sala3D.state !== "ready" ? Math.min(p, sizes.wait) : p;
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
    if (p > 0.3) wasClose = true;
    if (p < 0.005 && wasClose) heard.walk = wasClose = false;  // back at the start
    if (p > 0.02 && !flight && Sound.isAwake()) swoosh();
    draw3d(p);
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
    if (!isFlying) return void getReady();
    // Whatever happens, nobody stays up in the air.
    if (!landing) landing = setTimeout(() => { if (flight) { land(); again(); } }, FLIGHT + 1500);
    wake();
  }

  // Browsers allow no sound before the first click, tap or key. So if this one says
  // no, the house waits far away until then, and the zoom always has its wind.
  const CLICKS = ["mousedown", "pointerup", "touchend", "keydown"];
  let isAsked = false;
  async function getReady() {
    if (isAsked) return;
    isAsked = true;
    if (!data.music || (await Sound.wake())) return takeOff();
    if (!flight || isFlying) return;
    get("stage").classList.add("is-waiting");
    CLICKS.forEach((kind) => window.addEventListener(kind, clicked, true));
  }
  async function clicked() {
    // Swiping, or a key like Shift, does not count for the browser.
    if (navigator.userActivation?.hasBeenActive === false) return;
    stopWaiting();
    await Sound.wake();
    takeOff();
  }
  function stopWaiting() {
    get("stage").classList.remove("is-waiting");
    CLICKS.forEach((kind) => window.removeEventListener(kind, clicked, true));
  }
  function takeOff() {
    if (!flight || isFlying || !sizes) return;
    window.scrollTo(0, 0);  // scrolling while you waited does not count
    isFlying = true;
    swoosh();
    draw(place);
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

  // The sound of wind: once for the flight, and once each time you walk to the door.
  // Most browsers stay silent until the visitor taps or presses something.
  const heard = { flight: false, walk: false };
  let wasClose = false;
  async function swoosh() {
    const zoom = flight ? "flight" : "walk";
    if (heard[zoom] || !data.music || !(await Sound.wake()) || heard[zoom]) return;
    if (zoom === "flight" ? flown > 0.7 : !sizes) return;  // too late, the zoom is almost over
    heard[zoom] = true;
    Sound.once("swoosh");
  }

  function land() {
    flight = 0;
    flown = 1;
    clearTimeout(landing);
    stopWaiting();
    get("stage").classList.remove("is-arriving");
    tellArrived();
  }

  // Runs before each screen refresh while there is something to move
  function step(time) {
    frame = 0;
    if (!sizes) return;
    // On a busy device a frame can carry a time from before the last one.
    const passed = Math.max(0, Math.min(100, time - lastTime)) || 0;
    lastTime = time;

    if (flight !== 0 && isFlying) fly(passed);
    if (autoWalk && scrolled() < 1) window.scrollBy(0, sizes.walk * passed / 2600);

    const next = goal();
    // It follows softly. Even after a fast flick, the whole walk takes over a second.
    const most = passed / 1300;
    place += Math.max(-most, Math.min(most, (next - place) * (1 - Math.exp(-passed / 70))));
    if (Math.abs(next - place) < 0.0005) place = next;
    draw(place);

    if (place > 0.99) enter();
    else if (autoWalk || (flight && isFlying) || place !== goal()) wake();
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
    swoosh();
    autoWalk = true;
    wake();
  });
  ["wheel", "touchstart", "keydown"].forEach((kind) =>
    window.addEventListener(kind, () => { autoWalk = false; if (isFlying && flown > 0.1) hurry = 3; }, { passive: true }));

  function again() {
    if (sizes) {
      if (!Sala3D.isWanted()) return refresh(true);  // the 3D stopped working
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
