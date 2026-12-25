// The cat of the 3D sala. It sleeps on the floor. You can pet it, carry it
// around, and put it down on the floor, the table or the videoke machine.
// Its sounds are in sounds.js.

const Cat3D = (() => {
  const T = THREE;
  const FUR = "#E8954A", STRIPE = "#C9742F", CREAM = "#FFF3DC", PINK = "#E8796A", LINE = "#4B2A1C";
  const SIZE = 0.24;  // how much room it needs on the floor, from the middle
  const FAR = 3.4;    // how far away you can put it down

  // Places above the floor where a cat can sit: left, back, right, front, how high.
  // "not" is a circle that is already full: x, z, how wide. They move with their piece of furniture.
  const SPOTS = [
    { piece: "table", box: [-1.0, -0.87, 1.0, 0.07], y: 0.8, not: [0, -0.4, 0.6] },   // the table, beside the bilao
    { piece: "videoke", box: [-3.72, -0.92, -3.3, -0.26], y: 1.92 }                     // the videoke machine
  ];

  const mix = (a, b, x) => a + (b - a) * x;

  function make(scene, room, play) {
    const { builder } = Room3D;
    // Everything is one "thing", so it has the same outline as the rest of the room.
    const part = (make) => {
      const b = builder();
      b.thing("cat", () => make(b));
      return b.finish();
    };

    const belly = part((b) => {
      b.ball(FUR, 0.17, 0, 0, 0, { size: [0.95, 0.82, 1.35] });
      b.ball(FUR, 0.13, 0, 0.005, 0.12, { size: [1, 1, 1] });
      b.ball(CREAM, 0.09, 0, -0.03, 0.18, { size: [0.9, 1, 0.8] });
      [-0.13, -0.05, 0.03].forEach((z) => b.ball(STRIPE, 0.1, 0, 0.058, z, { size: [1.25, 0.84, 0.2] }));
    });
    const eyes = {};
    const head = new T.Group();
    head.add(part((b) => {
      b.ball(FUR, 0.118, 0, 0, 0, { size: [1.12, 0.94, 0.95] });
      b.ball(CREAM, 0.05, 0, -0.035, 0.088, { size: [1.35, 0.8, 0.7] });
      b.ball(PINK, 0.014, 0, -0.012, 0.124, { size: [1.2, 0.8, 0.8] });
      [-1, 1].forEach((side) => {
        b.add(new T.ConeGeometry(0.05, 0.095, 4), FUR, side * 0.075, 0.115, 0, { turn: [0, Math.PI / 4, -side * 0.24], size: [1, 1, 0.6] });
        b.add(new T.ConeGeometry(0.03, 0.06, 4), PINK, side * 0.076, 0.112, 0.014, { turn: [0, Math.PI / 4, -side * 0.24], size: [1, 1, 0.6] });
        [-0.012, 0.012].forEach((y) => b.box(CREAM, 0.09, 0.004, 0.004, side * 0.115, -0.03 + y, 0.085, { round: 0.001, turn: [0, -side * 0.5, side * y * 9] }));
      });
      [-0.03, 0, 0.03].forEach((x) => b.ball(STRIPE, 0.03, x, 0.09, 0.045, { size: [0.3, 0.75, 0.9] }));
    }));
    eyes.shut = part((b) => [-1, 1].forEach((side) => b.box(LINE, 0.036, 0.008, 0.008, side * 0.05, 0.012, 0.106, { round: 0.003, turn: [0, side * 0.42, side * 0.18] })));
    eyes.open = part((b) => [-1, 1].forEach((side) => {
      b.ball(LINE, 0.02, side * 0.05, 0.014, 0.1, { size: [0.85, 1.15, 0.6] });
      b.ball("#FFFFFF", 0.006, side * 0.05 + 0.006, 0.024, 0.112);
    }));
    head.add(eyes.shut, eyes.open);

    // Each leg hangs from the body, so it can fold under or dangle.
    const legs = [[-0.085, 0.13], [0.085, 0.13], [-0.095, -0.13], [0.095, -0.13]].map(([x, z]) => {
      const leg = part((b) => {
        b.pole(FUR, 0.042, 0.034, 0.15, 0, -0.06, 0);
        b.ball(FUR, 0.044, 0, 0.01, 0);
        b.ball(CREAM, 0.04, 0, -0.135, 0.012, { size: [1, 0.72, 1.25] });
      });
      leg.position.set(x, -0.05, z);
      return leg;
    });
    // The tail starts inside the body, and its second half hangs from the first.
    const tube = (points, colors) => part((b) => {
      const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
      const count = 7;
      for (let i = 0; i <= count; i++) {
        const { x, y, z } = curve.getPointAt(i / count);
        b.ball(colors(i / count), 0.036, x, y, z);
      }
    });
    const tail = new T.Group(), tip = new T.Group();
    tail.add(tube([[0, 0, 0.06], [0, 0.005, -0.05], [0, 0.0, -0.13]], (n) => (n > 0.45 && n < 0.75 ? STRIPE : FUR)));
    tip.add(tube([[0, 0, 0], [0.03, 0.005, -0.075], [0.09, 0, -0.13]], (n) => (n > 0.7 ? CREAM : n > 0.25 && n < 0.5 ? STRIPE : FUR)));
    tip.position.set(0, 0, -0.13);
    tail.add(tip);
    tail.position.set(0, 0.0, -0.18);

    const body = new T.Group();
    body.add(belly, head, tail, ...legs);
    const cat = new T.Group();
    cat.add(body);
    scene.add(cat);
    const under = new T.Mesh(new T.PlaneGeometry(0.66, 0.78), room.softSpot);
    under.rotation.x = -Math.PI / 2;
    under.renderOrder = -1;
    scene.add(under);

    // Small hearts when it is happy
    const heart = room.paint(64, 64, (c) => {
      c.fillStyle = "#FF6F7D"; c.strokeStyle = "#5A2430"; c.lineWidth = 5;
      c.beginPath(); c.moveTo(32, 56); c.bezierCurveTo(-6, 28, 10, 2, 32, 20); c.bezierCurveTo(54, 2, 70, 28, 32, 56); c.fill(); c.stroke();
    });
    const hearts = Array.from({ length: 6 }, () => {
      const one = new T.Mesh(new T.PlaneGeometry(0.1, 0.1), new T.MeshBasicMaterial({ map: heart, transparent: true, depthWrite: false }));
      one.visible = false;
      one.renderOrder = 8;
      one.life = 0;
      scene.add(one);
      return one;
    });

    // ---------- Where it can be ----------
    const isInside = (x, z, r, [left, back, right, front]) => {
      const dx = x - Math.max(left, Math.min(x, right)), dz = z - Math.max(back, Math.min(z, front));
      return dx * dx + dz * dz < r * r;
    };
    const canLie = (x, z) => Math.abs(x) < 3.9 - SIZE && z > -3.3 + SIZE && z < 3.4 - SIZE && !room.low.some((box) => isInside(x, z, SIZE - 0.03, box)) &&
      !play.chairs.some((chair) => Math.hypot(chair.x - x, chair.z - z) < SIZE + 0.2);
    // The nearest free place on the floor, or nothing
    function floorNear(x, z, most = 1.5) {
      if (canLie(x, z)) return { x, y: 0, z };
      for (let far = 0.08; far <= most; far += 0.08) for (let i = 0; i < 16; i++) {
        const a = i * Math.PI / 8, nx = x + Math.cos(a) * far, nz = z + Math.sin(a) * far;
        if (canLie(nx, nz)) return { x: nx, y: 0, z: nz };
      }
      return null;
    }

    // Where the line from your eyes through the finger lands
    const hit = new T.Vector3();
    function aim(ray) {
      const { origin, direction } = ray;
      // Follows the line in small steps, until it meets a table or the floor
      for (let far = 0.3; far < FAR; far += 0.06) {
        hit.copy(origin).addScaledVector(direction, far);
        const spot = SPOTS.find(({ box: [left, back, right, front], y }) =>
          hit.y <= y && hit.x > left - 0.15 && hit.x < right + 0.15 && hit.z > back - 0.15 && hit.z < front + 0.15);
        if (spot) {
          const { box: [left, back, right, front], y, not } = spot;
          const x = Math.max(left, Math.min(right, hit.x)), z = Math.max(back, Math.min(front, hit.z));
          // Beside what already stands there
          const isFull = not && Math.hypot(x - not[0], z - not[1]) < not[2];
          return { x: isFull ? (x < not[0] ? left : right) : x, y, z };
        }
        if (hit.y <= 0) return floorNear(hit.x, hit.z);
      }
      return null;
    }

    // ---------- What it does ----------
    const at = new T.Vector3(-1.95, 0, 1.0);   // where it is, on the floor or on the table
    const goal = new T.Vector3().copy(at);
    let held = "";         // "" or how you hold it: "drag" (a finger) or "arms" (the C key)
    let spot = null;       // where it would land now
    let turn = 0.5, wantTurn = 0.5, fall = 0, awake = 0, joy = 0, up = 0, hop = 0, nextMeow = 25, pets = 0, moved = true;

    const thing = { name: "cat", at: [0, 0, 0], tap: [0.5, 0.42, 0.62], middle: [0, 0, 0] };

    function pet() {
      joy = 1;
      awake = 7;
      Sound.once(pets++ % 2 ? "purr" : "meow");
      hearts.forEach((one, i) => { one.life = 1 + i * 0.16; one.side = (i % 3 - 1) * 0.12 + (Math.random() - 0.5) * 0.08; });
    }
    function lift(way) {
      if (held) return;
      held = way;
      awake = 9;
      fall = 0;
      spot = null;
      Sound.once("mrrp");
    }
    function drop(me, ray = null) {
      if (!held) return;
      if (ray) spot = aim(ray);
      held = "";
      awake = 6;
      // Straight down if there is no better place
      const place = spot ?? floorNear(cat.position.x, cat.position.z, 4) ?? floorNear(me.x, me.z, 4) ?? { x: -1.95, y: 0, z: 1 };
      goal.set(place.x, place.y, place.z);
      at.copy(goal);
      nextMeow = 12 + Math.random() * 20;
      moved = true;
    }

    // After furniture has moved: off it, and out from under it
    function settle() {
      if (held || (goal.y < 0.1 && canLie(goal.x, goal.z))) return;
      const place = floorNear(goal.x, goal.z, 4);
      if (!place) return;
      goal.set(place.x, 0, place.z);
      awake = Math.max(awake, 6);
      moved = true;
    }

    // You, a chair or the ball come too near: it hops aside. It never blocks you.
    function shoo(x, z, near) {
      if (held || goal.y > 0.1) return;
      const dx = goal.x - x, dz = goal.z - z, far = Math.hypot(dx, dz) || 0.001;
      if (far >= near) return;
      const place = floorNear(x + dx / far * (near + 0.12), z + dz / far * (near + 0.12), 1.2);
      if (!place) return;
      goal.set(place.x, 0, place.z);
      if (awake < 2) { hop = 1; if (Math.random() < 0.35) Sound.once("mrrp"); }
      awake = Math.max(awake, 5);
      wantTurn = Math.atan2(dx, dz);
    }

    const push = new T.Vector3();
    // Returns true if its shadow has to be drawn again.
    function step(seconds, time, { me, camera, ray, isCalm }) {
      const soft = (speed) => 1 - Math.exp(-seconds * speed);
      awake = Math.max(0, awake - seconds);
      joy = Math.max(0, joy - seconds * 0.45);
      const before = cat.position.x * 3 + cat.position.y * 5 + cat.position.z * 7 + cat.rotation.y;

      if (held) {
        spot = aim(ray);
        // In front of your eyes, where the finger points, but never through the floor
        const far = held === "arms" ? 1.3 : Math.min(1.8, spot ? Math.max(1.1, camera.position.distanceTo(push.set(spot.x, spot.y, spot.z)) - 0.35) : 1.4);
        push.copy(ray.origin).addScaledVector(ray.direction, far);
        push.x = Math.max(-3.7, Math.min(3.7, push.x));
        push.z = Math.max(-3.05, Math.min(3.2, push.z));
        push.y = Math.max((spot?.y ?? 0) + 0.24, Math.min(2.4, push.y));
        cat.position.lerp(push, isCalm ? 1 : soft(13));
        wantTurn = Math.atan2(camera.position.x - cat.position.x, camera.position.z - cat.position.z) + (held === "arms" ? 0.5 : 0);
      } else {
        shoo(me.x, me.z, 0.5);
        play.chairs.forEach((chair) => shoo(chair.x, chair.z, SIZE + 0.2));
        play.bounceOff(goal.x, goal.z, goal.y < 0.1 ? 0.2 : 0);
        hop = Math.max(0, hop - seconds * 2.6);
        // It drops, and walks the last bit.
        const high = Math.max(0, cat.position.y - goal.y);
        fall = high > 0.002 ? fall + 7 * seconds : 0;
        cat.position.y = Math.max(goal.y, cat.position.y - fall * seconds);
        const slide = isCalm ? 1 : soft(high > 0.05 ? 16 : 7);
        cat.position.x = mix(cat.position.x, goal.x, slide);
        cat.position.z = mix(cat.position.z, goal.z, slide);
        at.copy(goal);
      }
      const round = Math.atan2(Math.sin(wantTurn - turn), Math.cos(wantTurn - turn));
      turn += round * (isCalm ? 1 : soft(7));
      cat.rotation.y = turn;
      up = mix(up, held ? 1 : 0, isCalm ? 1 : soft(11));

      // The pose: 0 is asleep on the floor, 1 is hanging from your hand
      const breath = isCalm ? 0 : Math.sin(time * 1.7), swing = isCalm ? 0 : Math.sin(time * 5) * up;
      const alert = held || awake > 0.4 ? 1 : 0;
      body.position.y = mix(0.135, 0.02, up) + (isCalm ? 0 : Math.sin(hop * Math.PI) * 0.13);
      body.rotation.set(-1.05 * up, 0, swing * 0.07);
      belly.scale.set(1, 1 + breath * 0.025 * (1 - up), 1);
      const nod = alert && !up ? 0.05 : 0;
      head.position.set(0, mix(0.05 + nod, 0.13, up) + breath * 0.003, mix(0.235, 0.235, up));
      head.rotation.set(mix(alert ? -0.05 : 0.2, 0.95, up) - joy * 0.22, joy * Math.sin(time * 5) * 0.25, joy * Math.sin(time * 4) * 0.28);
      eyes.open.visible = Boolean(alert) && joy < 0.25;
      eyes.shut.visible = !eyes.open.visible;
      legs.forEach((leg, i) => {
        const front = i < 2;
        leg.rotation.set(mix(front ? -1.35 : -1.2, front ? 0.55 : 0.75, up) + swing * (i % 2 ? 0.16 : -0.16), 0, 0);
        leg.position.y = mix(front ? -0.085 : -0.09, -0.04, up);
      });
      const swish = isCalm ? 0 : Math.sin(time * (alert ? 3.2 : 1.1)) * (alert ? 0.3 : 0.1);
      tail.rotation.set(mix(0.42, 0.7, up), mix(0.55, 0, up) + swish * 0.6, 0);
      tip.rotation.set(mix(-0.36, 0.25, up), mix(0.75, 0, up) + swish, 0);

      const floor = held ? spot : goal;
      under.visible = Boolean(floor);
      if (floor) {
        under.position.set(floor.x, floor.y + 0.019, floor.z);
        under.rotation.z = turn;
        under.scale.setScalar(held ? 0.8 : 1);
      }

      hearts.forEach((one) => {
        one.visible = one.life > 0 && one.life <= 1;
        if (one.life <= 0) return;
        one.life -= seconds * 0.8;
        const part = 1 - one.life;
        one.position.copy(cat.position).add(push.set(one.side, 0.36 + part * 0.42, 0));
        if (!isCalm) one.position.x += Math.sin(part * 7 + one.side * 30) * 0.03;
        one.quaternion.copy(camera.quaternion);
        one.scale.setScalar(Math.min(1, part * 6) * (0.75 + one.side));
        one.material.opacity = Math.min(1, one.life * 3);
      });

      // Now and then it says something, louder when you are near.
      nextMeow -= seconds;
      if (nextMeow < 0) {
        nextMeow = 28 + Math.random() * 40;
        const far = Math.hypot(me.x - cat.position.x, me.z - cat.position.z);
        if (Sound.isAwake()) Sound.once(held ? "purr" : "meow", Math.max(0.12, 0.6 - far * 0.13));
        awake = Math.max(awake, 3);
      }

      thing.at = [cat.position.x, cat.position.y + 0.2, cat.position.z];
      thing.spot?.set(...thing.at);
      thing.box?.position.set(cat.position.x, cat.position.y + 0.17, cat.position.z);
      if (thing.box) { thing.box.rotation.y = turn; thing.box.updateMatrixWorld(); }
      const hasMoved = moved || Math.abs(cat.position.x * 3 + cat.position.y * 5 + cat.position.z * 7 + cat.rotation.y - before) > 0.0015;
      moved = false;
      return hasMoved;
    }

    cat.position.copy(at);
    return { spots: SPOTS, settle, thing, pet, lift, drop, step, cat, get held() { return held; }, get goal() { return goal; } };
  }

  return { make };
})();
