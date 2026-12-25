// The garden in the 3D yard: every resolution is a plant with a wooden sign.
// The house, the sky and the grass are made in sala3d-yard.js, the posts come
// from wall.js, and walking around is in sala3d.js.

const Garden3D = (() => {
  const T = THREE;
  const GROUND = -1.2;
  const EDGE = { side: 9.1, back: 7.45, front: 22.6 };  // how far you can walk
  const LEAVES = ["#5E9E44", "#74B352", "#69A94B", "#82BE5B"];

  // Two halves, with a path in between. The first spot is the nearest to you.
  const PLOTS = [17, 14.7, 12.4, 10.1].flatMap((z) => [1.75, 3.65, 5.55].flatMap((x) => [-x, x].map((side) => ({ x: side, z }))))
    .sort((a, b) => Math.hypot(a.x * 1.15, 18 - a.z) - Math.hypot(b.x * 1.15, 18 - b.z));

  // ---------- The plants, in three sizes ----------
  // Simple shapes, so a full garden stays quick on a phone
  const LEAFY = new T.SphereGeometry(1, 13, 9), SMALL = new T.SphereGeometry(1, 7, 5);
  function makePlant(b, kind, size) {
    const ball = (color, r, x, y, z, { size: wide = [1, 1, 1], ...more } = {}) =>
      b.add(r > 0.12 ? LEAFY : SMALL, color, x, y, z, { ...more, size: wide.map((n) => n * r) });
    if (size === 1) {
      // Tall enough to be seen over its sign
      b.pole("#7DBB4C", 0.024, 0.034, 1.05, 0, 0.52, 0);
      [[0.62, 0.13], [0.84, 0.15], [1.06, 0.17]].forEach(([y, r], i) => [-1, 1].forEach((side) =>
        b.at(0, y, 0, i * 1.1, () => ball(side > 0 ? "#8ECB5B" : "#74B352", r, side * r * 0.9, 0.03, 0, { size: [1, 0.24, 0.6], turn: [0, 0, side * 0.5] }))));
      return;
    }
    const s = size === 3 ? 1 : 0.62;
    const leaf = (r, x, y, z, i) => ball(LEAVES[i % 4], r * s, x * s, y * s, z * s);
    // Puts something all around a round shape, facing out
    const around = (count, r, y, high, make) => {
      const all = size === 3 ? count : Math.ceil(count / 2);
      for (let i = 0; i < all; i++) {
        const turn = i * 2.4 + 0.3, up = y + (((i * 7) % all) / all - 0.5) * high;
        const wide = r * Math.sqrt(Math.max(0.2, 1 - ((up - y) / high * 1.5) ** 2));
        b.at(Math.sin(turn) * wide * s, up * s, Math.cos(turn) * wide * s, turn, () => make(i));
      }
    };
    if (kind === "kalamansi") {
      b.pole("#96693F", 0.045 * s, 0.065 * s, 0.75 * s, 0, 0.37 * s, 0);
      [[0, 1.08, 0, 0.36], [-0.27, 0.92, 0.05, 0.27], [0.28, 0.95, -0.03, 0.28], [0.03, 0.88, 0.24, 0.26], [-0.02, 0.9, -0.25, 0.26], [0.04, 1.32, 0, 0.23]].forEach((one, i) => leaf(one[3], one[0], one[1], one[2], i));
      around(15, 0.49, 1.02, 0.66, (i) => ball(i % 3 ? "#F6A93A" : "#A9CF45", 0.062 * s, 0, 0, 0));
      return;
    }
    const isBig = kind === "gumamela";
    [[-0.2, 0.5], [0.2, 0.5], [0, 0.7]].forEach(([x, tall]) => b.pole("#6E8F45", 0.02 * s, 0.03 * s, tall * s, x * 0.7 * s, tall / 2 * s, 0, { turn: [0, 0, -x * 0.5] }));
    [[-0.24, 0.42, 0.06, 0.27], [0.25, 0.44, 0.02, 0.28], [0, 0.4, 0.24, 0.25], [0, 0.42, -0.22, 0.27], [-0.1, 0.72, 0.03, 0.27], [0.13, 0.78, 0, 0.25], [0, 0.98, 0, isBig ? 0.24 : 0.18]].forEach((one, i) => leaf(one[3], one[0], one[1], one[2], i));
    if (isBig) around(9, 0.46, 0.72, 0.78, (i) => {
      const red = i % 3 ? "#F0503F" : "#FF7A66";
      for (let k = 0; k < 5; k++) ball(red, 0.082 * s, Math.sin(k * 1.257) * 0.075 * s, Math.cos(k * 1.257) * 0.075 * s, 0, { size: [1, 1, 0.42], line: false });
      b.pole("#FFD04F", 0.011 * s, 0.014 * s, 0.13 * s, 0, 0.01, 0.07 * s, { turn: [Math.PI / 2 - 0.25, 0, 0], line: false });
    });
    else around(17, 0.45, 0.66, 0.8, () => {
      for (let k = 0; k < 5; k++) ball("#FFFDF2", 0.042 * s, Math.sin(k * 1.257) * 0.046 * s, Math.cos(k * 1.257) * 0.046 * s, 0, { size: [1, 1, 0.5], line: false });
      ball("#FFC247", 0.024 * s, 0, 0, 0.02 * s, { line: false });
    });
  }

  function make(yard, isPhone) {
    const { builder } = Room3D;
    const { scene, dog, solid } = yard;
    const COUNT = isPhone ? 16 : 24;  // how many plants at a time
    const group = new T.Group();
    group.visible = false;
    scene.add(group);

    // Shapes are made once and used by every plot.
    const shared = new Map();
    function copyOf(name, draw) {
      if (!shared.has(name)) {
        const b = builder(isPhone);
        draw(b);
        shared.set(name, b.finish({ material: solid, whole: true }).children.map(({ geometry, material, castShadow }) => ({ geometry, material, castShadow })));
      }
      const all = new T.Group();
      shared.get(name).forEach(({ geometry, material, castShadow }) => {
        const mesh = new T.Mesh(geometry, material);
        mesh.castShadow = mesh.receiveShadow = castShadow;
        all.add(mesh);
      });
      return all;
    }

    // ---------- The fence around the garden, with a gate ----------
    const b = builder(isPhone);
    const post = (x, z, i) => b.pole(i % 3 ? "#DDB25F" : "#CB9C4B", 0.055, 0.055, 1.05 + i % 2 * 0.1, x, GROUND + 0.52, z, { line: false });
    [-1, 1].forEach((side) => {
      for (let i = 0; i < 40; i++) post(side * 9.9, -0.6 + i * 0.61, i);
      for (let i = 0; i < 14; i++) post(side * (1.5 + i * 0.62), 23.4, i);
      [0.32, 0.8].forEach((y) => {
        b.pole("#B98A40", 0.045, 0.045, 24.2, side * 9.82, GROUND + y, 11.4, { turn: [Math.PI / 2, 0, 0] });
        b.pole("#B98A40", 0.045, 0.045, 8.5, side * 5.6, GROUND + y, 23.32, { turn: [0, 0, Math.PI / 2] });
      });
      b.pole("#A5673D", 0.09, 0.1, 2.5, side * 1.12, GROUND + 1.25, 23.4);
    });
    b.box("#A5673D", 2.9, 0.16, 0.2, 0, GROUND + 2.45, 23.4);
    b.box("#7A4529", 2.4, 0.1, 0.14, 0, GROUND + 2.15, 23.4);
    // A watering can and a basket of soil beside the path
    b.at(-1.05, GROUND, 18.7, 0.7, () => {
      b.pole("#4F9AA8", 0.13, 0.15, 0.26, 0, 0.14, 0);
      b.pole("#4F9AA8", 0.022, 0.03, 0.34, 0.24, 0.2, 0, { turn: [0, 0, -0.9] });
      b.pole("#6FB6C2", 0.06, 0.04, 0.05, 0.38, 0.31, 0, { turn: [0, 0, -0.9] });
      b.ring("#3F7F8C", 0.12, 0.018, -0.08, 0.28, 0);
    });
    b.at(1.15, GROUND, 19.1, 0, () => {
      b.pole("#C98742", 0.24, 0.18, 0.22, 0, 0.11, 0);
      b.ring("#E2A254", 0.24, 0.025, 0, 0.22, 0, { turn: [Math.PI / 2, 0, 0] });
      b.ball("#6E4527", 0.21, 0, 0.2, 0, { size: [1, 0.4, 1], line: false });
    });
    const fence = b.finish({ material: solid });
    group.add(fence);

    // ---------- The plots ----------
    // All the signs are written on one big picture, each in its own part.
    const ACROSS = 4, WIDE = 512, HIGH = 320, DOWN = Math.ceil(COUNT / ACROSS);
    const page = document.createElement("canvas");
    page.width = ACROSS * WIDE;
    page.height = DOWN * HIGH;
    const pen = page.getContext("2d");
    const words = new T.CanvasTexture(page);
    words.colorSpace = T.SRGBColorSpace;
    words.anisotropy = 4;
    const paper = new T.MeshLambertMaterial({ map: words });
    const far = new T.Color("#35E065").multiplyScalar(0.9), close = new T.Color("#FFD23A").multiplyScalar(1.6);

    const plots = PLOTS.slice(0, COUNT).map(({ x, z }, i) => {
      const all = new T.Group();
      all.position.set(x, GROUND, z);
      all.rotation.y = -x * 0.055;
      all.add(copyOf("soil", (b) => {
        b.ball("#7A4B2A", 0.52, 0, 0, 0, { size: [1, 0.2, 0.82] });
        b.ball("#8F5B35", 0.36, 0.02, 0.05, 0, { size: [1, 0.2, 0.8], line: false });
        [[-0.4, 0.2], [0.42, 0.12], [-0.3, -0.3], [0.33, -0.28]].forEach(([dx, dz]) => b.ball("#B9A98E", 0.07, dx, 0.03, dz, { size: [1.2, 0.7, 1] }));
      }));
      const sign = new T.Group();
      sign.position.set(0, 0, 0.5);
      sign.add(copyOf("sign", (b) => {
        [-0.3, 0.3].forEach((dx) => b.pole("#7A4529", 0.028, 0.032, 0.55, dx, 0.2, -0.045));
        b.box("#A5673D", 1.1, 0.72, 0.05, 0, 0.55, -0.012, { turn: [-0.16, 0, 0] });
      }));
      const edge = new T.Mesh(new T.BoxGeometry(1.15, 0.77, 0.035), new T.MeshBasicMaterial());
      edge.position.set(0, 0.55, -0.014);
      edge.rotation.x = -0.16;
      const face = new T.PlaneGeometry(1.0, 0.625), uv = face.attributes.uv;
      for (let n = 0; n < uv.count; n++) uv.setXY(n, (i % ACROSS + uv.getX(n)) / ACROSS, 1 - (Math.floor(i / ACROSS) + 1 - uv.getY(n)) / DOWN);
      const board = new T.Mesh(face, paper);
      board.position.set(0, 0.555, 0.019);
      board.rotation.x = -0.16;
      board.receiveShadow = true;
      sign.add(edge, board);
      all.add(sign);
      group.add(all);
      const thing = {
        name: `plot${i}`, post: null, reach: 2.7, light: 0,
        spot: new T.Vector3(x, GROUND + 0.75, z + 0.4),
        box: new T.Mesh(new T.BoxGeometry(1.15, 1.45, 1.2))
      };
      thing.box.position.set(x, GROUND + 0.72, z + 0.12);
      return { all, sign, edge, thing, i, plant: null, grown: 1, x, z };
    });

    // Breaks the words into lines that fit on the sign.
    function write(i, post) {
      const left = i % ACROSS * WIDE, top = Math.floor(i / ACROSS) * HIGH;
      pen.fillStyle = "#FFF3DC";
      pen.fillRect(left, top, WIDE, HIGH);
      pen.fillStyle = "#F1DDB4";
      pen.fillRect(left, top + HIGH - 62, WIDE, 62);
      pen.textAlign = "center";
      pen.textBaseline = "middle";
      let size = 62, lines = [];
      do {
        size -= 4;
        pen.font = `700 ${size}px "Londrina Solid", "Arial Narrow", sans-serif`;
        lines = [""];
        post.text.split(" ").forEach((word) => {
          const longer = `${lines.at(-1)} ${word}`.trim();
          if (pen.measureText(longer).width <= WIDE - 44 || !lines.at(-1)) lines[lines.length - 1] = longer;
          else lines.push(word);
        });
      } while (size > 34 && lines.length * size * 1.08 > HIGH - 84);
      const most = Math.floor((HIGH - 76) / (size * 1.08));
      if (lines.length > most) { lines.length = most; lines[most - 1] = `${lines[most - 1].replace(/.{2}$/, "")}...`; }
      pen.fillStyle = "#4F2B1B";
      lines.forEach((line, n) => pen.fillText(line, left + WIDE / 2, top + (HIGH - 58) / 2 + (n - (lines.length - 1) / 2) * size * 1.08, WIDE - 30));
      pen.font = '600 36px "Londrina Solid", "Arial Narrow", sans-serif';
      pen.fillStyle = "#7A4529";
      pen.fillText(post.isExample ? t("example") : writer(post), left + WIDE / 2, top + HIGH - 29, WIDE - 40);
    }

    // ---------- Showing the posts ----------
    let posts = [], first = 0;
    const things = [];
    const door = { name: "door", title: "menuSala", reach: 5, light: 0, spot: new T.Vector3(0, 1.95, 4.1), box: new T.Mesh(new T.BoxGeometry(1.8, 2.5, 0.6)) };
    door.box.position.set(0, 1.15, 3.9);
    const pal = { name: "dog", reach: 2.6, light: 0, spot: new T.Vector3(dog.position.x, GROUND + 0.9, dog.position.z), box: new T.Mesh(new T.BoxGeometry(1.1, 1.8, 1.1)) };
    pal.box.position.set(dog.position.x, GROUND + 0.85, dog.position.z);
    [...plots.map((plot) => plot.thing), door, pal].forEach((thing) => { thing.box.thing = thing; thing.box.updateMatrixWorld(); });

    function draw(newest) {
      const shown = posts.slice(first, first + COUNT);
      plots.forEach((plot, i) => {
        const post = shown[i] ?? null;
        plot.all.visible = Boolean(post);
        plot.thing.post = post;
        if (!post) return;
        const age = post.isExample ? 20 : Dates.daysBetween(post.day, Dates.today());
        const size = age >= 14 ? 3 : age >= 3 ? 2 : 1;
        if (plot.plant) plot.all.remove(plot.plant);
        plot.plant = copyOf(`${size === 1 ? "sprout" : post.plant}${size}`, (b) => makePlant(b, post.plant, size));
        plot.plant.position.set(0, 0.06, -0.12);
        plot.plant.rotation.y = i * 1.7;
        plot.all.add(plot.plant);
        plot.grown = post.id === newest ? 0 : 1;
        write(i, post);
      });
      words.needsUpdate = true;
      things.splice(0, things.length, ...plots.filter((plot) => plot.thing.post).map((plot) => plot.thing), door, pal);
    }

    let bark = 0;
    return {
      group, things, dog, title: Play3D.makeName(scene),
      get hasMore() { return posts.length > COUNT; },
      // Returns the plot of the new post, if there is one.
      show(list, newest) {
        posts = list;
        if (newest || first >= posts.length) first = 0;
        draw(newest);
        return newest ? plots.find((plot) => plot.thing.post?.id === newest) : null;
      },
      next() {
        first = first + COUNT < posts.length ? first + COUNT : 0;
        draw();
      },
      isBlocked: (x, z) => Math.abs(x) > EDGE.side || z < EDGE.back || z > EDGE.front,
      // Plants gently push you to the side, so you never get stuck.
      push(me) {
        const round = (x, z, r) => {
          const dx = me.x - x, dz = me.z - z, away = Math.hypot(dx, dz) || 0.001;
          if (away < r) { me.x = x + dx / away * r; me.z = z + dz / away * r; }
        };
        plots.forEach(({ all, x, z }) => { if (all.visible) round(x, z + 0.15, 0.78); });
        round(dog.position.x, dog.position.z, 0.85);
      },
      pet() {
        bark = 1;
        Sound.once("arf");
      },
      // Returns true while something still changes its shadow.
      step(seconds, time, isCalm) {
        let isGrowing = false;
        plots.forEach((plot) => {
          if (!plot.all.visible) return;
          const { light } = plot.thing;
          plot.edge.material.color.copy(far).lerp(close, light);
          plot.sign.scale.setScalar(1 + light * 0.09);
          if (plot.grown < 1) { plot.grown = isCalm ? 1 : Math.min(1, plot.grown + seconds / 1.3); isGrowing = true; }
          const g = plot.grown - 1, size = 1 + 2.7 * g ** 3 + 1.7 * g ** 2;  // a little too big, then just right
          plot.plant.scale.set(size, size * (1 + (isCalm ? 0 : light * 0.05 * Math.sin(time * 7))), size);
          plot.plant.rotation.z = isCalm ? 0 : Math.sin(time * 1.3 + plot.i * 1.7) * 0.03;
        });
        bark = Math.max(0, bark - seconds * 1.5);
        dog.position.y = GROUND + (isCalm ? 0 : Math.abs(Math.sin(bark * Math.PI * 2)) * 0.2);
        return isGrowing || bark > 0;
      }
    };
  }

  return { make };
})();
