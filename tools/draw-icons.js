// Draws the pixel icons of Handaang Any-any into assets/icons/.
// The website does not need this file. It is only for changing the icons.
// To use it: node tools/draw-icons.js
//
// Every icon is 32 x 32 dots, made of shapes in the 16 colors below.
// x goes left to right and y goes down, both from 0 to 31.

const fs = require("fs"), path = require("path"), zlib = require("zlib");

const COLORS = {
  k: "#3B2118", b: "#74432A", w: "#B06B38", t: "#E2A254", s: "#D8925F", c: "#FFF3DC", g: "#B7A9A6", r: "#D63F3A",
  p: "#F5836C", o: "#F39A2C", y: "#FFD04F", l: "#86C450", n: "#3E8849", i: "#8FD8E8", u: "#3E78B4", v: "#4C3F8A"
};
// Shade of each color: darker, and a little more towards another color
const DARK = { c: "t", t: "w", w: "b", b: "k", s: "w", g: "v", r: "b", p: "r", o: "w", y: "o", l: "n", n: "k", i: "u", u: "v", v: "k", k: "k" };

let grid;
const id = (x, y) => y * 32 + x;
const inside = (x, y) => x >= 0 && y >= 0 && x < 32 && y < 32;

// ---------- Shapes: each gives a list of dots ----------
const where = (test) => { const dots = new Set(); for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (test(x, y)) dots.add(id(x, y)); return dots; };
const box = (x, y, w, h) => where((a, b) => a >= x && a < x + w && b >= y && b < y + h);
const round = (x, y, w, h) => where((a, b) => a >= x && a < x + w && b >= y && b < y + h && !((a === x || a === x + w - 1) && (b === y || b === y + h - 1)));
const ball = (x, y, rx, ry = rx) => {
  const wide = Number.isInteger(rx) ? rx + 0.3 : rx, high = Number.isInteger(ry) ? ry + 0.3 : ry;
  const shape = where((a, b) => ((a - x) / wide) ** 2 + ((b - y) / high) ** 2 <= 1);
  if (shape.size < 12) return shape;
  // No single dots sticking out at the sides
  return new Set([...shape].filter((dot) => [1, -1, 32, -32].filter((next) => shape.has(dot + next)).length > 1));
};
const poly = (...points) => where((a, b) => {
  let isIn = false;
  points.forEach(([x1, y1], i) => {
    const [x2, y2] = points[(i + 1) % points.length], px = a + 0.01, py = b + 0.01;
    if ((y1 > py) !== (y2 > py) && px < (x2 - x1) * (py - y1) / (y2 - y1) + x1) isIn = !isIn;
  });
  return isIn;
});
const line = (x1, y1, x2, y2, r = 0.6) => where((a, b) => {
  const long = (x2 - x1) ** 2 + (y2 - y1) ** 2;
  const at = Math.max(0, Math.min(1, long ? ((a - x1) * (x2 - x1) + (b - y1) * (y2 - y1)) / long : 0));
  return Math.hypot(a - x1 - at * (x2 - x1), b - y1 - at * (y2 - y1)) <= r;
});
const star = (x, y, big, small, count = 5, turn = -Math.PI / 2) => poly(...Array.from({ length: count * 2 }, (n, i) => {
  const r = i % 2 ? small : big, a = turn + i * Math.PI / count;
  return [x + 0.01 + Math.cos(a) * r, y + 0.01 + Math.sin(a) * r];
}));
const cut = (shape, ...others) => new Set([...shape].filter((dot) => !others.some((other) => other.has(dot))));
const both = (...shapes) => new Set(shapes.flatMap((shape) => [...shape]));

// ---------- Drawing ----------
// Colors a shape without an outline
const dab = (shape, color) => shape.forEach((dot) => { grid[dot] = color; });
const dots = (color, ...places) => places.forEach(([x, y]) => { if (inside(x, y)) grid[id(x, y)] = color; });
// Colors a shape, with an outline around it, light from the top left and shade at the bottom right
function draw(shape, color, { shade = DARK[color], light = null, edge = "k" } = {}) {
  shape = new Set([...shape].filter((dot) => { const x = dot % 32, y = dot >> 5; return x > 0 && x < 31 && y > 0 && y < 31; }));
  const has = (x, y) => inside(x, y) && shape.has(id(x, y));
  if (edge) shape.forEach((dot) => { const x = dot % 32, y = dot >> 5; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { if (!has(x + a, y + b)) grid[id(x + a, y + b)] = edge; }); });
  shape.forEach((dot) => {
    const x = dot % 32, y = dot >> 5;
    grid[dot] = shade && (!has(x + 1, y) || !has(x, y + 1)) && has(x - 1, y) && has(x, y - 1) ? shade : light && (!has(x - 1, y) || !has(x, y - 1)) ? light : color;
  });
}

// ---------- Things used in many icons ----------
const sparkle = (x, y, color = "y") => dots(color, [x, y], [x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]);
const note = (x, y, color = "v") => { dab(box(x, y, 1, 5), color); dab(box(x - 2, y + 4, 2, 2), color); dots(color, [x + 1, y], [x + 2, y + 1]); };
const coin = (x, y, r = 3) => { draw(ball(x, y, r), "y", { shade: "o", light: "c" }); if (r > 3) dab(box(x, y - 1, 1, 3), "o"); };
const burst = (x, y, r, color, count = 8) => { for (let i = 0; i < count; i++) { const a = i * 2 * Math.PI / count, c = Math.cos(a), s = Math.sin(a); dab(line(x + c * r * 0.45, y + s * r * 0.45, x + c * r, y + s * r, 0.5), color); } dots("c", [x, y]); };
const roll = (x1, y1, x2, y2, r = 2.6) => { draw(line(x1, y1, x2, y2, r), "t", { light: "y" }); dots("w", [Math.round((x1 * 2 + x2) / 3), Math.round((y1 * 2 + y2) / 3)], [Math.round((x1 + x2 * 2) / 3), Math.round((y1 + y2 * 2) / 3) + 1]); };
function tub(x, y, w, h, { lid = true, color = "i" } = {}) {
  draw(poly([x, y], [x + w, y], [x + w - 2, y + h], [x + 2, y + h]), color, { light: "c" });
  if (lid) draw(round(x - 1, y - 3, w + 2, 3), "r", { light: "p" });
}
function mic(x, y, size = 1) {  // the head is at x, y and the handle goes down to the left
  draw(line(x - 3 * size, y + 4 * size, x - 9 * size, y + 12 * size, 1.6 * size), "v", { light: "u" });
  draw(ball(x, y, 4.4 * size), "g", { light: "c" });
  dots("v", [x - 1, y - 1], [x + 1, y - 1], [x, y], [x - 2, y + 1], [x + 2, y + 1], [x, y + 2]);
}
const star5 = (x, y, r) => { draw(star(x, y, r, r * 0.45), "p", { shade: "r", light: "y" }); dab(ball(x, y, r * 0.24), "y"); };
function parol(x, y, r) {
  star5(x, y, r);
  [[-0.5, "r"], [0.5, "i"]].forEach(([side, color]) => { const px = Math.round(x + side * r), py = Math.round(y + r * 0.9); if (r > 5) { draw(box(px, py, 2, Math.max(2, Math.round(r / 3))), color); } else dots(color, [px, py], [px, py + 1]); });
}
function envelope(x, y, w, h, color = "r") {
  draw(round(x, y, w, h), color, { light: color === "r" ? "p" : null });
  dab(line(x + 1, y + 1, x + w / 2, y + h * 0.45, 0.6), "k"); dab(line(x + w - 2, y + 1, x + w / 2, y + h * 0.45, 0.6), "k");
  dab(ball(x + w / 2 - 0.5, y + h * 0.45 + 1, 1.6), "y");
}
function jeep(x, y) {  // 19 wide, 13 high
  draw(round(x, y, 17, 5), "r", { light: "p" });
  draw(round(x, y + 5, 19, 6), "y", { shade: "o" });
  dab(box(x + 2, y + 2, 3, 3), "i"); dab(box(x + 7, y + 2, 3, 3), "i"); dab(box(x + 12, y + 2, 3, 3), "i");
  dab(box(x + 1, y + 7, 14, 1), "u"); dots("c", [x + 17, y + 7]);
  [x + 4, x + 14].forEach((a) => { dab(ball(a, y + 11, 3), "k"); dab(box(a - 1, y + 10, 3, 3), "g"); dots("c", [a, y + 11]); });
}
function scale(x, y) {  // weighing scale, 18 wide
  draw(poly([x + 3, y], [x + 15, y], [x + 18, y + 12], [x, y + 12]), "i", { light: "c" });
  draw(ball(x + 8.5, y + 6, 4), "c", { shade: null }); dab(line(x + 9, y + 6, x + 11, y + 4, 0.5), "r"); dots("k", [x + 6, y + 5], [x + 9, y + 3]);
}
const flan = (x, y, w = 10) => { draw(ball(x, y + 3, w + 2, 4), "c", { shade: "g" }); draw(ball(x, y, w, 5.6), "y", { shade: "o" }); dab(ball(x, y - 2, w - 1.5, 3), "w"); dab(line(x - w / 2, y - 3, x - 1, y - 4, 0.6), "o"); };
const cake = (x, y, w = 11) => { draw(poly([x - w - 2, y + 2], [x, y - 7], [x + w + 2, y + 2], [x, y + 9]), "n", { light: "l" }); draw(ball(x, y + 1, w - 2, 5.4), "y", { shade: "o", light: "c" }); [[-4, 0], [0, -2], [4, 0], [0, 2], [-2, 3], [4, 3]].forEach(([a, b]) => dots("w", [x + a, y + b], [x + a + 1, y + b])); dab(box(x - 2, y - 1, 3, 2), "r"); };
const puto = (x, y) => { draw(poly([x - 4, y], [x + 4, y], [x + 3, y + 5], [x - 3, y + 5]), "c", { shade: "g" }); draw(ball(x, y - 0.5, 5, 3), "c", { shade: "t" }); };
const pasta = (x, y, w = 12) => { draw(ball(x, y + 4, w, 5), "c", { shade: "g" }); draw(ball(x, y, w - 2.5, 6), "o", { shade: "r", light: "y" }); dab(ball(x, y - 1, w - 5, 3.6), "r"); [[-3, -2], [2, -3], [4, 0], [-1, 0]].forEach(([a, b]) => { dab(box(x + a, y + b, 2, 2), "p"); }); };
const fruit = (x, y, r, color) => { draw(ball(x, y, r), color, { light: color === "r" ? "p" : "y" }); dots("n", [Math.round(x), Math.round(y - r)], [Math.round(x) + 1, Math.round(y - r) - 1]); };
function basket(y = 18) {
  [[9, y - 3, "o"], [22, y - 3, "l"], [15.5, y - 7, "r"], [12.5, y - 1, "y"], [19, y - 1, "o"]].forEach(([x, b, color]) => fruit(x, b, 4, color));
  draw(poly([4, y + 1], [28, y + 1], [25, y + 11], [7, y + 11]), "t", { light: "y" });
  for (let b = 0; b < 3; b++) for (let a = 0; a < 6; a++) dab(box(7 + a * 3 + b % 2, y + 3 + b * 3, 2, 1), "w");
}
const house = (x, y, wall) => { draw(box(x, y, 9, 7), wall); draw(poly([x - 2, y], [x + 4.5, y - 6], [x + 11, y]), "r", { light: "p" }); dab(box(x + 3, y + 3, 3, 4), "b"); };
const rocket = (x, y) => { dab(box(x + 1, y + 6, 1, 9), "w"); draw(box(x, y, 3, 7), "r", { light: "p" }); draw(poly([x - 1, y], [x + 1.5, y - 4], [x + 4, y]), "y"); };

