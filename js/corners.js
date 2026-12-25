// The small corners of the house: rice bin, little wins jar and coin bank.
// Also the story card, a picture people can save or share.

// ---------- Rice bin: a savings goal ----------

const showPesos = (amount) => `₱${amount.toLocaleString("en-PH", { maximumFractionDigits: 2 })}`;
const riceSaved = () => data.house.rice.added.reduce((sum, amount) => sum + amount, 0);

function drawRice() {
  const { rice } = data.house;
  const saved = riceSaved();
  const part = rice.goal ? Math.min(1, saved / rice.goal) : 0;
  find("rice-start").hidden = Boolean(rice.goal);
  find("rice-now").hidden = !rice.goal;
  find("rice-level").style.height = `${part * 100}%`;
  find("rice-percent").textContent = `${Math.floor(part * 100)}%`;
  if (!rice.goal) return;
  find("rice-title").textContent = rice.name;
  find("rice-text").textContent = t(part === 1 ? "riceFull" : "riceCount", {
    saved: showPesos(saved), goal: showPesos(rice.goal)
  });
  find("rice-undo").hidden = rice.added.length === 0;
}

// Reads an amount like "1,500.50". Returns 0 if it is not a usable amount.
function readPesos(id) {
  const text = find(id).value.replace(/[₱,\s]/g, "");
  const amount = /^\d+(\.\d{1,2})?$/.test(text) ? Number(text) : 0;
  return amount <= 1e9 ? amount : 0;
}

find("rice-start").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = find("rice-name").value.trim();
  const goal = readPesos("rice-goal");
  showError("rice-name", !name);
  showError("rice-goal", !goal);
  if (!name || !goal) {
    find(name ? "rice-goal" : "rice-name").focus();
    return;
  }
  data.house.rice = { name, goal, added: [] };
  saveData();
  drawRice();
  find("rice-amount").focus();
});

find("rice-add").addEventListener("submit", (event) => {
  event.preventDefault();
  const amount = readPesos("rice-amount");
  showError("rice-amount", !amount);
  if (!amount) {
    find("rice-amount").focus();
    return;
  }
  const wasFull = riceSaved() >= data.house.rice.goal;
  data.house.rice.added.push(amount);
  const isFull = riceSaved() >= data.house.rice.goal;
  Sound.once(isFull && !wasFull ? "fanfare" : "clink");
  if (saveData()) showMessage(t("riceAdded", { amount: showPesos(amount) }));
  find("rice-amount").value = "";
  drawRice();
});

find("rice-undo").addEventListener("click", () => {
  const amount = data.house.rice.added.pop();
  if (saveData()) showMessage(t("riceUndone", { amount: showPesos(amount) }));
  drawRice();
  find("rice-amount").focus();
});

find("rice-reset").addEventListener("click", () => askFirst({
  title: t("riceResetTitle"),
  text: t("riceResetText"),
  no: t("keep"),
  yes: t("riceReset")
}, () => {
  data.house.rice = { name: "", goal: 0, added: [] };
  find("rice-name").value = "";
  find("rice-goal").value = "";
  saveData();
  drawRice();
  find("rice-name").focus();
}));

// ---------- Little wins jar, inside the cookie tin ----------

const NOTE_COLORS = ["#FFC247", "#F57F66", "#A9D07C", "#8FD8E8", "#FFF3DC"];

function drawJar() {
  const { jar } = data.house;
  find("jar-count").textContent = jar.length === 1 ? t("oneWin") : t("manyWins", { n: jar.length });
  // Up to 30 folded papers show in the jar
  find("jar-notes").replaceChildren(...jar.slice(-30).map((note, index) => {
    const paper = make("i");
    paper.style.setProperty("--spin", `${(index * 67) % 90 - 45}deg`);
    paper.style.background = NOTE_COLORS[index % NOTE_COLORS.length];
    return paper;
  }));
  find("wins").replaceChildren(...jar.map((note, index) => {
    const item = make("li");
    const remove = makeButton("text-button", t("delete"), () => {
      jar.splice(index, 1);
      saveData();
      drawJar();
      find("win-text").focus();
    });
    remove.setAttribute("aria-label", `${t("delete")}: ${note.text}`);
    item.append(make("p", "", note.text), make("small", "", showDate(Dates.toDate(note.day))), remove);
    return item;
  }).reverse());
}

find("win-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const text = find("win-text").value.trim();
  showError("win-text", !text);
  if (text) {
    data.house.jar.push({ text, day: Dates.today() });
    Sound.once("pop");
    if (saveData()) showMessage(t("winAdded"));
    find("win-text").value = "";
    drawJar();
  }
  find("win-text").focus();
});

// ---------- Coin bank: one small habit a day ----------

function dayBefore(day) {
  const date = Dates.toDate(day);
  date.setDate(date.getDate() - 1);
  return Dates.toDay(date);
}

// Days in a row with a coin or a check-in. Today may still be missing.
function streak() {
  const days = new Set([...data.house.habit.days, ...data.resolutions.flatMap((item) => item.checkIns)]);
  let day = Dates.today();
  if (!days.has(day)) day = dayBefore(day);
  let count = 0;
  while (days.has(day)) {
    count += 1;
    day = dayBefore(day);
  }
  return count;
}

