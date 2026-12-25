// The 3D sala: walking around, looking, and opening things.
// The room itself is made in sala3d-room.js. If a device cannot show 3D,
// or the visitor prefers it, the drawn sala is used instead.

const Sala3D = (() => {
  const get = (id) => document.getElementById(id);

  // Where each thing's label floats, and the space around it that can be tapped.
  // The names match THINGS in house.js.
  const PLACES = [
    { name: "videoke", at: [-3.2, 1.98, -0.6], tap: [1.1, 2, 1.2], middle: [-3.5, 1, -0.6] },
    { name: "grapes", at: [0, 0.46, 0.02], tap: [0.6, 0.5, 0.5], middle: [0, 0.2, 0.02] },
    { name: "bilao", at: [0, 1.32, -0.4], tap: [1.1, 0.45, 1], middle: [0, 1, -0.4] },
    { name: "sounds", at: [-2.88, 1.45, -3.0], tap: [0.8, 0.6, 0.4], middle: [-2.88, 1.05, -3.05] },
    { name: "window", at: [0, 1.85, -3.3], tap: [2.4, 1.3, 0.2], middle: [0, 1.7, -3.4] },
    { name: "jar", at: [2.07, 1.32, -2.95], tap: [1.4, 2.1, 0.6], middle: [2.35, 1.05, -3.1] },
    { name: "rice", at: [3.5, 1.14, -2.9], tap: [0.6, 1, 0.6], middle: [3.55, 0.5, -2.95] },
    { name: "calendar", at: [3.85, 2.24, -0.5], tap: [0.2, 0.8, 0.6], middle: [3.95, 1.74, -0.5] },
    { name: "letter", at: [3.55, 1.0, -0.85], tap: [0.8, 0.3, 0.7], middle: [3.6, 0.85, -0.85] },
    { name: "coins", at: [3.6, 1.28, 0.02], tap: [0.6, 0.5, 0.6], middle: [3.6, 1, 0.02] }
  ];
  // Big things that can hide a label behind them: the lowest and highest corner.
  const HIDERS = [
    { name: "table", from: [-1.15, 0.7, -1.0], to: [1.15, 0.84, 0.2] },
    { name: "jar", from: [1.68, 0, -3.35], to: [3.02, 2.16, -2.85] },
    { name: "videoke", from: [-3.9, 0, -1.1], to: [-3.12, 1.92, -0.08] }
  ];

  const EYES = 1.5;       // how tall you are, in meters
  const SPEED = 2.3;      // meters a second
  const BODY = 0.3;       // how close you can get to things
  const REACH = 1.75;     // how near a thing must be to offer "Open"
  const LABEL_FROM = 3.6; // farther than this, a label is only a dot
  const DOOR = 3.36, ARRIVE = 2.5;  // the walk in starts and ends here

  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const isCalm = () => data.still || calm.matches;

  let state = "waiting";  // then "loading", then "ready" or "failed"
  let renderer, scene, camera, room, pointer, spot;
  let nearest = null;
  let isOpen = false;     // true while the 3D sala is the page being shown
  const canvas = document.createElement("canvas");
  canvas.className = "view-3d";
  canvas.setAttribute("aria-hidden", "true");

  // "simple" is saved as true or false once someone chooses.
  // Until then, people who asked for less movement get the drawn sala.
  function isWanted() {
    if (state === "failed") return false;
    return data.simple === null ? !isCalm() : !data.simple;
  }

  // ---------- Getting ready ----------

  function addScript(address) {
    return new Promise((done, fail) => {
      const script = document.createElement("script");
      script.src = address;
      script.onload = done;
      script.onerror = fail;
      document.body.append(script);
    });
  }

  async function load() {
    if (state !== "waiting") return;
    state = "loading";
    try {
      await addScript("js/lib/three.min.js");
      await addScript("js/sala3d-room.js");
      await document.fonts?.load('700 54px "Burbank"').catch(() => {});
      build();
      state = "ready";
    } catch (error) {
      state = "failed";
    }
    refresh();
    if (state === "failed" && currentPlace().screen === "sala") faceThing();
    Entrance.redraw();
  }

  function build() {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    // Nothing that casts a shadow ever moves, so shadows are drawn only once.
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(60, 1, 0.05, 30);
    camera.rotation.order = "YXZ";
    room = Room3D.build(scene);
    pointer = new THREE.Raycaster();
    spot = new THREE.Vector3();
    PLACES.forEach((thing) => {
      thing.spot = new THREE.Vector3(...thing.at);
      thing.box = new THREE.Mesh(new THREE.BoxGeometry(...thing.tap));
      thing.box.position.set(...thing.middle);
      thing.box.updateMatrixWorld();
      thing.box.thing = thing;
    });
    warmUp();
    // If a phone takes the 3D away to save memory, use the drawn sala.
    canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      state = "failed";
      refresh();
      Entrance.redraw();
    });
  }

  // Draws everything once, even what is behind you. Otherwise the first look
  // at each part of the room makes a short pause while you walk.
  function warmUp() {
    const changed = [];
    scene.traverse((item) => {
      changed.push([item, item.visible, item.frustumCulled]);
      item.visible = true;
      item.frustumCulled = false;
    });
    room.drawScreen(0, t("thingVideoke"));
    renderer.render(scene, camera);
    changed.forEach(([item, visible, culled]) => Object.assign(item, { visible, frustumCulled: culled }));
  }

  // How many dots to draw. Phones have very sharp screens, and drawing
  // every dot makes walking jumpy, so they get fewer from the start.
  const isPhone = matchMedia("(pointer: coarse)").matches;
  let sharpness = Math.min(devicePixelRatio, isPhone ? 1.5 : 2);
  let size = [0, 0];
  function fit() {
    const width = canvas.parentElement?.clientWidth, height = canvas.parentElement?.clientHeight;
    if (!width || !height) return;
    size = [width, height];
    renderer.setPixelRatio(sharpness);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Tall phone screens need a taller view to see enough of the room.
    const wide = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(27)) / camera.aspect));
    camera.fov = Math.min(78, Math.max(56, wide));
    camera.updateProjectionMatrix();
  }

  function putCanvas(home) {
    if (canvas.parentElement !== home) home.append(canvas);
    fit();
  }

  // ---------- Which sala to show ----------

  // Called whenever a screen opens, and after a change of language or season.
  function refresh() {
    const { screen } = currentPlace();
    const wanted = isWanted();
    isOpen = screen === "sala" && wanted;
    document.documentElement.classList.toggle("in-3d", isOpen);
    get("walk-in-3d").hidden = state === "failed";
    get("sala-loading").hidden = state === "ready";
    if (screen === "sala") find("menu").hidden = isOpen;  // the 3D sala has its own menu
    if (get("house-menu").open && !isOpen) get("house-menu").close();
    letGo();

    if (wanted && state === "waiting") {
      if (isOpen) load();
      // On the first page, wait until everything else has been shown.
      else if (screen === "welcome") whenQuiet(load);
    }
    if (state !== "ready") return;
    get("room").classList.toggle("is-3d", wanted);
    room.setScene(data.house.scene);
    if (screen === "welcome" && wanted) putCanvas(get("walk-3d"));
    if (!isOpen) return;
    putCanvas(get("sala-3d"));
    showWords();
    last = performance.now();
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function whenQuiet(action) {
    const wait = () => (window.requestIdleCallback ? requestIdleCallback(action, { timeout: 2500 }) : setTimeout(action, 900));
    if (document.readyState === "complete") wait();
    else addEventListener("load", wait, { once: true });
  }

  function choose(simple) {
    data.simple = simple;
    saveData();
    if (get("house-menu").open) get("house-menu").close();
    showScreen();
    if (simple) faceThing();
    window.scrollTo(0, 0);
    currentHeading().focus({ preventScroll: true });
  }
  get("walk-in-3d").addEventListener("click", () => choose(false));
  get("go-simple").addEventListener("click", () => choose(true));

  function showWords() {
    get("how").textContent = t(matchMedia("(pointer: coarse)").matches ? "walkTouch" : "walkKeys");
    get("spots").replaceChildren(...PLACES.map((thing) => {
      thing.label = make("a", "spot");
      thing.label.href = `#${thing.name}`;
      thing.label.draggable = false;
      thing.label.append(make("b", "", thingLabel(thing.name)));
      return thing.label;
    }));
    nearest = null;
    get("near").hidden = true;
  }

  // ---------- Where you are ----------
  const me = { x: 0, z: ARRIVE, turn: 0, tilt: -0.1, goForward: 0, goSide: 0, steps: 0 };
  const turning = { x: 0, y: 0 };  // how much of your last drag is still to come

  // The scroll on the first page moves you in from the door. inside goes from 0 to 1.
  function walkIn(inside, isSeen) {
    if (state !== "ready" || !isWanted()) return;
    Object.assign(me, { x: 0, z: DOOR + (ARRIVE - DOOR) * inside, turn: 0, tilt: -0.1, goForward: 0, goSide: 0, steps: 0 });
    if (!isSeen) return;
    placeCamera(0);
    renderer.render(scene, camera);
  }

  function isBlocked(x, z) {
    if (Math.abs(x) > 4 - BODY || z < -3.4 + BODY || z > 3.4 - BODY) return true;
    return room.walls.some(([left, back, right, front]) => {
      const dx = x - Math.max(left, Math.min(x, right));
      const dz = z - Math.max(back, Math.min(z, front));
      return dx * dx + dz * dz < BODY * BODY;
    });
  }

  function look(x, y) {
    me.turn -= x;
    me.tilt = Math.max(-1.1, Math.min(0.9, me.tilt - y));
  }

  function placeCamera(bob) {
    camera.position.set(me.x, EYES + bob, me.z);
    camera.rotation.set(me.tilt, me.turn, 0);
    room.glow.quaternion.copy(camera.quaternion);
    camera.updateMatrixWorld();
  }

  // ---------- Keyboard ----------
  const held = new Set();
  const KEYS = {
    KeyW: "go", ArrowUp: "go", KeyS: "back", ArrowDown: "back", KeyA: "left", KeyD: "right",
    KeyQ: "turnLeft", ArrowLeft: "turnLeft", KeyR: "turnRight", ArrowRight: "turnRight"
  };
  addEventListener("keydown", (event) => {
    if (!isOpen || document.querySelector("dialog[open]") || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code === "KeyE" && nearest) location.hash = `#${nearest.name}`;
    if (!KEYS[event.code]) return;
    event.preventDefault();
    held.add(KEYS[event.code]);
    hideHow();
  });
  addEventListener("keyup", (event) => held.delete(KEYS[event.code]));
  addEventListener("blur", letGo);
  function letGo() {
    held.clear();
    dropStick();
  }

  // ---------- Joystick ----------
  const stick = { finger: null, x: 0, y: 0 };
  function moveStick(event) {
    const box = get("stick").getBoundingClientRect();
    let x = (event.clientX - box.left - box.width / 2) / 46;
    let y = (event.clientY - box.top - box.height / 2) / 46;
    const far = Math.hypot(x, y);
    if (far > 1) { x /= far; y /= far; }
    get("knob").style.transform = `translate(${x * 40}px, ${y * 40}px)`;
    const isTiny = far < 0.14;
    stick.x = isTiny ? 0 : x;
    stick.y = isTiny ? 0 : y;
  }
  function dropStick() {
    stick.finger = null;
    stick.x = stick.y = 0;
    get("knob").style.transform = "";
  }
  get("stick").addEventListener("pointerdown", (event) => {
    if (stick.finger !== null) return;
    stick.finger = event.pointerId;
    get("stick").setPointerCapture(event.pointerId);
    moveStick(event);
    hideHow();
  });
  get("stick").addEventListener("pointermove", (event) => { if (event.pointerId === stick.finger) moveStick(event); });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((name) =>
    get("stick").addEventListener(name, (event) => { if (event.pointerId === stick.finger) dropStick(); }));

  // ---------- Drag to look, tap to open ----------
  const eye = { finger: null, x: 0, y: 0, moved: 0, since: 0 };
  canvas.addEventListener("pointerdown", (event) => {
    if (!isOpen || eye.finger !== null) return;
    Object.assign(eye, { finger: event.pointerId, x: event.clientX, y: event.clientY, moved: 0, since: performance.now() });
    canvas.setPointerCapture(event.pointerId);
    canvas.classList.add("is-looking");
  });
  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerId !== eye.finger) return;
    const x = event.clientX - eye.x, y = event.clientY - eye.y;
    Object.assign(eye, { x: event.clientX, y: event.clientY, moved: eye.moved + Math.abs(x) + Math.abs(y) });
    if (eye.moved <= 6) return;
    // One swipe across a phone turns you around. A mouse has more room to move.
    turning.x += x * (isPhone ? 0.0075 : 0.0052);
    turning.y += y * (isPhone ? 0.0055 : 0.0042);
  });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((name) => canvas.addEventListener(name, (event) => {
    if (event.pointerId !== eye.finger) return;
    eye.finger = null;
    canvas.classList.remove("is-looking");
    if (isOpen && name === "pointerup" && eye.moved <= 6 && performance.now() - eye.since < 500) tap(event.clientX, event.clientY);
  }));
  function tap(x, y) {
    pointer.setFromCamera(new THREE.Vector2(x / size[0] * 2 - 1, 1 - y / size[1] * 2), camera);
    const hit = pointer.intersectObjects(PLACES.map((thing) => thing.box), false)
      .find((one) => !isHidden(one.point, one.object.thing.name));
    if (hit) location.hash = `#${hit.object.thing.name}`;
  }

  // True if something big stands between you and this point.
  function isHidden(point, name) {
    const start = camera.position;
    return HIDERS.some((hider) => {
      if (hider.name === name) return false;
      let enter = 0, leave = 0.98;
      return ["x", "y", "z"].every((side, i) => {
        const way = point[side] - start[side];
        if (Math.abs(way) < 0.0001) return start[side] > hider.from[i] && start[side] < hider.to[i];
        const a = (hider.from[i] - start[side]) / way, b = (hider.to[i] - start[side]) / way;
        enter = Math.max(enter, Math.min(a, b));
        leave = Math.min(leave, Math.max(a, b));
        return enter < leave;
      });
    });
  }

  let howTimer;
  function hideHow() {
    howTimer ??= setTimeout(() => get("how").classList.add("is-done"), 2500);
  }

  get("near").addEventListener("click", () => { if (nearest) location.hash = `#${nearest.name}`; });
  get("open-menu").addEventListener("click", () => { letGo(); get("house-menu").showModal(); });
  get("house-menu").addEventListener("click", (event) => {
    if (event.target.closest("a")) get("house-menu").close();
  });

  // ---------- Every frame ----------
  function placeLabels() {
    let best = null, bestAim = Infinity;
    PLACES.forEach((thing) => {
      const { label } = thing;
      const far = Math.hypot(thing.spot.x - me.x, thing.spot.z - me.z);
      spot.copy(thing.spot).project(camera);
      const isSeen = spot.z < 1 && Math.abs(spot.x) < 1.05 && Math.abs(spot.y) < 1.05 && !isHidden(thing.spot, thing.name);
      label.style.visibility = isSeen ? "" : "hidden";
      if (!isSeen) return;
      const x = (spot.x + 1) / 2 * size[0], y = (1 - spot.y) / 2 * size[1];
      label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
      label.style.zIndex = Math.round(100 - far * 10);
      label.classList.toggle("is-far", far > LABEL_FROM);
      // The thing nearest to you, and roughly in front of you
      const aim = far + Math.abs(spot.x) * 0.5;
      if (far < REACH && aim < bestAim) { best = thing; bestAim = aim; }
    });
    if (best === nearest) return;
    nearest = best;
    PLACES.forEach((thing) => thing.label.classList.toggle("is-nearest", thing === nearest));
    get("near").hidden = !nearest;
    if (nearest) get("near").textContent = t("openThing", { thing: thingLabel(nearest.name) });
  }

  function walk(seconds) {
    const on = (name) => (held.has(name) ? 1 : 0);
    look((on("turnRight") - on("turnLeft")) * seconds * 1.9, 0);
    // Turning follows your finger softly instead of in little jumps
    const follow = 1 - Math.exp(-seconds * 26);
    look(turning.x * follow, turning.y * follow);
    turning.x *= 1 - follow;
    turning.y *= 1 - follow;
    let forward = on("go") - on("back") - stick.y;
    let side = on("right") - on("left") + stick.x;
    const far = Math.hypot(forward, side);
    if (far > 1) { forward /= far; side /= far; }
    // Speeds up and slows down softly
    const soft = 1 - Math.exp(-seconds * 14);
    me.goForward += (forward * SPEED - me.goForward) * soft;
    me.goSide += (side * SPEED - me.goSide) * soft;

    const sin = Math.sin(me.turn), cos = Math.cos(me.turn);
    const x = (-sin * me.goForward + cos * me.goSide) * seconds;
    const z = (-cos * me.goForward - sin * me.goSide) * seconds;
    // Trying each direction alone lets you slide along things
    if (!isBlocked(me.x + x, me.z)) me.x += x;
    if (!isBlocked(me.x, me.z + z)) me.z += z;

    const pace = Math.hypot(me.goForward, me.goSide);
    me.steps += pace * seconds * 4.4;
    placeCamera(isCalm() ? 0 : Math.sin(me.steps) * 0.008 * Math.min(1, pace / SPEED));
  }

  let frame = 0, last = 0, nextScreen = 0;
  const smooth = { frames: 0, since: 0, slow: 0, before: 0, isDone: false };

  // If the device struggles for two seconds, draw the room a little less sharply.
  // If that does not help, something else is slow, so bring the sharpness back.
  function keepSmooth(speed) {
    if (smooth.isDone) return;
    if (speed >= 50) { smooth.slow = smooth.before = 0; return; }
    if (++smooth.slow < 2) return;
    smooth.slow = 0;
    if (smooth.before && speed < smooth.before * 1.08) {
      sharpness += 0.25;
      smooth.isDone = true;
    } else if (sharpness > 0.75) {
      smooth.before = speed;
      sharpness -= 0.25;
    }
    fit();
  }

  function draw(now) {
    frame = 0;
    if (!isOpen || state !== "ready") { smooth.since = 0; return; }  // stops until the sala opens again
    frame = requestAnimationFrame(draw);
    const seconds = Math.min(0.1, Math.max(0, (now - last) / 1000));
    if (now - last > 1000) smooth.since = 0;  // the page was asleep
    last = now;
    if (size[0] !== canvas.parentElement.clientWidth || size[1] !== canvas.parentElement.clientHeight) fit();
    walk(seconds);
    if (!isCalm()) room.lively.forEach((move) => move(now / 1000));
    // Sending a new picture to the videoke takes a moment, so not while you move.
    const isStill = Math.hypot(me.goForward, me.goSide) < 0.05 && eye.finger === null;
    if (now > nextScreen && (isStill || !nextScreen)) {
      room.drawScreen(isCalm() ? 0 : now / 1000, t("thingVideoke"));
      nextScreen = now + (isCalm() ? 2000 : 180);
    }
    placeLabels();
    renderer.render(scene, camera);

    if (!smooth.since) Object.assign(smooth, { frames: 0, since: now });
    smooth.frames++;
    if (now - smooth.since < 1000) return;
    keepSmooth(smooth.frames * 1000 / (now - smooth.since));
    Object.assign(smooth, { frames: 0, since: now });
  }

  return { refresh, walkIn, me, get state() { return state; }, get renderer() { return renderer; } };
})();