// ---------- People ----------
// who: tita, ninang, lola, tito, child, neighbor
const LOOKS = {
  tita: { hair: "b", shirt: "r" }, ninang: { hair: "k", shirt: "v" }, lola: { hair: "g", shirt: "l" },
  tito: { hair: "k", shirt: "u" }, child: { hair: "k", shirt: "y" }, neighbor: { hair: "b", shirt: "o" }
};
// A big head and shoulders. x, y is the middle of the face. r is how big the face is.
function person(who, x, y, { r = 6, mood = "happy", body = true, shirt = LOOKS[who].shirt } = {}) {
  const { hair } = LOOKS[who], big = r >= 5, up = Math.round(r * 0.35);
  if (body) draw(cut(ball(x, y + r * 2.15, r * 1.35, r * 1.35), box(0, 31, 32, 1)), shirt);
  if (who === "tita") [[-1, -0.2], [-0.95, 0.45], [-0.6, -0.85], [0, -1.05], [0.6, -0.85], [1, -0.2], [0.95, 0.45]].forEach(([a, b]) => draw(ball(x + a * r, y + b * r, r * 0.5), hair));
  if (who === "ninang") draw(round(Math.round(x - r - 1), Math.round(y - r - 1), Math.round(r * 2 + 3), Math.round(r * 2.4)), hair, { shade: "b" });
  if (who === "lola") { draw(ball(x, y - r - 1, r * 0.55), hair, { light: "c" }); draw(ball(x, y - 1, r + 1, r + 0.6), hair, { light: "c" }); }
  if (who === "child" || who === "tito" || who === "neighbor") draw(ball(x, y - 1, r + 0.7, r + 0.3), hair);
  draw(ball(x, y + 0.4, r, r), "s", { shade: "w", edge: "k" });
  // Hair over the forehead
  const top = cut(ball(x, y - 0.4, r + 0.4, r + 0.4), box(0, Math.round(y - r * 0.4), 32, 32));
  dab(who === "ninang" ? both(top, box(Math.round(x - r), Math.round(y - r * 0.6), 2, Math.round(r))) : top, hair);
  if (who === "child" && big) dots(hair, [Math.round(x), Math.round(y - r - 1)], [Math.round(x) + 1, Math.round(y - r - 2)]);
  const eye = big ? Math.round(r * 0.42) : Math.max(1, Math.round(r * 0.4)), ey = Math.round(y) + (big ? 0 : 0);
  [x - eye, x + eye].forEach((a) => {
    a = Math.round(a);
    if (mood === "sleepy") dab(box(a - 1, ey + 1, 3, 1), "k");
    else if (mood === "wide" && big) { dab(box(a - 1, ey - 1, 3, 3), "c"); dots("k", [a, ey]); }
    else dab(box(a, ey, 1, big ? 2 : 1), "k");
  });
  if (big) {
    dots("p", [Math.round(x - r * 0.75), ey + 2], [Math.round(x + r * 0.75), ey + 2]);
    const my = ey + 4, mx = Math.round(x);
    if (mood === "happy") { dab(box(mx - 1, my, 3, 1), who === "tito" || who === "child" ? "k" : "r"); dots(who === "tito" || who === "child" ? "k" : "r", [mx - 2, my - 1], [mx + 2, my - 1]); }
    if (mood === "wide") { dab(box(mx - 1, my - 1, 3, 2), "b"); }
    if (mood === "sing") { dab(box(mx - 1, my - 1, 3, 3), "b"); dots("p", [mx, my + 1]); }
    if (mood === "sad" || mood === "nervous") { dab(box(mx - 1, my - 1, 3, 1), "k"); dots("k", [mx - 2, my], [mx + 2, my]); }
    if (mood === "sleepy") dab(box(mx - 1, my, 3, 1), "k");
    if (who === "tito") dab(box(mx - 2, my - 2, 5, 1), "k");
    if (who === "ninang") dots("y", [Math.round(x - r - 1), ey + 3], [Math.round(x + r + 1), ey + 3], [Math.round(x - r - 1), ey + 4], [Math.round(x + r + 1), ey + 4]);
    if (who === "lola") [x - eye, x + eye].forEach((a) => { a = Math.round(a); dots("v", [a - 1, ey - 1], [a, ey - 1], [a + 1, ey - 1], [a - 2, ey], [a - 2, ey + 1], [a + 2, ey], [a + 2, ey + 1], [a - 1, ey + 2], [a, ey + 2], [a + 1, ey + 2]); });
  } else {
    dots(mood === "sing" || mood === "wide" ? "b" : "r", [Math.round(x), ey + 2]);
    if (who === "tito") dab(box(Math.round(x) - 1, ey + 1, 3, 1), "k");
    if (who === "lola") dots("v", [Math.round(x), ey], [Math.round(x - eye) - 1, ey], [Math.round(x + eye) + 1, ey]);
  }
}
const hand = (x, y, flip = 1) => { draw(both(box(x - 3, y, 7, 4), box(x + (flip > 0 ? -5 : 3), y - 2, 3, 4)), "s", { shade: "w" }); };
const arm = (x1, y1, x2, y2, sleeve) => { draw(line(x1, y1, x2, y2, 1.7), sleeve); draw(ball(x2, y2, 2.3), "s", { shade: "w" }); };
const sheet = (x, y, w, h, top = "r") => { draw(round(x, y, w, h), "c", { shade: "t" }); dab(box(x, y + 1, w, 4), top); dots("k", [x + 4, y], [x + w - 5, y], [x + 4, y - 1], [x + w - 5, y - 1]); };
const FULL = where(() => true);
const scene = (color) => draw(round(1, 1, 30, 30), color, { shade: null });

