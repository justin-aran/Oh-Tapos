// Builds the 3D sala. Nothing here is a downloaded model: every object is
// put together from simple shapes. One unit is one meter.
// x goes left to right, y goes up, and the back wall is at z = -3.4.

const Room3D = (() => {
  const T = THREE;
  const LINE = "#4B2A1C";
  const WOOD = "#A5673D", DARK = "#7A4529", CREAM = "#FFF3DC";
  const CORAL = "#F57F66", MANGO = "#FFC247", TEAL = "#4F9AA8", LEAF = "#7DBB4C";

  // Corners and the bottoms of things get less light, as in a real room.
  function grounded(material) {
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 roomAt; varying vec3 roomFace;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
          roomAt = (modelMatrix * vec4(position, 1.0)).xyz;
          roomFace = mat3(modelMatrix) * normal;`);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>
          varying vec3 roomAt; varying vec3 roomFace;
          float corner(float far, float facing) { return mix(1.0, mix(0.42, 1.0, smoothstep(-0.05, 0.75, far)), 1.0 - facing); }`)
        .replace("#include <aomap_fragment>", `
          vec3 facing = abs(normalize(roomFace));
          float dim = corner(4.0 - abs(roomAt.x), facing.x) * corner(min(roomAt.z + 3.4, 3.6 - roomAt.z), facing.z)
            * corner(roomAt.y, facing.y) * corner(3.0 - roomAt.y, facing.y);
          reflectedLight.indirectDiffuse *= dim;
          reflectedLight.indirectSpecular *= dim;
          reflectedLight.directDiffuse *= mix(1.0, dim, 0.3);`);
    };
    material.customProgramCacheKey = () => "grounded";
    return material;
  }

  // ---------- Wind ----------
  // Soft things carry a "wind" for every corner: which way it blows, and how far
  // in meters. The graphics chip does the moving, so it costs almost nothing.
  const windTime = { value: 0 };
  const WIND = `vec3 blow(vec3 at, vec3 wind) {
    float slow = sin(time * 0.95 + at.x * 0.9 + at.z * 0.7), quick = sin(time * 2.4 + at.y * 3.2 + at.x * 4.1 + at.z * 3.3);
    return wind * (0.62 + 0.42 * slow + 0.2 * quick);
  }`;
  function windy(material) {
    const before = material.onBeforeCompile, key = material.customProgramCacheKey();
    material.onBeforeCompile = (shader, renderer) => {
      before.call(material, shader, renderer);
      shader.uniforms.time = windTime;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\nattribute vec3 wind; uniform float time;\n${WIND}`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>
          vec3 blown = blow(position, wind);
          transformed += blown;`);
      // Where the cloth swings toward you, it catches a little more light.
      if (material.vertexColors) shader.vertexShader = shader.vertexShader
        .replace("#include <project_vertex>", "#include <project_vertex>\nvColor.rgb *= 1.0 + 1.1 * (length(blown) - 0.62 * length(wind));");
    };
    material.customProgramCacheKey = () => `windy ${key}`;
    return material;
  }

  // Phones get a simpler material: the same light and shadows, but no reflections.
  let solid, isLight = false;

  // An outline: the same shape, slightly bigger. "wide" is how much bigger.
  const outline = (color, wide, more) => new T.ShaderMaterial({
    side: T.BackSide,
    uniforms: { color: { value: new T.Color(color) }, wide: { value: wide }, time: windTime },
    vertexShader: `uniform float wide, time; attribute vec3 wind;
    ${WIND}
    void main() {
      vec4 seen = modelViewMatrix * vec4(position + blow(position, wind), 1.0);
      seen.xyz += normalize(normalMatrix * normal) * wide * clamp(-seen.z, 0.7, 6.0);
      gl_Position = projectionMatrix * seen;
    }`,
    fragmentShader: "uniform vec3 color;\nvoid main() { gl_FragColor = vec4(color, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}",
    ...more
  });
  const thinLine = outline(LINE, 0.0022);

  // ---------- Things you can open ----------
  // Each has a green outline that turns yellow when you come near. The outline
  // is drawn only around the thing and not on it, using the "stencil": while a
  // thing is drawn, its number is written down for every dot that it covers.
  const things = {};  // name: { number, material (of its outline) }
  function thingNamed(name) {
    if (!things[name]) {
      const number = Object.keys(things).length + 1;
      things[name] = {
        number,
        material: outline("#3DFF6E", 0.0052, {
          side: T.DoubleSide, stencilWrite: true, stencilRef: number, stencilFunc: T.NotEqualStencilFunc,
          stencilFail: T.KeepStencilOp, stencilZFail: T.KeepStencilOp, stencilZPass: T.KeepStencilOp
        })
      };
    }
    return things[name];
  }
  // Makes a mesh part of a thing.
  function belongs(mesh, name) {
    const own = (material) => {
      const copy = material.clone();
      copy.onBeforeCompile = material.onBeforeCompile;  // clone() leaves these out
      copy.customProgramCacheKey = material.customProgramCacheKey;
      return Object.assign(copy, { stencilWrite: true, stencilRef: thingNamed(name).number, stencilFunc: T.AlwaysStencilFunc, stencilZPass: T.ReplaceStencilOp });
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(own) : own(mesh.material);
    mesh.renderOrder = 1;
    return mesh;
  }

  // Which way each corner moves to make the outline. Every side of a corner
  // counts the same, or thin things like paper would get no outline.
  function pointOutward(shape) {
    const spots = shape.attributes.position, index = shape.index.array;
    const sides = Array.from({ length: spots.count }, () => []);
    const [a, b, c] = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
    for (let i = 0; i < index.length; i += 3) {
      const corners = [index[i], index[i + 1], index[i + 2]];
      a.fromBufferAttribute(spots, corners[0]);
      b.fromBufferAttribute(spots, corners[1]).sub(a);
      c.fromBufferAttribute(spots, corners[2]).sub(a);
      const side = b.cross(c).normalize();
      if (side.lengthSq() < 0.5) continue;
      corners.forEach((n) => { if (!sides[n].some((one) => one.dot(side) > 0.98)) sides[n].push(side.clone()); });
    }
    const normals = new Float32Array(spots.count * 3);
    sides.forEach((all, n) => all.reduce((sum, one) => sum.add(one), new T.Vector3()).normalize().toArray(normals, n * 3));
    shape.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  }

  // Sorts shapes by where they are in the room: 3 columns and 3 rows
  function areas(pieces) {
    const found = new Map();
    pieces.forEach((piece) => {
      piece.computeBoundingBox();
      const { min, max } = piece.boundingBox;
      const third = (a, b) => ((a + b) / 2 < -1.4 ? 0 : (a + b) / 2 < 1.4 ? 1 : 2);
      const area = `${third(min.x, max.x)}${third(min.z, max.z)}`;
      if (!found.has(area)) found.set(area, []);
      found.get(area).push(piece);
    });
    return found;
  }

  // Small balls need fewer sides to look round.
  const roundness = (r) => (r < 0.018 ? [6, 4] : r < 0.05 ? [8, 6] : r < 0.08 ? [12, 8] : [18, 12]);

  // Shapes of the same size are made once and then copied, outline included.
  // Working out an outline takes long, so this saves most of the loading time.
  const ready = new Map();
  function once(make, ...sizes) {
    const key = make.name + sizes.map((n) => n.toFixed(4)).join();
    if (!ready.has(key)) ready.set(key, make(...sizes));
    return ready.get(key);
  }
  const boxShape = (w, h, d, round) => new T.RoundedBoxGeometry(w, h, d, 1, round);
  const poleShape = (top, bottom, h) => new T.CylinderGeometry(top, bottom, h, Math.max(top, bottom) > 0.06 ? 20 : 10);
  const ballShape = (around, down) => new T.SphereGeometry(1, around, down);
  const ringShape = (r, thick) => new T.TorusGeometry(r, thick, thick > 0.015 ? 6 : 4, r > 0.15 ? 26 : 16);
  function edgeOf(shape) {
    if (shape.userData.edge) return shape.userData.edge;
    let edge = shape.clone();
    edge.deleteAttribute("uv");
    edge.deleteAttribute("normal");
    if (!edge.index) edge.setIndex([...Array(edge.attributes.position.count).keys()]);
    edge = T.mergeVertices(edge, 0.0005);
    pointOutward(edge);
    shape.userData.edge = edge;
    return edge;
  }

  // Collects shapes and joins them, so phones have less to draw.
  // "light" leaves out the thin brown lines, for phones.
  // "soft" is for things that move in the wind: then every shape may have
  // wind: (x, y, z) => [x, y, z], the way it blows at that spot of the room.
  function builder(light = isLight, soft = false) {
    const shapes = [], edges = [];
    let owner = null;  // the thing being made now, if any
    let place = new T.Matrix4();

    function add(shape, color, x = 0, y = 0, z = 0, { turn = [0, 0, 0], size = [1, 1, 1], line = true, body = true, wind } = {}) {
      const move = new T.Matrix4().compose(new T.Vector3(x, y, z),
        new T.Quaternion().setFromEuler(new T.Euler(...turn)), new T.Vector3(...size)).premultiply(place);
      let piece = shape.clone();
      piece.deleteAttribute("uv");
      if (!piece.index) piece.setIndex([...Array(piece.attributes.position.count).keys()]);
      piece.applyMatrix4(move);
      const tint = new T.Color(color);
      const count = piece.attributes.position.count;
      const colors = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) tint.toArray(colors, i * 3);
      piece.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
      piece.owner = owner;
      const soften = (one) => {
        if (!soft) return;
        const at = one.attributes.position, blows = new Float32Array(at.count * 3);
        if (wind) for (let i = 0; i < at.count; i++) blows.set(wind(at.getX(i), at.getY(i), at.getZ(i)), i * 3);
        one.setAttribute("wind", new T.BufferAttribute(blows, 3));
      };
      soften(piece);
      if (body) shapes.push(piece);
      if (!line || (light && !owner)) return;  // phones skip the thin brown lines
      const edge = edgeOf(shape).clone();
      edge.applyMatrix4(move);
      soften(edge);
      edge.owner = owner;
      edges.push(edge);
    }

    return {
      add,
      box: (color, w, h, d, x, y, z, options = {}) =>
        add(once(boxShape, w, h, d, Math.min(options.round ?? 0.02, w / 2.1, h / 2.1, d / 2.1)), color, x, y, z, options),
      pole: (color, top, bottom, h, x, y, z, options) => add(once(poleShape, top, bottom, h), color, x, y, z, options),
      ball: (color, r, x, y, z, options) => add(once(ballShape, ...roundness(r)), color, x, y, z, { ...options, size: (options?.size ?? [1, 1, 1]).map((n) => n * r) }),
      ring: (color, r, thick, x, y, z, options) => add(once(ringShape, r, thick), color, x, y, z, options),
      // Everything added inside "make" is moved and turned together.
      at(x, y, z, turnY, make) {
        const before = place;
        place = before.clone().multiply(new T.Matrix4().makeRotationY(turnY).setPosition(x, y, z));
        make();
        place = before;
      },
      // Everything added inside "make" is part of something you can open.
      thing(name, make) {
        owner = name;
        make();
        owner = null;
      },
      // "whole" joins everything into one shape instead of area by area.
      finish({ shadows = true, material = solid, whole = false } = {}) {
        const group = new T.Group();
        const join = (pieces, material) => {
          const mesh = new T.Mesh(T.mergeGeometries(pieces), material);
          group.add(mesh);
          return mesh;
        };
        const plain = (pieces) => pieces.filter((piece) => !piece.owner);
        // Joined area by area, so the parts of the room behind you are skipped.
        (whole ? [plain(shapes)] : areas(plain(shapes))).forEach((pieces) => {
          if (!pieces.length) return;
          const mesh = join(pieces, material);
          mesh.castShadow = mesh.receiveShadow = shadows;
        });
        (whole ? [plain(edges)] : areas(plain(edges))).forEach((pieces) => { if (pieces.length) join(pieces, thinLine); });
        // Each thing is separate, with its own outline.
        new Set([...shapes, ...edges].map((piece) => piece.owner).filter(Boolean)).forEach((name) => {
          const mine = (pieces) => pieces.filter((piece) => piece.owner === name);
          if (mine(shapes).length) {
            const mesh = belongs(join(mine(shapes), solid), name);
            mesh.castShadow = mesh.receiveShadow = shadows;
          }
          join(mine(edges), thingNamed(name).material).renderOrder = 2;
        });
        return group;
      }
    };
  }

  // A picture drawn by code, used as a surface
  function paint(w, h, draw, repeat) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    draw(canvas.getContext("2d"), w, h);
    const picture = new T.CanvasTexture(canvas);
    picture.colorSpace = T.SRGBColorSpace;
    picture.anisotropy = 4;
    if (repeat) {
      picture.wrapS = picture.wrapT = T.RepeatWrapping;
      picture.repeat.set(...repeat);
    }
    return picture;
  }

  // The same "random" numbers every time, so the room never changes
  let seed = 7;
  const random = (from, to) => { seed = seed * 16807 % 2147483647; return from + seed / 2147483647 * (to - from); };

  // What each season looks like outside, and its light:
  // land is the color of the light on the neighborhood, beam is the sun or moon through the window, air is the light everywhere, lamp is the lamp
  const SEASONS = {
    salubong: { land: "#6F7FBE", sky: ["#1D2B57", "#4A5596", "#C77A86"], beam: "#8FB4FF", power: 2.6, air: "#C9AFC0", airPower: 1.1, lamp: 1 },
    simbang: { land: "#B596BC", sky: ["#2B2F6B", "#7E5BA0", "#F2A07B"], beam: "#FFB59A", power: 2.6, air: "#D0B2C0", airPower: 1.15, lamp: 1 },
    semana: { land: "#FFE2B4", sky: ["#E9A35B", "#F6CF8D", "#FBE6BC"], beam: "#FFC36B", power: 6.5, air: "#FFE2B4", airPower: 1.7, lamp: 0.6, isDay: true },
    tagaraw: { land: "#FFFFFF", sky: ["#5FC1E6", "#A9E0EE", "#D9F3F3"], beam: "#FFF1C9", power: 7.5, air: "#E4F0F2", airPower: 2, lamp: 0.5, isDay: true },
    tagulan: { land: "#B4C2C6", isGray: true, sky: ["#6E828F", "#93A6AE", "#B4C2C4"], beam: "#C4D8E2", power: 1.7, air: "#BCCBD2", airPower: 1.4, lamp: 0.95, isDay: true },
    undas: { land: "#666CA6", sky: ["#171B38", "#3C3560", "#7A4A5C"], beam: "#7C93E0", power: 1.9, air: "#A890B0", airPower: 0.85, lamp: 0.8 }
  };

  // In dark mode the lights are off and it is night outside, whatever the season.
  // To make the dark sala lighter or darker, change these two powers.
  const DARK_MODE = { land: "#46558F", sky: ["#101A3C", "#26315F", "#4B4A78"], beam: "#8FB4FF", power: 2.4, air: "#A7A4D6", airPower: 1.5 };

  const pictures = {
    // Woven bamboo wall
    sawali: () => paint(192, 192, (c) => {
      c.scale(4, 4);
      c.fillStyle = "#DDB478";
      c.fillRect(0, 0, 48, 48);
      c.lineCap = "round";
      const strokes = (color, width, shift) => {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.beginPath();
        [4, 12, 20].forEach((n) => {
          c.moveTo(3, n + shift); c.lineTo(21, n + shift);
          c.moveTo(27, n + 24 + shift); c.lineTo(45, n + 24 + shift);
          c.moveTo(n + 24 + shift, 3); c.lineTo(n + 24 + shift, 21);
          c.moveTo(n + shift, 27); c.lineTo(n + shift, 45);
        });
        c.stroke();
      };
      strokes("#C2935A", 3, 0);
      strokes("#F0D09A", 1.4, -2);
    }, [3, 3]),

    planks: (color, dark, repeat) => paint(512, 512, (c) => {
      c.fillStyle = color;
      c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 4; i++) {
        c.fillStyle = `rgb(255 220 170 / ${random(0, 0.12)})`;
        c.fillRect(i * 128, 0, 128, 512);
        c.strokeStyle = dark;
        c.globalAlpha = 0.3;
        c.lineWidth = 3;
        for (let j = 0; j < 7; j++) {
          const x = i * 128 + random(16, 112), y = random(0, 420);
          c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + random(-8, 8), y + 40, x, y + random(50, 90)); c.stroke();
        }
        c.globalAlpha = 1;
        c.fillStyle = dark;
        c.fillRect(i * 128, 0, 5, 512);
        c.fillRect(i * 128, 90 + i * 113, 128, 5);
      }
    }, repeat),

    capiz: (across, down) => paint(64 * across, 64 * down, (c, w, h) => {
      c.fillStyle = "#7A4529";
      c.fillRect(0, 0, w, h);
      for (let x = 0; x < across; x++) for (let y = 0; y < down; y++) {
        c.fillStyle = (x + y) % 3 ? "#FFF1CF" : "#FFE9B8";
        c.fillRect(x * 64 + 5, y * 64 + 5, 54, 54);
        c.strokeStyle = "rgb(255 255 255 / 0.8)";
        c.lineWidth = 7;
        c.beginPath(); c.moveTo(x * 64 + 16, y * 64 + 46); c.lineTo(x * 64 + 44, y * 64 + 16); c.stroke();
      }
    }),

    // The banig, a woven mat
    banig: () => paint(1024, 768, (c, w, h) => {
      c.fillStyle = "#F2D79B";
      c.fillRect(0, 0, w, h);
      const colors = ["#D9604A", "#4F9AA8", "#E9A23B", "#7E9E45"], s = 64;
      for (let x = 0; x < 16; x++) for (let y = 0; y < 12; y++) {
        const cx = x * s + s / 2, cy = y * s + s / 2, r = (x + y) % 2 ? 28 : 10;
        c.fillStyle = (x + y) % 2 ? colors[(x + y * 3) % 4] : "#C99A52";
        c.beginPath(); c.moveTo(cx, cy - r); c.lineTo(cx + r, cy); c.lineTo(cx, cy + r); c.lineTo(cx - r, cy); c.fill();
      }
      c.globalAlpha = 0.14;
      c.strokeStyle = "#7A4529";
      c.lineWidth = 2;
      for (let i = 0; i < w; i += 16) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); }
      c.globalAlpha = 1;
      c.strokeStyle = "#B4513D";
      c.lineWidth = 22;
      c.strokeRect(20, 20, w - 40, h - 40);
    }),

    rain: () => paint(256, 256, (c) => {
      c.strokeStyle = "rgb(225 243 248 / 0.75)";
      c.lineWidth = 2;
      for (let i = 0; i < 46; i++) {
        const x = random(0, 256), y = random(0, 226);
        c.beginPath(); c.moveTo(x, y); c.lineTo(x - 5, y + 28); c.stroke();
      }
    }, [7, 3.5]),

    burst: () => paint(128, 128, (c) => {
      c.translate(64, 64);
      c.lineCap = "round";
      c.strokeStyle = "#fff";
      c.lineWidth = 3;
      for (let i = 0; i < 18; i++) {
        c.rotate(Math.PI / 9);
        c.beginPath(); c.moveTo(0, 18 + i % 2 * 8); c.lineTo(0, 50 + i % 2 * 8); c.stroke();
      }
    }),

    glow: () => paint(128, 128, (c) => {
      const light = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      light.addColorStop(0, "rgb(255 220 140 / 0.75)"); light.addColorStop(0.4, "rgb(255 190 90 / 0.22)"); light.addColorStop(1, "rgb(255 180 80 / 0)");
      c.fillStyle = light;
      c.fillRect(0, 0, 128, 128);
    }),

    calendar: () => paint(256, 352, (c) => {
      c.fillStyle = "#FFFDF4"; c.fillRect(0, 0, 256, 352);
      c.fillStyle = "#C93D33"; c.fillRect(0, 0, 256, 84);
      c.fillStyle = "#fff"; c.font = '700 60px "Londrina Solid", sans-serif'; c.textAlign = "center"; c.fillText("2027", 128, 64);
      c.font = '700 28px "Londrina Solid", sans-serif';
      for (let day = 1; day <= 31; day++) {
        const spot = day + 4;
        c.fillStyle = spot % 7 === 0 ? "#B5281F" : LINE;
        c.fillText(day, 26 + spot % 7 * 34, 126 + Math.floor(spot / 7) * 41);
      }
    })
  };

  // Soft dark shapes where furniture meets the floor
  const smudge = (w, h, draw) => paint(w, h, (c) => {
    // The shapes are drawn outside the picture, and only their soft shadows land in it.
    c.shadowColor = "rgb(30 12 8 / 0.75)";
    c.shadowOffsetX = 4000;
    c.translate(-4000, 0);
    draw(c);
  });

  async function build(scene, renderer, isPhone, breathe) {
    isLight = isPhone;
    solid = grounded(isPhone ? new T.MeshLambertMaterial({ vertexColors: true }) : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.58 }));
    const lively = [];  // functions that move something a little: (seconds) => {}
    const lamps = [];   // functions that make a lamp less bright: 1 is on, 0 is off
    const walls = [];   // floor areas you cannot walk through: [left, back, right, front]
    const low = [];     // the same for a rolling ball and the cat: under the table, only its legs are in the way
    const stops = (x, z, w, d, isLow = true, isWall = true) => {
      const now = [x - w / 2, z - d / 2, x + w / 2, z + d / 2];
      if (isWall) walls.push(now);
      if (isLow) low.push(now);
      moving?.boxes.push({ now, home: [...now], isWall });
    };

    // Furniture you can move (js/sala3d-move.js). Everything made between piece() and
    // pieceDone() becomes one group, which turns around the spot x, z.
    const pieces = {};
    let moving = null, b, cloth;
    function piece(name, x, z) {
      const group = new T.Group(), inner = new T.Group();
      group.position.set(x, 0, z);
      inner.position.set(-x, 0, -z);  // so everything inside still counts from the middle of the room
      group.add(inner);
      scene.add(group);
      moving = pieces[name] = { group, inner, x, z, homeX: x, homeZ: z, quarter: 0, boxes: [], rest: [b, cloth] };
      b = builder();
      cloth = builder(undefined, true);
    }
    function pieceDone() {
      moving.inner.add(b.finish({ whole: true }));
      const hanging = cloth.finish({ whole: true, material: soft() });
      hanging.children.forEach((mesh) => { mesh.castShadow = false; });
      moving.inner.add(hanging);
      [b, cloth] = moving.rest;
      delete moving.rest;
      moving = null;
    }

    // A cut gem with six sides: a short top, a belt, and a long point below. Each side has its own gold.
    const MARKER = 1.74;  // how high it floats, in meters
    function gemShape() {
      const golds = ["#FFD23A", "#F7A80C", "#D97F06", "#FFBE1C", "#FFE680", "#C96F04"].map((color) => new T.Color(color));
      const spots = [], colors = [];
      const ring = (r, y) => Array.from({ length: 6 }, (n, i) => [Math.cos(i * Math.PI / 3) * r, y, Math.sin(i * Math.PI / 3) * r]);
      const rows = [ring(0.05, 0.15), ring(0.115, 0.06), ring(0.115, 0.025), ring(0, -0.2)];
      const side = (color, ...corners) => corners.forEach((corner) => { spots.push(...corner); colors.push(color.r, color.g, color.b); });
      for (let i = 0; i < 6; i++) {
        const next = (i + 1) % 6;
        side(golds[4], [0, 0.15, 0], rows[0][next], rows[0][i]);
        rows.slice(1).forEach((low, row) => {
          const high = rows[row], color = golds[(i + row * 2) % 6];
          side(color, high[i], high[next], low[i], low[i], high[next], low[next]);
        });
      }
      const shape = new T.BufferGeometry();
      shape.setAttribute("position", new T.Float32BufferAttribute(spots, 3));
      shape.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
      return shape;
    }

    function surface(shape, material, x, y, z, turn = [0, 0, 0], shadows = true) {
      const mesh = new T.Mesh(shape, material);
      mesh.position.set(x, y, z);
      mesh.rotation.set(...turn);
      mesh.receiveShadow = shadows;
      (moving?.inner ?? scene).add(mesh);
      return mesh;
    }
    // The picture's light and dark parts also look raised and sunken.
    const matte = (map, more) => grounded(new T.MeshLambertMaterial({ map, ...(isPhone ? {} : { bumpMap: map, bumpScale: 1.4 }), ...more }));
    const shiny = (map, roughness) => (isPhone ? matte(map) : grounded(new T.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 1, roughness })));
    const bright = (map, more) => new T.MeshBasicMaterial({ map, ...more });

    // ---------- Light ----------
    // Three kinds of light: a little from everywhere, the lamp over the table,
    // and the sun or moon coming in through the back window.
    const air = new T.HemisphereLight("#FFFFFF", "#7A4A30", 1);
    scene.add(air);

    const LAMP = 5;
    const bulb = new T.SpotLight("#FFC88A", LAMP, 11, 1.22, 0.55, 1.25);
    bulb.castShadow = true;
    bulb.shadow.mapSize.setScalar(isPhone ? 1024 : 2048);
    Object.assign(bulb.shadow.camera, { near: 0.3, far: 8 });
    Object.assign(bulb.shadow, { bias: -0.002, normalBias: 0.02, radius: 3 });
    scene.add(bulb, bulb.target);
    // Some light also passes through the lamp's shell shade, onto the walls and ceiling.
    const shadeLight = new T.PointLight("#FFB469", 5, 9, 1.0);
    shadeLight.position.set(0, 2.2, -0.4);
    scene.add(shadeLight);

    // For every meter into the room, the light goes this far right and down.
    const SLANT = [0.3, -0.42];
    const outside = new T.DirectionalLight("#8FB4FF", 2);
    outside.position.set(-SLANT[0] * 6, 1.4 - SLANT[1] * 6, -7);
    outside.target.position.set(0, 1.4, -1);
    outside.castShadow = true;
    outside.shadow.mapSize.setScalar(isPhone ? 1024 : 2048);
    Object.assign(outside.shadow.camera, { left: -5.4, right: 5.4, top: 4.6, bottom: -4.6, near: 0.5, far: 14 });
    Object.assign(outside.shadow, { bias: -0.001, normalBias: 0.03, radius: 2 });
    scene.add(outside, outside.target);

    const screenLight = new T.PointLight("#FF7FA6", 1.5, 2.8, 1.6);
    screenLight.position.set(-2.55, 1.4, -0.6);
    // It is added with the videoke, but not on phones: one light less to work out.

    await breathe();
    // ---------- Floor, walls and ceiling ----------
    const wall = (width, height, holes) => {
      const shape = new T.Shape([[0, 0], [width, 0], [width, height], [0, height]].map((p) => new T.Vector2(p[0] - width / 2, p[1])));
      holes.forEach(([a, b, c, d]) => shape.holes.push(new T.Path([[a, b], [a, d], [c, d], [c, b]].map((p) => new T.Vector2(...p)))));
      return new T.ShapeGeometry(shape);
    };
    const sawali = matte(pictures.sawali());
    // Walls keep the light out, except through the windows.
    const blocks = (mesh) => {
      mesh.castShadow = true;
      mesh.material.shadowSide = T.DoubleSide;
    };
    surface(new T.PlaneGeometry(8, 7), shiny(pictures.planks("#B4774A", "#75402A", [3.2, 2.4]), 0.34), 0, 0, 0.1, [-Math.PI / 2, 0, 0]);
    surface(new T.PlaneGeometry(4.6, 3.4), shiny(pictures.banig(), 0.55), 0, 0.012, -0.3, [-Math.PI / 2, 0, 0]);
    blocks(surface(wall(8, 3, [[-0.8, 1.05, 0.8, 2.35]]), sawali, 0, 0, -3.4));
    blocks(surface(wall(7, 3, [[-2.1, 1.1, -0.9, 2.2]]), sawali, -4, 0, 0.1, [0, Math.PI / 2, 0]));
    const planks = pictures.planks("#A8683E", "#6E3C24", [1, 0.5]);
    blocks(surface(wall(7, 3, []), matte(planks), 4, 0, 0.1, [0, -Math.PI / 2, 0]));
    blocks(surface(wall(8, 3, [[-0.75, 0.001, 0.75, 2.3]]), sawali, 0, 0, 3.6, [0, Math.PI, 0]));
    blocks(surface(new T.PlaneGeometry(8, 7), grounded(new T.MeshLambertMaterial({ color: "#D9B888" })), 0, 3, 0.1, [Math.PI / 2, 0, 0], false));

    // The beam of light you can see in the air. It is worked out exactly from how
    // much of the beam each line of sight passes through, so it needs one shape only.
    const beam = new T.ShaderMaterial({
      side: T.BackSide, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
      uniforms: { color: { value: new T.Color() }, time: { value: 0 }, much: { value: 1 } },
      vertexShader: "varying vec3 seen; void main() { seen = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 color; uniform float time, much; varying vec3 seen;
      const vec2 slant = vec2(${SLANT[0].toFixed(3)}, ${SLANT[1].toFixed(3)});
      void main() {
        vec3 way = normalize(seen - cameraPosition), from = cameraPosition;
        // Pushed straight, the slanted beam is a simple box.
        vec3 a = vec3(from.xy - slant * (from.z + 3.3), from.z), b = vec3(way.xy - slant * way.z, way.z);
        vec3 one = (vec3(-0.8, 1.05, -3.3) - a) / b, two = (vec3(0.8, 2.35, 2.4) - a) / b;
        vec3 low = min(one, two), high = max(one, two);
        float enter = max(0.0, max(low.x, max(low.y, low.z))), leave = min(high.x, min(high.y, high.z));
        if (way.y < 0.0) leave = min(leave, -from.y / way.y);
        float through = max(0.0, leave - enter);
        vec3 middle = a + b * (enter + leave) * 0.5;
        float rays = 0.72 + 0.28 * sin(middle.x * 17.0 + sin(middle.y * 3.0 + time * 0.2) * 1.4);
        float fade = 1.0 - smoothstep(-2.6, 2.4, middle.z);
        gl_FragColor = vec4(color * through * rays * fade * much, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
    });
    const beamShape = new T.BoxGeometry(1.6, 1.3, 5.7);
    const corners = beamShape.attributes.position;
    for (let i = 0; i < corners.count; i++) {
      const deep = corners.getZ(i) + 2.85;
      corners.setXYZ(i, corners.getX(i) + SLANT[0] * deep, corners.getY(i) + 1.7 + SLANT[1] * deep, deep - 3.3);
    }
    const beamMesh = new T.Mesh(beamShape, beam);
    beamMesh.frustumCulled = false;
    beamMesh.renderOrder = 5;
    scene.add(beamMesh);
    lively.push((time) => { beam.uniforms.time.value = time; });
    // How strong the beam is: it starts at 0 while you walk in from the yard.
    function showBeam(much) {
      beam.uniforms.much.value = much;
      beamMesh.visible = much > 0;
    }

    await breathe();
    const view = await Outside3D.build(scene, lively, breathe);

    // Fireworks behind the window
    const burst = pictures.burst();
    const fireworks = new T.Group();
    scene.add(fireworks);
    [["#FFC247", -2.6, 6.2, 0], ["#FF8FA0", 3, 5.4, 1.7], ["#8FD8E8", 0.2, 7, 3.1]].forEach(([color, x, y, wait]) => {
      const spark = surface(new T.PlaneGeometry(4.6, 4.6),
        bright(burst, { color, transparent: true, depthWrite: false, blending: T.AdditiveBlending }), x, y, -20, undefined, false);
      spark.material.opacity = 0.6;
      fireworks.add(spark);
      lively.push((time) => {
        const part = (time + wait) % 4.6 / 1.7;
        spark.visible = part < 1;
        spark.scale.setScalar(0.15 + Math.min(1, part) ** 0.4);
        spark.material.opacity = Math.max(0, 1 - part) * 0.9;
      });
    });

    await breathe();
    // Rain, falling in front of the street
    const rain = new T.Group();
    const drops = bright(pictures.rain(), { transparent: true, depthWrite: false });
    [[0, -6.6, 0], [-7.1, 0, Math.PI / 2], [0, 6.8, Math.PI]].forEach(([x, z, turn]) =>
      rain.add(surface(new T.PlaneGeometry(14, 7), drops, x, 1.9, z, [0, turn, 0], false)));
    scene.add(rain);
    lively.push((time) => { drops.map.offset.y = time * 1.1 % 1; });

    // Candles on the window sill, for Undas
    const wax = builder();
    [-0.6, -0.36, -0.12, 0.12, 0.36, 0.6].forEach((x, i) => {
      const tall = 0.12 + i * 5 % 3 * 0.03;
      wax.pole("#FFF8E8", 0.022, 0.024, tall, x, 1.065 + tall / 2, -3.27);
      wax.ball("#FFB03A", 0.02, x, 1.095 + tall, -3.27, { size: [0.7, 1.6, 0.7], line: false });
    });
    const candles = wax.finish({ shadows: false });
    scene.add(candles);

    const softSpot = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, map: smudge(64, 64, (c) => { c.shadowBlur = 16; c.fillRect(17, 17, 30, 30); }) });
    await breathe();
    const soft = (more) => windy(grounded(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, ...more })));
    b = builder();
    cloth = builder(undefined, true);  // everything that moves in the wind
    lively.push((time) => { windTime.value = time; });

    // A curtain in soft folds, from x = left to right. "blow" is how far the wind lifts it.
    const curtain = (left, right, top, tall, color, hem, blow) => {
      const wide = right - left, middle = (left + right) / 2;
      // The cloth, and the colored hem below it
      [[0, 0.93, 8, color], [0.93, 1, 1, hem]].forEach(([from, to, rows, paint]) => {
        const shape = new T.PlaneGeometry(wide, (to - from) * tall, 24, rows);
        const at = shape.attributes.position;
        for (let i = 0; i < at.count; i++) {
          const across = at.getX(i) / wide + 0.5, down = (from + to) / 2 - at.getY(i) / tall;
          at.setZ(i, Math.sin(across * Math.PI * 8) * (0.016 + 0.012 * down));
        }
        shape.computeVertexNormals();
        cloth.add(shape, paint, middle, top - tall * (from + to) / 2, 0, { wind: blow, line: false });
      });
    };
    // How much of the wind each height gets: nothing at the rod, all of it at the hem
    const hang = (top, tall, far) => (y) => far * Math.max(0, (top - y) / tall) ** 1.4;
    const rod = (long, x, y, z, turn = 0) => b.at(x, y, z, turn, () => {
      b.pole(DARK, 0.014, 0.014, long, 0, 0, 0, { turn: [0, 0, Math.PI / 2] });
      [-1, 1].forEach((side) => b.ball(MANGO, 0.028, side * long / 2, 0, 0));
    });
    rod(2.1, 0, 2.47, -3.11);
    [[-0.98, -0.52], [0.52, 0.98]].forEach(([left, right]) => cloth.at(0, 0, -3.11, 0, () => {
      const push = hang(2.46, 1.5, 0.3);
      curtain(left, right, 2.46, 1.5, "#FFF1D6", CORAL, (x, y) => [push(y) * 0.2 * Math.sign(-x), 0, push(y)]);
    }));
    rod(1.7, -3.72, 2.32, 1.6, Math.PI / 2);
    [[-0.78, -0.36], [0.36, 0.78]].forEach(([left, right]) => cloth.at(-3.72, 0, 1.6, Math.PI / 2, () => {
      const push = hang(2.31, 1.34, 0.26);
      curtain(left, right, 2.31, 1.34, "#FFF1D6", TEAL, (x, y) => [push(y), 0, 0]);
    }));

    // Posts, beams and rails
    [[-3.95, -3.35], [3.95, -3.35], [-3.95, 3.55], [3.95, 3.55], [-1.3, -3.38], [1.3, -3.38]].forEach(([x, z]) => b.box(WOOD, 0.14, 3, 0.14, x, 1.5, z));
    [0.06, 0.92, 2.94].forEach((y, i) => {
      b.box(i ? WOOD : DARK, 7.9, 0.1, 0.08, 0, y, -3.37);
      [-3.97, 3.97].forEach((x) => { if (i !== 1 || x < 0) b.box(i ? WOOD : DARK, 0.08, 0.1, 6.9, x, y, 0.1); });
      if (i === 2) b.box(WOOD, 7.9, 0.1, 0.08, 0, y, 3.57);
    });
    [-2.2, 0.1, 2.2].forEach((z) => b.box(DARK, 7.95, 0.16, 0.14, 0, 2.9, z));

    // Windows
    b.thing("window", () => {
      b.box(WOOD, 2.6, 0.1, 0.16, 0, 2.4, -3.35);
      b.box(WOOD, 2.6, 0.09, 0.24, 0, 1.02, -3.31);
      [-0.78, 0.78].forEach((x) => b.box(DARK, 0.06, 1.3, 0.1, x, 1.7, -3.36));
      [-1.03, 1.03].forEach((x) => b.box(WOOD, 0.46, 1.28, 0.04, x, 1.7, -3.33, { body: false }));
    });
    b.box(WOOD, 0.16, 0.1, 2.3, -3.95, 2.25, 1.6);
    b.box(WOOD, 0.22, 0.09, 2.3, -3.92, 1.06, 1.6);
    const capiz = matte(pictures.capiz(3, 7), { emissive: "#5A3C1C" });
    [-1.03, 1.03].forEach((x) => belongs(surface(new T.BoxGeometry(0.46, 1.28, 0.04), capiz, x, 1.7, -3.33), "window"));
    [0.76, 2.44].forEach((z) => surface(new T.BoxGeometry(0.04, 1.1, 0.46), capiz, -3.93, 1.65, z));

    // The way out, with its curtains
    [-0.8, 0.8].forEach((x) => b.box(DARK, 0.12, 2.36, 0.16, x, 1.18, 3.56));
    b.box(DARK, 1.84, 0.12, 0.16, 0, 2.36, 3.56);
    [[-0.76, -0.42], [0.42, 0.76]].forEach(([left, right]) => cloth.at(0, 0, 3.42, 0, () => {
      const push = hang(2.28, 2.1, 0.24);
      curtain(left, right, 2.28, 2.1, CORAL, MANGO, (x, y) => [0, 0, -push(y)]);
    }));

    // ---------- Table ----------
    piece("table", 0, -0.4);
    b.at(0, 0, -0.4, 0, () => {
      [[-0.95, -0.42], [0.95, -0.42], [-0.95, 0.42], [0.95, 0.42]].forEach(([x, z]) => b.pole(DARK, 0.05, 0.04, 0.76, x, 0.38, z));
      b.box("#EADCBE", 2.3, 0.05, 1.2, 0, 0.79, 0, { round: 0.024 });
      // Scalloped edge of the tablecloth
      const edge = (length, count) => {
        const shape = new T.Shape();
        const step = length / count;
        shape.moveTo(-length / 2, 0);
        for (let i = 0; i < count; i++) {
          const x = -length / 2 + i * step;
          if (i === 0) shape.lineTo(x, -0.13);
          shape.quadraticCurveTo(x + step / 2, -0.24, x + step, -0.13);
        }
        shape.lineTo(length / 2, 0);
        return new T.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false, curveSegments: 6 });
      };
      [[2.3, 12, 0, 0.592, 0], [2.3, 12, 0, -0.592, Math.PI], [1.18, 6, 1.142, 0, Math.PI / 2], [1.18, 6, -1.142, 0, -Math.PI / 2]].forEach(([length, count, x, z, turn]) =>
        cloth.at(x, 0.79, z - 0.4, turn, () => {
          // The edge waves outward, away from the table
          const wind = (px, y) => { const far = 0.055 * Math.max(0, (0.77 - y) / 0.2); return [far * Math.sin(turn), 0, far * Math.cos(turn)]; };
          cloth.add(edge(length, count), "#FFEFCF", 0, 0, 0, { wind });
          cloth.box("#D9604A", length - 0.02, 0.014, 0.01, 0, -0.045, 0.014, { line: false, wind });
          for (let i = 0; i < count; i++) {
            const px = (i + 0.5 - count / 2) * length / count;
            for (let k = 0; k < 5; k++) cloth.ball(i % 2 ? MANGO : CORAL, 0.013, px + Math.sin(k * 1.257) * 0.02, -0.11 + Math.cos(k * 1.257) * 0.02, 0.016, { size: [1, 1, 0.4], line: false, wind });
            cloth.ball("#FFF6E0", 0.01, px, -0.11, 0.021, { size: [1, 1, 0.5], line: false, wind });
          }
        }));

      // The bilao, where Handaang Any-any is played
      b.thing("bilao", () => {
      b.pole("#C9874F", 0.5, 0.46, 0.05, 0, 0.845, 0);
      b.ring("#DDB05C", 0.49, 0.028, 0, 0.875, 0, { turn: [Math.PI / 2, 0, 0] });
      // What you mix in Handaang Any-any, on a banana leaf
      [-0.5, 0.2, 0.9].forEach((turn) => b.ball("#5FA64A", 0.42, 0, 0.872, 0, { size: [1, 0.03, 0.42], turn: [0, turn, 0] }));
      // Shanghai
      [[0, 0.21], [0, 0.135], [0, 0.06], [0, -0.015], [1, 0.172], [1, 0.097], [1, 0.022], [2, 0.135], [2, 0.06]].forEach(([floor, z], i) => {
        const y = 0.912 + floor * 0.062, x = -0.27 + (i % 3 - 1) * 0.012, color = i % 2 ? "#FFD78C" : "#F9C46A";
        b.pole(color, 0.033, 0.033, 0.21, x, y, z, { turn: [0, 0, Math.PI / 2] });
        [-1, 1].forEach((side) => b.ball(color, 0.033, x + side * 0.105, y, z, { size: [0.75, 1, 1] }));
      });
      // A tub with a red lid
      b.at(0.24, 0, 0.12, -0.3, () => {
        b.box("#8FD8E8", 0.27, 0.16, 0.22, 0, 0.96, 0);
        b.box("#D63F3A", 0.31, 0.035, 0.26, 0, 1.055, 0);
        b.box("#F5836C", 0.1, 0.02, 0.1, 0, 1.08, 0, { line: false });
      });
      // Coins
      [0, 1, 2, 3, 4].forEach((i) => b.pole(i % 2 ? "#F39A2C" : MANGO, 0.062, 0.062, 0.022, 0.02 + (i % 2) * 0.008, 0.892 + i * 0.024, 0.32));
      [0, 1].forEach((i) => b.pole(MANGO, 0.062, 0.062, 0.022, 0.15, 0.892 + i * 0.024, 0.345));
      // A kwitis, an ampao and two round fruits
      b.at(-0.05, 1.05, -0.2, 0.5, () => {
        b.pole("#8A4F31", 0.009, 0.009, 0.36, 0, -0.02, 0, { turn: [0, 0, -0.35] });
        b.pole("#D63F3A", 0.04, 0.04, 0.17, 0.06, 0.15, 0, { turn: [0, 0, -0.35] });
        b.pole(MANGO, 0.002, 0.055, 0.09, 0.105, 0.272, 0, { turn: [0, 0, -0.35] });
      });
      b.box("#D63F3A", 0.17, 0.24, 0.02, 0.26, 1.0, -0.2, { turn: [-0.35, -0.3, 0.12] });
      b.ball(MANGO, 0.03, 0.262, 1.0, -0.186, { size: [1, 1, 0.4], line: false });
      [["#FB9D2A", 0.09, -0.28, -0.22], ["#B4D45C", 0.085, -0.02, 0.02]].forEach(([color, r, x, z], i) => {
        b.ball(color, r, x, 0.875 + r, z);
        b.ball(LEAF, 0.028, x + 0.02, 0.885 + r * 2, z, { size: [1.2, 0.3, 0.6], turn: [0, i, 0.3] });
      });
      });
    });
    stops(0, -0.4, 2.3, 1.2, false);
    [[-0.95, -0.82], [0.95, -0.82], [-0.95, 0.02], [0.95, 0.02]].forEach(([x, z]) => stops(x, z, 0.1, 0.1, true, false));
    stops(0, 0.02, 0.4, 0.4, true, false);  // the grapes

    await breathe();
    // The 12 grapes, waiting under the table
    b.thing("grapes", () => b.at(0, 0, 0.02, 0, () => {
      b.pole(CREAM, 0.23, 0.17, 0.03, 0, 0.03, 0);
      [[-0.1, 0.09, 0.05], [0, 0.09, 0.08], [0.1, 0.09, 0.05], [-0.1, 0.09, -0.06], [0, 0.09, -0.05], [0.1, 0.09, -0.06], [-0.055, 0.18, 0.03], [0.055, 0.18, 0.03],
        [-0.055, 0.18, -0.06], [0.055, 0.18, -0.06], [0, 0.25, 0.01], [0, 0.17, 0.09]].forEach(([x, y, z], i) => b.ball(i % 3 ? "#7B4FC0" : "#9468D6", 0.062, x, y, z));
      b.pole("#5E3522", 0.009, 0.012, 0.09, 0, 0.34, 0.01);
      b.ball(LEAF, 0.07, 0.06, 0.34, 0.01, { size: [1, 0.2, 0.7], turn: [0, 0.4, 0.2] });
    }));

    // The gold marker over the bilao: this is the main game. It turns slowly, and moves with the table.
    const marker = surface(gemShape(), new T.MeshBasicMaterial({ vertexColors: true }), 0, MARKER, -0.4, undefined, false);
    const rim = new T.Mesh(marker.geometry, new T.MeshBasicMaterial({ color: "#6B3A12", side: T.BackSide }));
    rim.scale.set(1.13, 1.07, 1.13);
    marker.add(rim);
    const halo = surface(new T.PlaneGeometry(0.95, 0.95), bright(pictures.glow(), { color: "#9A6410", transparent: true, depthWrite: false, blending: T.AdditiveBlending }), 0, MARKER, -0.4, undefined, false);
    const haloSpot = new T.Vector3(), haloSize = new T.Vector3(), behind = new T.Vector3();
    halo.onBeforeRender = (renderer, scene, camera) => {  // always faces you, just behind the marker
      haloSpot.setFromMatrixPosition(marker.matrixWorld);
      haloSpot.addScaledVector(behind.copy(haloSpot).sub(camera.position).normalize(), 0.16);
      halo.matrixWorld.compose(haloSpot, camera.quaternion, haloSize.setScalar(halo.scale.x));
    };
    lively.push((time) => {
      marker.rotation.y = time * 0.7;
      marker.position.y = halo.position.y = MARKER + Math.sin(time * 1.4) * 0.03;
      halo.scale.setScalar(1 + Math.sin(time * 1.4) * 0.08);
    });
    pieceDone();

    // Chairs face the table. Each is separate, because you can push them.
    const chairs = [];
    const chair = (x, z, turn) => {
      const own = builder();
      own.box("#B4713F", 0.46, 0.05, 0.44, 0, 0.45, 0);
      [[-0.19, 0.18], [0.19, 0.18]].forEach(([a, c]) => own.pole(DARK, 0.024, 0.02, 0.44, a, 0.22, c));
      [-0.2, 0.2].forEach((a) => own.pole(DARK, 0.022, 0.024, 1, a, 0.5, -0.2));
      [0.68, 0.95].forEach((y) => own.box(WOOD, 0.46, 0.07, 0.035, 0, y, -0.2));
      [-0.1, 0, 0.1].forEach((a) => own.pole(WOOD, 0.012, 0.012, 0.24, a, 0.81, -0.2));
      const group = own.finish();
      const under = new T.Mesh(new T.PlaneGeometry(0.8, 0.8), softSpot);
      under.rotation.x = -Math.PI / 2;
      under.position.y = 0.016;
      group.add(under);
      group.position.set(x, 0, z);
      group.rotation.y = turn;
      scene.add(group);
      chairs.push({ group, x, z, turn });
    };
    chair(-0.55, -1.3, 0);
    chair(0.55, -1.3, 0);
    chair(-1.62, -0.4, Math.PI / 2);
    chair(1.62, -0.4, -Math.PI / 2);

    await breathe();
    // ---------- Videoke ----------
    const screen = document.createElement("canvas");
    screen.width = 320;
    screen.height = 232;
    const screenPicture = new T.CanvasTexture(screen);
    screenPicture.colorSpace = T.SRGBColorSpace;
    screenPicture.generateMipmaps = false;  // quicker to send to the screen
    screenPicture.minFilter = T.LinearFilter;
    const videoke = new T.Vector3(-3.5, 0, -0.6);
    piece("videoke", -3.45, -0.6);
    if (!isPhone) moving.inner.add(screenLight);
    b.thing("videoke", () => b.at(videoke.x, 0, videoke.z, Math.PI / 2, () => {
      const teal = "#3F7480", deep = "#234650";
      b.box(teal, 1.02, 0.86, 0.72, 0, 0.45, 0, { round: 0.05 });
      b.box(deep, 0.88, 0.62, 0.03, 0, 0.42, 0.36);
      b.box(teal, 1.08, 0.13, 0.5, 0, 0.95, 0.17, { round: 0.04, turn: [0.32, 0, 0] });
      b.box(teal, 1.02, 0.86, 0.6, 0, 1.4, -0.05, { round: 0.07 });
      b.box("#132A31", 0.86, 0.68, 0.06, 0, 1.42, 0.25, { round: 0.05 });
      b.box(CORAL, 1.06, 0.13, 0.64, 0, 1.87, -0.04, { round: 0.05 });
      for (let i = 0; i < 7; i++) b.ball(MANGO, 0.028, -0.42 + i * 0.14, 1.87, 0.285, { line: false });
      // Two speakers
      [[-0.2, 0.36, 0.2], [0.27, 0.52, 0.11], [0.27, 0.24, 0.07]].forEach(([x, y, r]) => {
        b.pole("#132A31", r, r, 0.03, x, y, 0.38, { turn: [Math.PI / 2, 0, 0] });
        b.ring("#6E9CA3", r, 0.016, x, y, 0.395, { turn: [0, 0, 0] });
        b.ball("#5B8A92", r * 0.36, x, y, 0.39, { size: [1, 1, 0.5] });
      });
      // Song number buttons
      for (let i = 0; i < 12; i++) b.box([CORAL, MANGO, CREAM, LEAF][i % 4], 0.055, 0.035, 0.05, -0.42 + i % 6 * 0.078, 1.015 - Math.floor(i / 6) * 0.028, 0.2 + Math.floor(i / 6) * 0.085, { round: 0.01, turn: [0.32, 0, 0] });
      b.box("#132A31", 0.32, 0.02, 0.13, 0.27, 1.0, 0.25, { turn: [0.32, 0, 0] });
      b.box("#FFB03A", 0.24, 0.012, 0.035, 0.27, 1.012, 0.25, { turn: [0.32, 0, 0], line: false });
      // Microphone on a stand
      b.at(0.82, 0, 0.3, -0.3, () => {
        b.pole(DARK, 0.15, 0.17, 0.035, 0, 0.02, 0);
        b.pole("#55616B", 0.013, 0.013, 1.12, 0, 0.58, 0);
        b.pole("#2F3A44", 0.026, 0.02, 0.2, 0, 1.2, 0.04, { turn: [0.6, 0, 0] });
        b.ball("#B9C3C9", 0.052, 0, 1.29, 0.105);
      });
    }));
    belongs(surface(new T.PlaneGeometry(0.74, 0.55), bright(screenPicture), videoke.x + 0.285, 1.42, videoke.z, [0, Math.PI / 2, 0], false), "videoke");
    stops(-3.45, -0.6, 0.95, 1.08);
    stops(-3.2, -1.42, 0.3, 0.3);
    pieceDone();

    await breathe();
    // ---------- Along the back wall ----------
    // A cabinet you can look into: panels all around, and one in the middle
    const cabinets = {};
    const hollow = (color, wide, tall, deep, y) => {
      const thick = 0.03, inside = "#7A4A30";
      [-1, 1].forEach((side) => b.box(color, thick, tall, deep, side * (wide - thick) / 2, y, 0));
      b.box(inside, wide - 0.02, tall - 0.02, 0.02, 0, y, -deep / 2 + 0.012);
      b.box(inside, 0.03, tall - 0.04, deep - 0.03, 0, y, 0);
      b.box(color, wide, thick, deep, 0, y - (tall - thick) / 2, 0);
      b.box(color, wide, thick, deep, 0, y + (tall - thick) / 2, 0);
    };
    // Two doors that turn on their outer side. js/sala3d-cabinets.js opens them.
    const doors = (name, color, x, z, wide, tall, y, front) => {
      const group = new T.Group();
      group.position.set(x, 0, z);
      cabinets[name] = { group, doors: [-1, 1].map((side) => {
        const own = builder();
        const middle = -side * (wide / 4 - 0.005);
        own.thing(name, () => {
          own.box(color, wide / 2 - 0.012, tall, 0.03, middle, 0, 0);
          own.box(WOOD, wide / 2 - 0.16, tall - 0.16, 0.014, middle, 0, 0.018);
          own.ball(MANGO, 0.024, -side * (wide / 2 - 0.075), 0.04, 0.035);
        });
        const door = own.finish();
        door.position.set(side * wide / 2, y, front);
        group.add(door);
        return { group: door, side };
      }) };
      moving.inner.add(group);
    };
    piece("radio", -2.5, -3.08);
    doors("cabinet", "#B4713F", -2.5, -3.08, 1.56, 0.54, 0.46, 0.245);
    b.at(-2.5, 0, -3.08, 0, () => {
      b.box(WOOD, 1.7, 0.07, 0.52, 0, 0.8, 0);
      hollow("#9C5F38", 1.6, 0.6, 0.46, 0.46);
      [-0.72, 0.72].forEach((x) => [-0.17, 0.17].forEach((z) => b.pole(DARK, 0.03, 0.025, 0.18, x, 0.09, z)));
      // Radio
      b.thing("sounds", () => b.at(-0.38, 0.84, 0.02, 0.12, () => {
        b.box("#C9503C", 0.66, 0.34, 0.2, 0, 0.18, 0, { round: 0.045 });
        b.box("#F3EBD9", 0.58, 0.06, 0.02, 0, 0.3, 0.1);
        [-0.2, 0.2].forEach((x) => { b.pole("#3B2A24", 0.092, 0.092, 0.03, x, 0.15, 0.1, { turn: [Math.PI / 2, 0, 0] }); b.ring("#B9C3C9", 0.092, 0.01, x, 0.15, 0.115); b.ball("#8B97A0", 0.03, x, 0.15, 0.115, { size: [1, 1, 0.5] }); });
        b.box("#F3EBD9", 0.13, 0.13, 0.02, 0, 0.15, 0.1);
        [-0.24, 0.24].forEach((x) => b.box(DARK, 0.025, 0.12, 0.025, x, 0.4, 0));
        b.box(DARK, 0.52, 0.03, 0.035, 0, 0.46, 0);
      }));
      // The stand of the electric fan
      b.at(0.45, 0.84, 0, 0, () => {
        b.pole(TEAL, 0.11, 0.14, 0.05, 0, 0.025, 0);
        b.pole("#DCE9EA", 0.018, 0.022, 0.26, 0, 0.17, -0.02);
        b.pole(TEAL, 0.055, 0.045, 0.13, 0, 0.36, -0.05, { turn: [Math.PI / 2, 0, 0] });
        [0.045, -0.02].forEach((z) => b.ring("#DCE9EA", 0.205, 0.008, 0, 0.36, 0.035 + z));
        b.ring("#DCE9EA", 0.1, 0.005, 0, 0.36, 0.09, { line: false });
        for (let i = 0; i < 6; i++) b.box("#DCE9EA", 0.4, 0.006, 0.006, 0, 0.36, 0.085, { turn: [0, 0, i * Math.PI / 6], line: false });
      });
    });
    stops(-2.5, -3.08, 1.7, 0.6);
    const blades = builder();
    [0, 1, 2, 3].forEach((i) => blades.ball("#6FB9C6", 0.09, Math.cos(i * Math.PI / 2) * 0.09, Math.sin(i * Math.PI / 2) * 0.09, 0, { size: [1, 0.62, 0.12], turn: [0, 0, i * Math.PI / 2 + 0.4] }));
    blades.ball(MANGO, 0.03, 0, 0, 0.012);
    const fan = blades.finish({ shadows: false });
    fan.position.set(-2.05, 1.2, -3.06);
    moving.inner.add(fan);
    pieceDone();
    lively.push((time) => { fan.rotation.z = -time * 7; });

    await breathe();
    // The aparador, with the cookie tin
    piece("aparador", 2.35, -3.1);
    doors("aparador", "#B4713F", 2.35, -3.1, 1.3, 0.78, 0.45, 0.265);
    b.at(2.35, 0, -3.1, 0, () => {
      hollow("#8A4F2D", 1.35, 0.86, 0.5, 0.45);
      b.box("#A5673D", 1.29, 0.025, 0.42, 0, 0.465, -0.02);
      b.box("#5E3522", 1.3, 1.2, 0.04, 0, 1.47, -0.22);
      [-0.64, 0.64].forEach((x) => b.box("#8A4F2D", 0.07, 1.2, 0.44, x, 1.47, -0.02));
      [0.9, 1.44].forEach((y) => b.box(WOOD, 1.3, 0.04, 0.42, 0, y, -0.02));
      b.box("#8A4F2D", 1.45, 0.12, 0.54, 0, 2.1, 0);
      b.pole("#2F6FA8", 0.17, 0.17, 0.15, -0.28, 1.0, 0.04);
      b.pole("#4F93C9", 0.18, 0.18, 0.045, -0.28, 1.09, 0.04);
      b.ring(MANGO, 0.171, 0.008, -0.28, 1.0, 0.04, { turn: [Math.PI / 2, 0, 0], line: false });
      [0.12, 0.38].forEach((x) => { b.pole(CREAM, 0.12, 0.12, 0.015, x, 1.06, -0.12, { turn: [Math.PI / 2 - 0.15, 0, 0] }); b.ring(CORAL, 0.085, 0.006, x, 1.06, -0.11, { turn: [-0.15, 0, 0], line: false }); });
      [[-0.4, CORAL], [-0.15, "#FFF6E0"], [0.1, TEAL], [0.38, MANGO]].forEach(([x, color]) => { b.pole(color, 0.06, 0.045, 0.13, x, 1.53, 0.02); b.ring(color, 0.033, 0.01, x + 0.065, 1.53, 0.02); });
    });
    stops(2.35, -3.1, 1.4, 0.6);
    pieceDone();

    await breathe();
    // Rice bin
    piece("rice", 3.55, -2.95);
    b.at(3.55, 0, -2.95, -0.35, () => {
      b.box("#F3EBD9", 0.46, 0.86, 0.44, 0, 0.45, 0, { round: 0.05 });
      b.box("#C9503C", 0.5, 0.11, 0.48, 0, 0.92, 0, { round: 0.04 });
      b.box("#6B4430", 0.32, 0.3, 0.02, 0, 0.66, 0.22);
      b.box("#FFFDF4", 0.28, 0.17, 0.02, 0, 0.6, 0.23, { line: false });
      [CORAL, MANGO, TEAL].forEach((color, i) => b.ball(color, 0.034, (i - 1) * 0.1, 0.4, 0.225, { size: [1, 1, 0.5] }));
      b.box(WOOD, 0.3, 0.14, 0.03, 0, 0.2, 0.22);
    });
    stops(3.55, -2.95, 0.6, 0.6);
    pieceDone();

    // ---------- Along the right wall ----------
    piece("desk", 3.6, -0.5);
    b.at(3.6, 0, -0.5, -Math.PI / 2, () => {
      b.box("#B4713F", 1.7, 0.06, 0.7, 0, 0.77, 0);
      [-0.79, 0, 0.79].forEach((x) => b.box("#9C5F38", 0.03, 0.17, 0.6, x, 0.66, 0));
      b.box("#9C5F38", 1.6, 0.17, 0.02, 0, 0.66, -0.29);
      [-0.77, 0.77].forEach((x) => [-0.27, 0.27].forEach((z) => b.pole(DARK, 0.032, 0.026, 0.74, x, 0.37, z)));
      // Letter, envelope and pencil
      b.thing("letter", () => {
        b.box("#FFFDF4", 0.3, 0.008, 0.38, -0.2, 0.806, 0.08, { round: 0.003, turn: [0, 0.2, 0] });
        for (let i = 0; i < 5; i++) b.box("#7FA9C9", 0.22, 0.002, 0.006, -0.2 + i * 0.008, 0.812, -0.03 + i * 0.055, { round: 0.001, turn: [0, 0.2, 0], line: false });
        b.box("#F4DDB3", 0.32, 0.014, 0.21, -0.54, 0.81, 0.03, { round: 0.005, turn: [0, -0.25, 0] });
        b.pole("#C93D33", 0.032, 0.032, 0.012, -0.54, 0.822, 0.03);
        b.pole(TEAL, 0.01, 0.01, 0.24, 0.1, 0.815, 0.14, { turn: [Math.PI / 2, 0, 0.5] });
      });
      // The clay pig
      b.at(0.52, 0.8, 0, 0.95, () => {
        b.ball("#DE8658", 0.15, 0, 0.17, 0, { size: [1.25, 0.95, 0.95] });
        [[-0.09, 0.07], [0.09, 0.07], [-0.09, -0.07], [0.09, -0.07]].forEach(([x, z]) => b.pole("#B5552F", 0.028, 0.026, 0.08, x, 0.04, z));
        b.pole("#F4B593", 0.045, 0.048, 0.04, -0.2, 0.17, 0, { turn: [0, 0, Math.PI / 2] });
        [-0.05, 0.05].forEach((z) => { b.add(new T.ConeGeometry(0.035, 0.07, 10), "#B5552F", -0.09, 0.32, z); b.ball(LINE, 0.012, -0.165, 0.215, z * 1.1, { line: false }); });
        b.box(LINE, 0.08, 0.008, 0.015, 0.02, 0.312, 0, { round: 0.003, line: false });
      });
    });
    stops(3.6, -0.5, 0.75, 1.7);
    // Its two drawers slide out together.
    const tray = builder();
    tray.thing("drawer", () => [-0.395, 0.395].forEach((x) => {
      tray.box("#B4713F", 0.75, 0.15, 0.025, x, 0.66, 0.305);
      tray.ball(MANGO, 0.022, x, 0.66, 0.33);
    }));
    [-0.395, 0.395].forEach((x) => {
      tray.box("#C98F5A", 0.72, 0.014, 0.54, x, 0.592, 0.02);
      [-0.355, 0.355].forEach((side) => tray.box("#9C5F38", 0.014, 0.1, 0.54, x + side, 0.64, 0.02));
      tray.box("#9C5F38", 0.72, 0.1, 0.014, x, 0.64, -0.25);
    });
    const desk = new T.Group(), drawers = tray.finish();
    desk.position.set(3.6, 0, -0.5);
    desk.rotation.y = -Math.PI / 2;
    desk.add(drawers);
    moving.inner.add(desk);
    cabinets.drawer = { group: desk, tray: drawers };
    pieceDone();
    b.box(DARK, 0.03, 0.05, 0.56, 3.96, 2.12, -0.5);
    const calendar = bright(pictures.calendar(), { color: "#F6E6C8" });
    const paper = new T.MeshLambertMaterial({ color: "#FFFDF4" });
    belongs(surface(new T.BoxGeometry(0.02, 0.72, 0.52), [paper, calendar, paper, paper, paper, paper], 3.95, 1.74, -0.5), "calendar");
    b.thing("calendar", () => b.add(new T.BoxGeometry(0.02, 0.72, 0.52), CREAM, 3.95, 1.74, -0.5, { body: false }));

    await breathe();
    // Wall pictures and plants
    const frame = (x, y, z, turn) => b.at(x, y, z, turn, () => {
      b.box(DARK, 0.46, 0.56, 0.04, 0, 0, 0);
      b.box("#F7E6BF", 0.36, 0.46, 0.02, 0, 0, 0.02, { line: false });
      b.box(LEAF, 0.016, 0.2, 0.01, 0, -0.09, 0.034, { line: false });
      for (let i = 0; i < 5; i++) b.ball("#FFFFFF", 0.04, Math.sin(i * 1.257) * 0.055, 0.07 + Math.cos(i * 1.257) * 0.055, 0.036, { size: [1, 1, 0.2], line: false });
      b.ball(MANGO, 0.025, 0, 0.07, 0.042, { size: [1, 1, 0.3], line: false });
    });
    // The one who made this site. Clicking the picture opens #maker.
    b.thing("maker", () => b.box(DARK, 0.62, 0.62, 0.05, -3.1, 1.95, -3.36));
    const portrait = belongs(surface(new T.PlaneGeometry(0.54, 0.54), new T.MeshBasicMaterial({ color: "#F7E6BF" }), -3.1, 1.95, -3.33), "maker");
    const photo = new Image();
    photo.onload = () => {
      portrait.material.map = paint(512, 512, (c) => c.drawImage(photo, 0, 0, 512, 512));
      portrait.material.color.set("#FFF6E8").multiplyScalar(1.35);
      portrait.material.needsUpdate = true;
    };
    photo.src = "assets/maker.jpg";
    frame(3.96, 1.75, 1.5, -Math.PI / 2);
    const plant = (name, x, z, tall) => {
      piece(name, x, z);
      b.pole("#C96F45", 0.2, 0.14, 0.32, x, 0.17, z);
      b.ring("#DE8658", 0.2, 0.025, x, 0.33, z, { turn: [Math.PI / 2, 0, 0] });
      for (let i = 0; i < 9; i++) {
        const angle = i * 2.4, lean = 0.25 + i % 3 * 0.22, long = tall * (1 - i % 3 * 0.15);
        const wind = (px, y) => { const far = 0.09 * Math.max(0, y - 0.4) ** 1.3; return [far, 0, far * 0.5]; };
        cloth.at(x, 0.34, z, angle, () => cloth.add(new T.SphereGeometry(0.5, 8, 8), i % 2 ? LEAF : "#5C9A45", 0, Math.cos(lean) * long / 2, Math.sin(lean) * long / 2, { size: [0.17, long, 0.05], turn: [lean, 0, 0], wind }));
      }
      stops(x, z, 0.45, 0.45);
      pieceDone();
    };
    plant("plant1", -3.45, 2.95, 0.95);
    plant("plant2", 3.4, 2.9, 1.05);
    plant("plant3", -3.7, -2.15, 0.75);

    await breathe();
    // Wires of the string lights
    const wires = [-1, 1].map((side) => new T.CatmullRomCurve3([-3.2, -1.6, 0, 1.6, 3.3].flatMap((z, i, all) =>
      i === all.length - 1 ? [new T.Vector3(side * 3.88, 2.78, z)] : [new T.Vector3(side * 3.88, 2.78, z), new T.Vector3(side * 3.82, 2.58, z + 0.8)])));
    // Between two nails the wire swings; at the nails it stays.
    const nails = [-3.2, -1.6, 0, 1.6, 3.3];
    const swinging = (x, y, z) => {
      const i = Math.max(0, Math.min(3, nails.findLastIndex((nail) => nail <= z)));
      const part = Math.sin(Math.PI * Math.min(1, Math.max(0, (z - nails[i]) / (nails[i + 1] - nails[i])))) ** 2;
      return [-Math.sign(x) * 0.07 * part, 0.02 * part, 0];
    };
    wires.forEach((wire) => cloth.add(new T.TubeGeometry(wire, 60, 0.008, 5), "#3F5B35", 0, 0, 0, { line: false, wind: swinging }));

    // Banderitas, the little flags of a fiesta, under the ceiling
    const flag = new T.BufferGeometry();
    flag.setAttribute("position", new T.Float32BufferAttribute([-0.1, 0, 0, 0.1, 0, 0, 0.1, -0.17, 0, -0.1, -0.17, 0, 0, -0.12, 0], 3));
    flag.setIndex([0, 3, 4, 0, 4, 1, 1, 4, 2]);  // with a notch cut out below
    flag.computeVertexNormals();
    [[1.15, 0], [-1.75, 2]].forEach(([z, first]) => {
      const line = (x) => 2.8 - 0.19 * Math.abs(Math.sin((x + 3.9) / 2.6 * Math.PI));
      const string = new T.CatmullRomCurve3(Array.from({ length: 25 }, (_, i) => new T.Vector3(-3.9 + i * 0.325, line(-3.9 + i * 0.325), z)));
      cloth.add(new T.TubeGeometry(string, 48, 0.005, 4), "#8A5A33", 0, 0, 0, { line: false });
      for (let i = 0; i < 27; i++) {
        const x = -3.77 + i * 0.29, top = line(x);
        cloth.add(flag, [CORAL, MANGO, TEAL, "#FFF6E0", LEAF, "#F6A5B4"][(i + first) % 6], x, top, z, { line: false, wind: (px, y) => [0, 0, 0.7 * Math.max(0, top - y)] });
      }
    });

    scene.add(b.finish());
    await breathe();
    const hanging = cloth.finish({ material: soft() });
    hanging.children.forEach((mesh) => { mesh.castShadow = false; });
    scene.add(hanging);

    await breathe();
    const small = new T.SphereGeometry(0.035, 7, 5);
    [["#FFE08A", 0], ["#FFB07A", 1]].forEach(([color, odd]) => {
      const bulbs = builder(true, true);
      for (let i = 0; i < 20; i++) {
        const spot = wires[i % 2].getPointAt((Math.floor(i / 2) * 2 + odd + 0.5) / 20);
        bulbs.add(small, "#FFFFFF", spot.x, spot.y - 0.035, spot.z, { wind: () => swinging(spot.x, spot.y, spot.z) });
      }
      const lights = bulbs.finish({ shadows: false, whole: true, material: windy(new T.MeshBasicMaterial()) }).children[0];
      scene.add(lights);
      const full = new T.Color(color).multiplyScalar(2.6);  // brighter than white, so they glow
      lights.material.color.copy(full);
      let power = 1, twinkle = 1;
      const shine = () => lights.material.color.copy(full).multiplyScalar(twinkle * (0.05 + 0.95 * power));
      lively.push((time) => { twinkle = 0.78 + 0.22 * Math.sin(time * 1.8 + odd * Math.PI); shine(); });
      lamps.push((next) => { power = next; shine(); });
    });

    // ---------- Lamp ----------
    const cord = builder();
    cord.pole(LINE, 0.008, 0.008, 0.62, 0, -0.31, 0, { line: false });
    cord.ring(DARK, 0.36, 0.018, 0, -0.9, 0, { turn: [Math.PI / 2, 0, 0] });
    cord.pole(DARK, 0.07, 0.09, 0.05, 0, -0.6, 0);
    const lamp = cord.finish({ shadows: false });
    const shade = new T.Mesh(new T.SphereGeometry(0.36, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      bright(pictures.capiz(16, 4), { color: "#FFE3B0", side: T.DoubleSide }));
    shade.scale.y = 0.8;
    shade.position.y = -0.9;
    const light = new T.Mesh(new T.SphereGeometry(0.08, 14, 10), new T.MeshBasicMaterial({ color: new T.Color("#FFE3A0").multiplyScalar(5) }));
    light.position.y = -0.92;
    lamp.add(shade, light);
    lamp.position.set(0, 3, -0.4);
    scene.add(lamp);
    const glow = new T.Mesh(new T.PlaneGeometry(2.2, 2.2), bright(pictures.glow(), { transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    glow.position.set(0, 2.05, -0.4);
    scene.add(glow);
    const shadeColor = shade.material.color.clone(), lightColor = light.material.color.clone();
    lamps.push((power) => {
      shade.material.color.copy(shadeColor).multiplyScalar(0.09 + 0.91 * power);
      light.material.color.copy(lightColor).multiplyScalar(0.05 + 0.95 * power);
      glow.material.color.setScalar(power);
      glow.visible = power > 0;
      capiz.emissiveIntensity = 0.12 + 0.88 * power;
    });

    await breathe();
    // ---------- Parol ----------
    const star = builder();
    const colors = [CORAL, MANGO, LEAF, TEAL, "#F6A5B4"];
    for (let i = 0; i < 5; i++) {
      const shape = new T.Shape([[0, 0], [0.075, 0.1], [0, 0.29], [-0.075, 0.1]].map((p) => new T.Vector2(...p)));
      star.add(new T.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.02, bevelSegments: 1 }), colors[i], 0, 0, 0, { turn: [0, 0, i * Math.PI * 0.4] });
    }
    star.ball(CREAM, 0.05, 0, 0, 0.04);
    star.ring("#6FA84A", 0.32, 0.02, 0, 0, 0.015);
    [-0.2, 0.2].forEach((x) => { star.pole(DARK, 0.005, 0.005, 0.12, x, -0.3, 0.015, { line: false }); star.add(new T.ConeGeometry(0.05, 0.2, 10), MANGO, x, -0.45, 0.015); });
    star.pole(DARK, 0.006, 0.006, 0.5, 0, 0.56, 0.015, { line: false });
    const parol = star.finish({ shadows: false });
    parol.position.set(-1.85, 2.08, -3.22);
    scene.add(parol);

    // The videoke screen, redrawn a few times a second
    function drawScreen(time, title) {
      const c = screen.getContext("2d");
      const sky = c.createLinearGradient(0, 0, 0, 160);
      sky.addColorStop(0, "#5B4AA8"); sky.addColorStop(0.6, "#F6709A"); sky.addColorStop(1, "#FF9F6B");
      c.fillStyle = sky; c.fillRect(0, 0, 320, 160);
      c.fillStyle = "#FFE08A"; c.beginPath(); c.arc(222, 160, 48, Math.PI, 0); c.fill();
      c.fillStyle = "#3D5FA8"; c.fillRect(0, 160, 320, 72);
      c.fillStyle = "rgb(255 224 138 / 0.7)";
      for (let i = 0; i < 5; i++) c.fillRect(186 + i * 6 + Math.sin(time * 2 + i) * 7, 168 + i * 11, 74 - i * 12, 4);
      c.strokeStyle = "#2A1B3D"; c.lineWidth = 9; c.lineCap = "round";
      c.beginPath(); c.moveTo(52, 190); c.quadraticCurveTo(58, 130, 82, 92); c.stroke();
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + Math.sin(time) * 0.05; c.lineWidth = 7; c.beginPath(); c.moveTo(82, 92); c.quadraticCurveTo(82 + Math.cos(a) * 30, 78 + Math.sin(a) * 16, 82 + Math.cos(a) * 46, 96 + Math.sin(a) * 26); c.stroke(); }
      c.textAlign = "center"; c.font = '700 54px "Londrina Solid", "Arial Narrow", sans-serif';
      c.lineWidth = 12; c.lineJoin = "round"; c.strokeText(title, 160, 62);
      c.fillStyle = "#FFF6E0"; c.fillText(title, 160, 62);
      screenPicture.needsUpdate = true;
    }

    await breathe();
    // Dark smudges under the furniture, drawn on the floor
    const smudges = (heldName) => smudge(1024, 896, (g) => {
      g.shadowBlur = 34;
      g.scale(128, 128);
      g.translate(4, 3.4);
      Object.entries(pieces).forEach(([name, { boxes }]) => {
        if (name === heldName) return;
        boxes.forEach(({ now: [left, back, right, front], isWall }) => {
          const x = (left + right) / 2, z = (back + front) / 2;
          if (!isWall) { g.fillRect(x - 0.1, z - 0.1, 0.2, 0.2); return; }
          g.globalAlpha = name === "table" ? 0.45 : 1;  // the table stands on thin legs
          g.fillRect(left, back, right - left, front - back);
          g.globalAlpha = 1;
        });
      });
    });
    const dirt = surface(new T.PlaneGeometry(8, 7), new T.MeshBasicMaterial({ map: smudges(), transparent: true, depthWrite: false }), 0, 0.014, 0.1, [-Math.PI / 2, 0, 0], false);
    dirt.renderOrder = -1;
    // Draws them again after furniture has moved. A piece in your hands leaves none.
    function smudgeAgain(heldName) {
      dirt.material.map.dispose();
      dirt.material.map = smudges(heldName);
    }

    // Changes the season outside. The names are in storage.js.
    let season = null, dark = 0;
    function setScene(name) {
      if (name === season) return;
      season = name;
      fireworks.visible = name === "salubong";
      rain.visible = name === "tagulan";
      candles.visible = name === "undas";
      shine();
    }

    // Turns the lights off, bit by bit: 0 is all on, 1 is dark.
    function setDark(amount) {
      dark = amount;
      if (season) shine();
    }

    const mix = (a, b) => a + (b - a) * dark;
    const night = new T.Color();
    function shine() {
      const now = SEASONS[season];
      view.paint(now, DARK_MODE, dark);
      air.color.set(now.air).lerp(night.set(DARK_MODE.air), dark);
      air.groundColor.set("#7A4A30").lerp(night.set("#2B2A4A"), dark);
      air.intensity = mix(now.airPower * 1.35, DARK_MODE.airPower);
      outside.color.set(now.beam).lerp(night.set(DARK_MODE.beam), dark);
      outside.intensity = mix(now.power, DARK_MODE.power);
      beam.uniforms.color.value.copy(outside.color).multiplyScalar(0.045 * outside.intensity ** 0.25);
      bulb.intensity = LAMP * now.lamp * (1 - dark);
      shadeLight.intensity = 3.6 * now.lamp * (1 - dark);
      lamps.forEach((lamp) => lamp(1 - dark));
      // A lamp that is off makes no shadows, so they need not be drawn.
      bulb.shadow.autoUpdate = dark < 1;
      bulb.shadow.needsUpdate = outside.shadow.needsUpdate = renderer.shadowMap.needsUpdate = true;
    }

    // Colors the outline of a thing: 0 is green, 1 is yellow.
    const far = new T.Color("#35E065").multiplyScalar(0.9), close = new T.Color("#FFD23A").multiplyScalar(2.2);
    // Cabinets and drawers have no outline, except the one you are about to move.
    function lightUp(name, amount, isMoving = false) {
      things[name].material.visible = !(name in cabinets) || (isMoving && amount > 0);
      const { color, wide } = things[name].material.uniforms;
      color.value.copy(far).lerp(close, amount);
      wide.value = 0.0045 + 0.0025 * amount;
    }
    Object.keys(things).forEach((name) => lightUp(name, 0));

    return { marker, outside, cabinets, view, blow(time) { windTime.value = time; }, walls, low, pieces, shade: smudgeAgain, chairs, lamp, parol, bulb, softSpot, grounded, paint, lively, glow, drawScreen, setScene, setDark, lightUp, showBeam };
  }

  return { build, builder, paint, pictures, windTime, WIND };
})();