function drawCoins() {
  const { habit } = data.house;
  const isDone = habit.days.includes(Dates.today());
  if (document.activeElement !== find("habit-name")) find("habit-name").value = habit.name;
  find("coin-drop").hidden = isDone;
  find("coin-done").hidden = !isDone;
  find("coin-count").textContent = habit.days.length === 1 ? t("oneCoin") : t("manyCoins", { n: habit.days.length });
  find("coin-streak").textContent = streak() === 1 ? t("oneStreak") : t("manyStreak", { n: streak() });
}

find("coin-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = find("habit-name").value.trim();
  showError("habit-name", !name);
  if (!name) {
    find("habit-name").focus();
    return;
  }
  data.house.habit.name = name;
  if (!data.house.habit.days.includes(Dates.today())) data.house.habit.days.push(Dates.today());
  data.house.habit.days.sort();
  if (saveData()) showMessage(t("coinAdded"));
  Sound.once("clink");
  const pig = find("pig");
  pig.classList.remove("is-shaking");
  void pig.offsetWidth;  // lets the browser restart the animation
  pig.classList.add("is-shaking");
  drawCoins();
  find("coin-undo").focus();
});

find("coin-undo").addEventListener("click", () => {
  data.house.habit.days = data.house.habit.days.filter((day) => day !== Dates.today());
  saveData();
  drawCoins();
  find("coin-drop").focus();
});

// ---------- Story card ----------

// What a card can show. Only things that already exist are offered.
function storyParts() {
  const { house, letter } = data;
  const isSealed = Boolean(letter?.sealedAt) && !letter.openedAt;
  return [
    { name: "fruits", big: `${countFruits()} / 12`, small: t("storyFruits") },
    { name: "streak", big: String(streak()), small: t("storyStreak"), isEmpty: streak() === 0 },
    { name: "vibe", big: vibe() ? t(vibe()) : "", small: t("storyVibe"), isEmpty: !vibe() },
    {
      name: "anthem",
      big: house.anthem?.title ?? "",
      small: house.anthem ? t("storyAnthem", { artist: house.anthem.artist, score: house.anthem.score }) : "",
      isEmpty: !house.anthem
    },
    {
      name: "letter",
      big: t("storySealed"),
      small: isSealed ? t("letterOpensOn", { date: showDate(Dates.toDate(letterOpens())) }) : "",
      isEmpty: !isSealed
    }
  ].filter((part) => !part.isEmpty);
}

const leftOut = new Set();  // parts people switched off
let isSticker = false;

function drawStory() {
  const parts = storyParts();
  find("story-parts").replaceChildren(...parts.map(({ name }) => {
    const box = make("input");
    box.type = "checkbox";
    box.checked = !leftOut.has(name);
    box.addEventListener("change", () => {
      if (box.checked) leftOut.delete(name);
      else leftOut.add(name);
      paintStory();
    });
    const label = make("label", "tick");
    label.append(box, ` ${t(`part_${name}`)}`);
    return label;
  }));
  find("story-card").setAttribute("aria-pressed", String(!isSticker));
  find("story-sticker").setAttribute("aria-pressed", String(isSticker));
  find("story-canvas").classList.toggle("is-sticker", isSticker);
  paintStory();
}