// ---------- The 80 icons ----------
const ICONS = {
  // Base: people
  "tita"() { person("tita", 14, 12); draw(round(19, 21, 11, 9), "p", { light: "c" }); dab(box(23, 24, 3, 2), "y"); draw(cut(ball(24, 20, 4, 4), ball(24, 20.5, 2.6, 3), box(0, 21, 32, 11)), "w", { shade: null }); },
  "ninang"() { person("ninang", 14, 12); draw(round(19, 22, 11, 8), "y"); dab(box(19, 24, 11, 1), "o"); dab(box(24, 23, 2, 3), "c"); },
  "inaanak"() { person("child", 15, 11, { r: 7 }); arm(21, 24, 26, 20, "y"); draw(both(box(24, 16, 5, 4), box(24, 14, 1, 3), box(26, 13, 1, 3), box(28, 14, 1, 3)), "s", { shade: "w" }); },
  "tito"() { person("tito", 15, 12, { r: 7 }); draw(poly([12, 21], [15.5, 25], [19, 21]), "c", { shade: null }); dots("k", [15, 27], [15, 29]); },
  "lola"() { person("lola", 15, 14); dab(box(14, 25, 3, 1), "c"); dots("r", [10, 27], [20, 27], [13, 29], [18, 29]); dots("y", [12, 28], [16, 28]); },
  "kapitbahay"() { person("neighbor", 16, 11, { r: 7, body: false, mood: "wide" }); [2, 8, 14, 20, 26].forEach((x) => draw(poly([x, 18], [x + 2, 15.5], [x + 4, 18], [x + 4, 31], [x, 31]), "t", { light: "y" })); dab(box(1, 22, 30, 1), "w"); dab(box(1, 27, 30, 1), "w"); [9, 21].forEach((x) => draw(round(x, 14, 4, 4), "s", { shade: "w" })); },
  // Base: food
  "shanghai"() { draw(ball(16, 24, 14, 5), "c", { shade: "g" }); roll(6, 22, 22, 25); roll(9, 17, 26, 21); roll(7, 13, 23, 14); dab(line(24, 25, 28, 23, 0.7), "l"); },
  "hamon"() { draw(ball(16, 17, 13, 10.5), "w", { light: "o" }); draw(ball(17, 17, 10.5, 8.2), "p", { shade: "r", edge: "y" }); draw(ball(20, 17, 3, 2.6), "c", { shade: "g", edge: "r" }); [[9, 11], [13, 9], [6, 15], [8, 21], [13, 25]].forEach(([x, y]) => dots("k", [x, y])); dab(line(11, 14, 15, 12, 0.5), "c"); },
  "lechon"() { draw(ball(16, 26, 14.5, 3.6), "g", { light: "c" }); draw(both(ball(17, 18, 11, 6), box(8, 22, 3, 4), box(23, 22, 3, 4)), "w", { light: "o" }); draw(ball(7.5, 16, 5, 4.8), "w", { light: "o" }); draw(poly([6, 12], [9, 8], [11, 13]), "w"); draw(ball(4, 18, 2.2, 1.8), "o", { shade: "w" }); dots("k", [7, 15]); draw(ball(4, 21.5, 2.3), "r", { light: "p" }); dots("n", [5, 19]); dots("w", [28, 14], [29, 13], [29, 12]); dab(line(13, 14, 22, 14, 0.5), "y"); },
  "spaghetti"() { pasta(16, 17, 14); dab(line(8, 15, 13, 19, 0.5), "y"); dab(line(18, 18, 24, 16, 0.5), "y"); draw(ball(12, 13, 2.2, 1.6), "p", { shade: "r" }); draw(ball(20, 13, 2.2, 1.6), "p", { shade: "r" }); draw(ball(16, 17, 2.2, 1.6), "p", { shade: "r" }); dots("y", [15, 9], [17, 10], [13, 10], [16, 11]); },
  "pancit"() { draw(ball(16, 14, 12.5, 6), "y", { shade: "o", light: "c" }); for (let i = 0; i < 5; i++) dab(line(6 + i * 4, 12 + i % 2 * 2, 10 + i * 4, 15 - i % 2 * 2, 0.5), "o"); dab(box(9, 11, 3, 1), "r"); dab(box(20, 15, 3, 1), "n"); dab(box(13, 15, 3, 1), "l"); dab(box(17, 10, 3, 1), "r"); draw(cut(ball(16, 17, 14, 12), box(0, 0, 32, 17)), "u", { light: "i" }); dab(box(5, 20, 22, 1), "c"); draw(ball(23, 10, 3.6), "n", { light: "l" }); dab(ball(23, 10, 2), "y"); dots("c", [23, 10]); },
  "leche-flan"() { flan(16, 16, 12); },
  "fruit-salad"() { draw(ball(16, 15, 12, 6), "c", { shade: "t" }); draw(cut(ball(16, 17, 14, 11), box(0, 0, 32, 17)), "i", { light: "c" }); [[9, 13, "r"], [14, 11, "l"], [19, 14, "o"], [23, 12, "r"], [16, 15, "y"], [11, 16, "p"], [21, 17, "l"]].forEach(([x, y, color]) => { dab(box(x, y, 3, 2), color); dots("c", [x, y]); }); draw(box(13, 28, 7, 2), "u", { light: "i" }); },
  "queso-de-bola"() { draw(ball(15, 17, 12.5), "r", { light: "p" }); dab(ball(9, 11, 1.8), "c"); draw(poly([16, 17], [28, 11], [28, 24]), "y", { shade: "o" }); dots("o", [22, 17], [25, 15], [25, 20]); },
  "puto"() { draw(ball(16, 25, 14, 4), "n", { light: "l" }); puto(16, 9); puto(9, 19); puto(23, 19); [[16, 7], [9, 17], [23, 17]].forEach(([x, y]) => dab(box(x - 1, y, 3, 1), "y")); },
  "12-round-fruits"() { basket(18); },
  "bibingka"() { cake(16, 16, 12); },
  // Base: things
  "tupperware"() { tub(4, 13, 24, 15); draw(round(2, 8, 28, 4), "r", { light: "p" }); draw(box(13, 12, 6, 3), "r", { light: "p" }); dab(line(8, 17, 9, 24, 0.7), "c"); },
  "kwitis"() { dab(line(12, 17, 5, 29, 0.8), "w"); draw(line(13, 18, 20, 9, 3.2), "r", { light: "p" }); dab(line(13, 12, 19, 16, 0.6), "y"); draw(poly([17, 5], [27, 2], [25, 12]), "y", { shade: "o" }); sparkle(5, 20, "o"); sparkle(16, 27); dots("y", [9, 25], [11, 23], [8, 15], [12, 27]); },
  "coins"() { [27, 23, 19].forEach((y) => draw(ball(12, y, 8, 3), "y", { light: "c" })); [27, 23].forEach((y) => draw(ball(23, y, 6, 2.6), "y", { light: "c" })); coin(20, 10, 6.5); sparkle(8, 9, "c"); dots("y", [28, 15], [5, 14]); },
  "videoke"() { mic(19, 10, 1.45); note(28, 17, "r"); note(5, 6, "u"); note(24, 23, "u"); },
  "polka-dots"() { draw(poly([10, 4], [22, 4], [30, 11], [26, 16], [23, 14], [23, 29], [9, 29], [9, 14], [6, 16], [2, 11]), "r", { light: "p" }); draw(cut(ball(16, 3, 4, 4), box(0, 0, 32, 4)), "k", { shade: null }); [[12, 11], [19, 11], [15, 16], [12, 21], [20, 20], [16, 25], [6, 11], [26, 11]].forEach(([x, y]) => dab(ball(x, y, 1.3), "c")); },
  "torotot"() { draw(poly([5, 26], [3, 22], [25, 4], [29, 18]), "y", { shade: "o" }); [[8, 0], [14, 0], [20, 0]].forEach(([a]) => dab(line(a, 28 - a, a + 1, 20 - a * 0.55, 1), "r")); draw(line(26, 6, 28, 16, 1.8), "i", { light: "c" }); draw(line(3, 25, 5, 27, 1.4), "c"); dots("r", [27, 24], [30, 21], [24, 27]); },
  "parol"() { dab(box(16, 1, 1, 3), "k"); draw(ball(16, 14, 11.5), "y", { shade: "o" }); draw(star(16, 14, 12, 5), "p", { shade: "r", light: "c" }); draw(ball(16, 14, 2.8), "y"); [[8, "r"], [22, "i"]].forEach(([x, color]) => draw(poly([x, 24], [x + 3, 24], [x + 4, 30], [x - 1, 30]), color)); },
  "ampao"() { envelope(6, 3, 20, 26); draw(ball(16, 15, 4.4), "y"); dab(box(16, 13, 1, 5), "r"); dab(box(14, 15, 5, 1), "r"); },
  "13th-month-pay"() { [[7, 3, "l"], [10, 5, "l"], [13, 4, "l"]].forEach(([x, y, color]) => { draw(box(x, y, 13, 12), color); dab(ball(x + 6, y + 4, 2), "c"); }); draw(round(2, 13, 28, 16), "t", { light: "y" }); dab(line(3, 14, 16, 22, 0.6), "w"); dab(line(28, 14, 16, 22, 0.6), "w"); draw(ball(16, 22, 2.4), "r"); },
  "traffic"() { scene("i"); dab(box(1, 22, 30, 9), "g"); for (let x = 2; x < 30; x += 6) dab(box(x, 28, 3, 1), "c"); draw(ball(3, 19, 6, 4), "u"); dab(box(2, 17, 4, 2), "c"); draw(round(25, 16, 6, 7), "l"); dab(box(27, 17, 4, 3), "c"); jeep(6, 11); dots("k", [3, 23], [28, 23]); draw(ball(25, 6, 2.5), "c", { edge: null, shade: null }); draw(ball(22, 7, 2.5, 1.6), "c", { edge: null, shade: null }); },
  "diet"() { scale(4, 15); draw(poly([14, 13], [15, 6], [23, 2], [24, 9], [18, 13]), "l", { light: "y" }); dab(line(15, 13, 21, 5, 0.5), "n"); },

  // Level 1
  "the-interrogation"() { dab(poly([10, 9], [22, 9], [31, 31], [1, 31]), "y"); dab(box(16, 0, 1, 3), "k"); draw(poly([12, 3], [20, 3], [24, 8], [8, 8]), "n", { light: "l" }); draw(ball(16, 9, 2), "c", { edge: null }); person("child", 16, 20, { mood: "nervous", body: false }); dots("i", [23, 15], [23, 16], [9, 17], [9, 18]); dab(box(4, 28, 24, 1), "k"); draw(box(3, 28, 26, 2), "w"); },
  "birit-hour"() { mic(12, 9, 1.15); draw(poly([17, 11], [29, 11], [27, 21], [24, 23], [22, 23], [19, 21]), "i", { light: "c" }); draw(box(22, 24, 2, 4), "i"); draw(box(19, 28, 8, 2), "i", { light: "c" }); dab(line(23, 11, 21, 15, 0.5), "k"); dab(line(21, 15, 25, 17, 0.5), "k"); dab(line(25, 17, 23, 21, 0.5), "k"); dots("r", [19, 4], [20, 5], [19, 6], [23, 3], [24, 4], [24, 5], [23, 6]); },
  "strategic-visit"() { draw(box(3, 2, 26, 28), "w", { light: "t" }); dab(box(6, 5, 20, 26), "i"); person("ninang", 16, 12, { r: 5 }); draw(poly([9, 22], [23, 22], [21, 29], [11, 29]), "i", { light: "c" }); dab(box(10, 23, 12, 2), "u"); [9, 23].forEach((x) => draw(ball(x, 25, 1.8), "s")); dots("y", [27, 16]); },
  "barya-blessing"() { draw(poly([1, 3], [9, 2], [13, 9], [4, 11]), "v"); draw(both(line(11, 6, 21, 9, 3.2), line(21, 9, 22, 13, 1.6), line(16, 10, 16, 13, 1.5)), "s", { shade: "w" }); coin(19, 19, 3.2); coin(12, 22, 3.2); coin(23, 26, 3.2); coin(15, 28, 2.4); dots("y", [9, 17], [26, 18], [7, 27]); },
  "louder-than-the-countdown"() { [[5, 13], [5, 19], [26, 13], [26, 19]].forEach(([x, y]) => dab(box(x, y, 1, 1), "r")); draw(ball(16, 16, 9.5), "c", { shade: "t" }); draw(cut(ball(16, 16, 10.5), ball(16, 16, 8.5)), "r", { light: "p" }); dab(box(16, 9, 1, 7), "k"); dab(line(16, 16, 15, 11, 0.6), "k"); dots("k", [16, 23], [23, 16], [9, 16]); draw(ball(10, 5, 2.6), "y"); draw(ball(22, 5, 2.6), "y"); dab(line(10, 26, 8, 29, 0.8), "k"); dab(line(22, 26, 24, 29, 0.8), "k"); [[2, 1], [29, -1]].forEach(([x, d]) => { dab(box(x, 11, 1, 10), "o"); dots("o", [x + d, 10], [x + d, 21]); }); dab(box(4, 14, 1, 4), "r"); dab(box(27, 14, 1, 4), "r"); },
  "final-boss-of-handaan"() { [6, 11, 16, 21, 26].forEach((x, i) => roll(x, 18, x + (i - 2) * 0.6, 11, 2.2)); tub(3, 17, 26, 13, { lid: false }); draw(poly([9, 8], [8, 1.5], [12, 5], [16, 1], [20, 5], [24, 1.5], [23, 8]), "y", { shade: "o" }); dots("r", [16, 6]); dots("i", [12, 7], [20, 7]); [11, 20].forEach((x) => dab(box(x, 22, 2, 3), "k")); dab(line(9, 20, 13, 22, 0.6), "k"); dab(line(22, 20, 18, 22, 0.6), "k"); dab(box(13, 27, 6, 1), "k"); },
  "take-home-speedrun"() { [[1, 10, 7], [2, 15, 5], [1, 20, 6], [3, 25, 4]].forEach(([x, y, w]) => dab(box(x, y, w, 1), "u")); roll(14, 9, 22, 7, 2); draw(poly([10, 11], [29, 9], [28, 21], [12, 22]), "i", { light: "c" }); draw(line(10, 10, 29, 8, 1.4), "r", { light: "p" }); dab(box(17, 14, 1, 2), "k"); dab(box(23, 14, 1, 2), "k"); dab(box(19, 18, 3, 1), "k"); draw(line(15, 22, 11, 28, 1), "s"); draw(line(24, 22, 27, 27, 1), "s"); draw(line(9, 28, 12, 29, 1.3), "r"); draw(line(27, 28, 30, 27, 1.3), "r"); },
  "unstoppable-force"() { person("tita", 11, 12, { r: 5 }); arm(16, 24, 22, 28, "r"); [[25, "i"], [18, "i"], [11, "i"]].forEach(([y]) => { draw(box(18, y, 11, 4), "i", { light: "c" }); draw(box(17, y - 2, 13, 2), "r", { light: "p", shade: null }); }); draw(ball(19, 28, 1.8), "s"); },
  "annual-hide-and-seek"() { scene("t"); person("ninang", 13, 15, { r: 5.5, mood: "wide" }); draw(poly([16, 3], [31, 3], [31, 31], [18, 31], [15, 20]), "r", { light: "p" }); [20, 24, 28].forEach((x) => dab(box(x, 4, 1, 27), "b")); dab(box(1, 2, 30, 1), "b"); draw(round(15, 18, 4, 5), "s"); dots("w", [15, 20], [15, 22]); },
  "the-lucky-envelope"() { envelope(8, 7, 17, 22); draw(ball(16, 18, 3.6), "y"); dab(box(16, 16, 1, 5), "r"); [[4, 8], [28, 6], [28, 22], [4, 24]].forEach(([x, y]) => sparkle(x, y)); dots("c", [4, 8], [28, 6], [28, 22], [4, 24], [15, 3], [2, 16], [30, 14]); dots("y", [15, 2], [2, 15], [30, 13]); },
  "generous-era"() { draw(cut(ball(16, 3.5, 7, 2.6), ball(16, 3.5, 5, 1.2)), "y", { shade: null }); person("ninang", 16, 14, { r: 5.5 }); arm(9, 26, 5, 22, "v"); arm(23, 26, 27, 22, "v"); envelope(1, 14, 8, 7); envelope(23, 14, 8, 7); },
  "mall-pilgrimage"() { scene("i"); dab(box(1, 14, 30, 17), "l"); dab(poly([14, 14], [18, 14], [29, 31], [3, 31]), "g"); [[17, 1], [21, 2], [26, 3]].forEach(([y, h]) => dab(box(16, y, 1, h), "c")); draw(box(11, 7, 11, 7), "p"); dab(box(12, 9, 2, 2), "y"); dab(box(16, 9, 2, 2), "y"); dab(box(19, 9, 2, 2), "y"); [[3, 18, "r"], [19, 18, "y"]].forEach(([x, y, color]) => { draw(cut(ball(x + 4.5, y, 3, 3), ball(x + 4.5, y + 0.4, 1.8, 2)), "b", { shade: null }); draw(box(x, y, 9, 11), color); dab(ball(x + 4, y + 5, 1.6), "c"); }); },
  "human-slot-machine"() { person("tito", 16, 9, { r: 5, shirt: "r" }); draw(round(6, 17, 21, 13), "r", { light: "p" }); [[8, 28], [25, 28], [24, 19], [8, 19], [16, 28]].forEach(([x, y]) => dab(box(x, y, 1, 1), "c")); draw(box(8, 20, 17, 7), "c", { shade: null }); [11, 16, 21].forEach((x) => coin(x, 23, 2.2)); dab(box(28, 15, 1, 8), "k"); draw(ball(28.5, 14, 1.8), "y"); },
  "loudest-poverty"() { draw(poly([4, 16], [3, 13], [20, 2], [23, 15]), "y", { shade: "o" }); dab(line(9, 10, 11, 15, 1), "r"); dab(line(15, 6, 17, 15, 1), "r"); draw(line(21, 3, 23, 14, 1.6), "i", { light: "c" }); [[26, 4], [28, 8], [27, 13]].forEach(([x, y]) => dab(box(x, y, 3, 1), "r")); coin(15, 25, 4.4); dab(box(6, 30, 19, 1), "g"); dots("g", [23, 22], [8, 23], [22, 24]); },
  "barya-negotiation"() { person("child", 16, 9, { r: 5.5, mood: "sad" }); arm(9, 22, 6, 24, "y"); arm(23, 22, 26, 21, "y"); hand(6, 26); hand(25, 23, -1); coin(6, 22, 2.4); coin(24, 19, 2.2); coin(27, 17, 2.2); },
  "eardrum-obliterator"() { draw(ball(16, 26, 9, 6), "t", { light: "c" }); draw(ball(16, 15, 9, 8.4), "t", { light: "c" }); dab(ball(20, 13, 3.4, 4), "w"); draw(ball(16, 19, 4.4, 3.4), "c", { shade: null, edge: null }); dab(box(15, 17, 3, 2), "k"); [12, 20].forEach((x) => { dab(line(x - 1, 12, x + 1, 13, 0.5), "k"); dab(line(x - 1, 14, x + 1, 13, 0.5), "k"); }); dab(box(15, 21, 3, 1), "k"); [6, 26].forEach((x) => { draw(ball(x, 13, 3.2, 5), "w"); draw(ball(x, 16, 3.4, 3), "t", { light: "c" }); }); [[1, 4], [29, 4]].forEach(([x, y]) => dab(box(x, y, 2, 1), "r")); [[4, 2], [27, 2]].forEach(([x, y]) => dab(box(x, y, 1, 3), "r")); burst(16, 3, 2.5, "o"); },
  "fireworks-arms-race"() { scene("v"); dots("c", [15, 12], [3, 14], [28, 15], [17, 17]); house(3, 23, "t"); house(20, 23, "i"); rocket(8, 8); rocket(21, 8); burst(5, 5, 3.4, "y"); burst(27, 5, 3.4, "p"); burst(16, 6, 3, "l"); },
  "the-concert-nobody-booked"() { scene("v"); dab(poly([13, 1], [19, 1], [28, 31], [4, 31]), "y"); draw(ball(16, 28, 11, 3), "o", { edge: null, shade: null }); person("tito", 16, 13, { r: 5.5, mood: "sing", shirt: "r" }); draw(line(21, 23, 19, 20, 1.2), "g"); draw(ball(19, 19, 2), "g", { light: "c" }); draw(ball(22, 24, 2), "s"); note(5, 7, "p"); note(26, 6, "i"); },
  "barangay-sound-war"() { [[2, 1], [20, -1]].forEach(([x, d]) => { draw(box(x, 6, 10, 23), "b", { light: "w" }); draw(ball(x + 4.5, 12, 3), "g", { light: "c" }); draw(ball(x + 4.5, 22, 4), "g", { light: "c" }); dots("k", [x + 4, 12], [x + 5, 12]); dab(ball(x + 4.5, 22, 1.4), "k"); }); dab(line(14, 14, 17, 17, 0.7), "o"); dab(line(17, 14, 14, 20, 0.7), "o"); dab(line(14, 20, 17, 23, 0.7), "r"); sparkle(15, 9, "r"); sparkle(16, 27, "r"); },
  "january-breakfast"() { draw(ball(16, 26, 14, 4), "c", { shade: "g" }); draw(round(5, 19, 22, 6), "t"); draw(poly([3, 17], [29, 17], [27, 21], [22, 22], [17, 20], [11, 22], [5, 21]), "p", { shade: "r" }); draw(poly([4, 15], [28, 15], [24, 17], [20, 20], [15, 17], [8, 18]), "y", { shade: "o" }); draw(round(4, 8, 24, 8), "t", { light: "c" }); dab(box(6, 8, 20, 1), "c"); dab(line(9, 11, 22, 11, 0.5), "w"); [[8, 5], [15, 4], [22, 5]].forEach(([x, y]) => { dab(box(x, y - 2, 1, 2), "g"); dots("g", [x + 1, y - 3]); }); },
  "self-appointed-carver"() { person("tito", 14, 11, { r: 6 }); draw(poly([9, 21], [19, 21], [21, 31], [7, 31]), "c", { shade: "g" }); dab(box(11, 26, 6, 1), "g"); arm(21, 26, 25, 23, "u"); draw(poly([25, 3], [29, 6], [29, 17], [25, 17]), "g", { light: "c" }); draw(box(26, 18, 2, 5), "b"); draw(ball(26, 21, 2.2), "s"); },
  "diet-ends-here"() { scale(7, 17); draw(poly([9, 16], [22, 14], [13, 2]), "r", { light: "p" }); dab(line(11, 11, 17, 10, 0.8), "y"); dab(line(10, 15, 20, 13.5, 0.6), "i"); draw(ball(13, 3, 2), "y"); [[4, 6, "l"], [25, 5, "y"], [27, 11, "p"], [4, 13, "i"], [21, 3, "i"], [6, 22, "y"], [28, 20, "l"]].forEach(([x, y, color]) => dab(box(x, y, 2, 1), color)); },
  "childrens-party-energy"() { [[7, 7, "r"], [24, 6, "u"], [16, 5, "y"]].forEach(([x, y, color]) => { dab(line(x, y + 4, 16, 18, 0.4), "k"); draw(ball(x, y, 4, 4.6), color); dots("c", [x - 1, y - 2], [x - 2, y - 1]); }); pasta(16, 22, 13); },
  "long-life-insurance"() { const heart = both(ball(10, 12, 7), ball(21, 12, 7), poly([3.6, 14], [27.6, 14], [15.6, 28.5])); draw(heart, "y", { shade: "o", light: "c" }); const hole = both(ball(11, 13, 3), ball(20, 13, 3), poly([9, 15], [22, 15], [15.5, 22])); for (let i = 0; i < 4; i++) dab(line(5 + i * 1.6, 15 + i, 15 + i * 0.2, 26 - i * 1.6, 0.4), "o"); for (let i = 0; i < 3; i++) dab(line(26 - i * 1.6, 15 + i, 16, 25 - i * 1.8, 0.4), "o"); dab(ball(10, 11, 4.2), "o"); dab(ball(10, 11, 3), "y"); dab(ball(21, 11, 4.2), "o"); dab(ball(21, 11, 3), "y"); draw(line(24, 26, 29, 29, 1), "y"); dots("n", [6, 9], [25, 16], [16, 13]); dots("r", [15, 9], [9, 17], [20, 19]); void hole; },
  "secret-family-recipe"() { draw(cut(ball(16, 9, 7, 7), ball(16, 10, 4.4, 5), box(0, 12, 32, 20)), "g", { light: "c" }); draw(round(3, 11, 26, 19), "w", { light: "t" }); draw(box(6, 14, 20, 12), "k", { shade: null }); flan(16, 21, 7); draw(round(13, 25, 7, 6), "y", { shade: "o" }); dab(box(16, 27, 1, 2), "k"); },
  "ice-cream-tub-betrayal"() { draw(ball(16, 11, 12, 4.4), "c", { shade: "t" }); [[8, 10, "r"], [12, 9, "l"], [16, 11, "o"], [20, 9, "r"], [23, 11, "l"], [13, 12, "y"]].forEach(([x, y, color]) => dab(box(x, y, 2, 2), color)); draw(poly([3, 12], [29, 12], [26, 30], [6, 30]), "v", { light: "u" }); draw(ball(16, 21, 6, 5), "c", { shade: null, edge: null }); dab(ball(14, 21, 2.4), "p"); dab(ball(18, 21, 2.4), "v"); dab(ball(16, 19, 2.4), "y"); draw(poly([18, 6], [29, 1], [31, 4], [21, 9]), "u", { light: "i" }); },
  "fancy-puto"() { draw(poly([5, 15], [27, 15], [24, 28], [8, 28]), "c", { shade: "g" }); draw(ball(16, 13, 13, 7), "c", { shade: "t" }); draw(round(8, 6, 16, 4), "y", { shade: "o" }); [12, 20].forEach((x) => dab(box(x, 14, 1, 2), "k")); dab(box(14, 18, 5, 1), "k"); dots("k", [13, 17], [19, 17]); dots("p", [10, 17], [22, 17]); draw(poly([9, 21], [16, 24], [9, 27]), "r", { light: "p" }); draw(poly([23, 21], [16, 24], [23, 27]), "r", { light: "p" }); draw(box(15, 23, 2, 3), "p"); },
  "simbang-gabi-reward"() { scene("v"); dab(box(1, 10, 30, 5), "u"); dab(box(1, 14, 30, 4), "p"); dab(box(1, 17, 30, 14), "o"); dab(ball(16, 17, 6), "y"); dots("c", [5, 4], [11, 7], [22, 3], [27, 8], [17, 5], [8, 11]); parol(26, 5, 3.6); cake(16, 23, 9); },
  "borrowed-prosperity"() { [1, 7, 13, 19, 25].forEach((x) => draw(poly([x, 18], [x + 2, 15.5], [x + 4, 18], [x + 4, 31], [x, 31]), "t", { light: "y" })); dab(box(1, 22, 30, 1), "w"); dab(box(1, 27, 30, 1), "w"); draw(line(27, 16, 24, 8, 2), "u"); draw(line(24, 8, 14, 9, 2), "s", { shade: "w" }); fruit(10, 10, 5, "o"); draw(line(13, 6, 15, 8, 1), "s"); draw(line(12, 14, 15, 11, 1), "s"); sparkle(4, 4); },
  "healthy-for-one-night"() { basket(18); draw(poly([9, 20], [16, 23], [9, 27]), "r", { light: "p" }); draw(poly([23, 20], [16, 23], [23, 27]), "r", { light: "p" }); draw(ball(16, 23.5, 2), "p"); draw(poly([14, 25], [12, 30], [15, 29]), "r"); draw(poly([18, 25], [20, 30], [17, 29]), "r"); },
  "barangay-fire-drill"() { [[3, 13, 3], [17, 12, 4], [10, 4, 3]].forEach(([x, y, r]) => { draw(ball(x, y, r), "o", { edge: "r", shade: null }); dab(ball(x, y + 1, r - 1.6), "y"); }); parol(10, 14, 8); draw(poly([17, 17], [30, 17], [28, 30], [19, 30]), "g", { light: "c" }); draw(ball(23.5, 17, 6.4, 2), "u", { shade: null }); dab(box(20, 16, 4, 1), "i"); draw(cut(ball(23.5, 15, 6.6, 6), ball(23.5, 15.4, 5.4, 5), box(0, 15, 32, 17)), "k", { shade: null, edge: null }); },
  "friendly-comparison"() { dab(box(20, 1, 1, 3), "k"); draw(ball(20, 13, 10.4), "y", { shade: "o" }); parol(20, 13, 11); dab(box(5, 15, 1, 3), "k"); parol(5, 21, 4); },
  "secret-baon"() { draw(poly([1, 1], [22, 1], [24, 31], [1, 31]), "l", { shade: "n" }); [[5, 6], [12, 4], [18, 8], [6, 14], [4, 23], [11, 28], [18, 26]].forEach(([x, y]) => { sparkle(x, y, "c"); dots("y", [x, y]); }); draw(line(21, 9, 14, 18, 2.2), "l"); draw(ball(14, 19, 3.2), "s", { shade: "w" }); draw(poly([14, 15], [26, 13], [27, 20], [15, 22]), "i", { light: "c" }); dab(ball(21, 17.5, 2), "u"); draw(line(13, 18, 16, 19, 1), "s"); draw(line(31, 24, 26, 20, 1.6), "s"); dots("o", [28, 9], [29, 8], [27, 10]); },

  // Level 2
  "freezer-stocked-until-easter"() { draw(round(4, 1, 17, 30), "i", { light: "c" }); draw(box(6, 3, 13, 25), "u", { shade: null }); [6, 12, 18, 24].forEach((y) => { roll(9, y, 16, y, 1.7); dab(box(6, y + 3, 13, 1), "c"); }); draw(poly([22, 1], [29, 4], [29, 30], [22, 30]), "i", { light: "c" }); dab(box(24, 14, 1, 5), "g"); dots("c", [7, 4], [17, 9], [8, 15], [18, 21]); },
  "lolas-counterattack"() { person("lola", 12, 14, { r: 5.5 }); arm(18, 26, 21, 24, "l"); draw(line(22, 28, 22, 14, 1.2), "g", { light: "c" }); draw(ball(22, 9, 7), "g", { light: "c" }); dab(ball(23, 10, 4.4), "v"); dab(ball(22, 9, 4), "g"); dab(line(19, 7, 21, 5, 0.7), "c"); draw(ball(22, 24, 2.2), "s"); },
  "missing-lechon-skin"() { draw(ball(16, 17, 14.4, 8.5), "g", { light: "c" }); draw(ball(16, 16.4, 11, 5.4), "c", { shade: "g", edge: "v" }); [[9, 15], [13, 18], [18, 14], [16, 17], [11, 13], [20, 18]].forEach(([x, y], i) => { dab(box(x, y, i % 2 ? 2 : 1, 1), "w"); dots("o", [x, y]); }); fruit(22, 14, 3, "r"); [[27, 27], [30, 24], [22, 28], [25, 29], [4, 26]].forEach(([x, y]) => dots("w", [x, y])); sparkle(5, 6, "c"); sparkle(27, 5, "c"); },
  "childhood-trust-issues"() { person("child", 16, 10, { r: 6.5, mood: "sad" }); dots("i", [12, 13], [12, 14], [20, 13]); draw(poly([5, 20], [27, 20], [25, 31], [7, 31]), "v", { light: "u" }); draw(ball(16, 20, 10.6, 2), "c", { shade: null }); dab(box(10, 20, 2, 1), "r"); dab(box(15, 19, 2, 1), "l"); dab(box(20, 20, 2, 1), "o"); [5, 27].forEach((x) => draw(ball(x, 24, 2), "s")); },
  "ninang-found"() { scene("v"); dab(poly([4, 1], [8, 1], [30, 31], [5, 31]), "y"); person("ninang", 17, 14, { r: 6, mood: "wide" }); draw(line(4, 3, 8, 2, 2), "g", { light: "c" }); [[27, 5]].forEach(([x, y]) => { dab(box(x, y, 1, 4), "r"); dots("r", [x, y + 6]); }); arm(9, 27, 6, 22, "v"); arm(25, 27, 28, 22, "v"); },
  "instant-accounting"() { person("child", 14, 9, { r: 5.5 }); envelope(2, 19, 11, 10); draw(round(17, 15, 12, 15), "u", { light: "i" }); dab(box(19, 17, 8, 3), "l"); dots("k", [25, 18], [23, 18]); [22, 25, 28].forEach((y) => [19, 22, 25].forEach((x) => dab(box(x, y, 2, 1), x === 25 ? "o" : "c"))); draw(ball(17, 27, 2), "s"); },
  "sudden-new-relatives"() { [["tito", 6, 8], ["lola", 16, 7], ["neighbor", 26, 8]].forEach(([who, x, y]) => person(who, x, y, { r: 3.4 })); [["tita", 5, 20], ["child", 16, 19], ["ninang", 26, 20]].forEach(([who, x, y]) => person(who, x, y, { r: 3.6 })); [[11, 13], [21, 13], [11, 3], [21, 3]].forEach(([x, y]) => draw(round(x - 1, y, 3, 3), "s")); },
  "exchange-gift-panic"() { draw(box(2, 9, 19, 21), "t", { light: "y" }); draw(box(5, 12, 13, 15), "i", { shade: null, edge: "w" }); dab(poly([5, 27], [10, 19], [14, 24], [16, 21], [18, 27]), "n"); dab(box(11, 9, 2, 21), "r"); dab(box(2, 18, 19, 2), "r"); draw(ball(8, 7, 3, 2), "r", { light: "p" }); draw(ball(15, 7, 3, 2), "r", { light: "p" }); draw(ball(24, 9, 6.2), "c", { shade: "t", edge: "r" }); dab(box(24, 5, 1, 5), "k"); dab(box(24, 9, 4, 1), "k"); dots("i", [27, 19], [28, 21], [26, 23]); },
  "the-surprise-diva"() { person("lola", 13, 14, { r: 6, mood: "sing", shirt: "p" }); draw(poly([7, 7], [6, 2], [10, 4.5], [13, 1], [16, 4.5], [20, 2], [19, 7]), "y", { shade: "o" }); dots("r", [13, 5]); draw(line(21, 25, 23, 20, 1.3), "v"); draw(ball(24, 18, 3), "g", { light: "c" }); draw(ball(21, 25, 2.2), "s"); sparkle(27, 7); sparkle(28, 27, "o"); note(26, 10, "r"); },
  "midnight-apocalypse"() { scene("v"); burst(9, 9, 6.4, "y", 12); burst(23, 8, 5.4, "r", 10); burst(16, 18, 6.4, "o", 12); burst(5, 20, 3.6, "l"); burst(27, 19, 4, "i"); burst(16, 5, 2.6, "p"); [[1, 26, 6], [7, 24, 5], [12, 27, 6], [18, 25, 5], [23, 27, 4], [27, 24, 4]].forEach(([x, y, w]) => dab(box(x, y, w, 31 - y), "k")); [[3, 28], [9, 26], [20, 27], [28, 26]].forEach(([x, y]) => dots("y", [x, y])); },
  "new-year-same-me"() { sheet(3, 4, 22, 23); [[6, 12], [11, 12], [16, 12], [21, 12], [6, 16], [11, 16], [6, 20]].forEach(([x, y]) => dab(box(x, y, 2, 2), "g")); dab(line(5, 11, 8, 14, 0.6), "r"); dab(line(8, 11, 5, 14, 0.6), "r"); draw(ball(21, 27, 9, 3), "c", { shade: "g" }); draw(poly([13, 25], [27, 18], [29, 25]), "y", { shade: "o" }); dab(poly([14, 23.6], [27, 17], [28, 20.5]), "w"); },
  "ham-fatigue"() { person("tito", 16, 9, { r: 6.5, mood: "sleepy", body: false }); draw(ball(16, 22, 10, 5), "y", { shade: "o" }); [[10, 21, "p"], [15, 19, "p"], [20, 21, "p"], [13, 23, "l"], [18, 23, "l"]].forEach(([x, y, color]) => dab(box(x, y, 2, 2), color)); draw(cut(ball(16, 23, 13, 8), box(0, 0, 32, 24)), "u", { light: "i" }); [[26, 3], [24, 8]].forEach(([x, y], i) => { const w = 4 - i; dab(box(x, y, w, 1), "v"); dab(line(x + w - 1, y, x, y + w - 1, 0.4), "v"); dab(box(x, y + w - 1, w, 1), "v"); }); },
  "certified-prosperity"() { draw(poly([5, 1], [13, 1], [18, 15], [12, 16]), "r", { light: "p" }); draw(poly([27, 1], [19, 1], [14, 15], [20, 16]), "u", { light: "i" }); draw(star(16, 21, 10, 8, 10), "o", { shade: "w" }); coin(16, 21, 6.6); draw(star(16, 21, 4, 1.8), "o", { edge: null, shade: null }); },
  "treat-for-the-road"() { scene("i"); dab(box(1, 24, 30, 7), "g"); for (let x = 3; x < 30; x += 7) dab(box(x, 28, 4, 1), "c"); jeep(3, 14); draw(line(24, 13, 24, 4, 0.7), "w"); [5, 9, 13].forEach((y, i) => draw(ball(24, y, 2.8, 1.8), i === 1 ? "o" : "t", { light: "y" })); dots("c", [6, 5], [7, 5], [8, 5], [14, 8], [15, 8]); },
  "complete-media-noche"() { draw(ball(16, 16, 14.6), "c", { shade: "t" }); draw(cut(ball(16, 16, 14.6), ball(16, 16, 12.6)), "r", { shade: null, light: "p", edge: null }); draw(ball(16, 16, 5), "g", { light: "c" }); dab(ball(16, 16, 3.4), "w"); dab(box(14, 15, 3, 1), "o"); [[16, 7, "y"], [25, 12, "r"], [24, 21, "l"], [16, 26, "o"], [7, 21, "p"], [7, 11, "y"]].forEach(([x, y, color]) => { draw(ball(x, y, 3), "c", { shade: null, edge: "b" }); dab(ball(x, y, 1.8), color); }); },

  // Level 3
  "christmas-never-ends"() { sheet(5, 5, 22, 24, "n"); [12, 17, 22].forEach((y) => [8, 13, 18, 23].forEach((x) => dab(box(x, y, 2, 2), "g"))); const lights = "ryluo"; for (let k = 0; k < 3; k++) for (let i = 0; i < 9; i++) { const x = 2 + i * 3.4, y = Math.round(9 + k * 8 + Math.sin(i * 1.2) * 2 + i * 0.4); dab(line(x, y, x + 3.4, Math.round(9 + k * 8 + Math.sin((i + 1) * 1.2) * 2 + (i + 1) * 0.4), 0.4), "k"); if (i % 2 === 0) dab(box(Math.round(x), y + 1, 2, 2), lights[(i / 2 + k) % 5 | 0]); } star5(16, 5, 4.6); },
  "perfect-new-year"() { scene("v"); burst(8, 7, 5.4, "y", 10); burst(23, 6, 4.8, "p", 10); burst(16, 11, 3, "l"); dab(box(1, 27, 30, 4), "n"); [["tito", 6, 17], ["tita", 14, 17], ["lola", 25, 17]].forEach(([who, x, y]) => person(who, x, y, { r: 3.5 })); person("child", 19.5, 22, { r: 3 }); },
  "mythical-crisp-1000"() { for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; dab(line(16 + Math.cos(a) * 13, 16 + Math.sin(a) * 11, 16 + Math.cos(a) * 15.5, 16 + Math.sin(a) * 14.5, 0.6), "y"); } draw(poly([2, 11], [28, 8], [30, 21], [4, 24]), "i", { shade: "u", light: "c" }); dab(poly([5, 13], [26, 10.6], [27.4, 19], [6.4, 21.4]), "u"); dab(poly([6, 14], [25.4, 11.8], [26.4, 18], [7.2, 20.4]), "i"); draw(star(16, 16, 4, 1.8), "c", { edge: null, shade: null }); sparkle(6, 6, "c"); sparkle(27, 26, "c"); dots("y", [6, 6], [27, 26]); },
  "the-legendary-reunion"() { draw(box(1, 2, 30, 28), "y", { shade: "o", light: "c" }); draw(box(4, 5, 24, 22), "i", { shade: null, edge: "w" }); dab(box(4, 21, 24, 6), "l"); const keep = [...grid]; [["tito", 8, 10], ["lola", 16, 10], ["neighbor", 24, 10], ["tita", 8, 19], ["child", 16, 19], ["ninang", 24, 19]].forEach(([who, x, y]) => person(who, x, y, { r: 2.6 })); for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (x < 4 || x > 27 || y < 5 || y > 26) grid[id(x, y)] = keep[id(x, y)]; sparkle(4, 4, "c"); sparkle(27, 27, "c"); },

  // Added later: more things for the tray, and their recipes
  "kanin"() { draw(ball(16, 13, 10, 8), "c", { shade: "g" }); [[10, 10], [14, 7], [19, 9], [23, 12], [16, 12], [12, 14]].forEach(([x, y]) => dab(box(x, y, 2, 1), "g")); draw(cut(ball(16, 16, 14, 12), box(0, 0, 32, 16)), "u", { light: "i" }); dab(box(4, 19, 24, 2), "c"); [[14, 2], [19, 1]].forEach(([x, y]) => dab(line(x, y, x + 1, y + 2, 0.4), "c")); },
  "adobo"() { draw(ball(16, 14, 13, 5), "k", { shade: null }); dab(ball(16, 14, 11.5, 4), "b"); [[10, 12], [18, 11], [14, 15], [22, 14]].forEach(([x, y]) => draw(ball(x, y, 3, 2.2), "w", { light: "t" })); dab(line(17, 16, 21, 17, 0.6), "n"); draw(cut(ball(16, 16, 13.5, 13), box(0, 0, 32, 17)), "o", { shade: "w", light: "t" }); [[1, 17], [28, 17]].forEach(([x, y]) => draw(box(x, y, 3, 4), "o", { shade: "w" })); },
  "halo-halo"() { dab(line(22, 14, 26, 3, 0.8), "g"); draw(poly([8, 12], [24, 12], [21, 28], [11, 28]), "i", { light: "c" }); [[10, 25, 12, 3, "r"], [10, 22, 13, 3, "l"], [9, 19, 14, 3, "y"], [9, 16, 14, 3, "c"]].forEach(([x, y, w, h, color]) => dab(box(x + 1, y, w - 1, h), color)); draw(ball(16, 11, 8, 4), "c", { shade: "i" }); draw(ball(14, 7, 4.4, 3.8), "v", { light: "u" }); draw(box(18, 6, 5, 4), "y", { shade: "o" }); draw(round(10, 28, 12, 2), "i"); },
  "balut"() { draw(poly([3, 21], [29, 21], [26, 30], [6, 30]), "t", { light: "y" }); for (let i = 0; i < 7; i++) dab(line(6 + i * 3, 23, 8 + i * 3, 29, 0.4), "w"); draw(ball(9, 19, 5, 5), "c", { shade: "g" }); draw(ball(23, 19, 5, 5), "c", { shade: "g" }); draw(ball(16, 14, 7.5, 9.5), "c", { shade: "t" }); draw(poly([9, 11], [12, 8], [14, 11], [17, 7], [19, 11], [23, 9], [22, 14], [18, 16], [13, 15]), "w", { shade: "b" }); dab(ball(16, 12, 3, 2), "y"); dab(box(4, 21, 24, 2), "w"); },
  "pinsan"() { person("child", 14, 12, { r: 6.5, shirt: "n" }); draw(box(8, 3, 13, 4), "r", { light: "p" }); draw(box(19, 6, 6, 2), "r", { light: "p" }); draw(round(16, 21, 13, 8), "k", { shade: null }); dab(box(18, 22, 9, 6), "i"); dab(box(20, 24, 2, 2), "y"); dab(box(24, 25, 2, 1), "r"); draw(ball(16, 26, 2), "s"); draw(ball(29, 26, 2), "s"); },
  "mama"() { person("tita", 13, 12, { shirt: "i" }); draw(poly([8, 21], [18, 21], [20, 31], [6, 31]), "c", { shade: "t" }); dots("r", [10, 26], [13, 28], [16, 26]); draw(line(25, 29, 25, 14, 0.9), "w"); draw(ball(25, 10, 3.4, 4.4), "w", { light: "t" }); draw(ball(24, 24, 2.3), "s", { shade: "w" }); },
  "balikbayan"() { person("tito", 13, 11, { r: 6.5, shirt: "p" }); dab(box(7, 10, 6, 3), "k"); dab(box(14, 10, 6, 3), "k"); dab(box(12, 10, 3, 1), "k"); dots("i", [8, 11], [15, 11]); [[8, 24], [13, 26], [16, 23], [10, 28]].forEach(([x, y]) => sparkle(x, y, "y")); draw(box(23, 11, 1, 8), "g"); draw(round(20, 18, 10, 12), "u", { light: "i" }); dab(box(22, 21, 6, 1), "y"); dab(box(22, 25, 6, 1), "y"); },
  "tsinelas"() { [[10, 15, "r"], [22, 17, "r"]].forEach(([x, y, color]) => { draw(both(ball(x, y - 6, 5, 6), ball(x, y + 6, 4.4, 6), box(x - 4, y - 5, 8, 10)), "c", { shade: "t" }); dab(both(ball(x, y - 6, 3.6, 4.6), ball(x, y + 6, 3, 4.6), box(x - 3, y - 5, 6, 10)), "i"); dab(line(x, y - 8, x - 4, y, 0.9), color); dab(line(x, y - 8, x + 4, y, 0.9), color); }); },
  "jeepney"() { draw(round(2, 8, 25, 8), "r", { light: "p" }); draw(round(2, 15, 28, 9), "y", { shade: "o", light: "c" }); [5, 11, 17].forEach((x) => dab(box(x, 10, 4, 5), "i")); dab(box(23, 10, 3, 5), "i"); dab(box(3, 18, 21, 1), "u"); dab(box(3, 20, 21, 1), "r"); dots("c", [28, 18], [28, 19]); draw(box(6, 5, 14, 2), "u", { light: "i" }); [8, 23].forEach((x) => { draw(ball(x, 25, 4), "k", { shade: null }); dab(ball(x, 25, 1.8), "g"); }); },
  "aspin"() { draw(ball(16, 26, 9, 7), "t", { shade: "w" }); draw(poly([4, 4], [12, 6], [7, 16]), "w", { shade: "b" }); draw(poly([28, 4], [20, 6], [25, 16]), "w", { shade: "b" }); draw(ball(16, 13, 9, 8.4), "t", { light: "y" }); dab(ball(16, 17, 5, 4), "c"); dab(box(11, 11, 2, 3), "k"); dab(box(20, 11, 2, 3), "k"); dab(box(15, 14, 3, 2), "k"); dab(box(16, 18, 2, 3), "p"); draw(box(10, 21, 13, 2), "r", { light: "p", edge: null }); dab(ball(16, 24, 1.4), "y"); },
  "puspin"() { draw(line(25, 28, 29, 17, 1.4), "o", { shade: "w" }); draw(ball(16, 26, 9, 7), "o", { shade: "w" }); draw(poly([6, 13], [7, 2], [14, 7]), "o", { shade: "w" }); draw(poly([26, 13], [25, 2], [18, 7]), "o", { shade: "w" }); draw(ball(16, 13, 10, 7.8), "o", { light: "y" }); dab(ball(16, 17, 4.4, 2.6), "c"); [[14, 6], [16, 5], [18, 6]].forEach(([x, y]) => dab(box(x, y, 1, 4), "w")); dab(box(11, 11, 2, 3), "k"); dab(box(20, 11, 2, 3), "k"); dab(box(15, 15, 3, 1), "r"); [[3, 14], [3, 17], [25, 14], [25, 17]].forEach(([x, y]) => dab(box(x, y, 4, 1), "c")); dab(ball(16, 27, 4, 4), "c"); },
  "electric-fan"() { draw(ball(16, 28, 8, 2.4), "u", { light: "i" }); draw(box(15, 21, 3, 6), "u"); draw(ball(16, 12, 11), "c", { shade: "g" }); [0, 1, 2].forEach((i) => { const a = i * Math.PI * 2 / 3 - 0.5; draw(ball(16 + Math.cos(a) * 5, 12 + Math.sin(a) * 5, 4), "i", { edge: null, shade: "u" }); }); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; dab(line(16, 12, 16 + Math.cos(a) * 10, 12 + Math.sin(a) * 10, 0.3), "g"); } draw(ball(16, 12, 2.2), "r", { light: "p" }); },
  "balikbayan-box"() { draw(poly([3, 12], [16, 7], [29, 12], [16, 17]), "t", { shade: null, light: "y" }); draw(poly([3, 12], [16, 17], [16, 30], [3, 25]), "t", { shade: "w" }); draw(poly([29, 12], [16, 17], [16, 30], [29, 25]), "w", { shade: "b" }); dab(poly([8, 10], [11, 9], [24, 14], [21, 15]), "c"); dab(box(21, 15, 3, 7), "c"); dab(box(6, 18, 6, 1), "r"); dab(box(6, 20, 5, 1), "u"); },
  "bangus"() { draw(poly([22, 16], [30, 8], [28, 16], [30, 25]), "u", { light: "i" }); draw(ball(13, 16, 12, 7), "i", { shade: "u", light: "c" }); dab(ball(13, 19, 9, 2.6), "c"); draw(poly([10, 9], [16, 4], [18, 10]), "u"); dab(ball(6, 14, 1.6), "c"); dots("k", [6, 14]); dab(line(10, 12, 10, 20, 0.5), "u"); [[14, 13], [18, 13], [16, 16], [20, 16]].forEach(([x, y]) => dab(box(x, y, 2, 1), "u")); },
  "taho"() { draw(poly([8, 9], [24, 9], [21, 30], [11, 30]), "c", { shade: "g" }); dab(poly([9, 12], [23, 12], [22, 18], [10, 18]), "w"); [[11, 13], [15, 14], [19, 13], [13, 16], [18, 16]].forEach(([x, y]) => dab(box(x, y, 2, 2), "k")); draw(ball(16, 8, 8.4, 3), "c", { shade: "t" }); dab(ball(16, 8, 5, 1.6), "o"); dab(line(20, 8, 24, 1, 0.8), "r"); },
  "sorbetes"() { draw(poly([9, 17], [23, 17], [16, 31]), "t", { light: "y" }); [[12, 19, 18, 26], [20, 19, 14, 26]].forEach(([a, b, c, d]) => dab(line(a, b, c, d, 0.4), "w")); draw(ball(11, 14, 5), "v", { light: "u" }); draw(ball(21, 14, 5), "y", { shade: "o", light: "c" }); draw(ball(16, 8, 5.4), "p", { shade: "r", light: "c" }); dab(ball(16, 3, 1.4), "r"); },
  "papa"() { person("tito", 15, 13, { r: 7, shirt: "c", mood: "sleepy" }); draw(poly([20, 28], [27, 18], [30, 20], [24, 30]), "k", { light: "g" }); dots("r", [28, 20]); dots("c", [26, 23], [25, 25]); [[24, 2, 4], [21, 7, 3]].forEach(([x, y, w]) => { dab(box(x, y, w, 1), "v"); dab(line(x + w - 1, y, x, y + w - 1, 0.4), "v"); dab(box(x, y + w - 1, w, 1), "v"); }); },
  "cellphone"() { draw(round(8, 2, 16, 28), "k", { light: "g", shade: null }); dab(box(10, 5, 12, 20), "u"); dab(ball(16, 13, 4.4), "y"); dots("k", [14, 12], [18, 12]); dab(box(14, 15, 5, 1), "k"); dab(box(11, 21, 7, 2), "c"); dab(box(20, 6, 1, 2), "r"); dab(box(14, 27, 4, 1), "g"); },
  "walis"() { draw(line(25, 3, 17, 16, 1.3), "r", { light: "p" }); draw(poly([14, 14], [20, 17], [19, 29], [2, 26]), "t", { shade: "w", light: "y" }); [[15, 17, 6, 26], [16, 18, 11, 27], [18, 18, 16, 28]].forEach(([a, b, c, d]) => dab(line(a, b, c, d, 0.4), "w")); dab(line(13, 16, 20, 19, 0.8), "r"); dots("g", [25, 27], [27, 25], [28, 28]); },
  "sampaguita"() { for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, x = 16 + Math.cos(a) * 9, y = 11 + Math.sin(a) * 8.4; draw(ball(x, y, 2.4), "c", { shade: "g" }); } draw(box(15, 21, 2, 4), "n"); draw(ball(16, 26, 3.6), "c", { shade: "g" }); dots("y", [16, 26], [16, 20], [7, 11], [25, 11]); [[10, 23], [21, 23]].forEach(([x, y]) => dab(ball(x, y, 2.4, 1.4), "l")); },
  "flying-tsinelas"() { [[2, 21, 9], [1, 25, 7], [4, 17, 5]].forEach(([x, y, w]) => dab(box(x, y, w, 1), "u")); draw(line(13, 21, 25, 9, 4.6), "c", { shade: "t" }); dab(line(13, 21, 25, 9, 3.2), "i"); dab(line(24, 10, 17, 11, 0.9), "r"); dab(line(24, 10, 22, 18, 0.9), "r"); burst(27, 5, 4, "y"); sparkle(8, 9, "o"); },
  "extra-rice-era"() { draw(ball(16, 26, 14.5, 4), "c", { shade: "g" }); draw(ball(12, 16, 9, 9), "c", { shade: "g" }); [[8, 12], [13, 10], [16, 15], [9, 18]].forEach(([x, y]) => dab(box(x, y, 2, 1), "g")); draw(ball(23, 21, 5, 4), "w", { light: "t" }); draw(ball(12, 8, 5, 2.4), "b", { shade: null, edge: null }); draw(ball(26, 7, 4), "r"); dab(box(24, 7, 5, 1), "c"); dab(box(26, 5, 1, 5), "c"); },
  "fan-hog"() { person("child", 9, 16, { r: 6, shirt: "n" }); [[14, 8], [15, 12], [14, 21]].forEach(([x, y]) => dab(box(x, y, 5, 1), "i")); draw(box(24, 17, 2, 11), "u"); draw(round(20, 28, 10, 2), "u"); draw(ball(24, 12, 6, 8), "c", { shade: "g" }); [[24, 7], [24, 17]].forEach(([x, y]) => dab(ball(x, y, 2.6, 3), "i")); dab(ball(24, 12, 1.6), "r"); },
  "kasya-pa-yan"() { draw(round(2, 9, 28, 15), "y", { shade: "o", light: "c" }); dab(box(4, 11, 24, 9), "k"); [["tita", 8, 16], ["tito", 14.5, 16], ["lola", 20.5, 16], ["child", 26, 16]].forEach(([who, x, y]) => person(who, x, y, { r: 2.8, body: false })); dab(box(2, 20, 28, 4), "r"); dab(box(4, 21, 24, 1), "y"); [8, 24].forEach((x) => { draw(ball(x, 26, 3.6), "k", { shade: null }); dab(ball(x, 26, 1.4), "g"); }); person("neighbor", 16, 5, { r: 2.6, body: false }); },
  "under-the-bed"() { draw(box(1, 6, 30, 8), "r", { light: "p" }); draw(box(2, 3, 9, 5), "c", { shade: "g" }); draw(box(1, 14, 30, 3), "w"); [2, 27].forEach((x) => draw(box(x, 17, 3, 13), "w")); dab(box(5, 17, 22, 13), "k"); draw(ball(16, 25, 6, 5), "t", { light: "y" }); draw(poly([9, 19], [13, 20], [10, 26]), "w"); draw(poly([23, 19], [19, 20], [22, 26]), "w"); dab(box(12, 23, 3, 3), "c"); dab(box(17, 23, 3, 3), "c"); dots("k", [13, 24], [18, 24]); dab(box(15, 27, 2, 1), "k"); },
  "table-thief"() { draw(poly([7, 13], [8, 3], [14, 8]), "o", { shade: "w" }); draw(poly([25, 13], [24, 3], [18, 8]), "o", { shade: "w" }); draw(ball(16, 14, 9.6, 8), "o", { light: "y" }); dab(box(7, 11, 18, 4), "k"); dab(box(10, 12, 3, 2), "y"); dab(box(19, 12, 3, 2), "y"); draw(poly([22, 24], [30, 19], [30, 29]), "u"); draw(ball(14, 24, 11, 4), "i", { shade: "u", light: "c" }); dots("k", [6, 23]); [[13, 24], [17, 23]].forEach(([x, y]) => dab(box(x, y, 2, 1), "u")); },
  "cat-tax"() { draw(ball(16, 26, 14, 4), "c", { shade: "g" }); roll(8, 25, 22, 26); roll(10, 21, 21, 22); draw(line(27, 2, 22, 17, 2.8), "o", { shade: "w" }); draw(ball(21, 18, 4, 3), "c", { shade: "t" }); dots("p", [20, 18], [22, 18], [21, 19]); [[4, 6], [4, 9], [4, 12]].forEach(([y0, y]) => dab(box(4, y, 11, 1), "g")); dab(box(4, 3, 7, 2), "r"); },
  "duty-free-santa"() { draw(poly([2, 18], [30, 18], [28, 31], [4, 31]), "t", { light: "y" }); dab(box(14, 18, 4, 13), "c"); person("tito", 16, 11, { r: 5.5, body: false }); draw(poly([9, 7], [15, 1], [24, 4], [22, 7]), "r", { light: "p" }); dab(box(9, 7, 14, 2), "c"); draw(ball(25, 5, 2), "c"); draw(box(3, 13, 5, 7), "b", { light: "w" }); draw(box(24, 13, 5, 7), "r", { light: "p" }); dab(box(25, 15, 3, 2), "y"); sparkle(4, 5); sparkle(28, 11, "o"); },
  "accent-upgrade"() { person("child", 11, 19, { r: 6.5, shirt: "p", mood: "sing" }); dab(box(5, 18, 6, 3), "k"); dab(box(12, 18, 6, 3), "k"); draw(round(15, 2, 15, 10), "c", { shade: "g" }); draw(poly([18, 11], [22, 11], [17, 16]), "c", { shade: null, edge: null }); draw(star(22.5, 7, 4, 1.8), "u", { edge: null, shade: null }); dots("r", [18, 4], [27, 4], [18, 9], [27, 9]); },
  "dare-accepted"() { person("child", 16, 12, { r: 7.5, mood: "sleepy", shirt: "n" }); draw(ball(16, 24, 5, 6), "c", { shade: "t" }); draw(poly([11, 22], [14, 19], [16, 22], [19, 19], [21, 23]), "w"); draw(ball(9, 26, 2.6), "s", { shade: "w" }); draw(ball(23, 26, 2.6), "s", { shade: "w" }); [[4, 5], [28, 5], [3, 14], [29, 14]].forEach(([x, y]) => sparkle(x, y, "r")); },
  "brain-freeze-champion"() { person("child", 16, 18, { r: 7.5, mood: "nervous" }); draw(both(ball(16, 8, 9, 4.6), poly([7, 8], [10, 15], [12, 9]), poly([20, 9], [23, 15], [25, 8])), "i", { shade: "u", light: "c" }); [[3, 5], [28, 5], [16, 2]].forEach(([x, y]) => { dab(box(x - 1, y, 3, 1), "c"); dab(box(x, y - 1, 1, 3), "c"); }); },
  "group-photo-take-47"() { draw(round(1, 5, 30, 22), "k", { light: "g", shade: null }); dab(box(4, 7, 24, 18), "i"); dab(box(4, 20, 24, 5), "l"); const keep = [...grid]; [["tito", 9, 13], ["lola", 16, 14], ["tita", 23, 13]].forEach(([who, x, y]) => person(who, x, y, { r: 3.4, mood: who === "lola" ? "happy" : "sleepy" })); for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (x < 4 || x > 27 || y < 7 || y > 24) grid[id(x, y)] = keep[id(x, y)]; dots("r", [6, 9]); },
  "flashlight-papa"() { dab(poly([12, 14], [31, 3], [31, 29], [12, 20]), "y"); dab(poly([12, 15], [31, 9], [31, 24], [12, 19]), "c"); draw(line(3, 25, 11, 17, 3.6), "k", { light: "g", shade: null }); dab(line(4, 24, 9, 19, 1.8), "u"); draw(ball(12, 17, 2.4), "c", { shade: null }); draw(ball(5, 28, 3), "s", { shade: "w" }); },
  "midnight-taho"() { scene("v"); parol(9, 9, 6); dab(ball(25, 6, 3), "y"); dab(ball(26, 5, 2.4), "v"); draw(line(6, 17, 28, 17, 0.8), "w"); [7, 26].forEach((x) => { dab(box(x, 18, 1, 3), "c"); draw(round(x - 4, 21, 9, 9), "g", { light: "c" }); }); person("neighbor", 16.5, 20, { r: 3.8, mood: "sing" }); },
  "dirty-ice-cream"() { draw(round(3, 14, 26, 10), "i", { light: "c" }); dab(box(4, 18, 24, 2), "r"); dab(box(4, 21, 24, 1), "y"); [[9, "v"], [16, "y"], [23, "p"]].forEach(([x, color]) => { draw(ball(x, 11, 3.4, 3.8), color, { light: "c" }); draw(box(x - 3, 13, 7, 2), "g"); }); [8, 24].forEach((x) => { draw(ball(x, 26, 3.8), "b", { shade: null }); dab(ball(x, 26, 1.6), "t"); }); coin(16, 4, 2.6); },
  "general-cleaning"() { person("tita", 12, 12, { r: 6, shirt: "i", mood: "sing" }); draw(both(ball(12, 5, 6, 3), box(6, 5, 13, 2)), "r", { light: "p" }); draw(line(27, 3, 24, 19, 1), "w"); draw(poly([22, 18], [27, 19], [30, 30], [17, 30]), "t", { shade: "w", light: "y" }); [[3, 26], [6, 28], [15, 28]].forEach(([x, y]) => draw(ball(x, y, 2.4), "g", { light: "c" })); },
  "sweeping-out-the-luck"() { dab(poly([20, 1], [31, 1], [31, 31], [20, 31]), "v"); draw(box(19, 1, 2, 30), "w"); draw(line(3, 3, 9, 17, 1.2), "r", { light: "p" }); draw(poly([7, 16], [12, 15], [18, 27], [6, 28]), "t", { shade: "w", light: "y" }); coin(21, 25, 2.6); coin(26, 20, 2.6); coin(28, 27, 2); burst(26, 8, 4, "y"); sparkle(16, 10); },
  "rearview-blessing"() { scene("i"); dab(box(1, 22, 30, 9), "g"); draw(round(8, 3, 16, 6), "k", { light: "g", shade: null }); dab(box(10, 4, 12, 4), "c"); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; draw(ball(16 + Math.cos(a) * 5, 16 + Math.sin(a) * 6, 1.8), "c", { shade: "g" }); } draw(ball(16, 25, 2.4), "c", { shade: "g" }); dots("y", [16, 25]); dab(box(1, 28, 30, 3), "r"); },
  "one-tsinelas-left"() { draw(poly([4, 5], [11, 6], [7, 15]), "w", { shade: "b" }); draw(poly([27, 5], [20, 6], [24, 15]), "w", { shade: "b" }); draw(ball(15.5, 12, 9, 8), "t", { light: "y" }); dab(box(11, 10, 2, 3), "k"); dab(box(19, 10, 2, 3), "k"); dab(box(14, 13, 4, 2), "k"); draw(line(6, 22, 25, 22, 4), "c", { shade: "t" }); dab(line(7, 22, 24, 22, 2.6), "i"); dab(line(9, 22, 15, 19, 0.8), "r"); dab(line(9, 22, 15, 25, 0.8), "r"); dab(ball(28, 19, 2.6), "k"); [[4, 29], [12, 29], [25, 29]].forEach(([x, y]) => dab(box(x, y, 2, 1), "i")); },
  "rice-cooker-emergency"() { draw(round(5, 11, 22, 17), "c", { shade: "g" }); draw(cut(ball(16, 11, 11, 6), box(0, 11, 32, 21)), "r", { light: "p" }); draw(box(14, 3, 5, 2), "k", { shade: null }); dab(ball(16, 20, 4.4), "r"); dab(box(16, 17, 1, 4), "c"); dots("c", [16, 23]); [[2, 6], [28, 6], [2, 17], [29, 17]].forEach(([x, y]) => dab(box(x, y, 1, 4), "r")); },
  "airport-convoy"() { scene("i"); dab(box(1, 25, 30, 6), "g"); draw(poly([3, 10], [22, 5], [27, 7], [25, 10], [6, 13]), "c", { shade: "g" }); draw(poly([12, 9], [18, 8], [12, 16]), "u"); draw(poly([3, 10], [2, 4], [7, 9]), "r"); jeep(1, 17); draw(round(21, 19, 10, 8), "l", { light: "y" }); dab(box(23, 20, 6, 3), "c"); dab(ball(24, 28, 2), "k"); dab(ball(29, 28, 1.6), "k"); },
  "warmest-spot"() { draw(round(4, 3, 24, 16), "r", { light: "p" }); draw(round(2, 15, 28, 11), "r", { light: "p" }); [4, 25].forEach((x) => draw(box(x, 26, 3, 4), "b")); draw(ball(16, 17, 9, 5), "o", { light: "y" }); draw(poly([7, 12], [8, 7], [12, 11]), "o"); draw(poly([15, 12], [15, 7], [11, 11]), "o"); draw(ball(11, 14, 5, 4), "o", { light: "y" }); [8, 12].forEach((x) => dab(box(x, 14, 3, 1), "k")); dots("r", [11, 16]); dab(line(20, 20, 25, 17, 1), "w"); },
  "whole-barangay"() { scene("v"); house(4, 9, "y"); house(18, 8, "p"); burst(16, 5, 3.4, "y"); dab(box(1, 16, 30, 15), "l"); [["tito", 5, 18], ["lola", 11, 17], ["neighbor", 17, 18], ["ninang", 23, 17], ["tita", 28, 19], ["child", 8, 24], ["tita", 14, 25], ["child", 20, 24], ["tito", 26, 26]].forEach(([who, x, y]) => person(who, x, y, { r: 2.5 })); }
};

