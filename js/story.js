// The story card: a picture people can save or share.

// What a card can show. Only things that already exist are offered.
function storyParts() {
  const { house, letter } = data;
  const isSealed = Boolean(letter) && !letter.openedAt;
  return [
    { name: "found", big: String(data.handaan.found.length), small: t("storyFound"), isEmpty: data.handaan.found.length === 0 },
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
  find("story-empty").hidden = parts.length > 0;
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
  c.strokeText("Oh, tapos?", 540, 250);
  c.fillStyle = "#F57F66";
  c.fillText("Oh, tapos?", 540, 257);
  c.fillStyle = "#FFF6E0";
  c.fillText("Oh, tapos?", 540, 250);

  const color = isSticker ? "#FFF6E0" : ink;
  const edge = isSticker ? 16 : 0;
  words(t("storyTitle"), 500, 64, HEAD, isSticker ? "#FFC247" : "#A63D2B", 740, edge);

  const top = 600;
  const step = Math.min(230, (1600 - top) / Math.max(1, parts.length));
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
    done(picture && new File([picture], `oh-tapos-${isSticker ? "sticker" : "story"}.png`, { type: "image/png" })), "image/png"));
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

Object.assign(drawScreen, { story: drawStory });
