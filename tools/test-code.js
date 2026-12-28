// Tests google/Code.gs on your own computer, with a pretend Google. Nothing is sent anywhere.
// Run it after every change to Code.gs, from the folder of the website:
//   node tools/test-code.js
const fs = require("fs"), path = require("path"), vm = require("vm");
const source = fs.readFileSync(path.join(__dirname, "../google/Code.gs"), "utf8");

// ---------- A pretend Google ----------

function makePage() {
  const rows = [];
  const plain = (value) => (typeof value === "string" && value[0] === "'" ? value.slice(1) : value);  // as Sheets does
  return {
    rows,
    getLastRow: () => rows.length,
    getLastColumn: () => rows[0].length,
    appendRow: (row) => rows.push(row.map(plain)),
    deleteRow: (number) => rows.splice(number - 1, 1),
    setFrozenRows() {},
    clearContents() { rows.length = 0; },
    getRange: (row, column, tall = 1, wide = 1) => ({
      getValue: () => rows[row - 1][column - 1],
      setValue: (value) => { rows[row - 1][column - 1] = plain(value); },
      getValues: () => rows.slice(row - 1, row - 1 + tall).map((one) => one.slice(column - 1, column - 1 + wide)),
      setValues(values) {
        values.forEach((one, i) => { rows[row - 1 + i] = one.map(plain); });
        return { setFontWeight() {} };
      }
    })
  };
}

// change: lets a test try other settings, like turning letters by email on
function makeWorld(change = (text) => text) {
  const world = { cache: {}, saved: { book: "book" }, mails: [], pages: {}, reads: 0, isMailBroken: false };
  const book = {
    getId: () => "book", getUrl: () => "https://sheet.example", getOwner: () => ({ getEmail: () => "owner@example.com" }),
    getSheetByName: (name) => world.pages[name] ?? null,
    insertSheet: (name) => (world.pages[name] = makePage())
  };
  const formats = { H: "12", "yyyy-MM-dd": "2026-12-28", "yyyy-MM-dd HH:mm": "2026-12-28 10:00", "MMMM d, yyyy": "December 28, 2026" };
  const google = {
    console: { error() {} },
    Utilities: { getUuid: () => require("crypto").randomUUID(), formatDate: (date, zone, format) => formats[format] },
    CacheService: { getScriptCache: () => ({
      get: (key) => world.cache[key] ?? null,
      put: (key, value) => { if (key.length > 250) throw new Error("The key is too long"); world.cache[key] = value; },
      removeAll: (keys) => keys.forEach((key) => delete world.cache[key])
    }) },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: (key) => { world.reads++; return world.saved[key] ?? null; },
      setProperty: (key, value) => { world.saved[key] = value; }
    }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    SpreadsheetApp: { openById: () => book, flush() {} },
    MailApp: { getRemainingDailyQuota: () => 100, sendEmail(mail) { if (world.isMailBroken) throw new Error("no mail"); world.mails.push(mail); } },
    ContentService: { MimeType: {}, createTextOutput: (text) => ({ setMimeType: () => ({ text }) }) }
  };
  vm.createContext(google);
  vm.runInContext(change(source), google);
  google.makePage(book, "Posts", google.POST_COLUMNS);
  google.makePage(book, "Letters", google.LETTER_COLUMNS);
  google.makePage(book, "Posts copy", google.POST_COLUMNS);
  world.google = google;
  world.send = (what) => JSON.parse(google.doPost({ postData: { contents: JSON.stringify(what) } }).text);
  world.list = () => JSON.parse(google.doGet({ parameter: { place: "yard" } }).text).posts;
  world.post = (text, who = 1, more = {}) => world.send({ action: "post", place: "yard", text, name: "Ana", plant: "kalamansi", visitor: visitor(who), ...more });
  world.report = (id, who) => world.send({ action: "report", id, visitor: visitor(who) });
  return world;
}
const visitor = (number) => String(number).padStart(12, "0").padEnd(32, "0");

// ---------- The tests ----------

let failed = 0;
function check(name, isGood) {
  if (!isGood) failed++;
  console.log(`${isGood ? "ok  " : "FAIL"}  ${name}`);
}

let world = makeWorld();
const once = "a".repeat(32);
const first = world.post("=1+1 and plant trees", 1, { once }), again = world.post("=1+1 and plant trees", 1, { once });
check("trying again saves a post only once", first.ok && again.post.id === first.post.id && world.pages.Posts.rows.length === 2);
check("a formula is saved as plain words", world.pages.Posts.rows[1][2] === "=1+1 and plant trees");
check("someone else cannot take a post back", !world.send({ action: "remove", id: first.post.id, visitor: visitor(2) }).ok && world.list().length === 1);
check("the list never shows the secret number", !JSON.stringify(world.list()).includes(visitor(1)));
world.report(first.post.id, 5); world.report(first.post.id, 5); world.report(first.post.id, 6);
check("two people cannot hide a post", world.list().length === 1 && !world.mails.length);
world.report(first.post.id, 7);
check("three people hide it, and the owner gets one email", world.list().length === 0 && world.mails.length === 1 && world.mails[0].to === "owner@example.com");
world.report(first.post.id, 8);
check("more reports send no more emails", world.mails.length === 1);
world.pages.Posts.rows[1][5] = "keep";
world.google.forgetLists();
world.report(first.post.id, 9);
check("a post marked keep stays", world.list().length === 1);
check("the writer can take it back", world.send({ action: "remove", id: first.post.id, visitor: visitor(1) }).ok && world.list().length === 0);