// ---------- Saving as PNG ----------
function png(cells, size = 32) {
  const names = Object.keys(COLORS), raw = Buffer.alloc((size + 1) * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const color = cells[y * size + x]; raw[y * (size + 1) + 1 + x] = color ? names.indexOf(color) + 1 : 0; }
  const table = Array.from({ length: 256 }, (n, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? 0xEDB88320 ^ (i >>> 1) : i >>> 1; return i >>> 0; });
  const part = (name, data) => {
    const body = Buffer.concat([Buffer.from(name), data]), all = Buffer.alloc(body.length + 8);
    let sum = 0xFFFFFFFF; for (const b of body) sum = table[(sum ^ b) & 255] ^ (sum >>> 8);
    all.writeUInt32BE(data.length); body.copy(all, 4); all.writeUInt32BE((sum ^ 0xFFFFFFFF) >>> 0, body.length + 4); return all;
  };
  const head = Buffer.alloc(13); head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 3;
  const colors = Buffer.from([0, 0, 0, ...Object.values(COLORS).flatMap((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)))]);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part("IHDR", head), part("PLTE", colors), part("tRNS", Buffer.from([0])), part("IDAT", zlib.deflateSync(raw, { level: 9 })), part("IEND", Buffer.alloc(0))]);
}

const folder = path.join(__dirname, "../assets/icons");
fs.mkdirSync(folder, { recursive: true });
void FULL;
for (const [name, paint] of Object.entries(ICONS)) {
  grid = Array(1024).fill(null);
  paint();
  fs.writeFileSync(path.join(folder, `${name}.png`), png(grid));
}
console.log(`${Object.keys(ICONS).length} icons saved in assets/icons`);
