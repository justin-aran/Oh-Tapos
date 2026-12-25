// Builds the 3D front yard: the bahay kubo, the dog, the grass and the sky.
// The house stands in front of the sala's door, so walking through its
// curtains takes you straight into the room made in sala3d-room.js.
// One unit is one meter. The porch floor is at y = 0, the grass at y = -1.2.

const Yard3D = (() => {
  const T = THREE;
  const WOOD = "#A5673D", DARK = "#7A4529", BAMBOO = "#DDB25F", CORAL = "#F2705A", CREAM = "#FFF3DC";
  const GROUND = -1.2;
  const FRONT = 3.72;  // where the front wall is

  // The same "random" numbers every time
  let seed = 11;
  const random = (from, to) => { seed = seed * 16807 % 2147483647; return from + seed / 2147483647 * (to - from); };

  async function build(isPhone, breathe) {
    const { builder, paint, pictures } = Room3D;
    const scene = new T.Scene();
    const lively = [];
    const glass = [];  // the shell windows, which glow a little by day
    const solid = new T.MeshLambertMaterial({ vertexColors: true });
    const cloth = (map, raised = 2, more = {}) => new T.MeshLambertMaterial({ map, ...(isPhone ? {} : { bumpMap: map, bumpScale: raised }), ...more });
    function surface(shape, material, x, y, z, turn = [0, 0, 0]) {
      const mesh = new T.Mesh(shape, material);
      mesh.position.set(x, y, z);
      mesh.rotation.set(...turn);
      mesh.castShadow = mesh.receiveShadow = true;
      scene.add(mesh);
      return mesh;
    }

    // ---------- Light: a morning sun, and the blue of the sky ----------
    const air = new T.HemisphereLight("#E2F2FF", "#D0A882", 2.4);
    scene.add(air);
    const sun = new T.DirectionalLight("#FFE3B0", 3.4);
    sun.position.set(-9, 13, 17);
    sun.target.position.set(0, 1, 3);
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(isPhone ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, near: 4, far: 42 });
    Object.assign(sun.shadow, { bias: -0.001, normalBias: 0.04, radius: 3 });
    scene.add(sun, sun.target);

    // ---------- Sky ----------
    const sky = new T.Mesh(new T.SphereGeometry(300, 24, 12), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, uniforms: { dark: { value: 0 } },
      vertexShader: "varying float high; varying vec3 way; void main() { way = position; high = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `varying float high; varying vec3 way; uniform float dark;
      void main() {
        vec3 c = mix(vec3(0.60, 1.04, 1.20), vec3(0.20, 0.78, 1.15), smoothstep(0.0, 0.24, high));
        c = mix(c, vec3(0.05, 0.48, 1.0), smoothstep(0.16, 0.62, high));
        // Dark mode: a night sky with stars
        vec3 night = mix(vec3(0.13, 0.13, 0.30), vec3(0.012, 0.025, 0.10), smoothstep(0.0, 0.5, high));
        vec3 spot = normalize(way) * 55.0, cell = floor(spot);
        float pick = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        night += vec3(1.0, 0.93, 0.78) * step(0.965, pick) * smoothstep(0.16, 0.04, length(fract(spot) - 0.5)) * smoothstep(0.02, 0.2, high);
        gl_FragColor = vec4(mix(c, night, dark), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
    }));
    sky.renderOrder = -10;
    scene.add(sky);

    const puff = new T.MeshLambertMaterial({ color: "#FFFFFF", emissive: "#CFE6F2", emissiveIntensity: 1 });
    const ball = new T.SphereGeometry(1, 14, 10);
    const clouds = new T.InstancedMesh(ball, puff, 40);
    const move = new T.Matrix4(), still = new T.Quaternion();
    [[-13, 25, 1], [11, 20, 0.85], [-34, 18, 1.2], [33, 27, 1.3], [-52, 29, 1.1], [54, 17, 1], [2, 34, 0.8], [-22, 36, 0.9]].forEach(([x, y, size], i) =>
      [[0, 0, 3.4, 2], [-3.4, -0.5, 2.3, 1.4], [3.3, -0.4, 2.6, 1.5], [1.4, 1.1, 2.2, 1.7], [-1.6, 0.8, 2, 1.5]].forEach(([dx, dy, w, h], j) =>
        clouds.setMatrixAt(i * 5 + j, move.compose(new T.Vector3(x + dx * size, y + dy * size, -62), still, new T.Vector3(w * size, h * size, 1.6)))));
    scene.add(clouds);
    lively.push((time) => { clouds.position.x = Math.sin(time * 0.03) * 7; });

    // ---------- Grass ----------
    const lawn = paint(512, 512, (c) => {
      c.fillStyle = "#86BC55";
      c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 90; i++) {
        c.fillStyle = `rgb(${i % 2 ? "160 208 100" : "98 160 66"} / 0.16)`;
        c.beginPath(); c.ellipse(random(40, 472), random(30, 482), random(14, 38), random(10, 28), 0, 0, 7); c.fill();
      }
      c.lineWidth = 2.5;
      for (let i = 0; i < 420; i++) {
        const x = random(6, 506), y = random(14, 508);
        c.strokeStyle = i % 3 ? "rgb(84 140 54 / 0.55)" : "rgb(182 222 116 / 0.7)";
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + random(-4, 4), y - random(7, 13)); c.stroke();
      }
    }, [86, 86]);
    const field = surface(new T.CircleGeometry(190, 48), cloth(lawn, 1), 0, GROUND, 0, [-Math.PI / 2, 0, 0]);
    field.castShadow = false;

    const land = builder(isPhone);
    [[-40, -52, 26, 8, "#8CC46A"], [28, -58, 34, 11, "#7DB863"], [70, -50, 28, 9, "#92C970"], [-78, -56, 30, 12, "#79B262"], [-6, -64, 26, 7, "#86BE68"]].forEach(([x, z, w, h, color]) =>
      land.add(new T.SphereGeometry(1, 26, 12), color, x, GROUND - 1, z, { size: [w, h, 10], line: false }));
    // Stepping stones up to the stairs
    for (let i = 0; i < 11; i++) {
      const wide = random(0.42, 0.55);
      land.pole(i % 2 ? "#D9C9A8" : "#CBB893", wide, wide + 0.06, 0.07, random(-0.22, 0.22), GROUND + 0.03, 7.9 + i * 1.35, { size: [1.25, 1, 0.8] });
    }
    // A bamboo fence at the back
    [-1, 1].forEach((side) => {
      for (let i = 0; i < 17; i++) land.pole(i % 3 ? BAMBOO : "#CB9C4B", 0.07, 0.07, 1.15 + i % 2 * 0.12, side * (5.2 + i * 0.62), GROUND + 0.55, -1.2);
      [0.35, 0.85].forEach((y) => land.pole("#B98A40", 0.05, 0.05, 10.4, side * 10.1, GROUND + y, -1.1, { turn: [0, 0, Math.PI / 2] }));
    });
    // Bushes with gumamela and sampaguita
    [[-4.3, 4.3, 1, "#FF6F61"], [-5.6, 3.2, 1.35, "#FFF6E0"], [4.6, 3.4, 1.15, "#FFF6E0"], [6.4, 2.2, 1.5, "#FF6F61"], [-9.2, 1.2, 1.5, "#FFC247"], [9.8, 1, 1.4, "#FFC247"]].forEach(([x, z, size, flower]) =>
      land.at(x, GROUND, z, x, () => {
        [[0, 0.42, 0, 0.55], [-0.5, 0.3, 0.1, 0.42], [0.5, 0.32, 0.05, 0.44], [0.12, 0.3, 0.42, 0.38]].forEach(([dx, y, dz, r], i) =>
          land.ball(["#5E9E44", "#74B352", "#69A94B", "#82BE5B"][i], r * size, dx * size, y * size, dz * size));
        for (let i = 0; i < 9; i++) {
          const a = i * 2.4, up = random(0.35, 0.85);
          land.ball(flower, 0.07 * size, Math.cos(a) * 0.52 * size, up * size, (0.2 + Math.abs(Math.sin(a)) * 0.45) * size, { line: false });
        }
      }));
    await breathe();
    // Coconut trees
    [[-10.5, -5, 7.4, 0.5], [9.4, -6.5, 8.4, -0.55], [15.5, -3, 6.4, 0.5], [-17, -8, 8, -0.4]].forEach(([x, z, tall, lean]) => {
      let px = x, py = GROUND;
      for (let i = 0; i < 7; i++) {
        const nx = x + lean * ((i + 1) / 7) ** 2 * 3, ny = GROUND + tall * (i + 1) / 7;
        land.pole(i % 2 ? "#A97C4F" : "#96693F", 0.17 - i * 0.008, 0.2 - i * 0.008, Math.hypot(nx - px, ny - py) + 0.05, (px + nx) / 2, (py + ny) / 2, z, { turn: [0, 0, Math.atan2(px - nx, ny - py)] });
        [px, py] = [nx, ny];
      }
      for (let i = 0; i < 9; i++) land.at(px, py, z, i * Math.PI * 2 / 9 + 0.2, () => {
        const color = i % 2 ? "#5FA64A" : "#78BC55";
        land.ball(color, 1, 0, 0.22, 0.85, { size: [0.24, 0.06, 0.95], turn: [-0.2, 0, 0] });
        land.ball(color, 1, 0, -0.12, 2.15, { size: [0.19, 0.05, 0.85], turn: [0.62, 0, 0] });
      });
      [[-0.2, 0.15], [0.2, 0.1], [0, -0.2]].forEach(([dx, dz]) => land.ball("#8A5A33", 0.17, px + dx, py - 0.16, z + dz));
    });
    // Banana plants beside the house
    [[-6.6, 1.4], [6.9, 0.6]].forEach(([x, z]) => {
      land.pole("#A9C46A", 0.13, 0.17, 2.1, x, GROUND + 1, z);
      for (let i = 0; i < 6; i++) land.at(x, GROUND + 2.05, z, i * 1.05, () =>
        land.ball(i % 2 ? "#7CC257" : "#94D06A", 1, 0, 0.3, 0.75, { size: [0.32, 0.05, 0.95], turn: [-0.35 + i % 3 * 0.25, 0, 0] }));
    });
    await breathe();
    const garden = land.finish({ material: solid });
    scene.add(garden);
    await breathe();

    // ---------- What you fly over at the start ----------
    // All of it is behind you afterwards, so then it is not drawn.
    const way = builder(true);
    const flat = (color, w, d, x, z, high = 0.05) => way.add(new T.BoxGeometry(w, high, d), color, x, GROUND + high / 2, z);
    for (let i = 0; i < 24; i++) way.add(new T.CylinderGeometry(1.5, 1.6, 0.06, 12), i % 2 ? "#DCC494" : "#D2B884", Math.sin(i * 0.55) * 2.2, GROUND + 0.03, 34 + i * 4.4, { size: [1, 1, 2.2], turn: [0, Math.cos(i * 0.55) * 0.35, 0] });
    // Rice fields, some with water
    [-1, 1].forEach((side) => {
      for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) {
        const x = side * (15 + j * 14), z = 40 + i * 15, wet = (i * 3 + j * 5 + (side > 0 ? 1 : 0)) % 4 === 0;
        flat("#A98A54", 13, 14, x, z, 0.16);
        flat(wet ? "#8CCBD6" : ["#A6D45E", "#8CC44E", "#BFDD6C"][(i + j) % 3], 12, 13, x, z, 0.22);
        for (let k = 1; k < 6; k++) flat(wet ? "#7DB85A" : "#6FA83E", 11.4, 0.5, x, z - 6.5 + k * 2.17, 0.5);
      }
    });
    // Trees along the road
    [[-7, 36], [7.5, 44], [-8, 57], [8, 70], [-7.5, 82], [8, 95]].forEach(([x, z], n) => {
      for (let i = 0; i < 4; i++) way.pole(i % 2 ? "#A97C4F" : "#96693F", 0.2, 0.24, 1.9, x + i * i * 0.06, GROUND + 0.9 + i * 1.8, z);
      for (let i = 0; i < 8; i++) way.at(x + 0.6, GROUND + 7.2, z, i * Math.PI / 4 + n, () => {
        way.ball(i % 2 ? "#5FA64A" : "#78BC55", 1, 0, 0.2, 0.9, { size: [0.28, 0.07, 1], turn: [-0.2, 0, 0] });
        way.ball(i % 2 ? "#5FA64A" : "#78BC55", 1, 0, -0.15, 2.3, { size: [0.22, 0.06, 0.95], turn: [0.6, 0, 0] });
      });
      way.ball("#69A94B", 1.1, -x * 1.15, GROUND + 0.6, z + 5, { size: [1.3, 1, 1] });
    });
    const flight = way.finish({ material: solid, shadows: false });
    // Clouds that you pass on the way down
    const passed = new T.InstancedMesh(ball, puff, 35);
    [[-9, 21, 92], [30, 25, 84], [9, 9, 66], [-14, 12, 58], [21, 15, 50], [-24, 22, 74], [40, 31, 100]].forEach(([x, y, z], i) =>
      [[0, 0, 2.6, 1.4], [-2.5, -0.3, 1.8, 1], [2.5, -0.3, 1.9, 1.1], [1, 0.8, 1.7, 1.2], [-1.1, 0.6, 1.5, 1.1]].forEach(([dx, dy, w, h], j) =>
        passed.setMatrixAt(i * 5 + j, move.compose(new T.Vector3(x + dx, y + dy, z), still, new T.Vector3(w, h, 1.5)))));
    flight.add(passed);
    scene.add(flight);
    await breathe();

    // Tufts of grass
    const tufts = new T.InstancedMesh(new T.ConeGeometry(0.05, 0.3, 3), new T.MeshLambertMaterial({ color: "#7DB84F" }), isPhone ? 260 : 700);
    const lean = new T.Euler();
    for (let i = 0; i < tufts.count; i++) {
      let x = random(-13, 13);
      const z = random(5.5, 24);
      if (Math.abs(x) < 1.3) x += x < 0 ? -1.4 : 1.4;  // not on the stones
      const size = random(0.5, 1.15);
      tufts.setMatrixAt(i, move.compose(new T.Vector3(x, GROUND + 0.13 * size, z), new T.Quaternion().setFromEuler(lean.set(random(-0.3, 0.3), random(0, 6), random(-0.35, 0.35))), new T.Vector3(size, size, size)));
    }
    tufts.receiveShadow = true;
    scene.add(tufts);

    // ---------- The house ----------
    const b = builder(isPhone);
    const joints = (x, z, from, to, r) => {  // a bamboo post
      b.pole(BAMBOO, r, r, to - from, x, (from + to) / 2, z);
      for (let y = from + 0.4; y < to - 0.1; y += 0.62) b.pole("#B98A40", r + 0.014, r + 0.014, 0.04, x, y, z, { line: false });
    };
    [-3.1, -1.12, 1.12, 3.1].forEach((x) => {
      joints(x, 4.95, GROUND, 0, 0.13);
      joints(x, FRONT + 0.04, 0, 2.95, 0.1);
    });
    [-3.1, 3.1].forEach((x) => joints(x, 5, 0, 2.75, 0.1));
    [-2.9, -1, 1, 2.9].forEach((x) => joints(x, 1.6, GROUND, 0, 0.13));
    // Floor and porch
    b.box("#8A5230", 6.9, 0.2, 1.7, 0, -0.12, 4.5);
    for (let i = 0; i < 6; i++) b.box(i % 2 ? "#BC8050" : "#AF7345", 6.9, 0.035, 0.255, 0, -0.005, 3.86 + i * 0.27, { round: 0.01 });
    // Stairs
    [-1, 1].forEach((side) => b.box(DARK, 0.11, 0.17, 2.15, side * 0.98, -0.66, 6.1, { turn: [0.68, 0, 0] }));
    for (let i = 0; i < 4; i++) b.box(i % 2 ? "#B4774A" : WOOD, 1.95, 0.08, 0.34, 0, -0.27 - i * 0.26, 5.6 + i * 0.33);
    // The left railing, and beams that hold the roof
    [0.28, 0.86].forEach((y) => b.pole(BAMBOO, 0.05, 0.05, 1.98, -2.11, y, 5, { turn: [0, 0, Math.PI / 2] }));
    for (let i = 0; i < 8; i++) b.pole(i % 2 ? "#CB9C4B" : BAMBOO, 0.035, 0.035, 0.6, -2.92 + i * 0.232, 0.57, 5);
    b.pole(BAMBOO, 0.09, 0.09, 6.7, 0, 2.72, 5, { turn: [0, 0, Math.PI / 2] });
    b.box(WOOD, 6.4, 0.12, 0.1, 0, 0.08, FRONT + 0.04);
    b.box(WOOD, 6.4, 0.12, 0.1, 0, 2.62, FRONT + 0.04);
    // Door frame
    [-0.83, 0.83].forEach((x) => b.box(DARK, 0.16, 2.4, 0.34, x, 1.18, FRONT - 0.02));
    b.box(DARK, 1.9, 0.18, 0.34, 0, 2.39, FRONT - 0.02);
    b.pole("#E9C46A", 0.025, 0.025, 1.6, 0, 2.24, FRONT + 0.13, { turn: [0, 0, Math.PI / 2] });
    // Windows
    [-2.1, 2.1].forEach((x) => {
      b.box(DARK, 1.42, 1.22, 0.08, x, 1.52, FRONT + 0.03);
      b.box(WOOD, 1.56, 0.1, 0.24, x, 0.9, FRONT + 0.1);
      b.box(WOOD, 1.56, 0.1, 0.16, x, 2.15, FRONT + 0.08);
      glass.push(surface(new T.PlaneGeometry(1.26, 1.08), cloth(pictures.capiz(5, 4), 1, { emissive: "#7A5526", emissiveIntensity: 0.9 }), x, 1.52, FRONT + 0.085).material);
    });
    // Sampaguita in the window box
    b.box("#B4663F", 1.5, 0.26, 0.28, 2.1, 0.66, FRONT + 0.24);
    for (let i = 0; i < 9; i++) {
      const x = 1.48 + i * 0.155, y = 0.86 + i % 3 * 0.06;
      b.ball(i % 2 ? "#5E9E44" : "#74B352", 0.12, x, y - 0.02, FRONT + 0.24, { line: false });
      for (let k = 0; k < 5; k++) b.ball("#FFFFFF", 0.032, x + Math.sin(k * 1.257) * 0.045, y + 0.08 + Math.cos(k * 1.257) * 0.045, FRONT + 0.36, { size: [1, 1, 0.5], line: false });
      b.ball("#FFC247", 0.022, x, y + 0.08, FRONT + 0.375, { line: false });
    }
    await breathe();
    // Little flags along the porch
    for (let i = 0; i < 17; i++) {
      const at = (i + 0.5) / 17 * 2 - 1, y = 2.5 - (1 - (at * 2 % 1 * 2 - Math.sign(at)) ** 2) * 0.16;
      const flag = new T.Shape([[-0.12, 0], [0.12, 0], [0.12, -0.26], [0, -0.19], [-0.12, -0.26]].map((p) => new T.Vector2(...p)));
      b.add(new T.ExtrudeGeometry(flag, { depth: 0.012, bevelEnabled: false }), ["#F2705A", "#FFC247", "#4F9AA8", "#7DBB4C", "#FFF3DC"][i % 5], at * 3, y, 5.13);
    }

    // The roof: rows of straw, each lying over the one below
    const EAVE = { y: 2.62, z: 5.55 }, TOP = { y: 6.3, z: 0.5 };
    const slope = Math.atan2(EAVE.z - TOP.z, TOP.y - EAVE.y), long = Math.hypot(EAVE.z - TOP.z, TOP.y - EAVE.y);
    const half = (s) => 4.45 - s / long * 2.15;
    const straw = paint(512, 512, (c) => {
      c.fillStyle = "#D8A548";
      c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 900; i++) {
        const x = random(0, 512), y = random(-60, 500), tall = random(50, 170);
        c.strokeStyle = ["rgb(250 214 126 / 0.6)", "rgb(168 116 42 / 0.5)", "rgb(232 184 88 / 0.7)", "rgb(140 92 32 / 0.35)"][i % 4];
        c.lineWidth = random(1.5, 5);
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + random(-7, 7), y + tall); c.stroke();
      }
    }, [0.42, 0.42]);
    const ROWS = 6, row = long / ROWS;
    for (let i = 0; i < ROWS; i++) {
      const s = i * row, wide = half(s), high = Math.min(row * 1.4, long - s + 0.1);
      const teeth = Math.round(wide * 5), points = [];
      for (let k = 0; k <= teeth; k++) {
        const x = -wide + k / teeth * wide * 2;
        points.push([x, k % 2 ? random(-0.2, -0.1) : random(0, 0.06)]);
      }
      points.push([half(s + high), high], [-half(s + high), high]);
      const shape = new T.ExtrudeGeometry(new T.Shape(points.map((p) => new T.Vector2(...p))), { depth: 0.1, bevelEnabled: false });
      const tint = new T.Color(["#FFFFFF", "#F4E6CC"][i % 2]);
      surface(shape, cloth(straw, 4, { color: tint }), 0,
        EAVE.y + Math.cos(slope) * s + Math.sin(slope) * 0.1, EAVE.z - Math.sin(slope) * s + Math.cos(slope) * 0.1, [-(slope + 0.09), 0, 0]);
    }
    await breathe();
    // The ridge, with crossed bamboo
    b.pole(BAMBOO, 0.15, 0.15, 5.2, 0, TOP.y + 0.12, TOP.z, { turn: [0, 0, Math.PI / 2] });
    [-2, -1.35, 1.35, 2].forEach((x) => [-1, 1].forEach((side) =>
      b.pole(side > 0 ? BAMBOO : "#CB9C4B", 0.065, 0.065, 1.15, x, TOP.y + 0.18, TOP.z + 0.2 + side * 0.03, { turn: [0, 0, side * 0.5] })));
    // The small gable in the middle
    const GABLE = 4.35;
    const weave = pictures.sawali();
    surface(new T.ShapeGeometry(new T.Shape([[-0.98, 0], [0.98, 0], [0, 1.12]].map((p) => new T.Vector2(...p)))), cloth(weave), 0, 3.72, GABLE);
    [-1, 1].forEach((side) => {
      surface(new T.BoxGeometry(1.75, 0.12, 2.2), cloth(straw, 4), side * 0.59, 4.38, GABLE - 0.98, [0, 0, -side * 0.852]);
      b.pole(BAMBOO, 0.06, 0.06, 1.8, side * 0.57, 4.42, GABLE + 0.16, { turn: [0, 0, side * 0.72] });
    });
    b.pole(BAMBOO, 0.05, 0.05, 2, 0, 3.72, GABLE + 0.12, { turn: [0, 0, Math.PI / 2] });
    await breathe();
    scene.add(b.finish({ material: solid }));
    await breathe();

    // Front wall with the door hole, and the dark space under the floor
    const wall = new T.Shape([[-3.15, 0], [3.15, 0], [3.15, 3.2], [-3.15, 3.2]].map((p) => new T.Vector2(...p)));
    wall.holes.push(new T.Path([[-0.75, 0.001], [-0.75, 2.3], [0.75, 2.3], [0.75, 0.001]].map((p) => new T.Vector2(...p))));
    surface(new T.ShapeGeometry(wall), cloth(weave), 0, 0, FRONT);
    const under = surface(new T.PlaneGeometry(6.3, 1.25), new T.MeshBasicMaterial({ color: "#4A3A22" }), 0, GROUND + 0.6, 1.4);
    under.castShadow = false;
    await breathe();

    // ---------- Curtains ----------
    const fabric = paint(128, 256, (c) => {
      c.fillStyle = "#EE6A57"; c.fillRect(0, 0, 128, 256);
      c.fillStyle = "#FFD36B"; c.fillRect(0, 214, 128, 7); c.fillRect(0, 228, 128, 4);
    });
    const curtains = [-1, 1].map((side) => {
      const shape = new T.PlaneGeometry(0.8, 2.2, 40, 1);
      const spots = shape.attributes.position;
      for (let i = 0; i < spots.count; i++) spots.setZ(i, Math.sin((spots.getX(i) + 0.4) / 0.8 * Math.PI * 9) * 0.04);
      shape.computeVertexNormals();
      shape.translate(-side * 0.4, 0, 0);  // it opens toward the door frame
      const mesh = surface(shape, new T.MeshLambertMaterial({ map: fabric, side: T.DoubleSide }), side * 0.78, 1.12, FRONT + 0.1);
      return mesh;
    });
    let isOpen = 0;
    lively.push((time) => curtains.forEach((curtain, i) => { curtain.rotation.x = Math.sin(time * 1.1 + i) * 0.012 * (1 - isOpen); }));

    // ---------- The dog ----------
    const TAN = "#CC8748", BROWN = "#8A5230";
    const d = builder(isPhone);
    d.ball(TAN, 0.34, 0, 0.32, -0.14);
    d.ball(TAN, 0.3, 0, 0.64, 0, { size: [0.95, 1.25, 0.88] });
    d.ball(CREAM, 0.2, 0, 0.58, 0.15, { size: [0.85, 1.35, 0.7] });
    [-1, 1].forEach((side) => {
      d.pole(TAN, 0.085, 0.075, 0.46, side * 0.14, 0.25, 0.22);
      d.ball(CREAM, 0.1, side * 0.14, 0.07, 0.28, { size: [1, 0.75, 1.25] });
      d.ball(TAN, 0.19, side * 0.28, 0.2, 0.02, { size: [0.8, 1, 1.2] });
      d.ball(CREAM, 0.09, side * 0.32, 0.06, 0.2, { size: [1, 0.7, 1.3] });
      d.ball(BROWN, 0.18, side * 0.34, 1.26, 0.08, { size: [0.5, 1.25, 0.75], turn: [0, 0, side * 0.45] });
      d.ball("#2B1A14", 0.05, side * 0.135, 1.22, 0.415, { line: false });
      d.ball("#FFFFFF", 0.017, side * 0.135 + 0.016, 1.24, 0.46, { line: false });
    });
    d.ball(TAN, 0.33, 0, 1.18, 0.12, { size: [1.06, 0.94, 0.95] });
    d.ball(CREAM, 0.12, 0, 1.33, 0.33, { size: [0.6, 1.5, 0.75], line: false });
    d.ball(CREAM, 0.17, 0, 1.06, 0.38, { size: [1.15, 0.82, 0.85] });
    d.ball("#2B1A14", 0.055, 0, 1.13, 0.53, { size: [1.25, 0.9, 0.8], line: false });
    d.ball("#F2705A", 0.065, 0, 0.96, 0.47, { size: [0.9, 1.1, 0.5], line: false });
    d.ring(CORAL, 0.215, 0.05, 0, 0.88, 0.04, { turn: [Math.PI / 2, 0, 0] });
    d.add(new T.ConeGeometry(0.17, 0.26, 4), CORAL, 0, 0.77, 0.24, { turn: [Math.PI + 0.25, 0, 0], size: [1, 1, 0.35] });
    const dog = d.finish({ material: solid });
    const t = builder(isPhone);
    [[0, 0.06, 0], [0.05, 0.17, -0.03], [0.07, 0.29, -0.02], [0.05, 0.41, 0.02]].forEach(([x, y, z], i) => t.ball(i === 3 ? CREAM : TAN, 0.085 - i * 0.008, x, y, z, { size: [1, 1.2, 1] }));
    const tail = t.finish({ material: solid });
    tail.position.set(0.24, 0.24, -0.36);
    dog.add(tail);
    dog.position.set(3.35, GROUND, 7.1);
    dog.rotation.y = -0.18;
    dog.scale.setScalar(1.12);
    scene.add(dog);
    lively.push((time) => {
      tail.rotation.z = Math.sin(time * 9) * 0.4 * Math.max(0, Math.sin(time * 0.9) + 0.55) - 0.35;
      dog.scale.y = 1.12 + Math.sin(time * 2.2) * 0.008;
    });

    // An unseen wall with only the door open. It keeps the sala's own scenery
    // from showing anywhere else while you are still outside.
    const screen = new T.Shape([[-90, -40], [90, -40], [90, 90], [-90, 90]].map((p) => new T.Vector2(...p)));
    screen.holes.push(new T.Path([[-0.76, -0.02], [-0.76, 2.31], [0.76, 2.31], [0.76, -0.02]].map((p) => new T.Vector2(...p))));
    const mask = new T.Mesh(new T.ShapeGeometry(screen), new T.MeshBasicMaterial({ colorWrite: false, transparent: true }));
    mask.position.z = FRONT - 0.02;
    mask.renderOrder = 99;
    scene.add(mask);

    // Behind the curtains until the sala is ready
    const night = new T.Mesh(new T.PlaneGeometry(1.56, 2.36), new T.MeshBasicMaterial({ color: "#4A2A1A" }));
    night.position.copy(new T.Vector3(0, 1.15, FRONT - 0.04));
    scene.add(night);

    // With the shader on, the yard and the sala are two pictures that are joined
    // afterwards. This marks the doorway, where the sala's picture belongs.
    const hole = new T.Mesh(new T.PlaneGeometry(1.56, 2.36), new T.ShaderMaterial({
      vertexShader: "void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "void main() { gl_FragColor = vec4(0.0); }"
    }));
    hole.position.set(0, 1.15, FRONT - 0.03);
    scene.add(hole);

    return {
      scene, lively, sky, field, land: garden, way: flight, dog, solid,
      // The shadows follow you: in front of the house, or out in the garden
      shineOn(isGarden) {
        const z = isGarden ? 13 : 3;
        sun.position.set(-9, 13, z + 14);
        sun.target.position.set(0, isGarden ? 0 : 1, z);
        sun.target.updateMatrixWorld();
      },
      // How the sala shows through the door: "joined" (shader), "over" or "none"
      setDoor(way) {
        hole.visible = way === "joined";
        mask.visible = way === "over";
        night.visible = way === "none";
      },
      // 0 is a sunny morning, 1 is night
      setDark(amount) {
        const shade = new T.Color();
        const mix = (a, b) => a + (b - a) * amount;
        air.color.set("#E2F2FF").lerp(shade.set("#7F93E0"), amount);
        air.groundColor.set("#D0A882").lerp(shade.set("#26304A"), amount);
        air.intensity = mix(2.4, 0.75);
        sun.color.set("#FFE3B0").lerp(shade.set("#9DB8FF"), amount);
        sun.intensity = mix(3.4, 0.9);
        puff.emissiveIntensity = mix(1, 0.06);
        sky.material.uniforms.dark.value = amount;
        glass.forEach((material) => { material.emissiveIntensity = mix(0.9, 0.1); });
      },
      open(amount) {
        isOpen = amount;
        curtains.forEach((curtain) => { curtain.scale.x = 1 - amount * 0.84; });
      }
    };
  }

  return { build };
})();
