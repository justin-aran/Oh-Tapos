// Cabinets and drawers that open. What is inside changes every time.

const Cabinets3D = (() => {
  const T = THREE;

  // Each thing stands on the floor of its shelf: about 30 cm wide, at most 33 cm tall.
  const THINGS_INSIDE = {
    phone(b) {
      b.box("#38485E", 0.13, 0.27, 0.06, 0, 0.14, 0, { round: 0.03, turn: [-0.12, 0, 0] });
      b.box("#A9D07C", 0.09, 0.075, 0.02, 0, 0.2, 0.026, { round: 0.008, turn: [-0.12, 0, 0] });
      for (let i = 0; i < 9; i++) b.box("#F3EBD9", 0.024, 0.017, 0.012, (i % 3 - 1) * 0.033, 0.13 - Math.floor(i / 3) * 0.03, 0.036, { round: 0.005, line: false });
    },
    bags(b) {
      [["#FFFFFF", 0, 0.13, 0, 0.14], ["#8FD8E8", 0.09, 0.09, 0.05, 0.09], ["#F57F66", -0.09, 0.09, 0.05, 0.095], ["#FFC247", 0.02, 0.2, 0.05, 0.08]].forEach(([color, x, y, z, r]) => b.ball(color, r, x, y, z, { size: [1, 0.85, 0.9] }));
      [-0.05, 0.05].forEach((x) => b.ring("#FFFFFF", 0.045, 0.01, x, 0.26, 0, { size: [0.7, 1.2, 1] }));
    },
    tin(b) {
      b.pole("#2F6FA8", 0.14, 0.14, 0.11, 0, 0.055, 0);
      b.pole("#D9604A", 0.03, 0.03, 0.07, -0.06, 0.13, 0.03);
      b.pole("#FFC247", 0.03, 0.03, 0.07, 0.03, 0.13, 0.05);
      b.pole("#7DBB4C", 0.03, 0.03, 0.07, 0.05, 0.13, -0.04);
      b.pole("#4F93C9", 0.145, 0.145, 0.03, 0.02, 0.16, -0.12, { turn: [1.1, 0, 0] });
    },
    tsinelas(b) {
      b.box("#4F9AA8", 0.12, 0.025, 0.28, 0, 0.015, 0, { round: 0.012, turn: [0, 0.35, 0] });
      [-1, 1].forEach((side) => b.pole("#D63F3A", 0.01, 0.01, 0.13, side * 0.03 + 0.02, 0.05, 0.05, { turn: [Math.PI / 2 - 0.3, 0, side * 0.45] }));
    },
    tubs(b) {
      ["#F2B8C6", "#FFF3DC", "#B99AD9"].forEach((color, i) => { b.pole(color, 0.12, 0.105, 0.085, i * 0.006, 0.045 + i * 0.1, 0); b.pole("#D63F3A", 0.127, 0.127, 0.018, i * 0.006, 0.093 + i * 0.1, 0); });
    },
    plates(b) {
      for (let i = 0; i < 6; i++) b.pole(i % 2 ? "#FFF3DC" : "#E8F2F4", 0.14, 0.09, 0.02, 0, 0.012 + i * 0.022, 0);
      b.ring("#4F9AA8", 0.1, 0.005, 0, 0.146, 0, { turn: [Math.PI / 2, 0, 0], line: false });
      b.pole("#FFF3DC", 0.05, 0.035, 0.07, 0, 0.18, 0);
    },
    trophy(b) {
      b.box("#5E3522", 0.15, 0.06, 0.12, 0, 0.03, 0);
      b.pole("#E9A23B", 0.018, 0.04, 0.08, 0, 0.1, 0);
      b.pole("#FFC247", 0.085, 0.035, 0.13, 0, 0.2, 0);
      [-1, 1].forEach((side) => b.ring("#FFC247", 0.04, 0.01, side * 0.095, 0.21, 0));
      b.ball("#FFC247", 0.03, 0, 0.29, 0);
    },
    torotot(b) {
      b.pole("#D63F3A", 0.02, 0.085, 0.28, 0, 0.14, 0);
      [0.07, 0.15, 0.22].forEach((y, i) => b.ring("#FFC247", 0.07 - i * 0.02, 0.009, 0, y, 0, { turn: [Math.PI / 2, 0, 0], line: false }));
      b.pole("#FFF3DC", 0.012, 0.018, 0.04, 0, 0.3, 0);
    },
    ball(b) {
      b.ball("#E0793A", 0.14, 0, 0.14, 0);
      [[0, 0, 0], [0, Math.PI / 2, 0], [Math.PI / 2, 0, 0]].forEach((turn) => b.ring("#4B2A1C", 0.141, 0.004, 0, 0.14, 0, { turn, line: false }));
    },
    umbrella(b) {
      b.pole("#7B4FC0", 0.045, 0.012, 0.26, 0, 0.15, 0, { turn: [0, 0, 0.35] });
      b.pole("#5E3522", 0.009, 0.009, 0.08, -0.055, 0.3, 0, { turn: [0, 0, 0.35], line: false });
      b.pole("#C9D3D8", 0.006, 0.006, 0.05, 0.05, 0.01, 0, { turn: [0, 0, 0.35], line: false });
    },
    mango(b) {
      b.pole("#DCE9C8", 0.1, 0.1, 0.2, 0, 0.1, 0);
      [0, 1, 2, 3, 4, 5].forEach((i) => b.ball("#A9C04C", 0.035, Math.cos(i) * 0.075, 0.05 + i * 0.022, Math.sin(i) * 0.075 + 0.01, { size: [1.2, 0.8, 1], line: false }));
      b.pole("#D9604A", 0.085, 0.085, 0.04, 0, 0.22, 0);
    },
    tabo(b) {
      b.pole("#4FA0D8", 0.1, 0.08, 0.15, 0, 0.075, 0);
      b.pole("#2F6FA8", 0.082, 0.082, 0.004, 0, 0.151, 0, { line: false });
      b.box("#4FA0D8", 0.14, 0.025, 0.04, 0.15, 0.125, 0, { round: 0.01 });
    },
    eggs(b) {
      b.box("#C9B79A", 0.3, 0.05, 0.22, 0, 0.025, 0);
      for (let i = 0; i < 12; i++) b.ball(i % 5 ? "#F1D3B0" : "#FFF6E6", 0.032, -0.105 + i % 4 * 0.07, 0.065, -0.07 + Math.floor(i / 4) * 0.07, { size: [1, 1.3, 1], line: false });
    },
    cat(b) {
      b.ball("#E8954A", 0.12, 0, 0.1, -0.03, { size: [1.05, 0.85, 1] });
      b.ball("#E8954A", 0.075, 0, 0.21, 0.06);
      [-1, 1].forEach((side) => {
        b.add(new T.ConeGeometry(0.025, 0.05, 8), "#C9742F", side * 0.045, 0.285, 0.055);
        b.ball("#A9D07C", 0.017, side * 0.028, 0.222, 0.122, { line: false });
        b.ball("#2A1B1C", 0.009, side * 0.028, 0.222, 0.136, { size: [0.6, 1.3, 1], line: false });
        b.ball("#FFF3DC", 0.03, side * 0.05, 0.025, 0.08);
      });
      b.ball("#FFF3DC", 0.026, 0, 0.19, 0.12, { size: [1.2, 0.8, 0.8], line: false });
      b.ball("#D9604A", 0.008, 0, 0.202, 0.143, { line: false });
    }
  };
  // Flat things, for the drawers
  const THINGS_FLAT = {
    remote(b) {
      b.box("#DCEBEF", 0.1, 0.022, 0.29, 0, 0.012, 0, { round: 0.01, turn: [0, 0.3, 0] });
      b.box("#2F3A44", 0.075, 0.024, 0.24, 0, 0.018, 0, { round: 0.01, turn: [0, 0.3, 0], line: false });
      b.at(0, 0.034, 0, 0.3, () => { for (let i = 0; i < 9; i++) b.ball(i ? "#F3EBD9" : "#D63F3A", 0.008, (i % 3 - 1) * 0.02, 0, -0.08 + Math.floor(i / 3) * 0.04, { line: false }); });
    },
    ketchup(b) {
      [[0, 0, 0.2], [0.08, 0.07, 0.9], [-0.07, 0.05, -0.5], [0.02, -0.09, 1.4]].forEach(([x, z, turn], i) => {
        b.box("#D63F3A", 0.07, 0.014, 0.12, x, 0.01 + i * 0.011, z, { round: 0.006, turn: [0, turn, 0] });
        b.box("#FFF3DC", 0.045, 0.004, 0.03, x, 0.02 + i * 0.011, z, { round: 0.002, turn: [0, turn, 0], line: false });
      });
    },
    batteries(b) {
      [[0, 0, 0.3], [0.06, 0.03, 0.1], [-0.07, 0.02, 0.8], [0.03, -0.09, 1.7]].forEach(([x, z, turn]) => b.at(x, 0.018, z, turn, () => {
        b.pole("#38485E", 0.017, 0.017, 0.075, 0, 0, 0, { turn: [Math.PI / 2, 0, 0] });
        b.pole("#E9A23B", 0.0175, 0.0175, 0.028, 0, 0, 0.038, { turn: [Math.PI / 2, 0, 0] });
      }));
    },
    keys(b) {
      b.ring("#C9D3D8", 0.045, 0.006, 0, 0.012, 0, { turn: [Math.PI / 2, 0, 0] });
      ["#FFC247", "#C9D3D8", "#E0793A", "#FFC247"].forEach((color, i) => b.at(0, 0.014 + i * 0.004, 0, i * 0.8, () => { b.pole(color, 0.024, 0.024, 0.006, 0, 0, 0.06); b.box(color, 0.012, 0.006, 0.09, 0, 0, 0.12, { round: 0.002 }); }));
    }
  };

  // Where things can stand, seen from the middle of the cabinet.
  // "wide" is how far the doors turn.
  const CABINETS = {
    cabinet: { wide: 1.45, pool: THINGS_INSIDE, spots: [[-0.55, 0.19], [-0.24, 0.19], [0.24, 0.19], [0.55, 0.19]], z: 0.02 },
    aparador: { wide: 1.85, pool: THINGS_INSIDE, spots: [[-0.45, 0.09], [-0.17, 0.48], [0.18, 0.09], [0.45, 0.48]], z: 0.04 },
    drawer: { pool: THINGS_FLAT, spots: [[-0.52, 0.605], [-0.26, 0.605], [0.28, 0.605], [0.53, 0.605]], z: 0.08 }
  };

  // room.cabinets has the doors: { name: { group, doors: [{ group, side }] } }
  function make(room) {
    const made = new Map();
    const all = Object.entries(CABINETS).map(([name, plan]) => {
      const one = { name, ...plan, ...room.cabinets[name], isOpen: false, amount: 0, speed: 0, inside: [] };
      one.shelf = new T.Group();
      one.shelf.visible = false;
      (one.tray ?? one.group).add(one.shelf);
      return one;
    });

    function thing(name, pool) {
      if (!made.has(name)) {
        const b = Room3D.builder();
        pool[name](b);
        made.set(name, b.finish());
      }
      return made.get(name);
    }

    function fill(one) {
      one.inside.forEach((name) => one.shelf.remove(made.get(name)));
      // Nothing that another open cabinet is showing, and not what was here before
      const taken = all.flatMap((other) => (other === one || other.isOpen ? other.inside : []));
      const names = Object.keys(one.pool);
      const free = names.filter((name) => !taken.includes(name));
      const pick = (free.length >= 4 ? free : names).sort(() => Math.random() - 0.5).slice(0, 4);
      one.inside = pick;
      pick.forEach((name, i) => {
        const item = thing(name, one.pool), [x, y] = one.spots[i];
        item.position.set(x, y, one.z);
        item.rotation.y = (Math.random() - 0.5) * 0.5;
        one.shelf.add(item);
      });
    }

    function pose(one) {
      if (one.tray) one.tray.position.z = one.amount * 0.36;
      one.doors?.forEach(({ group, side }) => { group.rotation.y = side * one.amount * one.wide; });
    }

    return {
      has: (name) => name in CABINETS,
      // Opens or closes
      toggle(name) {
        const one = all.find((cabinet) => cabinet.name === name);
        one.isOpen = !one.isOpen;
        one.isMoving = true;
        if (!one.isOpen) return;
        fill(one);
        one.shelf.visible = true;
      },
      // Moves the doors softly. Returns true if shadows have to be drawn again.
      step(seconds, isCalm) {
        let hasMoved = false;
        all.forEach((one) => {
          if (!one.isMoving) return;
          hasMoved = true;
          const goal = one.isOpen ? 1 : 0;
          const parts = Math.ceil(seconds / 0.017);
          for (let i = 0; i < parts; i++) {
            one.speed += ((goal - one.amount) * 45 - one.speed * 13) * seconds / parts;
            one.amount += one.speed * seconds / parts;
          }
          if (one.amount < 0) { one.amount = 0; one.speed *= -0.25; }  // a door cannot go through its cabinet
          if (isCalm || (Math.abs(goal - one.amount) < 0.002 && Math.abs(one.speed) < 0.02)) {
            one.amount = goal;
            one.speed = 0;
            one.isMoving = false;
            one.shelf.visible = one.isOpen;
          }
          pose(one);
        });
        return hasMoved;
      }
    };
  }

  return { make };
})();