world = makeWorld();
world.isMailBroken = true;
const rude = world.post("something rude");
[5, 6, 7].forEach((who) => world.report(rude.post.id, who));
check("a post hides even if the email fails", world.list().length === 0);

world = makeWorld();
const letters = (number) => Array.from(String(number), (digit) => "abcdefghij"[digit]).join("");
let count = 0, last;
for (let i = 0; i < world.google.MOST_POSTS_HOUR + 5; i++) if ((last = world.post(`plan ${letters(i)}`, 100 + i)).ok) count++;
check(`${count} posts in an hour, then it says busy`, count === world.google.MOST_POSTS_HOUR && last.error === "busy");

world = makeWorld();
for (let i = 1; i <= 30; i++) world.send({ action: "visit", first: true, visitor: visitor(i) });
world.reads = 0;
for (let i = 0; i < 100; i++) last = world.send({ action: "visit", visitor: visitor(1) });
check("the counter is right, and does not use up Google's limit", last.all === 30 && last.now === 30 && world.reads === 0);

world = makeWorld();
const letter = { action: "letter", text: "Hello", to: "me", email: "a@example.com", day: "2027-12-31", visitor: visitor(1) };
check("letters by email are paused", world.google.LETTERS_BY_EMAIL || world.send(letter).error === "emailOff");
world.pages.Letters.rows.push(["2026-01-01", "2026-12-28", "a@example.com", "me", "Hi", "waiting", "0"], ["2026-01-01", "2027-12-28", "a@example.com", "me", "Later", "waiting", "0"]);
world.isMailBroken = true;
world.google.sendLetters();
check("a letter that failed waits for the next try", world.pages.Letters.rows[1][5] === "waiting" && world.pages.Letters.rows[1][6] === "1");
world.isMailBroken = false;
world.google.sendLetters();
world.google.sendLetters();
check("a waiting letter goes out once, on its day", world.mails.length === 1 && world.pages.Letters.rows.length === 2);

world = makeWorld((text) => text.replace("LETTERS_BY_EMAIL = false", "LETTERS_BY_EMAIL = true").replace("MOST_LETTERS_DAY = 80", "MOST_LETTERS_DAY = 999"));
for (let i = 0; i < 81; i++) last = world.send({ ...letter, email: `a${i}@example.com`, visitor: visitor(i) });
check("one day takes 80 letters at most", last.error === "dayFull");

// Words. Add any that the filter got wrong, then run this again.
const FINE = [
  "Finish Moby Dick", "Exercise more.Me time every Sunday", "Travel to Fukuoka", "Ipon 100,000 by December", "Save 50000 by 12-31-2027",
  "Drink water 8 am 12 nn 4 pm 8 pm", "Mahalin ang ina mo", "Patayin ang ilaw bago matulog", "Kill all my debts", "Huwag mamatay sa gutom",
  "Stop saying sorry", "Makapasa sa board exam!!!", "Maging mas mabait kay Mama", "Sleep before 12", "I 100% deserve rest", "Bawas kape, dagdag tulog",
  "Lose 5 kg", "Learn to cook adobo", "Visit Negros and Bohol", "Umuwi kay Lola every Sunday", "Read 12 books (1 a month)", "Pass Math 101 & 102"
];
const NOT_FINE = {
  badWords: ["Fvck my ex", "p.u.t.a", "t@ngin@", "tang ina mo", "put\u03B1ngina", "Kill all bakla", "mamatay ka na", "kill yourself", "FUUUCK"],
  noLinks: ["bit.ly/abc", "Go to Google.COM", "me@example.com", "www.win.ph", "casino.ph now"],
  noNumbers: ["Text me 0917 123 4567", "+63 917-123-4567"]
};
const wrong = [...FINE.filter((text) => world.google.problemWith(text)),
  ...Object.entries(NOT_FINE).flatMap(([problem, texts]) => texts.filter((text) => world.google.problemWith(text) !== problem))];
check(`the word filter${wrong.length ? `: wrong about ${JSON.stringify(wrong)}` : ""}`, !wrong.length);

console.log(failed ? `\n${failed} failed. Do not put this Code.gs online yet.` : "\nEverything works.");
process.exitCode = failed ? 1 : 0;