// Draws the picture, 1080 x 1920, from shapes and words only.
async function paintStory() {
  const canvas = find("story-canvas");
  const parts = storyParts().filter((part) => !leftOut.has(part.name));
  canvas.setAttribute("aria-label", [t("storyTitle"), ...parts.map((part) => `${part.big} ${part.small}`)].join(". "));
  find("story-save").disabled = find("story-share").disabled = parts.length === 0;

  const fonts = ['400 150px "Transcity"', '700 100px "Burbank"', '600 50px "Burbank"', '500 40px "SF Pro Display"'];
  await Promise.all(fonts.map((font) => document.fonts?.load(font).catch(() => null)));

  const c = canvas.getContext("2d");
  const ink = "#4F2B1B";
  c.clearRect(0, 0, 1080, 1920);
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  c.lineJoin = "round";

  const circle = (x, y, r, fill, line = 0) => {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = fill;
    c.fill();
    if (line) { c.lineWidth = line; c.strokeStyle = ink; c.stroke(); }
  };
  const box = (x, y, w, h, r, fill, line = 8) => {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fillStyle = fill;
    c.fill();
    if (line) { c.lineWidth = line; c.strokeStyle = ink; c.stroke(); }
  };
  // Words that shrink until they fit. A dark edge keeps stickers readable.
  const words = (text, y, size, font, fill, most = 800, edge = 0) => {
    let now = size;
    do { c.font = font.replace("SIZE", `${now}px`); now -= 2; } while (c.measureText(text).width > most && now > 24);
    if (edge) { c.lineWidth = edge; c.strokeStyle = ink; c.strokeText(text, 540, y); }
    c.fillStyle = fill;
    c.fillText(text, 540, y);
  };
  const HEAD = '700 SIZE "Burbank", "SF Pro Display", sans-serif';
  const BODY = '500 SIZE "SF Pro Display", system-ui, sans-serif';

  if (!isSticker) {
    // Night sky, stars and fireworks
    const sky = c.createLinearGradient(0, 0, 0, 1920);
    sky.addColorStop(0, "#1D2B57");
    sky.addColorStop(0.6, "#5B4A8C");
    sky.addColorStop(1, "#E9846A");
    c.fillStyle = sky;
    c.fillRect(0, 0, 1080, 1920);
    for (let i = 0; i < 70; i++) circle((i * 397) % 1080, (i * 241) % 1000, 2 + i % 3, "#FFF3DC");
    [[170, 300, 130, "#FFC247"], [930, 250, 150, "#F57F66"], [900, 1720, 90, "#A9D07C"], [150, 1700, 110, "#8FD8E8"]].forEach(([x, y, r, color]) => {
      c.strokeStyle = color;
      c.lineCap = "round";
      for (let i = 0; i < 16; i++) {
        const turn = i * Math.PI / 8;
        c.lineWidth = i % 2 ? 6 : 9;
        c.beginPath();
        c.moveTo(x + Math.cos(turn) * r * 0.35, y + Math.sin(turn) * r * 0.35);
        c.lineTo(x + Math.cos(turn) * r * (i % 2 ? 0.75 : 1), y + Math.sin(turn) * r * (i % 2 ? 0.75 : 1));
        c.stroke();
      }
    });
    // A wooden frame around paper
    box(96, 392, 888, 1300, 56, "#3F2013", 0);
    box(96, 372, 888, 1300, 56, "#8A4F31");
    box(136, 412, 808, 1220, 34, "#FFF8E8");
  }

  c.font = '400 170px "Transcity", Georgia, serif';
  c.lineWidth = 46;
  c.strokeStyle = ink;
  c.strokeText("Tiny Year", 540, 250);
  c.fillStyle = "#F57F66";
  c.fillText("Tiny Year", 540, 257);
  c.fillStyle = "#FFF6E0";
  c.fillText("Tiny Year", 540, 250);

  const color = isSticker ? "#FFF6E0" : ink;
  const edge = isSticker ? 16 : 0;
  words(t("storyTitle"), 500, 64, HEAD, isSticker ? "#FFC247" : "#A63D2B", 740, edge);

  // The twelve fruits, filled in as they are earned
  const colors = ["#FB9D2A", "#DD3B34", "#7B4FC0", "#4F9A45", "#4C3A78", "#EFC94C", "#B4D45C", "#D9433A", "#C8DD72", "#EFD27C", "#B07A4A", "#F3B562"];
  if (parts.some((part) => part.name === "fruits")) {
    fruitMonths().forEach((month, index) => {
      const x = 540 + (index % 6 - 2.5) * 118;
      const y = 600 + Math.floor(index / 6) * 112;
      if (hasFruit(month)) {
        circle(x, y, 44, colors[index], 7);
        c.beginPath();
        c.ellipse(x - 15, y - 17, 11, 7, -0.6, 0, Math.PI * 2);
        c.fillStyle = "rgb(255 255 255 / 0.7)";
        c.fill();
      } else {
        c.setLineDash([12, 10]);
        circle(x, y, 40, isSticker ? "rgb(79 43 27 / 0.45)" : "#F4DDB3", 5);
        c.setLineDash([]);
      }
    });
  }

  const top = parts.some((part) => part.name === "fruits") ? 780 : 560;
  const step = Math.min(185, (1600 - top) / Math.max(1, parts.length));
  parts.forEach((part, index) => {
    const y = top + index * step;
    if (index && !isSticker) {
      c.fillStyle = "#E3C48F";
      c.fillRect(240, y - 12, 600, 5);
    }
    words(part.big, y + step * 0.46, Math.min(92, step * 0.5), HEAD, color, 720, edge);
    words(part.small, y + step * 0.8, 40, BODY, color, 720, isSticker ? 10 : 0);
  });
}

find("story-card").addEventListener("click", () => { isSticker = false; drawStory(); });
find("story-sticker").addEventListener("click", () => { isSticker = true; drawStory(); });

function storyFile() {
  return new Promise((done) => find("story-canvas").toBlob((picture) =>
    done(picture && new File([picture], `tiny-year-${isSticker ? "sticker" : "story"}.png`, { type: "image/png" })), "image/png"));
}

function savePicture(file) {
  const link = make("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  showMessage(t("storySaved"));
}

find("story-save").addEventListener("click", async () => {
  const file = await storyFile();
  if (file) savePicture(file);
});

// Opens the phone's own share menu. The person picks where it goes.
find("story-share").addEventListener("click", async () => {
  const file = await storyFile();
  if (!file) return;
  if (!navigator.canShare?.({ files: [file] })) {
    savePicture(file);
    return;
  }
  try {
    await navigator.share({ files: [file] });
  } catch (error) {
    if (error.name !== "AbortError") savePicture(file);  // AbortError: they changed their mind
  }
});

Object.assign(drawScreen, { rice: drawRice, jar: drawJar, coins: drawCoins, story: drawStory });
