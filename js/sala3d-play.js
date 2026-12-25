// The parts of the 3D sala that move: chairs you can push, a sipa ball,
// the swinging lamp, fireflies, and the 3D name of the thing in front of you.

const Play3D = (() => {
  const T = THREE;
  const between = (from, to) => from + Math.random() * (to - from);

  // ---------- Chairs, ball, lamp and parol ----------
  const CHAIR = 0.27, BALL = 0.12;  // how wide they are, from the middle

  function makeThings(scene, room) {
    const { chairs, walls, low, lamp, parol, bulb } = room;
    chairs.forEach((chair) => Object.assign(chair, { goX: 0, goZ: 0, spin: 0, lean: 0, leaning: 0, leanX: 0, leanZ: 0 }));

    // A woven rattan ball
    const weave = room.paint(256, 128, (c) => {
      c.fillStyle = "#6E3F1E"; c.fillRect(0, 0, 256, 128);
      c.lineWidth = 9;
      ["#D99A4E", "#F0BE74", "#C98742"].forEach((color, i) => {
        c.strokeStyle = color;
        for (let x = -128; x < 384; x += 42) {
          c.beginPath(); c.moveTo(x + i * 14, 0); c.lineTo(x + i * 14 + (i - 1) * 74, 128); c.stroke();
        }
      });
    });
    const skin = room.grounded(new T.MeshLambertMaterial({ map: weave }));
    const ball = new T.Mesh(new T.SphereGeometry(BALL, 24, 16), skin);
    ball.castShadow = ball.receiveShadow = true;
    ball.position.set(1.1, BALL, 1.35);
    const under = new T.Mesh(new T.PlaneGeometry(0.42, 0.42), room.softSpot);
    under.rotation.x = -Math.PI / 2;
    scene.add(ball, under);
    const go = new T.Vector3(), axis = new T.Vector3(), roll = new T.Quaternion();

    const inside = (x, z, r, boxes) => boxes.some(([left, back, right, front]) => {
      const dx = x - Math.max(left, Math.min(x, right)), dz = z - Math.max(back, Math.min(z, front));
      return dx * dx + dz * dz < r * r;
    });
    const canStand = (chair, x, z) => Math.abs(x) < 3.75 - CHAIR && z > -3.15 + CHAIR && z < 3.4 - CHAIR && !inside(x, z, CHAIR - 0.04, walls) &&
      !chairs.some((other) => other !== chair && Math.hypot(other.x - x, other.z - z) < CHAIR * 1.9);

    function bump(chair, x, z, power) {
      chair.goX += x * power;
      chair.goZ += z * power;
      chair.leaning += power * 0.9;
      chair.leanX = z;
      chair.leanZ = -x;
      chair.spin += (Math.random() - 0.5) * power * 0.9;
    }

    // You are a circle on the floor. Chairs slide away from you if they can.
    function push(me, body, speed) {
      chairs.forEach((chair) => {
        const x = chair.x - me.x, z = chair.z - me.z, far = Math.hypot(x, z) || 0.001;
        const over = body + CHAIR - 0.06 - far;
        if (over <= 0) return;
        const nx = x / far, nz = z / far;
        if (canStand(chair, chair.x + nx * over, chair.z + nz * over)) {
          chair.x += nx * over;
          chair.z += nz * over;
          if (Math.hypot(chair.goX, chair.goZ) < 0.3) bump(chair, nx, nz, 0.25 + speed * 0.22);
        } else {
          me.x -= nx * over;
          me.z -= nz * over;
        }
        chair.moved = true;
      });
      const x = ball.position.x - me.x, z = ball.position.z - me.z, far = Math.hypot(x, z) || 0.001;
      if (far < body + BALL && ball.position.y < 0.6) {
        const kick = 1.1 + speed * 1.15;
        if (go.x * x / far + go.z * z / far < kick) go.set(x / far * kick, Math.max(go.y, 0.7 + speed * 0.5), z / far * kick);
      }
    }

    function moveChair(chair, seconds) {
      const speed = Math.hypot(chair.goX, chair.goZ);
      if (speed < 0.01 && Math.abs(chair.lean) + Math.abs(chair.leaning) < 0.002 && !chair.moved) return false;
      chair.moved = false;
      const x = chair.x + chair.goX * seconds, z = chair.z + chair.goZ * seconds;
      if (canStand(chair, x, z)) {
        chair.x = x;
        chair.z = z;
      } else {
        // Pass the push on to another chair, if that is what is in the way
        const other = chairs.find((one) => one !== chair && Math.hypot(one.x - x, one.z - z) < CHAIR * 1.95);
        if (other && speed > 0.15) bump(other, (other.x - x) / CHAIR / 2, (other.z - z) / CHAIR / 2, speed * 0.6);
        chair.goX *= -0.25;
        chair.goZ *= -0.25;
      }
      const slow = Math.exp(-seconds * 5);
      chair.goX *= slow;
      chair.goZ *= slow;
      chair.turn += chair.spin * seconds;
      chair.spin *= slow;
      // It tips a little and settles back.
      chair.leaning += (-chair.lean * 190 - chair.leaning * 9) * seconds;
      chair.lean = Math.max(-0.12, Math.min(0.12, chair.lean + chair.leaning * seconds));
      chair.group.position.set(chair.x, Math.abs(chair.lean) * 0.16, chair.z);
      chair.group.rotation.set(chair.leanX * chair.lean, 0, chair.leanZ * chair.lean);
      chair.group.rotateY(chair.turn);
      return true;
    }

    function moveBall(seconds) {
      const at = ball.position;
      if (go.lengthSq() < 0.0006 && at.y <= BALL + 0.002) { go.set(0, 0, 0); return false; }
      go.y -= 9.8 * seconds;
      // Each direction alone, so it bounces back the right way
      ["x", "z"].forEach((side) => {
        const before = at[side];
        at[side] += go[side] * seconds;
        const isOut = Math.abs(at.x) > 3.9 - BALL || at.z < -3.25 + BALL || at.z > 3.4 - BALL;
        if (isOut || inside(at.x, at.z, BALL, low)) {
          at[side] = before;
          go[side] *= -0.62;
        }
      });
      chairs.forEach((chair) => {
        const x = at.x - chair.x, z = at.z - chair.z, far = Math.hypot(x, z) || 0.001;
        if (far > BALL + 0.2 || at.y > 0.9) return;
        const nx = x / far, nz = z / far, into = -(go.x * nx + go.z * nz);
        if (into <= 0) return;
        go.x += nx * into * 1.6;
        go.z += nz * into * 1.6;
        if (into > 0.5) bump(chair, -nx, -nz, into * 0.12);
      });
      at.y += go.y * seconds;
      const [left, back, right, front] = room.pieces.table.boxes[0].now;
      const isUnderTable = at.x > left && at.x < right && at.z > back && at.z < front;
      if (isUnderTable && at.y > 0.62) { at.y = 0.62; go.y = Math.min(0, go.y); }
      if (at.y < BALL) {
        at.y = BALL;
        go.y = go.y < -0.5 ? -go.y * 0.58 : 0;
      }
      const slow = Math.exp(-seconds * (at.y < BALL + 0.01 ? 0.9 : 0.1));
      go.x *= slow;
      go.z *= slow;
      const speed = Math.hypot(go.x, go.z);
      if (speed > 0.001) ball.quaternion.premultiply(roll.setFromAxisAngle(axis.set(go.z / speed, 0, -go.x / speed), speed * seconds / BALL));
      under.position.set(at.x, 0.018, at.z);
      under.scale.setScalar(Math.max(0.3, 1 - (at.y - BALL)));
      return true;
    }
    under.position.set(1.1, 0.018, 1.35);

    // After furniture has moved, chairs and the ball that are in its way go to the nearest free spot.
    function settle() {
      const nearest = (x, z, isGood) => {
        for (let far = 0; far < 5; far += 0.1) for (let i = 0; i < (far ? 16 : 1); i++) {
          const nx = x + Math.cos(i * Math.PI / 8) * far, nz = z + Math.sin(i * Math.PI / 8) * far;
          if (isGood(nx, nz)) return [nx, nz];
        }
        return [x, z];
      };
      chairs.forEach((chair) => {
        [chair.x, chair.z] = nearest(chair.x, chair.z, (x, z) => canStand(chair, x, z));
        chair.moved = true;
      });
      const at = ball.position;
      [at.x, at.z] = nearest(at.x, at.z, (x, z) => Math.abs(x) < 3.7 && z > -3.1 && z < 3.2 && !inside(x, z, BALL, low));
      go.y = 0.2;  // awake, so that its shadow comes along
    }

    // Hanging things swing back to the middle, a little less each time.
    const swings = [
      { item: lamp, x: 0, z: 0, goX: 0, goZ: 0, pull: 10, slow: 0.45, breeze: 0.016 },
      { item: parol, x: 0, z: 0, goX: 0, goZ: 0, pull: 16, slow: 0.5, breeze: 0.05 }
    ];
    // The wind also moves them a little, always. The light itself stays still for
    // that, or every shadow in the room would have to be drawn again each time.
    let clock = 0;
    const hang = (one) => one.item.rotation.set(one.x + Math.sin(clock * 0.9) * one.breeze * 0.5, 0, one.z + Math.sin(clock * 1.3 + 1) * one.breeze);
    function swing(one, seconds) {
      if (Math.abs(one.x) + Math.abs(one.z) + Math.abs(one.goX) + Math.abs(one.goZ) < 0.003) return false;
      ["x", "z"].forEach((side) => {
        const speed = side === "x" ? "goX" : "goZ";
        one[speed] += (-one[side] * one.pull - one[speed] * one.slow) * seconds;
        one[side] += one[speed] * seconds;
      });
      return true;
    }
    const down = new T.Vector3(), still = new T.Euler();
    function hangLight() {
      // The light moves with the lamp, so every shadow in the room moves too.
      down.set(0, -0.93, 0).applyEuler(still.set(swings[0].x, 0, swings[0].z));
      bulb.position.copy(lamp.position).add(down);
      bulb.target.position.copy(bulb.position).addScaledVector(down, 2);
      bulb.updateMatrixWorld();
      bulb.target.updateMatrixWorld();
    }
    hangLight();

    // Taps. Returns true if something was there.
    const lampSpace = new T.Mesh(new T.SphereGeometry(0.42));
    lampSpace.position.set(0, 2.15, -0.4);
    lampSpace.updateMatrixWorld();
    function tap(ray) {
      const x = ray.ray.direction.x, z = ray.ray.direction.z;
      if (ray.intersectObject(ball).length) {
        go.set(x * 1.6, 2.4, z * 1.6);
        return true;
      }
      if (ray.intersectObject(lampSpace).length) {
        swings[0].goX += -z * 0.75;
        swings[0].goZ += x * 0.75;
        return true;
      }
      const hit = chairs.find((chair) => ray.intersectObject(chair.group, true).length);
      if (hit) bump(hit, x, z, 0.9);
      return Boolean(hit);
    }

    // Returns true if a shadow has to be drawn again.
    let wind = 0;
    function step(seconds, me, speed, isCalm) {
      // Walking past the parol makes it sway.
      wind -= seconds;
      if (speed > 1 && wind < 0 && Math.hypot(me.x + 1.85, me.z + 3.2) < 1.5) { swings[1].goZ += 0.5; wind = 1.2; }
      // Small steps, so nothing jumps through a wall on a slow phone
      let hasMoved = false;
      const parts = Math.ceil(seconds / 0.017);
      for (let i = 0; i < parts; i++) {
        chairs.forEach((chair) => { hasMoved = moveChair(chair, seconds / parts) || hasMoved; });
        hasMoved = moveBall(seconds / parts) || hasMoved;
        swing(swings[1], seconds / parts);
        if (swing(swings[0], seconds / parts)) { hangLight(); hasMoved = true; }
      }
      if (!isCalm) clock += seconds;
      swings.forEach(hang);
      return hasMoved;
    }
    // The ball rolls back from something round at x, z.
    function bounceOff(x, z, r) {
      const dx = ball.position.x - x, dz = ball.position.z - z, far = Math.hypot(dx, dz) || 0.001;
      if (!r || far > r + BALL || ball.position.y > 0.5) return;
      const into = -(go.x * dx + go.z * dz) / far;
      if (into > 0) { go.x += dx / far * into * 1.6; go.z += dz / far * into * 1.6; }
      else if (go.lengthSq() < 0.01) go.set(dx / far * 0.5, 0, dz / far * 0.5);
    }
    return { push, step, tap, settle, bounceOff, ball, chairs, swings };
  }

  // ---------- Fireflies and moths ----------
  function makeInsects(scene, isPhone) {
    const count = isPhone ? 14 : 22;
    const flies = Array.from({ length: count }, () => ({
      at: new T.Vector3(between(-3, 3), between(0.6, 2.3), between(-2.8, 3)), go: new T.Vector3(), goal: new T.Vector3(), wait: 0, beat: between(0, 6)
    }));
    const shape = new T.BufferGeometry();
    const places = new T.BufferAttribute(new Float32Array(count * 3), 3), lights = new T.BufferAttribute(new Float32Array(count), 1);
    shape.setAttribute("position", places);
    shape.setAttribute("light", lights);
    const material = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { tall: { value: 800 } },
      vertexShader: `attribute float light; uniform float tall; varying float power;
      void main() {
        vec4 seen = modelViewMatrix * vec4(position, 1.0);
        power = light * smoothstep(0.12, 0.4, -seen.z);
        gl_PointSize = min(tall * 0.2, tall * 0.075 / max(0.15, -seen.z));
        gl_Position = projectionMatrix * seen;
      }`,
      fragmentShader: `varying float power;
      void main() {
        float far = length(gl_PointCoord - 0.5) * 2.0;
        float heart = smoothstep(0.2, 0.08, far), halo = pow(max(0.0, 1.0 - far), 2.6);
        gl_FragColor = vec4((vec3(1.0, 0.95, 0.5) * heart * 4.0 + vec3(0.75, 1.0, 0.25) * halo * 0.7) * power, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
    });
    const swarm = new T.Points(shape, material);
    swarm.frustumCulled = false;
    swarm.renderOrder = 6;
    scene.add(swarm);

    // Two moths going around the lamp
    const wing = new T.BufferGeometry();
    wing.setAttribute("position", new T.BufferAttribute(new Float32Array([0, 0, 0.035, 0, 0, -0.03, 0.06, 0, 0.05, 0, 0, -0.02, 0.045, 0, -0.045, 0.06, 0, 0.03]), 3));
    wing.computeVertexNormals();
    const paper = new T.MeshLambertMaterial({ color: "#EBD9B0", emissive: "#5A4526", side: T.DoubleSide });
    const moths = [0, 1].map((i) => {
      const moth = new T.Group(), wings = [new T.Mesh(wing, paper), new T.Mesh(wing, paper)];
      wings[1].scale.x = -1;
      moth.add(...wings);
      scene.add(moth);
      return { moth, wings, shift: i * 2.7 };
    });

    const way = new T.Vector3();
    function step(seconds, time, eyes, ahead, tall) {
      material.uniforms.tall.value = tall;
      flies.forEach((fly, i) => {
        fly.wait -= seconds;
        if (fly.wait < 0) {
          fly.wait = between(1.5, 4.5);
          // Some come to see you; the others go anywhere in the room.
          if (i % 5 < 2) fly.goal.copy(eyes).addScaledVector(ahead, between(0.5, 1.6)).add(way.set(between(-0.8, 0.8), between(-0.5, 0.35), between(-0.8, 0.8)));
          else fly.goal.set(between(-3.4, 3.4), between(0.4, 2.5), between(-3, 3.2));
        }
        fly.go.addScaledVector(way.copy(fly.goal).sub(fly.at).clampLength(0, 1), seconds * 1.1);
        fly.go.x += Math.sin(time * 2.3 + i * 5) * seconds * 0.9;
        fly.go.y += Math.sin(time * 3.1 + i * 3) * seconds * 0.9;
        fly.go.z += Math.cos(time * 2.7 + i * 7) * seconds * 0.9;
        const far = way.copy(fly.at).sub(eyes).length();
        if (far < 0.45) fly.go.addScaledVector(way, seconds * 5 / Math.max(0.1, far));  // never into your eyes
        fly.go.multiplyScalar(Math.exp(-seconds * 1.3));
        fly.at.addScaledVector(fly.go, seconds);
        fly.at.set(Math.max(-3.8, Math.min(3.8, fly.at.x)), Math.max(0.15, Math.min(2.75, fly.at.y)), Math.max(-3.2, Math.min(3.35, fly.at.z)));
        places.setXYZ(i, fly.at.x, fly.at.y, fly.at.z);
        lights.setX(i, 0.12 + 0.88 * Math.max(0, Math.sin(time * 1.5 + fly.beat)) ** 1.5);
      });
      places.needsUpdate = lights.needsUpdate = true;
      moths.forEach(({ moth, wings, shift }) => {
        const angle = time * 1.9 + shift, r = 0.5 + Math.sin(time * 1.3 + shift) * 0.14;
        moth.position.set(Math.cos(angle) * r, 2.0 + Math.sin(time * 2.6 + shift) * 0.13, -0.4 + Math.sin(angle) * r);
        moth.rotation.y = -angle;
        const flap = 0.3 + Math.sin(time * 38 + shift) * 0.8;
        wings[0].rotation.z = flap;
        wings[1].rotation.z = -flap;
      });
    }
    // The moths come only for the lamp.
    return { step, show(isSeen, isLampOn = true) { swarm.visible = isSeen; moths.forEach(({ moth }) => { moth.visible = isSeen && isLampOn; }); } };
  }

  // ---------- The name of the thing in front of you ----------
  // Thick letters: the same word many times, one behind the other.
  function makeName(scene) {
    const LAYERS = 12, DEEP = 0.34;
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 512;
    const picture = new T.CanvasTexture(canvas);
    picture.colorSpace = T.SRGBColorSpace;
    picture.anisotropy = 4;
    const spots = [], uvs = [], order = [];
    for (let i = 0; i < LAYERS; i++) {
      const z = (i / (LAYERS - 1) - 1) * DEEP, isFront = i === LAYERS - 1;
      [[-2, -0.5], [2, -0.5], [2, 0.5], [-2, 0.5]].forEach(([x, y]) => { spots.push(x, y, z); uvs.push(x / 4 + 0.5, (y + 0.5) / 2 + (isFront ? 0.5 : 0)); });
      order.push(...[0, 1, 2, 0, 2, 3].map((n) => n + i * 4));
    }
    const shape = new T.BufferGeometry();
    shape.setAttribute("position", new T.Float32BufferAttribute(spots, 3));
    shape.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
    shape.setIndex(order);
    const name = new T.Mesh(shape, new T.MeshBasicMaterial({ map: picture, transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide }));
    name.renderOrder = 10;
    name.frustumCulled = false;
    name.visible = false;
    scene.add(name);

    let words = "", long = 1, size = 0, grow = 0, isShown = false;
    function write(text) {
      if (text === words) return;
      words = text;
      const c = canvas.getContext("2d");
      c.clearRect(0, 0, 1024, 512);
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.lineJoin = "round";
      c.font = '700 170px "Londrina Solid", "Arial Narrow", sans-serif';
      const wide = c.measureText(text).width;
      if (wide > 940) c.font = `700 ${Math.floor(170 * 940 / wide)}px "Londrina Solid", "Arial Narrow", sans-serif`;
      long = Math.min(940, wide) / 256 + 0.15;
      [[128, "#FFD84A", "#4B2A1C"], [384, "#C9652B", "#4B2A1C"]].forEach(([y, fill, line]) => {
        c.lineWidth = 26;
        c.strokeStyle = line;
        c.strokeText(text, 512, y);
        c.fillStyle = fill;
        c.fillText(text, 512, y);
      });
      const shine = c.createLinearGradient(0, 60, 0, 190);
      shine.addColorStop(0, "#FFF6C9"); shine.addColorStop(0.5, "#FFD84A"); shine.addColorStop(1, "#FFB02E");
      c.fillStyle = shine;
      c.fillText(text, 512, 128);
      picture.needsUpdate = true;
    }

    const spot = new T.Vector3();
    return {
      mesh: name,
      show(text) { if (text) write(text); isShown = Boolean(text); },
      step(seconds, time, camera, at, isCalm) {
        // Pops up like a spring
        if (isCalm) size = isShown ? 1 : 0;
        else {
          grow += ((isShown ? 1 : 0) - size) * seconds * 260 - grow * seconds * 19;
          size = Math.max(0, size + grow * seconds);
        }
        name.visible = size > 0.02;
        if (!name.visible || !at) return;
        // In front of the thing, and never outside of what you see
        spot.copy(at).lerp(camera.position, 0.24).project(camera);
        const edge = 0.86, high = Math.tan(T.MathUtils.degToRad(camera.fov / 2));
        spot.y = Math.max(-0.5, Math.min(0.62, spot.y));
        spot.unproject(camera);
        const far = Math.max(0.35, spot.distanceTo(camera.position));
        const tall = Math.min(0.26 * far * high, 2 * edge * far * high * camera.aspect / long);
        spot.project(camera);
        const room = Math.max(0, edge - tall * long / 2 / (far * high * camera.aspect));
        spot.x = Math.max(-room, Math.min(room, spot.x));
        name.position.copy(spot.unproject(camera));
        if (!isCalm) name.position.y += Math.sin(time * 2) * 0.012 * far;
        name.scale.setScalar(tall * size);
        name.quaternion.copy(camera.quaternion);
        // Turned a little from side to side, so you can see how thick it is
        name.rotateY(0.22 + (isCalm ? 0 : Math.sin(time * 1.1) * 0.2));
        name.rotateX(-0.16);
      }
    };
  }

  return { makeThings, makeInsects, makeName };
})();
