// Moving the furniture of the 3D sala. You drag a piece with a finger or the mouse,
// or tap it and then rotate it. It only lands where there is room for it.
// The pieces are made in sala3d-room.js, and where they stand is kept in data.house.places.

const Move3D = (() => {
  const T = THREE;
  const ROOM = [-3.98, -3.41, 3.98, 3.4];     // the floor: left, back, right, front
  const DOORWAY = [-0.7, 2.0, 0.7, 3.4];      // stays free, because you come in here
  const YOU = 0.36;
  // How high the name of each piece floats, and which things stand on it
  const PIECES = {
    table: { tall: 1.2, has: ["bilao", "grapes"] },
    videoke: { tall: 1.95, has: ["videoke"] },
    radio: { tall: 1.35, has: ["sounds", "cabinet"] },
    aparador: { tall: 2.15, has: ["aparador"] },
    rice: { tall: 1, has: [] },
    desk: { tall: 1.15, has: ["letter", "drawer"] },
    plant1: { tall: 1.25, has: [] }, plant2: { tall: 1.3, has: [] }, plant3: { tall: 1.1, has: [] }
  };
  const quarterTurn = Math.PI / 2;
  const meets = (a, b) => a[0] < b[2] - 0.01 && a[2] > b[0] + 0.01 && a[1] < b[3] - 0.01 && a[3] > b[1] + 0.01;

  // "things" are the things you can open, and "hiders" what can stand in front of them (sala3d.js).
  function make({ scene, room, play, cat, things, hiders, me, save }) {
    const all = Object.entries(room.pieces).map(([name, piece]) => {
      Object.assign(piece, PIECES[name], { name });
      const { homeX, homeZ, boxes } = piece;
      const solid = boxes.filter((box) => box.isWall).map(({ home }) => home);
      // Its shape on the floor, seen from its own middle
      piece.shape = [Math.min(...solid.map((b) => b[0])) - homeX, Math.min(...solid.map((b) => b[1])) - homeZ, Math.max(...solid.map((b) => b[2])) - homeX, Math.max(...solid.map((b) => b[3])) - homeZ];
      piece.angle = 0;
      return piece;
    });
    play.chairs.forEach((chair, i) => all.push({
      name: `chair${i + 1}`, chair, tall: 1.05, has: [], shape: [-0.24, -0.24, 0.24, 0.24], quarter: 0,
      homeX: chair.x, homeZ: chair.z, homeTurn: chair.turn, get x() { return chair.x; }, set x(n) { chair.x = n; }, get z() { return chair.z; }, set z(n) { chair.z = n; }
    }));
    all.forEach((piece) => {
      piece.spot = new T.Vector3();
      const [left, back, right, front] = piece.shape;
      piece.box = new T.Mesh(new T.BoxGeometry(right - left, piece.tall, front - back));
      piece.box.piece = piece;
    });

    // ---------- Where things are now ----------
    // Turns a spot of the room as it was built into where it is now
    function now(piece, x, z) {
      const a = x - piece.homeX, c = z - piece.homeZ, sin = Math.round(Math.sin(piece.quarter * quarterTurn)), cos = Math.round(Math.cos(piece.quarter * quarterTurn));
      return [piece.x + a * cos + c * sin, piece.z - a * sin + c * cos];
    }
    function boxNow(piece, [left, back, right, front]) {
      const [a, b] = now(piece, left, back), [c, d] = now(piece, right, front);
      return [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)];
    }
    function shapeAt(piece, x, z) {
      const [left, back, right, front] = piece.shape;
      const turned = [[left, back, right, front], [back, -right, front, -left], [-right, -front, -left, -back], [-front, left, -back, right]][piece.quarter];
      return [turned[0] + x, turned[1] + z, turned[2] + x, turned[3] + z];
    }

    let held = null;    // the piece you drag now
    let chosen = null;  // the piece you touched last, which the buttons rotate

    // A soft ring on the floor around the chosen piece
    const ring = new T.Mesh(new T.TorusGeometry(0.96, 0.03, 6, 48), new T.MeshBasicMaterial({ color: "#FFC83D", transparent: true, opacity: 0.95, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    ring.visible = false;
    scene.add(ring);
    function showRing() {
      ring.visible = Boolean(chosen);
      if (!chosen) return;
      const [left, back, right, front] = shapeAt(chosen, chosen.x, chosen.z);
      ring.position.x = (left + right) / 2;
      ring.position.z = (back + front) / 2;
      ring.scale.set((right - left) * 0.72 + 0.12, (front - back) * 0.72 + 0.12, 1);
    }

    // Tells everyone else where this piece is now.
    function settle(piece) {
      const [left, back, right, front] = shapeAt(piece, piece.x, piece.z);
      piece.spot.set((left + right) / 2, piece.tall, (back + front) / 2);
      piece.box.position.set(piece.spot.x, piece.tall / 2, piece.spot.z);
      piece.box.rotation.y = piece.quarter * quarterTurn;
      piece.box.updateMatrixWorld();
      if (piece.chair) return;
      const isHeld = piece === held;
      piece.boxes.forEach((box) => (isHeld ? [99, 99, 99, 99] : boxNow(piece, box.home)).forEach((n, i) => { box.now[i] = n; }));
      things.filter(({ name }) => piece.has.includes(name)).forEach((thing) => {
        const [x, z] = now(piece, thing.at[0], thing.at[2]), [bx, bz] = now(piece, thing.middle[0], thing.middle[2]);
        thing.spot.set(x, thing.at[1], z);
        thing.box.position.set(bx, thing.middle[1], bz);
        thing.box.rotation.y = piece.quarter * quarterTurn;
        thing.box.updateMatrixWorld();
      });
      hiders.filter((hider) => hider.piece === piece.name).forEach((hider) => {
        hider.home ??= [hider.from[0], hider.from[2], hider.to[0], hider.to[2]];
        [hider.from[0], hider.from[2], hider.to[0], hider.to[2]] = isHeld ? [99, 99, 99, 99] : boxNow(piece, hider.home);
      });
      cat.spots.filter((spot) => spot.piece === piece.name).forEach((spot) => {
        spot.home ??= { box: spot.box, not: spot.not };
        spot.box = isHeld ? [99, 99, 99, 99] : boxNow(piece, spot.home.box);
        if (spot.not) spot.not = [...now(piece, spot.home.not[0], spot.home.not[1]), spot.home.not[2]];
      });
    }
    function show(piece, part = 1) {
      if (piece.chair) { piece.chair.moved = true; return; }
      const { group } = piece, high = piece === held ? 0.07 : 0;
      group.position.x += (piece.x - group.position.x) * part;
      group.position.y += (high - group.position.y) * part;
      group.position.z += (piece.z - group.position.z) * part;
      group.rotation.y += (piece.angle - group.rotation.y) * part;
    }
    const isStill = ({ group, x, z, angle }) => Math.abs(group.position.x - x) + Math.abs(group.position.z - z) + Math.abs(group.rotation.y - angle) < 0.003;

    // ---------- Is there room? ----------
    function isFree(piece, x, z) {
      const shape = shapeAt(piece, x, z);
      if (shape[0] < ROOM[0] - 0.005 || shape[1] < ROOM[1] - 0.005 || shape[2] > ROOM[2] + 0.005 || shape[3] > ROOM[3] + 0.005 || meets(shape, DOORWAY)) return false;
      if (Math.hypot(me.x - Math.max(shape[0], Math.min(me.x, shape[2])), me.z - Math.max(shape[1], Math.min(me.z, shape[3]))) < YOU) return false;
      // Chairs step aside for furniture, but not for another chair.
      return !all.some((other) => other !== piece && (!other.chair || piece.chair) && meets(shape, shapeAt(other, other.x, other.z)));
    }
    // Inside the room, and straight against a wall if it is nearly there
    function tidy(piece, x, z) {
      const [left, back, right, front] = shapeAt(piece, 0, 0), near = 0.14;
      const fit = (n, low, high, from, to) => (n + low < from + near ? from - low : n + high > to - near ? to - high : n);
      return [fit(x, left, right, ROOM[0], ROOM[2]), fit(z, back, front, ROOM[1], ROOM[3])];
    }
    // The nearest free place, or null
    function free(piece, x, z, most = 1.6) {
      for (let far = 0; far <= most; far += 0.1) for (let i = 0; i < (far ? 16 : 1); i++) {
        const spot = tidy(piece, x + Math.cos(i * Math.PI / 8) * far, z + Math.sin(i * Math.PI / 8) * far);
        if (isFree(piece, ...spot)) return spot;
      }
      return null;
    }

    // ---------- Dragging and rotating ----------
    let grip = null;  // where you hold it: { scale, x, z }, and the spot it should go to
    // The spot of the floor under the finger, seen from where you stand.
    // "scale" makes it start exactly at the place you grabbed, however high that was.
    function under(ray, scale) {
      const { origin, direction } = ray, flat = Math.hypot(direction.x, direction.z) || 0.001;
      const far = direction.y < -0.05 ? Math.min(8, origin.y / -direction.y * flat) : 8;
      return [origin.x + direction.x / flat * far * scale, origin.z + direction.z / flat * far * scale, far];
    }
    function choose(piece) {
      chosen = piece;
      showRing();
    }
    // "hit" is the point of the piece that you grabbed.
    function pick(piece, ray, hit) {
      choose(piece);
      held = piece;
      const scale = Math.hypot(hit.x - ray.origin.x, hit.z - ray.origin.z) / under(ray, 1)[2];
      const [x, z] = under(ray, scale);
      grip = { scale, x: piece.x - x, z: piece.z - z, spot: null };
      settle(piece);
      cat.settle();
      room.shade(piece.name);
    }
    function drag(ray) {
      if (!held) return;
      const [x, z] = under(ray, grip.scale);
      grip.spot = [x + grip.x, z + grip.z];
    }
    // Everyone else makes room, and the new place is kept.
    function land(piece) {
      settle(piece);
      play.settle();  // chairs and the ball get out of the way
      cat.settle();
      room.shade();
      all.filter((one) => one.chair).forEach(settle);
      showRing();
      keep();
    }
    function put() {
      if (!held) return;
      const piece = held;
      held = null;
      land(piece);
    }
    // "way" is 1 or -1. Returns false if there is no room to rotate.
    function rotate(way) {
      const piece = chosen;
      if (!piece) return false;
      if (piece.chair) { piece.chair.turn += way * Math.PI / 4; piece.chair.moved = true; }
      else {
        const { quarter, x, z } = piece;
        piece.quarter = (quarter + way + 4) % 4;
        const spot = free(piece, x, z, 2.5);
        if (!spot) { piece.quarter = quarter; return false; }
        [piece.x, piece.z] = spot;
        piece.angle += way * quarterTurn;
      }
      if (!held) land(piece);
      return true;
    }
    // Every frame. Returns true if shadows have to be drawn again.
    function step(seconds, isCalm) {
      if (held && grip.spot) {
        const spot = free(held, ...grip.spot);
        if (spot) [held.x, held.z] = spot;
        if (held.chair) held.chair.moved = true;
        grip.spot = null;
        settle(held);
      }
      if (chosen) showRing();
      let hasMoved = false;
      all.forEach((piece) => {
        if (piece.chair) { if (piece === held) hasMoved = true; return; }
        const high = piece === held ? 0.07 : 0;
        if (isStill(piece) && Math.abs(piece.group.position.y - high) < 0.002) return;
        show(piece, isCalm ? 1 : 1 - Math.exp(-seconds * 14));
        hasMoved = true;
      });
      return hasMoved;
    }

    // ---------- Keeping it ----------
    const isHome = (piece) => Math.abs(piece.x - piece.homeX) + Math.abs(piece.z - piece.homeZ) < 0.02 && (piece.chair ? Math.abs(piece.chair.turn - piece.homeTurn) < 0.02 : piece.quarter === 0);
    const short = (n) => Math.round(n * 100) / 100;
    function keep() {
      const places = {};
      all.forEach((piece) => { if (!isHome(piece)) places[piece.name] = [short(piece.x), short(piece.z), piece.chair ? short(piece.chair.turn) : piece.quarter]; });
      save(places);
    }
    function stand(places) {
      all.forEach((piece) => {
        const [x, z, turned] = places[piece.name] ?? [piece.homeX, piece.homeZ, piece.chair ? piece.homeTurn : 0];
        if (piece.chair) Object.assign(piece.chair, { turn: turned, goX: 0, goZ: 0, spin: 0 });
        else { piece.quarter = ((Math.round(turned) % 4) + 4) % 4; piece.angle = piece.quarter * quarterTurn; }
        piece.x = x;
        piece.z = z;
        settle(piece);
        show(piece);
      });
      play.settle();
      cat.settle();
      room.shade();
      all.forEach(settle);
    }
    function reset() {
      held = null;
      choose(null);
      stand({});
      save({});
    }

    // What is under the finger: { piece, point }, or null
    const seen = (ray) => {
      play.chairs.forEach((chair, i) => settle(all.find((piece) => piece.name === `chair${i + 1}`)));  // you may have pushed them
      const hit = ray.intersectObjects(all.map((piece) => piece.box), false)[0];
      return hit ? { piece: hit.object.piece, point: hit.point } : null;
    };
    all.forEach(settle);
    return { pick, drag, put, choose, rotate, step, stand, reset, seen, get held() { return held; }, get chosen() { return chosen; } };
  }

  return { make };
})();
