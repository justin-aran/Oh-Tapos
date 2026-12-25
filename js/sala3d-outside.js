// What you see through the windows and the front door: a real little
// neighborhood in 3D, so near things move past far things as you walk.
// It has no lights or shadows of its own. The shade is painted on once,
// so it costs very little to draw.

const Outside3D = (() => {
  const T = THREE;
  const GROUND = -0.5;  // the house stands a little above the land
  const LIT = 9;        // colors brighter than this are windows with the light on

  const SKY = {
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 way; uniform vec3 high, middle, low, sun; uniform float stars, shine;
    void main() {
      vec3 at = normalize(way);
      vec3 c = mix(low, middle, smoothstep(0.0, 0.16, at.y));
      c = mix(c, high, smoothstep(0.12, 0.6, at.y));
      // The sun by day, the moon by night
      float near = dot(at, normalize(sun));
      c += mix(vec3(1.0, 0.72, 0.35), vec3(0.5, 0.6, 0.9), stars) * shine * (smoothstep(0.9978, 0.9984, near) * 0.8 + pow(max(near, 0.0), 90.0) * 0.18);
      vec3 spot = at * 48.0, cell = floor(spot);
      float pick = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
      c += vec3(1.0, 0.93, 0.78) * step(0.955, pick) * smoothstep(0.17, 0.04, length(fract(spot) - 0.5)) * smoothstep(0.03, 0.2, at.y) * stars;
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  };

  // Far things fade into the color of the sky, as in real air.
  const LAND = {
    vertexShader: `attribute vec3 wind; attribute vec3 color; uniform float time;
    varying vec3 paint; varying float far;
    ${Room3D.WIND}
    void main() {
      vec4 at = modelMatrix * vec4(position + blow(position, wind), 1.0);
      paint = color;
      far = smoothstep(7.0, 34.0, distance(at.xyz, cameraPosition));
      gl_Position = projectionMatrix * viewMatrix * at;
    }`,
    fragmentShader: `varying vec3 paint; varying float far; uniform vec3 tint, haze; uniform float night;
    void main() {
      float isLit = step(5.0, paint.r);
      vec3 own = isLit > 0.5 ? mix(paint.b < 5.0 ? vec3(0.9, 0.72, 0.42) * tint : vec3(0.16, 0.24, 0.30) * tint, vec3(2.0, 1.15, 0.42), night) : paint * tint;
      gl_FragColor = vec4(mix(own, haze, far * mix(0.6, 0.25, isLit * night)), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  };

  async function build(scene, lively, breathe) {
    const color = () => ({ value: new T.Color() });
    const sky = new T.ShaderMaterial({ ...SKY, side: T.BackSide, depthWrite: false,
      uniforms: { high: color(), middle: color(), low: color(), sun: { value: new T.Vector3(-0.32, 0.3, -1) }, stars: { value: 0 }, shine: { value: 1 } } });
    const dome = new T.Mesh(new T.SphereGeometry(28, 24, 14), sky);
    dome.position.y = -1.5;
    dome.renderOrder = 0.6;  // after the room, so only the part in the windows is worked out
    scene.add(dome);

    const land = new T.ShaderMaterial({ ...LAND, side: T.DoubleSide,
      uniforms: { time: Room3D.windTime, tint: color(), haze: color(), night: { value: 0 } } });

    // Joins everything into one shape, with the light of the sun painted on.
    const sun = new T.Vector3(-0.45, 0.75, 0.5).normalize(), side = new T.Vector3();
    function finish(b) {
      const group = b.finish({ material: land, shadows: false, whole: true });
      group.traverse(({ geometry }) => {
        if (!geometry) return;
        const { normal, color: paint } = geometry.attributes;
        for (let i = 0; i < normal.count; i++) {
          const shade = 0.66 + 0.4 * Math.max(0, side.fromBufferAttribute(normal, i).dot(sun)) + 0.08 * side.y;
          if (paint.getX(i) < 5) paint.setXYZ(i, paint.getX(i) * shade, paint.getY(i) * shade, paint.getZ(i) * shade);
        }
        geometry.deleteAttribute("normal");
      });
      group.children.forEach((mesh) => { mesh.renderOrder = 0.5; });
      scene.add(group);
      return group;
    }
    const start = () => Room3D.builder(true, true);

    // ---------- The pieces of the neighborhood ----------
    const lump = new T.IcosahedronGeometry(1, 1);
    const lit = new T.Color(LIT, LIT, LIT), lantern = new T.Color(LIT, LIT, 0);  // glass by day, or cream
    let seed = 11;
    const random = (from, to) => { seed = seed * 16807 % 2147483647; return from + seed / 2147483647 * (to - from); };

    const bush = (b, x, z, size, paint = "#5F9A4B") => [[0, 0, 1], [0.8, 0.2, 0.72], [-0.75, 0.25, 0.66]].forEach(([dx, dz, r], i) =>
      b.add(lump, i ? paint : "#6FAE55", x + dx * size, GROUND + r * size * 0.62, z + dz * size, { size: [r * size, r * size * 0.85, r * size], wind: (px, y) => [0.03 * (y - GROUND), 0, 0] }));

    const flower = (b, x, z, paint, tall = 0.42) => {
      const wind = (px, y) => [0.07 * Math.max(0, y - GROUND - 0.2), 0, 0.03 * Math.max(0, y - GROUND - 0.2)];
      b.pole("#C96F45", 0.13, 0.09, 0.2, x, GROUND + 0.1, z);
      b.add(lump, "#5F9A4B", x, GROUND + 0.2 + tall / 2, z, { size: [0.17, tall / 2, 0.17], wind });
      for (let i = 0; i < 5; i++) b.add(lump, paint, x + Math.cos(i * 2.4) * 0.14, GROUND + 0.26 + tall * (0.45 + i * 0.11), z + Math.sin(i * 2.4) * 0.14, { size: [0.055, 0.055, 0.055], wind });
    };

    // A coconut tree
    const niyog = (b, x, z, tall, lean) => {
      const spot = (part) => [x + lean * part * part, GROUND + tall * part, z];
      const sway = (px, y) => { const part = Math.max(0, (y - GROUND) / tall); return [0.16 * part ** 3, 0, 0.05 * part ** 3]; };
      for (let i = 0; i < 6; i++) {
        const a = spot(i / 6), c = spot((i + 1) / 6);
        b.pole(i % 2 ? "#A07A52" : "#8E6A45", 0.1 - i * 0.008, 0.115 - i * 0.008, tall / 6 + 0.05, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, z, { turn: [0, 0, -Math.atan2(c[0] - a[0], tall / 6)], wind: sway });
      }
      const top = spot(1);
      for (let i = 0; i < 9; i++) {
        const long = 1.5 + i % 3 * 0.2;
        const leaf = new T.PlaneGeometry(0.42, long, 2, 5);
        const at = leaf.attributes.position;
        for (let n = 0; n < at.count; n++) {
          const part = at.getY(n) / long + 0.5;
          at.setXYZ(n, at.getX(n) * (1.05 - part) * Math.min(1, part * 6 + 0.25), 0.34 * Math.sin(part * 2.1) - part * part * (0.75 + i % 3 * 0.22) - Math.abs(at.getX(n)) * 0.45, part * long);
        }
        leaf.computeVertexNormals();
        b.add(leaf, i % 2 ? "#5FA64A" : "#4C8F3F", ...top, { turn: [0, i * Math.PI * 2 / 9 + i % 2 * 0.2, 0],
          wind: (px, y, pz) => { const out = Math.hypot(px - top[0], pz - top[2]); return [0.16 + out * 0.04, out * 0.09, 0.05]; } });
      }
      [[0.1, 0.08], [-0.1, 0.05], [0, -0.1]].forEach(([dx, dz]) => b.add(lump, "#8A9A3C", top[0] + dx, top[1] - 0.08, z + dz, { size: [0.1, 0.12, 0.1], wind: () => [0.16, 0, 0.05] }));
    };

    const roof = new T.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4);
    // A bahay kubo on stilts, or a house of painted cement
    const house = (b, x, z, turn, wide, wall, top, { kubo = false, high = 1.7 } = {}) => b.at(x, GROUND, z, turn, () => {
      const deep = wide * 0.8, floor = kubo ? 0.7 : 0.05;
      if (kubo) [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, c]) => b.box("#7A4F32", 0.12, 0.75, 0.12, a * wide * 0.42, 0.37, c * deep * 0.42));
      b.box(wall, wide, high, deep, 0, floor + high / 2, 0);
      b.add(roof, top, 0, floor + high + wide * 0.25, 0, { size: [wide * 1.34, wide * 0.5, deep * 1.4] });
      b.box("#6B4430", wide * 1.02, 0.07, deep * 1.02, 0, floor + 0.04, 0);
      const front = deep / 2 + 0.01;
      [-0.29, 0.29].forEach((dx) => {
        b.box("#7A4F32", wide * 0.24, high * 0.42, 0.04, dx * wide, floor + high * 0.57, front);
        b.box(lit, wide * 0.19, high * 0.34, 0.04, dx * wide, floor + high * 0.57, front + 0.015);
        b.box("#7A4F32", 0.035, high * 0.34, 0.04, dx * wide, floor + high * 0.57, front + 0.03);
      });
      b.box("#7A4F32", wide * 0.2, high * 0.7, 0.05, 0, floor + high * 0.36, front);
      if (kubo) [0, 1, 2].forEach((i) => b.box("#8E6A45", wide * 0.24, 0.05, 0.2, 0, 0.16 + i * 0.22, front + 0.55 - i * 0.18));
    });

    const fence = (b, from, to, z, turn = 0) => b.at(0, 0, 0, turn, () => {
      for (let x = from; x <= to; x += 0.34) b.pole(Math.round(x * 3) % 2 ? "#D9B06A" : "#C99A52", 0.055, 0.055, random(1.0, 1.16), x, GROUND + 0.52, z);
      [0.32, 0.82].forEach((y) => b.box("#B98645", to - from + 0.2, 0.06, 0.05, (from + to) / 2, GROUND + y, z + 0.06));
    });

    const ground = (b, x, z, wide, deep, paint, y = 0) => b.add(new T.PlaneGeometry(wide, deep, 6, 6), paint, x, GROUND + y, z, { turn: [-Math.PI / 2, 0, 0] });

    // ---------- Behind the house: the yard where everyone plants ----------
    let b = start();
    ground(b, 0, -14.5, 46, 22, "#86B860");
    ground(b, 0, -5.4, 7.5, 2.2, "#A9764A", 0.01);
    const paints = ["#FFFFFF", "#F0563F", "#FFB03A", "#F78FB0"];
    for (let i = 0; i < 16; i++) flower(b, -3.1 + i % 8 * 0.88 + Math.floor(i / 8) * 0.4, -4.9 - Math.floor(i / 8) * 1.0, paints[(i * 3 + Math.floor(i / 8)) % 4], random(0.34, 0.56));
    fence(b, -13, 13, -7.6);
    for (let i = 0; i < 9; i++) bush(b, -10 + i * 2.6 + random(-0.4, 0.4), -8.6 + random(-0.3, 0.3), random(0.45, 0.8));
    await breathe();
    house(b, -5.6, -13, 0.25, 3.4, "#E9C89A", "#B98B52", { kubo: true });
    house(b, 0.6, -15.5, -0.06, 3.8, "#8FC1C9", "#B5533F", { high: 2 });
    house(b, 6.4, -13.5, -0.3, 3.3, "#F2B8A0", "#6F8F4E");
    house(b, -12, -17, 0.4, 3.8, "#F1DFA6", "#A84F3C", { high: 2.1 });
    house(b, 12, -18, -0.4, 4, "#DDB478", "#A97C48", { kubo: true });
    await breathe();
    niyog(b, -2.5, -11, 4.6, 0.7);
    niyog(b, 3.6, -11.6, 5.3, -0.8);
    niyog(b, 9.6, -15, 6, -0.6);
    niyog(b, -9, -14.5, 5.8, 0.9);
    // Hills far away
    [[-15, 9, 3], [-4, 11, 3.8], [9, 12, 3.2], [19, 8, 4.2]].forEach(([x, wide, tall]) => b.add(new T.IcosahedronGeometry(1, 2), "#6E9E72", x, GROUND, -23.5, { size: [wide, tall, 2] }));
    const back = finish(b);
    await breathe();

    // ---------- On the left: the neighbors and their laundry ----------
    b = start();
    ground(b, -14.6, 1, 21, 26, "#86B860");
    b.at(0, 0, 0, Math.PI / 2, () => {
      // Turned, so here x goes to the front of the house and z goes to the left
      fence(b, -7, 5, -9);
      house(b, -3.9, -13.5, 0.2, 3.5, "#F2C894", "#4F7F8C", { high: 1.9 });
      house(b, 1.4, -14.5, -0.12, 3.4, "#DDB478", "#B98B52", { kubo: true });
      for (let i = 0; i < 5; i++) bush(b, -6 + i * 2.7, -9.9, random(0.5, 0.8));
      niyog(b, -1.2, -11.6, 5, 0.5);
      niyog(b, 4.6, -12.5, 5.6, -0.7);
      // The laundry
      [-3.5, 0.5].forEach((x) => { b.pole("#8E6A45", 0.05, 0.06, 2.3, x, GROUND + 1.15, -6.4); b.box("#8E6A45", 0.06, 0.06, 0.5, x, GROUND + 2.2, -6.4); });
      b.box("#EFE6D0", 4, 0.012, 0.012, -1.5, GROUND + 2.2, -6.4);
      [["#FFFFFF", 0.62, 0.9], ["#F57F66", 0.5, 0.62], ["#8FD8E8", 0.46, 0.7], ["#FFC247", 0.6, 0.55], ["#FFFFFF", 0.42, 0.62], ["#A9D07C", 0.55, 0.85]].forEach(([paint, w, h], i) =>
        b.add(new T.PlaneGeometry(w, h, 3, 5), paint, -3.15 + i * 0.66, GROUND + 2.19 - h / 2, -6.4, { wind: (px, y) => [0.34 * (GROUND + 2.2 - y), 0.05 * (GROUND + 2.2 - y), 0] }));
    });
    const left = finish(b);
    await breathe();

    // ---------- In front: the path, the gate and the street ----------
    b = start();
    ground(b, 0, 14.6, 46, 21.6, "#86B860");
    ground(b, 0, 6.4, 1.5, 5.4, "#D9BC8C", 0.012);
    ground(b, 0, 11.4, 46, 3.4, "#8D8784", 0.014);
    for (let i = 0; i < 11; i++) b.box("#EFE3C4", 1, 0.01, 0.1, -15 + i * 3, GROUND + 0.02, 11.4);
    fence(b, -12, -1.1, 8.6);
    fence(b, 1.1, 12, 8.6);
    [-0.95, 0.95].forEach((x) => { b.box("#8E6A45", 0.16, 1.5, 0.16, x, GROUND + 0.75, 8.6); b.add(lump, lantern, x, GROUND + 1.62, 8.6, { size: [0.13, 0.13, 0.13] }); });
    [-1, 1].forEach((side) => { for (let i = 0; i < 5; i++) flower(b, side * (1.15 + i % 2 * 0.3), 4.7 + i * 0.75, paints[(i + (side > 0 ? 1 : 3)) % 4]); bush(b, side * 3.4, 8, 0.6); bush(b, side * 6, 7.8, 0.75); });
    b.at(0, 0, 0, Math.PI, () => {
      house(b, 4.8, -17, -0.1, 3.8, "#8FC1C9", "#A84F3C", { high: 2 });
      house(b, -0.9, -17.8, 0.04, 3.6, "#F1DFA6", "#5F8F5A", { high: 1.9 });
      house(b, -6.4, -17, 0.2, 3.5, "#E9C89A", "#B98B52", { kubo: true });
    });
    await breathe();
    niyog(b, 2.4, 14.6, 5.2, 0.6);
    niyog(b, -3.9, 14.9, 5.8, -0.8);
    const front = finish(b);

    // A jeepney passes by from time to time.
    b = start();
    b.box("#D9503A", 3, 0.75, 1.3, 0, 0.95, 0, { round: 0.1 });
    b.box("#C9D3D8", 3.1, 0.12, 1.34, 0, 0.62, 0);
    b.box("#FFC247", 3.02, 0.16, 1.32, 0, 1.0, 0);
    b.box("#D9503A", 2.55, 0.1, 1.36, -0.2, 1.98, 0, { round: 0.04 });
    b.box("#4F9AA8", 2.2, 0.16, 1.1, -0.25, 2.1, 0);
    for (let i = 0; i < 6; i++) [-0.6, 0.6].forEach((z) => b.box("#C9D3D8", 0.07, 0.65, 0.07, -1.4 + i * 0.47, 1.65, z));
    b.box("#C9D3D8", 0.75, 0.5, 1.15, 1.72, 0.85, 0, { round: 0.08 });
    [-0.95, 1.35].forEach((x) => [-0.62, 0.62].forEach((z) => b.pole("#33282A", 0.34, 0.34, 0.2, x, 0.34, z, { turn: [Math.PI / 2, 0, 0] })));
    [-0.4, 0.4].forEach((z) => b.add(lump, lantern, 2.1, 0.95, z, { size: [0.08, 0.11, 0.11] }));
    [["#F2B8A0", -1], ["#8FD8E8", -0.4], ["#FFF3DC", 0.3]].forEach(([paint, x]) => { b.add(lump, paint, x, 1.35, 0, { size: [0.2, 0.3, 0.2] }); b.add(lump, "#8A5A3C", x, 1.72, 0, { size: [0.14, 0.16, 0.14] }); });
    const jeep = finish(b);
    jeep.position.set(-40, GROUND, 11.4);
    front.add(jeep);
    lively.push((time) => {
      const way = (time + 6) % 24 / 7;  // 7 seconds to pass, then a while of nothing
      jeep.visible = way < 1;
      jeep.position.set(-25 + way * 50, GROUND + Math.abs(Math.sin(time * 9)) * 0.03, 11.4);
    });
    jeep.visible = false;

    // ---------- Clouds, all slowly going around ----------
    b = start();
    for (let i = 0; i < 9; i++) {
      const angle = i * 0.7 + random(-0.15, 0.15), up = random(5.5, 9.5);
      b.at(Math.sin(angle) * 24, up, Math.cos(angle) * 24, angle, () =>
        [[0, 0, 1.2], [1.3, -0.15, 0.85], [-1.25, -0.1, 0.9], [0.5, 0.5, 0.8], [2.2, -0.3, 0.5]].forEach(([x, y, r]) => b.add(lump, "#FFFFFF", x, y, 0, { size: [r * 1.15, r * 0.62, r * 0.6] })));
    }
    const clouds = finish(b);
    lively.push((time) => { clouds.rotation.y = time * 0.006; });

    // Two birds, gliding in a wide circle
    const shape = new T.BufferGeometry();
    shape.setAttribute("position", new T.BufferAttribute(new Float32Array([0, 0, 0.12, 0, 0, -0.16, 0.6, 0, -0.1]), 3));
    const dark = new T.MeshBasicMaterial({ color: "#3A3140", side: T.DoubleSide });
    const birds = [0, 1].map((i) => {
      const bird = new T.Group(), wings = [new T.Mesh(shape, dark), new T.Mesh(shape, dark)];
      wings[1].scale.x = -1;
      bird.add(...wings);
      scene.add(bird);
      lively.push((time) => {
        const angle = time * 0.16 + i * 0.35;
        bird.position.set(Math.cos(angle) * (13 + i), 5.2 + i * 0.7 + Math.sin(time * 0.5 + i) * 0.4, Math.sin(angle) * (13 + i));
        bird.rotation.y = -angle;
        const flap = Math.sin(time * 7 + i * 2) * 0.45 * Math.max(0.15, Math.sin(time * 0.6 + i * 2)) + 0.12;
        wings[0].rotation.z = flap;
        wings[1].rotation.z = -flap;
      });
      return bird;
    });

    // ---------- The season, and day or night ----------
    // Each side is drawn only while its window or door is in view.
    const corners = (spots) => spots.map((spot) => new T.Vector3(...spot));
    const sides = [
      [back, corners([[-0.85, 1, -3.4], [0.85, 1, -3.4], [-0.85, 2.4, -3.4], [0.85, 2.4, -3.4]])],
      [left, corners([[-4, 1, 0.9], [-4, 1, 2.3], [-4, 2.3, 0.9], [-4, 2.3, 2.3]])],
      [front, corners([[-0.8, 0, 3.6], [0.8, 0, 3.6], [-0.8, 2.4, 3.6], [0.8, 2.4, 3.6]])]
    ];
    const spot = new T.Vector3();
    // Out of view means that all four corners are past the same edge of the screen.
    function isInView(spots, camera) {
      const high = Math.tan(camera.fov * Math.PI / 360), wide = high * camera.aspect;
      const past = [0, 0, 0, 0, 0];
      spots.forEach((corner) => {
        const { x, y, z } = spot.copy(corner).applyMatrix4(camera.matrixWorldInverse);
        [x > -z * wide, x < z * wide, y > -z * high, y < z * high, z > 0].forEach((isPast, i) => { past[i] += isPast; });
      });
      return !past.includes(4);
    }
    const from = new T.Color(), to = new T.Color();
    const blend = (uniform, a, c, part) => uniform.value.copy(from.set(a)).lerp(to.set(c), part);
    return {
      look(camera) {
        sides.forEach(([side, spots]) => { side.visible = isInView(spots, camera); });
        dome.visible = clouds.visible = sides.some(([side]) => side.visible);
      },
      // While you walk in from the yard, the front street would be in the way.
      lookFromYard() {
        front.visible = false;
        back.visible = left.visible = dome.visible = clouds.visible = true;
      },
      paint(season, night, part) {
        const own = season.isDay ? part : 1;
        ["high", "middle", "low"].forEach((name, i) => blend(sky.uniforms[name], season.sky[i], night.sky[i], part));
        sky.uniforms.stars.value = own;
        sky.uniforms.shine.value = season.isGray ? part : 1;
        blend(land.uniforms.tint, season.land, night.land, part);
        land.uniforms.haze.value.copy(sky.uniforms.low.value).lerp(sky.uniforms.middle.value, 0.35);
        land.uniforms.night.value = own;
        birds.forEach((bird) => { bird.visible = own < 0.5; });
      }
    };
  }

  return { build };
})();
