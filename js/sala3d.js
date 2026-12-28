// The 3D sala and the 3D yard: walking around, looking, and opening things.
// The room is made in sala3d-room.js, and the garden in sala3d-garden.js. If a device cannot show 3D,
// a list of everything in the house is shown instead.

const Sala3D = (() => {
  const get = (id) => document.getElementById(id);

  // Where each thing's name appears, and the space around it that can be tapped.
  // The names match THINGS in house.js.
  const PLACES = [
    { name: "videoke", at: [-3.2, 1.98, -0.6], tap: [1.1, 2, 1.2], middle: [-3.5, 1, -0.6] },
    { name: "grapes", at: [0, 0.46, 0.02], tap: [0.6, 0.5, 0.5], middle: [0, 0.2, 0.02] },
    { name: "bilao", at: [0, 1.32, -0.4], tap: [1.1, 0.45, 1], middle: [0, 1, -0.4] },
    { name: "sounds", at: [-2.88, 1.45, -3.0], tap: [0.8, 0.6, 0.4], middle: [-2.88, 1.05, -3.05] },
    { name: "window", at: [0, 1.85, -3.3], tap: [2.4, 1.3, 0.2], middle: [0, 1.7, -3.4] },
    { name: "calendar", at: [3.85, 2.24, -0.5], tap: [0.2, 0.8, 0.6], middle: [3.95, 1.74, -0.5] },
    { name: "maker", at: [-3.1, 2.39, -3.3], tap: [0.66, 0.66, 0.12], middle: [-3.1, 1.95, -3.36] },
    { name: "letter", at: [3.55, 1.0, -0.85], tap: [0.8, 0.3, 0.7], middle: [3.6, 0.85, -0.85] },
    // These open right here, instead of going to a page (sala3d-cabinets.js)
    { name: "cabinet", at: [-2.5, 0.62, -2.7], tap: [1.56, 0.54, 0.1], middle: [-2.5, 0.46, -2.76] },
    { name: "aparador", at: [2.35, 0.6, -2.7], tap: [1.3, 0.78, 0.1], middle: [2.35, 0.45, -2.76] },
    { name: "drawer", at: [3.15, 0.7, -0.5], tap: [0.1, 0.2, 1.6], middle: [3.17, 0.64, -0.5] }
  ];
  // Big things that can hide other things behind them: the lowest and highest corner.
  const HIDERS = [
    { name: "table", piece: "table", from: [-1.15, 0.7, -1.0], to: [1.15, 0.84, 0.2] },
    { name: "aparador", piece: "aparador", from: [1.68, 0, -3.35], to: [3.02, 0.88, -2.85] },
    { name: "videoke", piece: "videoke", from: [-3.9, 0, -1.1], to: [-3.12, 1.92, -0.08] }
  ];

  const EYES = 1.5;       // how tall you are, in meters
  const SPEED = 1.55;     // meters a second
  const SPEED_YARD = 2.3;
  const GRASS = -1.2;     // the yard is lower than the floor of the house
  const EYES_SEATED = 1.14;
  const BODY = 0.3;       // how close you can get to things
  const REACH = 1.75;     // how near a thing must be to light up and show its name
  const REACH_GAME = 3.2; // the bilao is the main game, so it lights up from further away
  const ARRIVE = 2.5;     // where the walk in ends

  // How far you turn for each pixel you move, at the middle speed. The settings
  // change it, because every mouse, trackpad and finger is different.
  const LOOK = { mouse: 0.0011, drag: 0.0028, touch: 0.0042 };
  // However far the mouse jumps, you never turn faster than this (in radians a
  // second), and never keep turning for more than "LATE" after it stops.
  const FASTEST = 2.4, LATE = 0.35;
  const LOOK_SPEEDS = [0.4, 0.65, 1, 1.5, 2.2];
  const atMost = (n, most) => Math.max(-most, Math.min(most, n));
  const lookSpeed = () => LOOK_SPEEDS[data.look - 1] ?? 1;

  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const isCalm = () => data.still || calm.matches;

  let state = "waiting";  // then "loading", then "ready" or "failed"
  let renderer, scene, camera, room, pointer, spot, look3d, play, cabinets, cat, insects, title;
  let yard = null;        // the house seen from outside, once it is ready
  let movers = null;      // moves the furniture (sala3d-move.js)
  let isMoving = false;   // true while you rearrange the sala
  let target = null;      // the furniture whose name is shown
  let hovered = null;     // the thing under the dot in the middle (computers)
  let nearest = null;
  let isOpen = false;     // true while the 3D sala or yard is the page being shown
  let where = "sala";     // where you walk: "sala" or "yard"
  let garden = null;      // the plants in the yard
  const canvas = document.createElement("canvas");
  canvas.className = "view-3d";
  canvas.setAttribute("aria-hidden", "true");

  const isWanted = () => state !== "failed";

  // ---------- Getting ready ----------

  function addScript(address) {
    return new Promise((done, fail) => {
      const script = document.createElement("script");
      script.src = address;
      script.async = false;
      script.onload = done;
      script.onerror = fail;
      document.body.append(script);
    });
  }

  async function load() {
    if (state !== "waiting") return;
    state = "loading";
    try {
      // All at once, but they start in this order.
      await Promise.all(["lib/three.min", "sala3d-room", "sala3d-outside", "sala3d-cabinets", "sala3d-yard", "sala3d-shader", "sala3d-play", "sala3d-cat", "sala3d-move", "sala3d-garden"].map((name) => addScript(`js/${name}.js`)));
      showLoaded(0.4);
      start();
      await document.fonts?.load('700 54px "Londrina Solid"').catch(() => {});
      if (currentPlace().screen === "home" || (currentPlace().screen === "welcome" && !isCalm())) {
        await buildYard();
        refresh();
        await Entrance.arrived();  // nothing else is made while you fly in
      }
      await build();
      state = "ready";
    } catch (error) {
      console.error(error);
      state = "failed";
    }
    refresh();
    Entrance.redraw();
  }

  // The room is made in small parts with a breath in between, so the page
  // never freezes while you are already scrolling.
  const breathe = () => new Promise((done) => setTimeout(done, 12));

  // The bar on the loading screen, from 0 to 1
  function showLoaded(part) {
    get("loader-bar").style.transform = `scaleX(${part})`;
  }

  function start() {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: isPhone, stencil: true, powerPreference: "high-performance" });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    // Shadows are drawn again only when something moves.
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(60, 1, 0.05, 30);
    camera.rotation.order = "YXZ";
    look3d = Look3D.make(renderer, isPhone);
    // If a phone takes the 3D away to save memory, show the list.
    canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      state = "failed";
      refresh();
      Entrance.redraw();
    });
  }

  let building = null;
  const buildYard = () => (building ??= makeYard());
  async function makeYard() {
    // Nothing moves on the loading screen, so this can go as fast as possible.
    let parts = 0;
    const made = await Yard3D.build(isPhone, () => {
      showLoaded(0.4 + Math.min(0.45, ++parts * 0.05));
      return new Promise((done) => setTimeout(done));
    });
    made.setDoor("none");
    showLoaded(0.9);
    await look3d.compile(made.scene, camera);
    showLoaded(1);
    made.setDark(data.dark ? 1 : 0);
    garden = Garden3D.make(made, isPhone);
    garden.show(posts);
    yard = made;
    Entrance.redraw();
  }

  async function build() {
    room = await Room3D.build(scene, renderer, isPhone, breathe);
    await breathe();
    play = Play3D.makeThings(scene, room);
    cabinets = Cabinets3D.make(room);
    cat = Cat3D.make(scene, room, play);
    PLACES.push(cat.thing);
    play.chairs.forEach((chair) => PLACES.push({ name: "chair", chair, at: [chair.x, 1.02, chair.z], tap: [0.5, 1, 0.5], middle: [chair.x, 0.5, chair.z] }));
    insects = Play3D.makeInsects(scene, isPhone);
    title = Play3D.makeName(scene);
    pointer = new THREE.Raycaster();
    spot = new THREE.Vector3();
    PLACES.forEach((thing) => {
      thing.spot = new THREE.Vector3(...thing.at);
      thing.box = new THREE.Mesh(new THREE.BoxGeometry(...thing.tap));
      thing.box.position.set(...thing.middle);
      thing.box.updateMatrixWorld();
      thing.box.thing = thing;
    });
    movers = Move3D.make({ scene, room, play, cat, things: PLACES, hiders: HIDERS, me, save(places) { data.house.places = places; saveData(); } });
    if (Object.keys(data.house.places).length) movers.stand(data.house.places);
    // Let the graphics chip get ready in the background before anything is drawn.
    room.setDark(data.dark ? 1 : 0);
    room.setScene(data.house.scene);
    poseInRoom();
    await look3d.compile(scene, camera);
    // Hand the pictures to the graphics chip a few at a time.
    const pictures = new Set();
    scene.traverse(({ material }) => { if (material?.map) pictures.add(material.map); });
    for (const picture of pictures) {
      renderer.initTexture(picture);
      await breathe();
    }
    await warmUp();
  }

  // Draws everything once, even what is behind you. Otherwise the first look
  // at each part of the room makes a short pause while you walk.
  // It draws a few things at a time, so this does not make a pause either.
  async function warmUp() {
    const changed = [], drawn = [];
    scene.traverse((item) => {
      changed.push([item, item.visible, item.frustumCulled, item.layers.mask]);
      item.visible = true;
      item.frustumCulled = false;
      if (!item.geometry) return;
      drawn.push(item);
      item.layers.disableAll();
    });
    room.drawScreen(0, t("thingVideoke"));
    while (drawn.length) {
      drawn.splice(0, 6).forEach((item) => item.layers.enable(0));
      renderer.shadowMap.needsUpdate = true;
      poseInRoom();
      look3d.draw([scene], camera);
      if (isYardSeen()) drawYard();  // before anyone sees the unfinished sala
      else if (where === "yard" && garden) drawGarden(performance.now(), 0);
      await breathe();
    }
    changed.forEach(([item, visible, culled, mask]) => {
      Object.assign(item, { visible, frustumCulled: culled });
      item.layers.mask = mask;
    });
    renderer.shadowMap.needsUpdate = true;
  }

  // How many dots to draw. Phones have very sharp screens, and drawing
  // every dot makes walking jumpy, so they get fewer from the start.
  const isPhone = matchMedia("(pointer: coarse)").matches;
  let sharpness = Math.min(devicePixelRatio, isPhone ? 1.35 : 2);
  let size = [0, 0, 0];
  const isOutside = () => canvas.parentElement === get("walk-3d");
  function fit() {
    const home = canvas.parentElement;
    const width = home?.clientWidth, height = home?.clientHeight;
    if (!width || !height) return;
    // Big computer screens have millions of dots, so there each one counts less.
    const sharp = Math.min(sharpness, Math.max(1, Math.sqrt(2600000 / (width * height))));
    if (size[0] !== width || size[1] !== height || size[2] !== sharp) {
      size = [width, height, sharp];
      renderer.setPixelRatio(sharp);
      renderer.setSize(width, height, false);
      look3d.fit(canvas.width, canvas.height);
    }
    if (isOutside()) return;  // poseOutside sets the camera there
    camera.clearViewOffset();
    camera.aspect = width / height;
    camera.fov = roomView(camera.aspect);
    camera.near = 0.05;
    camera.far = where === "yard" ? 420 : 30;
    camera.updateProjectionMatrix();
  }

  // Tall phone screens need a taller view to see enough of the room.
  function roomView(aspect) {
    const wide = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(27)) / aspect));
    return Math.min(78, Math.max(56, wide));
  }

  function putCanvas(home) {
    if (canvas.parentElement !== home) home.append(canvas);
    fit();
  }

  // ---------- Which sala to show ----------

  // Pictures of the settings and buttons, fetched before you need them so they never appear blank
  let isFetched = false;
  function fetchPictures() {
    if (isFetched) return;
    isFetched = true;
    ["paper.svg", "paper-dark.svg", "rotate.svg", "rotate-left.svg", "button.svg", "button-quiet.svg", ...Object.values(THING_PICTURES)]
      .forEach((name) => { new Image().src = `assets/${name}`; });
  }

  // Called whenever a screen opens, and after a change of season.
  function refresh() {
    const { screen } = currentPlace();
    const wanted = isWanted();
    const isYard = screen === "home";
    isOpen = (screen === "sala" || isYard) && wanted;
    document.documentElement.classList.toggle("in-3d", isOpen);
    if (isOpen) fetchPictures();
    document.querySelectorAll(".sala-loading").forEach((words) => { words.hidden = isYard ? Boolean(garden) : state === "ready"; });
    if (screen === "sala" || isYard) find("menu").hidden = isOpen;  // the 3D places have their own menu
    document.documentElement.classList.toggle("in-sala", isOpen && !isYard);
    get("move-switch").hidden = !(isOpen && !isYard && state === "ready");
    if (get("house-menu").open) get("house-menu").close();
    letGo();
    if (isMoving && (!isOpen || isYard)) stopMoving();
    if (!isOpen) freeMouse();
    goTo3d(isYard ? "yard" : "sala");

    if (wanted && state === "waiting") {
      if (isOpen || screen === "welcome") load();
    }
    if (state === "ready" && !yard && (isYard || (screen === "welcome" && !isCalm()))) buildYard().then(refresh);
    if (state === "ready") room.setScene(data.house.scene);
    if (!isOpen || (isYard ? !garden : state !== "ready")) return;
    const home = get(isYard ? "yard-3d" : "sala-3d");
    if (get("walk-ui").parentElement !== home) home.append(get("walk-ui"));
    putCanvas(home);
    if (!isYard) room.showBeam(1);
    showWords();
    lockMouse();
    last = performance.now();
    if (frame) return;
    dim();
    frame = requestAnimationFrame(draw);
  }

  // You come back to the place where you stood before.
  const stood = { sala: null, yard: null };
  function goTo3d(place) {
    if (where === place) return;
    stood[where] = { x: me.x, z: me.z, turn: me.turn, tilt: me.tilt };
    where = place;
    Object.assign(me, stood[place] ?? (place === "yard" ? { x: 0, z: 20, turn: 0, tilt: -0.12 } : { x: 0, z: ARRIVE, turn: 0, tilt: -0.1 }), { goForward: 0, goSide: 0, steps: 0 });
    seat = null;
    glide.part = 1;
    size = [0, 0, 0];  // the two places need a different camera
    cat?.drop(me);
    nearest = hovered = null;
    if (renderer) renderer.shadowMap.needsUpdate = true;
    dressYard();
  }

  // The garden is only there while you walk in it, and not on the first page.
  function dressYard() {
    if (!garden) return;
    const isYard = where === "yard";
    garden.group.visible = isYard;
    yard.shineOn(isYard);
    yard.way.visible = isYard;
    yard.setDoor("none");
    yard.open(0);
    yardShade = gardenShade = true;
  }

  // ---------- The posts in the garden ----------
  let posts = [];
  function showPosts(list, newest = null) {
    posts = list;
    if (!garden) return;
    const plot = garden.show(list, newest);
    get("garden-more").hidden = !garden.hasMore;
    gardenShade = true;
    // Your new plant grows right in front of you.
    if (plot && where === "yard" && isOpen) Object.assign(me, { x: plot.x * 0.8, z: plot.z + 2.6, turn: plot.x * -0.06, tilt: -0.32, goForward: 0, goSide: 0 });
  }
  get("garden-more").addEventListener("click", () => { garden?.next(); gardenShade = true; });

  // Starting over also gives a phone its memory back.
  get("retry-3d").addEventListener("click", () => location.reload());

  // Dark mode: the lights go out softly while you watch, or at once if you do not.
  let dark = data.dark ? 1 : 0;
  function dim(seconds = Infinity) {
    const goal = data.dark ? 1 : 0;
    if (dark === goal) return;
    const most = isCalm() ? 1 : seconds / 0.7;
    dark = goal > dark ? Math.min(goal, dark + most) : Math.max(goal, dark - most);
    room?.setDark(dark);
    yard?.setDark(dark);
  }

  function showWords() {
    showHow();
    nearest = hovered = null;
    (where === "yard" ? garden.title : title).show("");
    get("garden-more").hidden = !garden?.hasMore;
    if (where === "yard") dressYard();
  }

  // ---------- Where you are ----------
  const me = { x: 0, z: ARRIVE, turn: 0, tilt: -0.1, goForward: 0, goSide: 0, steps: 0, bob: 0, up: 0, rise: 0, land: 1 };  // up: how high you jumped. land: 0 to 1, the soft knees after it
  let seat = null;  // the chair you sit on
  const glide = { from: null, part: 1, turn: 0, tilt: 0 };  // sitting down and standing up
  const turning = { x: 0, y: 0 };  // how much of your last drag is still to come

  // ---------- The walk in from the yard ----------
  // js/entrance.js says where you are, each time you scroll:
  // z is how far away you stand, and "view" has the sizes of the page.
  let view = null, yardFrame = 0, yardTime = 0, isMoved = false, yardShade = true, gardenShade = true;
  const isYardSeen = () => Boolean(yard && view && isOutside() && isWanted());
  const between = (x, from, to) => {
    const part = Math.min(1, Math.max(0, (x - from) / (to - from)));
    return part * part * (3 - 2 * part);
  };

  // Returns false while there is no 3D yard to show.
  function approach(next) {
    if (!yard || !isWanted()) return false;
    view = next;
    isMoved = true;
    putCanvas(get("walk-3d"));
    Object.assign(me, { x: 0, z: ARRIVE, turn: 0, tilt: -0.1, goForward: 0, goSide: 0, steps: 0 });
    seat = null;
    glide.part = 1;
    if (!yardFrame) {
      dim();
      smooth.since = 0;
      yardFrame = requestAnimationFrame(yardLoop);
    }
    return true;
  }

  function poseOutside() {
    const { z, width, height, full, x, y, fly } = view;
    const near = between(z, 8, ARRIVE);  // 0 in the yard, 1 inside
    camera.aspect = width / height;
    camera.fov = Entrance.VIEW + (roomView(camera.aspect) - Entrance.VIEW) * near;
    camera.near = z > 12 ? 0.5 : 0.05;
    camera.far = 420;
    camera.setViewOffset(width, height, x, y, width, full);  // also updates the camera
    // "fly" goes from 1, high up and to the side, to 0 while you fly in.
    // The camera keeps looking at the house all the way.
    const up = 30 * fly ** 1.4, aside = 26 * Math.sin(fly * 2.4) * fly;
    camera.position.set(aside, Entrance.EYES + (EYES - Entrance.EYES) * near + up, z);
    camera.rotation.set(-0.1 * near - Math.atan2(up, z), Math.atan2(aside, z), 0);
    camera.rotateZ(-0.16 * Math.sin(fly * Math.PI));
    yard.sky.position.copy(camera.position);
    yard.way.visible = fly > 0;
    camera.updateMatrixWorld();
  }

  function drawYard() {
    poseOutside();
    const { z } = view;
    const isRoomSeen = state === "ready" && z < 8.5;
    const isYardLeft = z > 3.4;
    if (isRoomSeen) {
      room.glow.quaternion.copy(camera.quaternion);
      room.showBeam(between(z, 3.6, 2.7));
      room.view.lookFromYard();
      insects.show(false);
      if (!isCalm()) room.blow(performance.now() / 1000);
    }
    yard.open(isRoomSeen ? between(z, 7.9, 4.9) : 0);
    yard.setDoor(isRoomSeen ? (look3d.isOn ? "joined" : "over") : "none");
    // Each scene has shadows of its own, drawn again only when something moved.
    const roomShade = renderer.shadowMap.needsUpdate;
    look3d.draw([isYardLeft && yard.scene, isRoomSeen && scene].filter(Boolean), camera, (one) => {
      renderer.shadowMap.needsUpdate = one === scene ? roomShade : yardShade;
      if (one !== scene) yardShade = false;
    }, z > 4 ? doorway() : null);
    renderer.shadowMap.needsUpdate = roomShade && !isRoomSeen;
  }

  // Where the door is on the screen, from 0 to 1: left, bottom, right, top
  function doorway() {
    const corners = [[-0.8, -0.05], [0.8, 2.35]].map(([x, y]) => new THREE.Vector3(x, y, 3.72).project(camera));
    return corners.flatMap(({ x, y }) => [x, y].map((n) => Math.min(1, Math.max(0, n / 2 + 0.5))));
  }

  function yardLoop(now) {
    yardFrame = 0;
    if (currentPlace().screen !== "welcome" || !isYardSeen()) return;
    yardFrame = requestAnimationFrame(yardLoop);
    // While nobody scrolls, 30 times a second is enough, and saves the battery.
    if (isMoved || now - yardTime > 30) {
      isMoved = false;
      dim(Math.min(0.1, (now - yardTime) / 1000));
      yardTime = now;
      yard.lively.forEach((move) => move(now / 1000));
      drawYard();
      get("stage").classList.add("is-3d");
    }
    if (state === "ready") countFrames(now);
  }

  function isBlocked(x, z) {
    if (where === "yard") return garden.isBlocked(x, z);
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
    if (seat) camera.position.set(seat.x, EYES_SEATED, seat.z);
    else {
      const sway = Math.sin(me.steps / 2) * bob * 0.4;  // a little to the left foot, then the right
      camera.position.set(me.x + Math.cos(me.turn) * sway, (where === "yard" ? GRASS : 0) + EYES + me.up - 0.07 * Math.sin(me.land * Math.PI) + Math.cos(me.steps) * bob, me.z - Math.sin(me.turn) * sway);
    }
    if (glide.part < 1) {
      const part = between(glide.part, 0, 1);
      camera.position.lerpVectors(glide.from, camera.position, part);
    }
    camera.rotation.set(me.tilt, me.turn, 0);
    if (where === "sala") room.glow.quaternion.copy(camera.quaternion);
    camera.updateMatrixWorld();
  }

  // ---------- Sitting ----------
  // A free place to stand beside a chair, or null
  function besideChair(chair) {
    const isFree = (x, z) => !isBlocked(x, z) && play.chairs.every((one) => Math.hypot(one.x - x, one.z - z) > 0.54);
    for (const far of [0.62, 0.85, 1.1]) {
      for (const turn of [Math.PI, Math.PI / 2, -Math.PI / 2, 2.4, -2.4, 0]) {
        const x = chair.x + Math.sin(chair.turn + turn) * far, z = chair.z + Math.cos(chair.turn + turn) * far;
        if (isFree(x, z)) return { x, z };
      }
    }
    return null;
  }
  function moveSoftly() {
    glide.from = camera.position.clone();
    glide.part = isCalm() ? 1 : 0;
    Sound.footstep("wood");
  }
  function sit(chair) {
    moveSoftly();
    seat = chair;
    Object.assign(me, besideChair(chair) ?? {}, { goForward: 0, goSide: 0, bob: 0 });
    // You face the same way as the chair, by the shortest turn.
    const goal = chair.turn + Math.PI, full = Math.PI * 2;
    glide.turn = ((goal - me.turn + Math.PI) % full + full) % full - Math.PI;
    glide.tilt = -0.24 - me.tilt;  // and look at the table
    if (isCalm()) { me.turn += glide.turn; me.tilt += glide.tilt; }
    hideHow();
  }
  function stand() {
    moveSoftly();
    Object.assign(me, besideChair(seat) ?? {});
    seat = null;
    glide.turn = glide.tilt = 0;
  }

  // At the front of the sala, wherever you are now: only for getting it ready
  function poseInRoom() {
    camera.position.set(0, EYES, ARRIVE);
    camera.rotation.set(-0.1, 0, 0);
    camera.updateMatrixWorld();
  }

  // ---------- Keyboard ----------
  const held = new Set();
  const KEYS = {
    KeyW: "go", ArrowUp: "go", KeyS: "back", ArrowDown: "back", KeyA: "left", KeyD: "right",
    KeyQ: "turnLeft", ArrowLeft: "turnLeft", KeyR: "turnRight", ArrowRight: "turnRight"
  };
  // The three buttons in the corner have a key too, because the cursor is hidden in the room.
  const CORNER = {
    KeyL: () => get("light-switch").click(),
    KeyM: () => get("music-switch").click(),
    KeyF: () => { if (!get("move-switch").hidden) get("move-switch").click(); }
  };
  addEventListener("keydown", (event) => {
    if (!isOpen || event.ctrlKey || event.metaKey || event.altKey) return;
    if (get("house-menu").open && !get("question").open) {  // the settings: Esc closes them, and the corner keys still work
      if (event.code === "Escape" && performance.now() - openedAt > 300) { event.preventDefault(); get("house-menu").close(); }
      else if (!event.repeat) CORNER[event.code]?.();
      return;
    }
    if (document.querySelector("dialog[open]")) return;
    if (event.code === "Escape") {
      event.preventDefault();
      openMenu();
      return;
    }
    if (event.code === "KeyP" && where === "yard") {
      event.preventDefault();  // or the "p" would be typed into the form
      if (!event.repeat) { letGo(); get("plant-open").click(); }
      return;
    }
    if (event.code === "KeyG" && where === "yard" && !get("mine-open").hidden) {
      event.preventDefault();
      if (!event.repeat) { letGo(); get("mine-open").click(); }
      return;
    }
    if (CORNER[event.code]) { if (!event.repeat) CORNER[event.code](); return; }
    lockMouse();
    if (isMoving) {
      if (event.code === "Enter" || event.code === "NumpadEnter") { event.preventDefault(); stopMoving(); return; }
      if (event.code === "KeyR") { if (!event.repeat) rotate(event.shiftKey ? 1 : -1); return; }
    } else if (event.code === "KeyE" && !event.repeat) {
      if (where === "sala" && cat?.held) cat.drop(me);
      else if (nearest) use(nearest);
    }
    if (event.code === "KeyC" && !event.repeat) carry();
    if (event.code === "Space" && !isPhone && !isMoving) {
      event.preventDefault();
      if (!event.repeat) jump();
    }
    if (!KEYS[event.code]) return;
    event.preventDefault();
    held.add(KEYS[event.code]);
    hideHow();
  });
  // Space jumps, on computers only.
  const JUMP = 2.75, FALL = 9.5;  // how fast you leave the floor, and how fast you come back
  function jump() {
    if (me.up > 0 || me.rise > 0) return;
    if (seat) { stand(); return; }
    me.rise = JUMP;
    me.land = 1;
    Sound.footstep(where === "yard" ? "grass" : "wood", 0.6);
    hideHow();
  }
  function fall(seconds) {
    me.land = isCalm() ? 1 : Math.min(1, me.land + seconds / 0.24);
    if (!me.up && !me.rise) return;
    me.up += me.rise * seconds - FALL * seconds * seconds / 2;
    me.rise -= FALL * seconds;
    if (me.up > 0) return;
    me.up = me.rise = me.land = 0;
    Sound.footstep(where === "yard" ? "grass" : "wood", 1.5);
  }
  addEventListener("keyup", (event) => held.delete(KEYS[event.code]));
  addEventListener("blur", letGo);
  function letGo() {
    held.clear();
    dropStick();
    turning.x = turning.y = 0;
    press.since = 0;
    if (cat?.held === "drag") cat.drop(me);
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
    // Slow near the middle, so small steps are easy. The very middle does nothing.
    const push = Math.max(0, (Math.min(1, far) - 0.12) / 0.88) ** 1.4 / Math.min(1, far || 1);
    stick.x = x * push;
    stick.y = y * push;
  }
  function dropStick() {
    get("stick").classList.remove("is-held");
    stick.finger = null;
    stick.x = stick.y = 0;
    get("knob").style.transform = "";
  }
  get("stick").addEventListener("pointerdown", (event) => {
    if (stick.finger !== null) return;
    stick.finger = event.pointerId;
    get("stick").classList.add("is-held");
    get("stick").setPointerCapture(event.pointerId);
    moveStick(event);
    hideHow();
  });
  get("stick").addEventListener("pointermove", (event) => { if (event.pointerId === stick.finger) moveStick(event); });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((name) =>
    get("stick").addEventListener(name, (event) => { if (event.pointerId === stick.finger) dropStick(); }));

  // ---------- A computer: a dot in the middle of the screen ----------
  // The browser hides the cursor and holds it still ("pointer lock"), so moving
  // the mouse only turns your head. You point the dot at a thing and click once,
  // with the left or the right button.
  // While you walk, the mouse is always held, except after Esc or in another
  // window. Browsers give it back only after a click or a key, so until then the
  // room is dimmed, asks for a click, and does not turn with a loose cursor.
  const usesDot = !isPhone;
  const page = document.documentElement;
  const isLocked = () => document.pointerLockElement === page;
  const hasDialog = () => Boolean(document.querySelector("dialog[open]"));
  const wantsLock = () => usesDot && isOpen && !isMoving && !hasDialog();
  let canLock = Boolean(page.requestPointerLock);  // false only in a browser that never allows it
  let wasLocked = false, isAsked = false, refused = 0, retry = 0, lockedAt = 0, clickedAt = -9000, leftAt = -1000, isPlain = false;
  function lockMouse() {
    clearTimeout(retry);
    if (!wantsLock() || isLocked() || isAsked || !page.requestPointerLock || !document.hasFocus()) return;
    isAsked = true;
    retry = setTimeout(lockRefused, 1000);  // in case the browser never answers
    try {
      // "Unadjusted" leaves out the extra speed Windows and Macs add to quick moves.
      Promise.resolve(page.requestPointerLock(isPlain ? undefined : { unadjustedMovement: true })).catch((error) => {
        if (error?.name === "NotSupportedError" && !isPlain) {  // this computer cannot leave it out
          isPlain = true;
          isAsked = false;
          lockMouse();
        } else lockRefused();
      });
    } catch (error) { lockRefused(); }
  }
  // Browsers refuse for about a second after Esc. Your click still counts for a
  // few seconds, so keep trying. After that, the note asks for another click.
  function lockRefused() {
    if (!isAsked) return;
    isAsked = false;
    clearTimeout(retry);
    if (navigator.userActivation?.isActive ?? true) {
      if (!wasLocked && performance.now() - clickedAt < 4500 && ++refused > 10) canLock = false;
      else retry = setTimeout(lockMouse, 250);
    }
    showHow();
  }
  document.addEventListener("pointerlockerror", lockRefused);
  // Another window, with Alt+Tab for example. The mouse is held again when you are back.
  addEventListener("blur", () => { leftAt = performance.now(); });
  addEventListener("focus", () => { showHow(); setTimeout(lockMouse, 50); });
  function freeMouse() {
    if (isLocked()) document.exitPointerLock();
  }
  let openedAt = 0;
  function openMenu() {
    if (get("house-menu").open) return;
    letGo();
    drawPlaces(where === "yard");
    get("controls").replaceChildren(...WORDS[isPhone ? "controlsTouch" : "controlsKeys"]
      .filter(([press, what]) => where === "sala" || !/cat/.test(press + what))
      .flatMap(([press, what]) => [make("dt", "", press), make("dd", "", what)]));
    get("menu-hush-row").hidden = get("hush").hidden;
    get("menu-yard").hidden = where !== "yard";
    get("menu-more").hidden = get("garden-more").hidden;
    showMotion();
    showSteps();
    get("menu-look").value = data.look;
    openedAt = performance.now();
    // Not a "modal" window, so the buttons in the corner can still be pressed.
    get("house-menu").show();
    get("house-menu").scrollTop = 0;
    document.querySelector("main").inert = true;
  }
  const showMotion = () => get("menu-motion").setAttribute("aria-checked", String(!data.still));
  const showSteps = () => get("menu-steps").setAttribute("aria-checked", String(data.steps));
  get("menu-steps").addEventListener("click", () => {
    data.steps = !data.steps;
    saveData();
    showSteps();
    wakeSteps();
  });
  // Browsers allow sound only after a tap or a key.
  function wakeSteps() {
    if (isOpen && data.steps && !Sound.isAwake()) Sound.wake();
  }
  ["pointerdown", "pointerup", "keydown"].forEach((kind) => addEventListener(kind, wakeSteps));
  get("menu-look").addEventListener("input", (event) => { data.look = Number(event.target.value); saveData(); });
  // A right click or a long press opens nothing in the room.
  document.addEventListener("contextmenu", (event) => {
    if (isOpen && !hasDialog() && (isLocked() || event.target === canvas || get("stick").contains(event.target))) event.preventDefault();
  });
  get("house-menu").addEventListener("close", () => { document.querySelector("main").inert = false; });
  get("house-shade").addEventListener("click", () => get("house-menu").close());
  // Esc gives the cursor back. The browser does that part, then the menu opens.
  document.addEventListener("pointerlockchange", () => {
    isAsked = false;
    clearTimeout(retry);
    if (isLocked()) {
      wasLocked = canLock = true;
      refused = 0;
      lockedAt = performance.now();
      if (!wantsLock()) freeMouse();  // it was asked for just before
      showHow();
      return;
    }
    letGo();
    setTimeout(() => {  // by now it is known if you went to another window
      const isAway = !document.hasFocus() || performance.now() - leftAt < 600;
      if (!isLocked() && !isAsked && wantsLock() && !isAway) openMenu();
      showHow();
    }, 120);
  });
  document.addEventListener("close", () => setTimeout(lockMouse), true);  // after any window closes

  let usual = 12;  // how far the mouse usually moves between two reports, in pixels
  function turnBy(x, y) {
    turning.x = atMost(turning.x + x * lookSpeed(), LATE);
    turning.y = atMost(turning.y + y * lookSpeed(), LATE);
  }
  const press = { since: 0, last: -1000, button: 0, grabs: false };
  const isDotMouse = (event) => usesDot && isOpen && !isMoving && event.pointerType === "mouse" && !hasDialog() && (isLocked() || event.target === canvas);
  const middle = () => [size[0] / 2, size[1] / 2];
  addEventListener("pointermove", (event) => {
    if (!isDotMouse(event)) return;
    if (performance.now() - lockedAt < 80) return;  // the first move after a click can be a big jump
    if (!isLocked() && canLock) return;  // click first
    // Some browsers now and then report a big jump that never happened. A real
    // quick move grows step by step, so a jump out of nowhere is left out.
    const far = Math.hypot(event.movementX, event.movementY);
    if (far > 60 && far > usual * 4) { usual *= 0.95; return; }
    usual = Math.max(12, usual * 0.7 + far * 0.3);
    turnBy(event.movementX * LOOK.mouse, event.movementY * LOOK.mouse * 0.85);
  });
  addEventListener("pointerdown", (event) => {
    if (!isDotMouse(event) || (event.button !== 0 && event.button !== 2)) return;
    if (!isLocked() && event.target.closest?.(".yard-buttons")) return;  // that click is for the button
    if (!isLocked()) {  // the first click only holds the mouse
      clickedAt = performance.now();
      lockMouse();
      if (canLock) return;
    }
    press.since = event.timeStamp;
    press.button = event.button;
    press.grabs = event.button === 0 && where === "sala" && !cat.held && thingAt(...middle()) === cat.thing;
  });
  addEventListener("pointerup", (event) => {
    if (!isDotMouse(event) || event.button !== press.button || !press.since) return;
    const { since } = press;
    press.since = 0;
    if (press.grabs && cat.held) {  // you held the button to carry the cat
      pointAt(...middle());
      cat.drop(me, pointer.ray);
      return;
    }
    if (event.timeStamp - since > 600) return;
    if (since - press.last < 350) return;  // a double-click counts as one, so you do not sit and stand up at once
    press.last = since;
    tap(...middle());
  });

  // ---------- Drag to look, tap to open ----------
  // A finger always slips a little, so a tap may move further than a click.
  const slip = (event) => (event.pointerType === "mouse" ? 6 : 12);
  const eye = { finger: null, x: 0, y: 0, fromX: 0, fromY: 0, moved: 0, since: 0, onCat: false };
  canvas.addEventListener("pointerdown", (event) => {
    if (!isOpen || eye.finger !== null || (usesDot && !isMoving && event.pointerType === "mouse")) return;
    Object.assign(eye, { finger: event.pointerId, x: event.clientX, y: event.clientY, fromX: event.clientX, fromY: event.clientY, moved: 0, since: event.timeStamp, onCat: where === "sala" && !isMoving && !cat.held && thingAt(event.clientX, event.clientY) === cat.thing });
    canvas.setPointerCapture(event.pointerId);
    canvas.classList.add("is-looking");
    if (isMoving) grab(event.clientX, event.clientY);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerId !== eye.finger) {
      if (isMoving) hover = [event.clientX, event.clientY];
      return;
    }
    const x = event.clientX - eye.x, y = event.clientY - eye.y;
    Object.assign(eye, { x: event.clientX, y: event.clientY, moved: Math.max(eye.moved, Math.hypot(event.clientX - eye.fromX, event.clientY - eye.fromY)) });
    if (eye.moved <= slip(event)) return;
    if (movers?.held) { pointAt(eye.x, eye.y); movers.drag(pointer.ray); return; }
    // A finger that started on the cat carries it. Your other hand can walk.
    if (eye.onCat) cat.lift("drag");
    if (cat?.held === "drag") return;
    const far = LOOK[event.pointerType === "mouse" ? "drag" : "touch"];
    turnBy(x * far, y * far * 0.8);
  });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((name) => canvas.addEventListener(name, (event) => {
    if (event.pointerId !== eye.finger) return;
    eye.finger = null;
    canvas.classList.remove("is-looking");
    const isTap = name === "pointerup" && eye.moved <= slip(event) && event.timeStamp - eye.since < 500;
    if (isMoving) {
      if (movers.held) { movers.put(); Sound.footstep("wood"); }
      else if (isTap) movers.choose(null);  // a tap on nothing
      showMoving();
      return;
    }
    if (cat?.held === "drag") {
      cat.drop(me);
      if (isTap) cat.pet();  // a slow phone may lift it before it notices your tap
      return;
    }
    if (isOpen && isTap) tap(event.clientX, event.clientY);
  }));
  // Opens the page of a thing, or a cabinet, or pets the cat
  function use(thing) {
    const { name } = thing;
    if (thing.post) showPost("yard", thing.post);
    else if (name === "maker") find("maker").showModal();
    else if (name === "dog") garden.pet();
    else if (name === "door") location.hash = "#sala";
    else if (name === "cat") cat.pet();
    else if (name === "chair") { if (seat === thing.chair) stand(); else sit(thing.chair); }
    else if (cabinets.has(name)) cabinets.toggle(name);
    else location.hash = name === "window" ? "#home" : `#${name}`;
  }
  const thingsHere = () => (where === "yard" ? garden.things : PLACES);
  const titleHere = () => (where === "yard" ? garden.title : title);
  function pointAt(x, y) {
    pointer ??= new THREE.Raycaster();  // the yard can be open before the sala is ready
    pointer.setFromCamera(new THREE.Vector2(x / size[0] * 2 - 1, 1 - y / size[1] * 2), camera);
  }
  // What is at this point of the screen: a thing, or null
  function thingAt(x, y) {
    pointAt(x, y);
    if (nearest && titleHere().mesh.visible && pointer.intersectObject(titleHere().mesh, false).length) return nearest;
    if (where === "sala" && !isMoving && pointer.intersectObject(room.marker, false).length) return thingsHere().find(({ name }) => name === "bilao");
    const hit = pointer.intersectObjects(thingsHere().map((thing) => thing.box), false)
      .find((one) => !isHidden(one.point, one.object.thing.name));
    return hit?.object.thing ?? null;
  }
  function tap(x, y) {
    if (where === "sala" && cat.held) {  // puts the cat down right there
      pointAt(x, y);
      cat.drop(me, pointer.ray);
      return;
    }
    const thing = thingAt(x, y);
    if (thing) use(thing);
    else if (where === "sala") play.tap(pointer);  // a chair, the ball or the lamp
  }

  // ---------- Moving the furniture ----------
  // The cursor comes back here, so you can drag things and press the buttons.
  let hover = null;  // where the mouse is, if it presses nothing
  function startMoving() {
    if (where !== "sala" || !movers) return;
    if (seat) stand();
    cat.drop(me);
    isMoving = true;
    letGo();
    freeMouse();
    hover = nearest = hovered = null;
    title.show("");
    showMoving();
  }
  function stopMoving() {
    if (movers.held) movers.put();
    movers.choose(null);
    isMoving = false;
    target = nearest = null;
    canvas.classList.remove("is-over");
    title.show("");
    showMoving();
    lockMouse();
  }
  function grab(x, y) {
    pointAt(x, y);
    const found = movers.seen(pointer);
    if (!found) return;
    movers.pick(found.piece, pointer.ray, found.point);
    showMoving();
  }
  function rotate(way) {
    if (!movers.chosen) return;
    if (movers.rotate(way)) Sound.footstep("wood");
    else showMessage(t("noRoomToRotate"));
    shadowsLate = true;
  }
  const pieceName = ({ name }) => t(`piece${name[0].toUpperCase()}${name.slice(1).replace(/\d/, "")}`);
  function showMoving() {
    const one = movers.chosen;
    document.documentElement.classList.toggle("is-arranging", isMoving);
    get("moving-text").textContent = one ? t("movingOne", { name: pieceName(one) }) : t("movingStart");
    ["rotate-left", "rotate-right"].forEach((id) => { get(id).disabled = !one; });
    get("moving-back").hidden = !Object.keys(data.house.places).length;
  }
  // Shows the name of the piece under the cursor, or of the one you chose
  function showTarget(seconds, time) {
    if (hover && eye.finger === null) pointAt(...hover);
    const now = movers.held ?? (hover && eye.finger === null ? movers.seen(pointer)?.piece : null) ?? movers.chosen;
    canvas.classList.toggle("is-over", Boolean(now) && now !== movers.chosen || Boolean(movers.held));
    if (now !== target) {
      target = now;
      title.show(target ? pieceName(target) : "");
    }
    PLACES.forEach((thing) => { if (!thing.chair) room.lightUp(thing.name, target?.has.includes(thing.name) ? 1 : 0, true); });
    title.step(seconds, time, camera, target?.spot, isCalm());
  }
  get("move-switch").addEventListener("click", () => {
    get("house-menu").close();
    if (isMoving) stopMoving(); else startMoving();
  });
  get("rotate-left").addEventListener("click", () => rotate(1));
  get("rotate-right").addEventListener("click", () => rotate(-1));
  get("moving-done").addEventListener("click", stopMoving);
  get("moving-back").addEventListener("click", () => askFirst({
    title: t("moveBackTitle"), text: t("moveBackText"), no: t("moveBackNo"), yes: t("moveBackYes")
  }, () => {
    movers.reset();
    if (isBlocked(me.x, me.z)) Object.assign(me, { x: 0, z: ARRIVE });
    shadowsLate = true;
    showMoving();
  }));

  // The C key picks up the cat, and puts it down again.
  function carry() {
    if (where !== "sala" || !cat || isMoving) return;
    if (cat.held) cat.drop(me);
    else if (Math.hypot(cat.cat.position.x - camera.position.x, cat.cat.position.z - camera.position.z) < 1.7) cat.lift("arms");
  }

  // True if something big stands between you and this point.
  function isHidden(point, name) {
    if (where === "yard") return false;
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
  // On a computer it first asks for a click, because browsers hold the cursor only after one.
  function showHow() {
    const isAsking = wantsLock() && !isLocked() && canLock;
    get("how").classList.toggle("is-asking", isAsking);
    get("how").textContent = t(isAsking ? (wasLocked ? "clickToReturn" : "clickToLook") : `walk${where === "yard" ? "Yard" : ""}${isPhone ? "Touch" : "Keys"}`);
  }
  function hideHow() {
    howTimer ??= setTimeout(() => get("how").classList.add("is-done"), 2500);
  }

  get("open-menu").addEventListener("click", openMenu);
  get("house-menu").addEventListener("click", (event) => {
    if (event.target.closest("a")) get("house-menu").close();
  });
  get("menu-more").addEventListener("click", () => { get("house-menu").close(); get("garden-more").click(); });
  get("menu-read").addEventListener("click", () => { get("house-menu").close(); get("read-all").click(); });
  get("menu-motion").addEventListener("click", () => { get("motion").click(); showMotion(); });
  get("menu-hush").addEventListener("click", () => { get("hush").click(); get("menu-hush-row").hidden = true; });

  // ---------- Every frame ----------
  // Finds what you are near and looking at, and lights it up.
  function showNearest(seconds, time) {
    if (isMoving) { showTarget(seconds, time); return; }
    spot ??= new THREE.Vector3();
    let best = null, bestAim = Infinity;
    const isBusy = where === "sala" && Boolean(cat.held);  // your hands are full
    // On a phone: what is near, and in the middle. On a computer: only what the dot points at.
    if (!isBusy && !usesDot) thingsHere().forEach((thing) => {
      if (thing.chair && seat) return;
      const far = Math.hypot(thing.spot.x - camera.position.x, thing.spot.z - camera.position.z);
      if (far > (thing.reach ?? (thing.name === "bilao" ? REACH_GAME : REACH))) return;
      spot.copy(thing.spot).project(camera);
      if (spot.z > 1 || Math.abs(spot.x) > 1.05 || Math.abs(spot.y) > 1.25 || isHidden(thing.spot, thing.name)) return;
      let aim = far * 0.5 + Math.hypot(spot.x, spot.y);  // near, and in the middle of what you see
      if (thing.name === "bilao") aim -= 0.4;  // the main game wins over its small neighbors
      if (cabinets?.has(thing.name) || thing.chair) aim += 0.3;
      if (aim < bestAim) { best = thing; bestAim = aim; }
    });
    hovered = usesDot && !isBusy ? thingAt(...middle()) : null;
    get("dot").classList.toggle("is-over", Boolean(hovered));
    best = hovered ?? best;
    if (best !== nearest) {
      nearest = best ?? null;
      // Chairs, the cat, the dog and the plants light up, but show no name. Cabinets do neither.
      const name = !nearest ? "" : where === "yard" ? (nearest.title ? t(nearest.title) : "")
        : cabinets.has(nearest.name) || nearest.chair || nearest === cat.thing ? "" : thingLabel(nearest.name);
      titleHere().show(name);
      if (name) lastNear = nearest;
    }
    thingsHere().forEach((thing) => {
      const goal = thing === nearest ? 1 : 0;
      thing.light = isCalm() ? goal : (thing.light ?? 0) + (goal - (thing.light ?? 0)) * (1 - Math.exp(-seconds * 10));
      if (where === "sala" && !thing.chair) room.lightUp(thing.name, thing.light);
    });
    titleHere().step(seconds, time, camera, lastNear?.spot, isCalm());
  }
  let lastNear = null, spin = 0;

  function walk(seconds) {
    const on = (name) => (held.has(name) ? 1 : 0);
    // The keys start turning softly, so a short press is a small turn.
    spin += ((on("turnRight") - on("turnLeft")) * 1.4 - spin) * (1 - Math.exp(-seconds * 9));
    look(spin * seconds, 0);
    // Turning follows your finger softly instead of in little jumps
    const follow = 1 - Math.exp(-seconds * 18), most = FASTEST * seconds;
    const turnX = atMost(turning.x * follow, most), turnY = atMost(turning.y * follow, most);
    look(turnX, turnY);
    turning.x -= turnX;
    turning.y -= turnY;
    let forward = on("go") - on("back") - stick.y;
    let side = on("right") - on("left") + stick.x;
    const far = Math.hypot(forward, side);
    if (far > 1) { forward /= far; side /= far; }
    if (seat && far > 0.2) stand();
    // Speeds up and slows down softly
    const soft = 1 - Math.exp(-seconds * 9);
    const speed = where === "yard" ? SPEED_YARD : SPEED;
    me.goForward += (forward * speed - me.goForward) * soft;
    me.goSide += (side * speed - me.goSide) * soft;

    if (glide.part < 1) {
      const step = Math.min(1 - glide.part, seconds / 0.65);
      const more = between(glide.part + step, 0, 1) - between(glide.part, 0, 1);
      me.turn += glide.turn * more;
      me.tilt += glide.tilt * more;
      glide.part += step;
      if (glide.part > 0.999) glide.part = 1;
    }
    const start = [me.x, me.z];
    const sin = Math.sin(me.turn), cos = Math.cos(me.turn);
    const x = (-sin * me.goForward + cos * me.goSide) * seconds;
    const z = (-cos * me.goForward - sin * me.goSide) * seconds;
    // Trying each direction alone lets you slide along things
    if (!isBlocked(me.x + x, me.z)) me.x += x;
    if (!isBlocked(me.x, me.z + z)) me.z += z;

    const pace = Math.hypot(me.goForward, me.goSide);
    const before = [me.x, me.z];
    if (where === "yard") garden.push(me);
    else if (!seat) play.push(me, BODY, pace);
    if (isBlocked(me.x, me.z)) [me.x, me.z] = before;
    // Steps count only while you really move, not against a wall.
    const went = seconds ? Math.min(pace, Math.hypot(me.x - start[0], me.z - start[1]) / seconds) : 0;
    fall(seconds);
    const isInAir = me.up > 0;
    const feet = Math.floor((me.steps + Math.PI) / (Math.PI * 2));
    if (!isInAir) me.steps += went * seconds * (where === "yard" ? 6.6 : 8.4);  // about two steps a second
    me.bob += ((isInAir ? 0 : Math.min(1, went / SPEED)) - me.bob) * (1 - Math.exp(-seconds * 9));
    // A foot lands each time your eyes are at their lowest.
    if (went > 0.25 && Math.floor((me.steps + Math.PI) / (Math.PI * 2)) !== feet) Sound.footstep(where === "yard" ? "grass" : "wood");
    placeCamera(isCalm() ? 0 : me.bob * (where === "yard" ? 0.024 : 0.018));
    if (where === "yard") return;
    PLACES.forEach(({ chair, spot: name, box }) => {
      if (!chair) return;
      name.set(chair.x, 1.02, chair.z);
      box.position.set(chair.x, 0.5, chair.z);
      box.updateMatrixWorld();
    });
    if (play.step(seconds, me, pace, isCalm())) shadowsLate = true;
    if (cabinets.step(seconds, isCalm())) shadowsLate = true;
    if (movers.step(seconds, isCalm())) shadowsLate = true;
    moveCat(seconds);
  }

  function moveCat(seconds) {
    if (eye.finger !== null && eye.onCat && !cat.held && performance.now() - eye.since > 380) cat.lift("drag");
    if (press.since && press.grabs && !cat.held && performance.now() - press.since > 380) cat.lift("arms");
    if (cat.held === "drag") {
      // At the side of the screen, you turn, so the cat can go anywhere.
      const side = eye.x / size[0] * 2 - 1;
      if (Math.abs(side) > 0.72) look(Math.sign(side) * (Math.abs(side) - 0.72) * seconds * 5, 0);
      pointAt(eye.x, eye.y);
    } else pointer.setFromCamera(new THREE.Vector2(0.12, -0.42), camera);
    if (cat.step(seconds, performance.now() / 1000, { me, camera, ray: pointer.ray, isCalm: isCalm() })) shadowsLate = true;
  }

  // One picture of the yard
  function drawGarden(now, seconds) {
    if (garden.step(seconds, now / 1000, isCalm(), camera.position)) gardenShade = true;
    if (!isCalm()) yard.lively.forEach((move) => move(now / 1000));
    if (!seconds) placeCamera(0);
    yard.sky.position.copy(camera.position);
    const roomShade = renderer.shadowMap.needsUpdate;
    renderer.shadowMap.needsUpdate = gardenShade;
    gardenShade = false;
    look3d.draw([yard.scene], camera);
    renderer.shadowMap.needsUpdate = roomShade;
  }

  let frame = 0, last = 0, nextScreen = 0, shadowsLate = false, moonLate = false;
  const smooth = { frames: 0, since: 0, last: 0, slow: 0, before: 0, isDone: false };

  // If the device struggles for two seconds, draw the room a little less sharply.
  // If that does not help, something else is slow, so bring the sharpness back.
  function keepSmooth(speed) {
    if (smooth.isDone) return;
    if (speed >= 50) { smooth.slow = smooth.before = 0; return; }
    if (++smooth.slow < 2 && speed > 35) return;
    smooth.slow = 0;
    if (smooth.before && speed < smooth.before * 1.08) {
      sharpness += 0.25;
      smooth.isDone = true;
    } else if (sharpness > 0.75) {
      smooth.before = speed;
      sharpness -= 0.25;
    } else {
      look3d.isOn = false;  // the last resort: no glow
      smooth.isDone = true;
    }
    fit();
  }

  function draw(now) {
    frame = 0;
    if (!isOpen || (where === "yard" ? !garden : state !== "ready")) { smooth.since = 0; return; }  // stops until it opens again
    frame = requestAnimationFrame(draw);
    const seconds = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    if (size[0] !== canvas.parentElement.clientWidth || size[1] !== canvas.parentElement.clientHeight) fit();
    if (isLocked() && hasDialog()) freeMouse();  // a window needs the cursor
    dim(seconds);
    walk(seconds);
    if (where === "yard") {
      showNearest(seconds, now / 1000);
      drawGarden(now, seconds);
      if (state === "ready") countFrames(now);
      return;
    }
    if (!isCalm()) {
      room.lively.forEach((move) => move(now / 1000));
      insects.step(seconds, now / 1000, camera.position, camera.getWorldDirection(spot), canvas.height);
    }
    insects.show(!isCalm(), dark < 0.5);
    // Phones draw moving shadows every third time.
    if (shadowsLate && (!isPhone || smooth.frames % 3 === 0)) {
      renderer.shadowMap.needsUpdate = true;
      // On phones only the lamp's shadows follow at once. Moonlight catches up at the end.
      room.outside.shadow.autoUpdate = !isPhone;
      moonLate = isPhone;
      shadowsLate = false;
    } else if (moonLate && !shadowsLate) {
      moonLate = false;
      room.outside.shadow.needsUpdate = true;
      renderer.shadowMap.needsUpdate = true;
    }
    // Sending a new picture to the videoke takes a moment, so not while you move.
    const isStill = Math.hypot(me.goForward, me.goSide) < 0.05 && eye.finger === null;
    if (now > nextScreen && (isStill || !nextScreen)) {
      room.drawScreen(isCalm() ? 0 : now / 1000, t("thingVideoke"));
      nextScreen = now + (isCalm() ? 2000 : 180);
    }
    showNearest(seconds, now / 1000);
    room.view.look(camera);
    look3d.draw([scene], camera);
    countFrames(now);
  }

  function countFrames(now) {
    if (now - smooth.last > 1000) smooth.since = 0;  // the page was asleep
    smooth.last = now;
    if (!smooth.since) Object.assign(smooth, { frames: 0, since: now });
    smooth.frames++;
    if (now - smooth.since < 1000) return;
    keepSmooth(smooth.frames * 1000 / (now - smooth.since));
    Object.assign(smooth, { frames: 0, since: now });
  }

  return { refresh, approach, isWanted, showPosts, me, get seat() { return seat; }, get cat() { return cat; }, get garden() { return garden; }, get where() { return where; }, get state() { return state; }, get renderer() { return renderer; }, get play() { return play; }, get cabinets() { return cabinets; }, get look() { return look3d; }, get yard() { return yard; }, get view() { return view; }, get nearest() { return nearest?.name; }, get movers() { return movers; }, get target() { return target?.name; } };
})();
