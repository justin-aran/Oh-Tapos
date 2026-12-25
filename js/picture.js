// Pictures people can save or share: the QR code, the fonts, and the window that shows them.

// Where the QR code leads. When the site is online, it uses its own address by itself.
// This one is only for pictures made while testing on your computer.
const SITE_ADDRESS = "https://justin-aran.github.io/TinyYear/";

const Picture = (() => {
  // ---------- The address of the site ----------

  function address() {
    const { protocol, hostname, origin, pathname } = location;
    const isTest = protocol !== "https:" || /^(localhost|127\.|192\.168\.|10\.|\[)/.test(hostname);
    return isTest ? SITE_ADDRESS : origin + pathname.replace(/index\.html$/, "");
  }
  const shortAddress = () => address().replace(/^https?:\/\//, "").replace(/\/$/, "");

  // ---------- The QR code ----------
  // Made here, so no other website learns about it. The rules are from the QR standard,
  // with "medium" repair: it can still be read when a part is dirty or covered.

  // For each size: repair bytes in a block, how many blocks, and data bytes in a block
  const SIZES = [[10, 1, 16], [16, 1, 28], [26, 1, 44], [18, 2, 32], [24, 2, 43], [16, 4, 27]];

  // Multiplying in the special numbers QR codes use
  const power = [], log = [];
  for (let i = 0, value = 1; i < 255; i++) {
    power[i] = value;
    log[value] = i;
    value = value & 128 ? (value << 1) ^ 285 : value << 1;
  }
  const times = (a, b) => (a && b ? power[(log[a] + log[b]) % 255] : 0);

  function repairBytes(bytes, count) {
    let rule = [1];
    for (let i = 0; i < count; i++) rule = [...rule, 0].map((value, at) => value ^ times(at ? rule[at - 1] : 0, power[i]));
    const rest = [...bytes, ...Array(count).fill(0)];
    bytes.forEach((_, at) => {
      const first = rest[at];
      rule.forEach((value, i) => { rest[at + i] ^= times(value, first); });
    });
    return rest.slice(-count);
  }

  const MASKS = [
    (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0
  ];

  // How hard a code is to read. Lower is better.
  function badness(grid) {
    const size = grid.length;
    let bad = 0, dark = 0;
    for (const lines of [grid, grid.map((_, x) => grid.map((row) => row[x]))]) {
      for (const line of lines) {
        const text = line.map(Number).join("");
        for (const run of text.match(/0{5,}|1{5,}/g) ?? []) bad += run.length - 2;
        for (let i = 0; i + 11 <= size; i++) if (["10111010000", "00001011101"].includes(text.slice(i, i + 11))) bad += 40;
      }
    }
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        dark += Number(grid[y][x]);
        if (x && y && grid[y][x] === grid[y - 1][x] && grid[y][x] === grid[y][x - 1] && grid[y][x] === grid[y - 1][x - 1]) bad += 3;
      }
    }
    return bad + Math.floor(Math.abs((dark * 100) / (size * size) - 50) / 5) * 10;
  }

  // Gives rows of true (dark) and false (light), or null if the words are too long.
  function qr(text) {
    const letters = [...new TextEncoder().encode(text)];
    const version = SIZES.findIndex(([, blocks, each]) => blocks * each >= letters.length + 2) + 1;
    if (!version) return null;
    const [repair, blocks, each] = SIZES[version - 1];

    // The words as bits, then filled up to the full size
    const bits = (value, length) => value.toString(2).padStart(length, "0");
    let stream = bits(4, 4) + bits(letters.length, 8) + letters.map((letter) => bits(letter, 8)).join("") + "0000";
    const bytes = stream.match(/.{8}/g).map((byte) => parseInt(byte, 2));
    for (let i = 0; bytes.length < blocks * each; i++) bytes.push(i % 2 ? 17 : 236);
    const parts = Array.from({ length: blocks }, (_, i) => bytes.slice(i * each, (i + 1) * each));
    const repairs = parts.map((part) => repairBytes(part, repair));
    const mixed = (lists) => lists[0].flatMap((_, i) => lists.map((list) => list[i]));
    stream = [...mixed(parts), ...mixed(repairs)].map((byte) => bits(byte, 8)).join("");

    // The fixed shapes: three big squares, a small one, and two dotted lines
    const size = 17 + version * 4;
    const grid = Array.from({ length: size }, () => Array(size).fill(null));
    const set = (x, y, isDark) => { if (grid[y]?.[x] !== undefined) grid[y][x] = isDark; };
    const square = (cx, cy, reach, light) => {
      for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) set(cx + dx, cy + dy, !light.includes(Math.max(Math.abs(dx), Math.abs(dy))));
    };
    for (let i = 0; i < size; i++) { set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0); }
    square(3, 3, 4, [2, 4]);
    square(size - 4, 3, 4, [2, 4]);
    square(3, size - 4, 4, [2, 4]);
    if (version > 1) square(size - 7, size - 7, 2, [1]);

    // Which mask was used, written twice around the big squares
    const writeMask = (mask) => {
      let rest = mask << 10;
      for (let i = 14; i >= 10; i--) if ((rest >> i) & 1) rest ^= 0b10100110111 << (i - 10);
      const code = ((mask << 10) | rest) ^ 0b101010000010010;
      for (let i = 0; i < 15; i++) {
        const isDark = ((code >> i) & 1) === 1;
        if (i < 8) set(size - 1 - i, 8, isDark); else set(8, size - 15 + i, isDark);
        if (i < 6) set(8, i, isDark); else if (i < 8) set(8, i + 1, isDark); else if (i === 8) set(7, 8, isDark); else set(14 - i, 8, isDark);
      }
      set(8, size - 8, true);
    };
    writeMask(0);

    // The bits go up and down in pairs of columns, from the right.
    const free = [];
    for (let right = size - 1, up = true; right > 0; right -= 2, up = !up) {
      if (right === 6) right--;
      for (let i = 0; i < size; i++) for (const x of [right, right - 1]) {
        const y = up ? size - 1 - i : i;
        if (grid[y][x] === null) free.push([x, y]);
      }
    }
    let best = null;
    MASKS.forEach((isFlipped, mask) => {
      writeMask(mask);
      free.forEach(([x, y], i) => { grid[y][x] = (stream[i] === "1") !== isFlipped(x, y); });
      const bad = badness(grid);
      if (!best || bad < best.bad) best = { bad, grid: grid.map((row) => [...row]) };
    });
    return best.grid;
  }

  // Draws the code on a light tile, as big as fits. Gives false if there is no code.
  function drawCode(c, x, y, most) {
    const grid = qr(address());
    if (!grid) return false;
    const dot = Math.floor(most / (grid.length + 8));  // 4 light dots all around, so phones can find it
    const start = Math.round((most - dot * grid.length) / 2);
    c.fillStyle = "#FFFFFF";
    c.beginPath();
    c.roundRect(x, y, most, most, 14);
    c.fill();
    c.fillStyle = "#2B1710";
    grid.forEach((row, gy) => row.forEach((isDark, gx) => { if (isDark) c.fillRect(x + start + gx * dot, y + start + gy * dot, dot, dot); }));
    return true;
  }

  // ---------- The fonts ----------

  const FONTS = [
    ["Yeseva One", "400", "yeseva-one"], ["Londrina Solid", "600", "londrina-solid-400"],
    ["Londrina Solid", "700", "londrina-solid-900"], ["Inter", "100 900", "inter"]
  ];
  let fontsReady = null;
  // A picture cannot change its letters later, so this waits until the fonts are here.
  function fonts() {
    fontsReady ??= Promise.all(FONTS.map(async ([family, weight, file]) => {
      const have = await document.fonts.load(`${weight.split(" ").at(-1)} 40px "${family}"`).catch(() => []);
      if (have.length) return;
      // The browser may still have an old copy of the styles. Then get the font directly.
      const face = new FontFace(family, `url("assets/fonts/${file}.woff2")`, { weight });
      document.fonts.add(await face.load());
    })).catch(() => { fontsReady = null; });  // tries again next time
    return fontsReady;
  }

  // ---------- The window with the picture ----------

  let paint = null;      // makes the picture again, with a name on it
  let ready = null;      // a promise of the newest picture: a File, or null
  let timer = 0;

  function draw() {
    const now = ready = paint(data.cardName).catch(() => null);
    return now.then(async (file) => {
      const link = file && await new Promise((done) => {
        const reader = new FileReader();
        reader.onload = () => done(reader.result);
        reader.onerror = () => done(null);
        reader.readAsDataURL(file);
      });
      if (now !== ready || !find("saved").open) return;  // a newer one is coming
      if (!link) { find("saved-note").textContent = t("shareFailed"); return; }
      find("saved-picture").src = link;
      find("saved-link").href = link;
      find("saved-link").download = file.name;
      find("saved-share").hidden = !navigator.canShare?.({ files: [file] });
    });
  }

  function open(painter, { hasName = false } = {}) {
    paint = painter;
    find("saved-name-field").hidden = !hasName;
    find("saved-name").value = data.cardName;
    find("saved-note").textContent = "";
    find("saved").showModal();
    find("saved").scrollTop = 0;
    return draw();
  }

  async function newest() {
    clearTimeout(timer);
    if (find("saved-name").value.trim() !== data.cardName && !find("saved-name-field").hidden) keepName();
    const file = await ready;
    return file;
  }

  function keepName() {
    data.cardName = find("saved-name").value.replace(/\s+/g, " ").trim().slice(0, 20);
    saveData();
    draw();
  }

  // Some browsers, like the ones inside chat apps, block downloads without telling
  // the site. So the note also says how to save the picture on the screen.
  async function save() {
    const file = await newest();
    if (!file) return;
    await draw();
    find("saved-link").click();
    find("saved-note").textContent = t("savedHow");
  }

  find("saved-name").addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(keepName, 300);
  });
  find("saved-save").addEventListener("click", save);
  // Opens the phone's own share menu. The person picks where it goes.
  find("saved-share").addEventListener("click", async () => {
    const file = await newest();
    if (!file) return;
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if (error.name !== "AbortError") save();  // AbortError: they changed their mind
    }
  });
  find("saved").addEventListener("close", () => {
    if (find("saved-name").value.trim() !== data.cardName && !find("saved-name-field").hidden) keepName();
    clearTimeout(timer);
    paint = ready = null;
    find("saved-picture").removeAttribute("src");
    find("saved-link").removeAttribute("href");
  });
  window.addEventListener("hashchange", () => { if (find("saved").open) find("saved").close(); });

  return { open, save, fonts, qr, repairBytes, drawCode, shortAddress };
})();
