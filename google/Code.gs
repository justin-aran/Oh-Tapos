// The small helper behind "Oh, Tapos?". It runs in your own Google account.
// It keeps everyone's posts in your Google Sheet, and sends letters by Gmail.
// How to set it up: read SETUP.md, in the same folder as this file.

// ---------- You can change these ----------

var SITE_NAME = "Oh, Tapos?";
var TIME_ZONE = "Asia/Manila";
var SEND_FROM_HOUR = 7;      // letters leave after 7 in the morning
var REPORTS_TO_HIDE = 3;     // a post hides by itself after this many reports, and you get an email
var LETTERS_BY_EMAIL = false; // true lets people send letters by email. Change EMAIL_LETTERS in js/share.js too.

// Posts with these words are turned away. Write them in small letters.
var BAD_WORDS = [
  "puta", "putang", "putangina", "tangina", "tanginamo", "taena", "tngina", "kingina", "gago", "gagu", "ulol", "bobo",
  "tarantado", "kupal", "punyeta", "pakyu", "pakshet", "pokpok", "kantot", "hindot", "jakol", "burat", "tite", "pekpek", "bayag",
  "shit", "bullshit", "bitch", "bitches", "cunt", "dick", "pussy", "whore", "slut", "asshole", "bastard", "faggot", "fag",
  "retard", "retarded", "rape", "rapist", "porn", "kys", "fuk", "fuq", "fck", "tranny", "chink", "kike", "inamo", "putngina", "tngna"
];
// Any word that starts with one of these is turned away too.
var BAD_STARTS = ["fuck", "fvck", "phuck", "fcking", "potangina", "motherfuck", "nigger", "nigga", "putangina", "tangina"];
// Words that are only bad together, and names that only look bad
var BAD_PHRASES = ["kill yourself", "kill urself", "tang ina", "mamatay ka ", "mamatay kayo", "kill all gay", "kill all bakla", "kill all muslim", "kill all women", "kill all black"];
var FINE_PHRASES = ["moby dick"];

// Limits, so that nobody can fill your Sheet or use up your emails
var MOST_POSTS_HOUR = 500;
var MOST_POSTS_DAY = 3000;
var MOST_POSTS = 8000;         // altogether. After this, delete old ones to make room.
var MOST_LETTERS_DAY = 80;     // new letters in one day
var MOST_LETTERS_SAME = 80;    // letters that arrive on the same day, because Gmail sends about 100 a day
var MOST_LETTERS = 3000;       // letters waiting
var MOST_HIDDEN_DAY = 20;      // posts that reports can hide in one day. For more, you decide yourself.
var MOST_HERE = 1500;          // people counted as "here now"
var MOST_VISITORS_HOUR = 1000; // new visitors counted in one hour
// People who asked not to get letters, like "name@example.com". Write them in small letters.
var NO_LETTERS_TO = [];

// ---------- Please leave the rest as it is ----------

var PLACES = { yard: 140 };  // the longest post in each place
var PLANTS = ["sampaguita", "kalamansi", "gumamela"];
var MOST_SHOWN = 200;
var POST_COLUMNS = ["When", "Place", "Text", "Name", "Plant", "Hidden", "Reports", "Reported by", "Id", "Visitor"];
var LETTER_COLUMNS = ["Written", "Send on", "Email", "Dear", "Letter", "State", "Tries"];

// Run this once, by hand. It makes the three pages of the Sheet and the timers.
function setUp() {
  var book = SpreadsheetApp.getActiveSpreadsheet();
  PropertiesService.getScriptProperties().setProperty("book", book.getId());
  makePage(book, "Posts", POST_COLUMNS);
  makePage(book, "Letters", LETTER_COLUMNS);
  makePage(book, "Posts copy", POST_COLUMNS);
  ScriptApp.getProjectTriggers().forEach(function (timer) { ScriptApp.deleteTrigger(timer); });
  ScriptApp.newTrigger("sendLetters").timeBased().everyHours(1).create();
  ScriptApp.newTrigger("backUp").timeBased().everyWeeks(1).onWeekDay(ScriptApp.WeekDay.MONDAY).create();
  ScriptApp.newTrigger("forgetLists").forSpreadsheet(book).onChange().create();
  forgetLists();
}

function makePage(book, name, columns) {
  if (book.getSheetByName(name)) return;
  var page = book.insertSheet(name);
  page.getRange(1, 1, 1, columns.length).setValues([columns]).setFontWeight("bold");
  page.setFrozenRows(1);
}

function pageOf(name) {
  var id = PropertiesService.getScriptProperties().getProperty("book");
  return SpreadsheetApp.openById(id).getSheetByName(name);
}

// All rows of a page, without the titles
function rowsOf(page) {
  var last = page.getLastRow();
  return last < 2 ? [] : page.getRange(2, 1, last - 1, page.getLastColumn()).getValues();
}

// The apostrophe tells Sheets "this is only text", so nobody can post a formula.
function asText(value) { return "'" + value; }

function answer(what) {
  return ContentService.createTextOutput(JSON.stringify(what)).setMimeType(ContentService.MimeType.JSON);
}

function today() { return Utilities.formatDate(new Date(), TIME_ZONE, "yyyy-MM-dd"); }

// ---------- Reading posts ----------

// Counts how often something happens, and says when it is too often.
// "seconds" is how long it counts before starting again from zero.
function isTooMuch(what, seconds, most) {
  var cache = CacheService.getScriptCache();
  var key = what + "-" + seconds + "-" + Math.floor(Date.now() / 1000 / seconds);
  var count = Number(cache.get(key) || 0) + 1;
  cache.put(key, String(count), Math.min(21600, seconds));
  return count > most;
}

function doGet(request) {
  try {
    if (request && request.parameter && request.parameter.visitors) return answer(countVisitors());
    var place = request && request.parameter ? request.parameter.place : "";
    if (!Object.prototype.hasOwnProperty.call(PLACES, place)) return answer({ ok: true, posts: [], count: 0 });
    var cache = CacheService.getScriptCache();
    var kept = cache.get("list-" + place);
    if (kept) return ContentService.createTextOutput(kept).setMimeType(ContentService.MimeType.JSON);

    var mine = rowsOf(pageOf("Posts")).filter(function (row) {
      return row[1] === place && row[2] !== "" && row[8] !== "" && String(row[5]).toLowerCase() !== "yes";
    });
    var posts = mine.slice(-MOST_SHOWN).reverse().map(function (row) {
      return { id: String(row[8]), day: String(row[0]).slice(0, 10), text: String(row[2]), name: String(row[3]), plant: String(row[4]) };
    });
    var text = JSON.stringify({ ok: true, posts: posts, count: mine.length });
    try { cache.put("list-" + place, text, 600); } catch (error) { /* too long to keep, so it is read again next time */ }
    return ContentService.createTextOutput(text).setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    console.error(error);
    return answer({ ok: false, error: "failed" });
  }
}

function forgetLists() {
  CacheService.getScriptCache().removeAll(Object.keys(PLACES).map(function (place) { return "list-" + place; }));
}

// ---------- Everything people send ----------

function doPost(request) {
  var lock = LockService.getScriptLock();
  try {
    var body = request.postData.contents;
    if (body.length > 30000) return answer({ ok: false, error: "tooLong" });
    var sent = JSON.parse(body);
    if (sent.trap) return answer({ ok: true });  // only robots fill this in
    if (!/^[a-f0-9]{32}$/.test(sent.visitor)) return answer({ ok: false, error: "failed" });
    if (!lock.tryLock(sent.action === "visit" ? 3000 : 10000)) return answer({ ok: false, error: "busy" });
    var actions = { post: addPost, remove: removePost, report: reportPost, letter: addLetter, visit: addVisit };
    if (!Object.prototype.hasOwnProperty.call(actions, sent.action)) return answer({ ok: false, error: "failed" });
    // Someone who tries again, because the first answer never came, gets that first answer now.
    var cache = CacheService.getScriptCache();
    var once = /^[a-f0-9]{32}$/.test(sent.once) ? "once-" + sent.visitor + sent.once : "";
    var before = once && cache.get(once);
    if (before) return answer(JSON.parse(before));
    var reply = actions[sent.action](sent);
    if (once && reply.ok) cache.put(once, JSON.stringify(reply), 21600);
    return answer(reply);
  } catch (error) {
    console.error(error);
    return answer({ ok: false, error: "failed" });
  } finally {
    lock.releaseLock();
  }
}

function clean(value) {
  return String(value === undefined || value === null ? "" : value)
    .replace(/[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, " ").replace(/([\u0300-\u036f])[\u0300-\u036f]+/g, "$1")  // letters with a tower of marks on them
    .replace(/\s+/g, " ").trim();
}

// Returns what is wrong with some words, or null if they are fine.
function problemWith(text) {
  // Greek and Russian letters that look like ours
  text = text.replace(/[\u03B1\u0430\u0435\u03BF\u043E\u0440\u0441\u0443\u0445\u0456\u03B9\u03C5]/g, function (letter) {
    return "aaeoopcyxiiu"["\u03B1\u0430\u0435\u03BF\u043E\u0440\u0441\u0443\u0445\u0456\u03B9\u03C5".indexOf(letter)];
  });
  if (/https?:|www\.|\S@\S+\.\S|[a-z0-9-]\.(com|net|org)\b/i.test(text)) return "noLinks";
  // Small letters only: "Exercise more.Me time" is a missing space, not a link.
  if (/[a-zA-Z0-9-]\.(ph|io|co|ly|gg|me|xyz|info|shop|site|online|app|link)\b/.test(text)) return "noLinks";
  if (/(?:\d[\s().-]*){9,}/.test(text)) return "noNumbers";
  var swaps = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s", "!": "i" };
  var plain = text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[013457@$!](?=[a-z])|(?<=[a-z])[013457@$]/g, function (sign) { return swaps[sign]; });
  plain = plain.replace(/\b(?:[a-z][\s.*_-]+){2,}[a-z]\b/g, function (spaced) { return spaced.replace(/[^a-z]/g, ""); });
  FINE_PHRASES.forEach(function (fine) { plain = plain.split(fine).join(" "); });
  var line = " " + plain.replace(/[^a-z]+/g, " ") + " ";
  if (BAD_PHRASES.some(function (bad) { return line.indexOf(" " + bad) >= 0; })) return "badWords";
  var words = plain.split(/[^a-z]+/);
  var isBad = words.some(function (word) {
    return [word, word.replace(/(.)\1{2,}/g, "$1"), word.replace(/(.)\1{2,}/g, "$1$1")].some(function (one) {
      return BAD_WORDS.indexOf(one) >= 0 || BAD_STARTS.some(function (start) { return one.indexOf(start) === 0; });
    });
  });
  return isBad ? "badWords" : null;
}

// Slows down anyone who sends too much at once.
function isTooFast(visitor) {
  var cache = CacheService.getScriptCache();
  if (cache.get("wait-" + visitor)) return true;
  cache.put("wait-" + visitor, "1", 15);
  return false;
}

function addPost(sent) {
  if (!Object.prototype.hasOwnProperty.call(PLACES, sent.place)) return { ok: false, error: "failed" };
  var text = clean(sent.text), name = clean(sent.name);
  if (!text) return { ok: false, error: "empty" };
  if (text.length > PLACES[sent.place] || name.length > 30) return { ok: false, error: "tooLong" };
  var problem = problemWith(text) || problemWith(name);
  if (problem) return { ok: false, error: problem };
  var plant = sent.place !== "yard" ? "" : PLANTS.indexOf(sent.plant) >= 0 ? sent.plant : PLANTS[0];

  var page = pageOf("Posts");
  var rows = rowsOf(page);
  if (rows.length >= MOST_POSTS) return { ok: false, error: "busy" };
  if (rows.filter(function (row) { return String(row[0]).slice(0, 10) === today(); }).length >= MOST_POSTS_DAY) return { ok: false, error: "busy" };
  var isSame = rows.slice(-40).some(function (row) { return row[1] === sent.place && String(row[2]).toLowerCase() === text.toLowerCase(); });
  if (isSame) return { ok: false, error: "same" };
  if (isTooFast(sent.visitor)) return { ok: false, error: "tooFast" };
  if (isTooMuch("post", 3600, MOST_POSTS_HOUR)) return { ok: false, error: "busy" };

  var id = Utilities.getUuid();
  var when = Utilities.formatDate(new Date(), TIME_ZONE, "yyyy-MM-dd HH:mm");
  page.appendRow([when, sent.place, text, name, plant, "", "0", "", id, sent.visitor].map(asText));
  forgetLists();
  return { ok: true, post: { id: id, day: when.slice(0, 10), text: text, name: name, plant: plant } };
}

// The number of the row with this post, or 0
function findPost(page, id) {
  var rows = rowsOf(page);
  for (var i = 0; i < rows.length; i++) if (String(rows[i][8]) === id) return i + 2;
  return 0;
}

// Only the person who posted it can take it back.
function removePost(sent) {
  if (isTooMuch("remove", 3600, 120)) return { ok: false, error: "busy" };
  var page = pageOf("Posts");
  var row = findPost(page, String(sent.id));
  if (row && String(page.getRange(row, 10).getValue()) !== sent.visitor) return { ok: false, error: "failed" };
  if (row) page.deleteRow(row);
  forgetLists();
  return { ok: true };
}

function reportPost(sent) {
  if (isTooMuch("report", 3600, 120)) return { ok: false, error: "busy" };
  var page = pageOf("Posts");
  var row = findPost(page, String(sent.id));
  if (!row) return { ok: true };
  var who = String(page.getRange(row, 8).getValue()).split(" ").filter(Boolean);
  if (who.indexOf(sent.visitor) >= 0) return { ok: true };
  who.push(sent.visitor);
  page.getRange(row, 7).setValue(asText(who.length));
  page.getRange(row, 8).setValue(asText(who.join(" ")));
  // If you type "keep" under Hidden, reports never hide that post.
  var hidden = String(page.getRange(row, 6).getValue()).toLowerCase();
  if (who.length < REPORTS_TO_HIDE || hidden === "keep" || hidden === "yes") return { ok: true };
  var isHidden = !hidTooMany();
  if (isHidden) {
    page.getRange(row, 6).setValue(asText("yes"));
    forgetLists();
  }
  if (isHidden || who.length === REPORTS_TO_HIDE) tellOwner(row, String(page.getRange(row, 3).getValue()), isHidden);
  return { ok: true };
}

// Emails you, the owner of the Sheet, about a reported post. At most 5 emails in 6 hours.
function tellOwner(row, text, isHidden) {
  if (isTooMuch("tell", 21600, 5)) return;
  try {
    var book = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty("book"));
    MailApp.sendEmail({
      to: book.getOwner().getEmail(),
      name: SITE_NAME,
      subject: SITE_NAME + ": a post was reported",
      body: ["People reported this post:", text,
        isHidden ? "It is hidden now. To show it again, type keep under Hidden." : "It still shows, because many posts were hidden today. To hide it, type yes under Hidden.",
        "It is in row " + row + " of the page Posts: " + book.getUrl()].join("\n\n")
    });
  } catch (error) {
    console.error(error);  // the post is hidden even when the email fails
  }
}

// One person can pretend to be several. So reports can only hide a few posts
// a day, and the rest wait for you: sort the page by "Reports" to find them.
function hidTooMany() {
  var store = PropertiesService.getScriptProperties();
  var kept = String(store.getProperty("hidden") || "").split(" ");
  var count = kept[0] === today() ? Number(kept[1]) : 0;
  if (count >= MOST_HIDDEN_DAY) return true;
  store.setProperty("hidden", today() + " " + (count + 1));
  return false;
}

// Runs every week. If the posts are ever lost or spoiled, the page "Posts copy" still has them.
function backUp() {
  var rows = rowsOf(pageOf("Posts"));
  var copy = pageOf("Posts copy");
  if (!copy) return;
  // When half of the posts are suddenly gone, something is wrong: keep the old copy.
  if (rows.length < rowsOf(copy).length / 2) return;
  copy.clearContents();
  copy.getRange(1, 1, 1, POST_COLUMNS.length).setValues([POST_COLUMNS]);
  if (rows.length) copy.getRange(2, 1, rows.length, POST_COLUMNS.length).setValues(rows.map(function (row) { return row.map(asText); }));
}

// ---------- Visitors ----------

// Who is here now is kept for a few minutes only, and never written in the Sheet:
// { the first part of a random number: when it stops counting, in seconds }
function whoIsHere() {
  var now = Math.floor(Date.now() / 1000), here = {};
  try { here = JSON.parse(CacheService.getScriptCache().get("here") || "{}"); } catch (error) { /* start again */ }
  Object.keys(here).forEach(function (who) { if (here[who] < now) delete here[who]; });
  return here;
}

function countVisitors(here) {
  // Google lets a script read its saved numbers only so many times a day, so this one is kept nearby.
  var cache = CacheService.getScriptCache(), all = Number(cache.get("visitors") || 0);
  if (!all) {
    all = Number(PropertiesService.getScriptProperties().getProperty("visitors") || 0);
    cache.put("visitors", String(all), 21600);
  }
  return { ok: true, now: Object.keys(here || whoIsHere()).length, all: all };
}

function addVisit(sent) {
  var cache = CacheService.getScriptCache();
  var who = sent.visitor.slice(0, 12), here = whoIsHere(), count = Object.keys(here).length;
  // With many people, each one is asked less often, so posting stays quick.
  var again = count > 150 ? 300 : count > 50 ? 180 : count > 20 ? 120 : 60;
  if (here[who] || count < MOST_HERE) here[who] = Math.floor(Date.now() / 1000) + Math.round(again * 1.6);
  cache.put("here", JSON.stringify(here), 900);
  if (sent.first === true && !cache.get("came-" + who)) {
    if (!isTooMuch("visitor", 3600, MOST_VISITORS_HOUR)) addVisitor();
    cache.put("came-" + who, "1", 21600);
  }
  var reply = countVisitors(here);
  reply.again = again;
  return reply;
}

// One more person. The page "Visitors" of the Sheet shows how many came each day.
function addVisitor() {
  var store = PropertiesService.getScriptProperties();
  var all = String(Number(store.getProperty("visitors") || 0) + 1);
  store.setProperty("visitors", all);
  CacheService.getScriptCache().put("visitors", all, 21600);
  var page = pageOf("Visitors");
  if (!page) {
    makePage(SpreadsheetApp.openById(store.getProperty("book")), "Visitors", ["Day", "New visitors"]);
    page = pageOf("Visitors");
  }
  var last = page.getLastRow();
  if (last > 1 && String(page.getRange(last, 1).getValue()) === today()) {
    page.getRange(last, 2).setValue(Number(page.getRange(last, 2).getValue()) + 1);
  } else {
    page.appendRow([asText(today()), 1]);
  }
}

// ---------- Letters ----------

function addLetter(sent) {
  if (!LETTERS_BY_EMAIL) return { ok: false, error: "emailOff" };
  var email = String(sent.email || "").trim().toLowerCase();
  var dear = clean(sent.to);
  var text = String(sent.text || "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, " ").trim();
  var day = String(sent.day || "");
  if (!text) return { ok: false, error: "empty" };
  if (text.length > 5000 || dear.length > 60) return { ok: false, error: "tooLong" };
  if (email.length > 200 || !/^[a-z0-9._%+'-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(email)) return { ok: false, error: "badEmail" };
  var latest = String(Number(today().slice(0, 4)) + 5) + today().slice(4);
  if (!/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(day) || day <= today() || day > latest) return { ok: false, error: "badDay" };
  // Without links, nobody can use the letters to send advertisements.
  if (problemWith(text) === "noLinks" || problemWith(dear) === "noLinks") return { ok: false, error: "noLinks" };

  var page = pageOf("Letters");
  var rows = rowsOf(page);
  var same = rows.filter(function (row) { return String(row[2]) === email; }).length;
  if (NO_LETTERS_TO.indexOf(email) >= 0) return { ok: false, error: "badEmail" };
  if (rows.length >= MOST_LETTERS) return { ok: false, error: "busy" };
  if (same >= 5) return { ok: false, error: "tooManyLetters" };
  if (rows.filter(function (row) { return String(row[0]) === today(); }).length >= MOST_LETTERS_DAY) return { ok: false, error: "busy" };
  if (rows.filter(function (row) { return String(row[1]) === day; }).length >= MOST_LETTERS_SAME) return { ok: false, error: "dayFull" };
  if (isTooFast(sent.visitor)) return { ok: false, error: "tooFast" };
  page.appendRow([today(), day, email, dear, text, "waiting", "0"].map(asText));
  return { ok: true };
}

// Runs every hour. Each letter is erased from the Sheet once it is sent.
function sendLetters() {
  if (Number(Utilities.formatDate(new Date(), TIME_ZONE, "H")) < SEND_FROM_HOUR) return;
  var page = pageOf("Letters");
  var rows = rowsOf(page);
  var left = MailApp.getRemainingDailyQuota();
  // The letters that waited longest go first. The others go the next day.
  var due = rows.map(function (row, i) { return { row: i + 2, data: row }; })
    .filter(function (one) { return String(one.data[5]) === "waiting" && String(one.data[1]) <= today(); })
    .sort(function (a, b) { return String(a.data[1]) < String(b.data[1]) ? -1 : 1; })
    .slice(0, Math.max(0, left));
  // From the bottom up, so erasing a row does not move the ones still to do.
  due.sort(function (a, b) { return b.row - a.row; }).forEach(function (one) {
    // Marked first. If Google stops in the middle, the letter is not sent a second time.
    page.getRange(one.row, 6).setValue(asText("sending"));
    SpreadsheetApp.flush();
    try {
      sendOne(one.data);
    } catch (error) {
      console.error(error);
      var tries = Number(one.data[6]) + 1;
      page.getRange(one.row, 7).setValue(asText(tries));
      page.getRange(one.row, 6).setValue(asText(tries >= 5 ? "could not send" : "waiting"));
      return;
    }
    page.deleteRow(one.row);
  });
}

function sendOne(row) {
  var written = Utilities.formatDate(new Date(String(row[0]) + "T12:00:00+08:00"), TIME_ZONE, "MMMM d, yyyy");
  var hello = "Dear " + (String(row[3]) || "you") + ",";
  var about = "Written on " + written + " and kept until today.";
  var note = "Someone wrote this letter on \u201C" + SITE_NAME + "\u201D and asked us to send it to this address. If it is not for you, you can ignore it.";
  var safe = function (text) { return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
  MailApp.sendEmail({
    to: String(row[2]),
    name: SITE_NAME,
    subject: "A letter for you, written on " + written,
    body: [hello, String(row[4]), "---", about, note].join("\n\n"),
    htmlBody: '<div style="max-width:560px;margin:0 auto;padding:28px;background:#FFF8E8;border:3px solid #5A3222;border-radius:14px;color:#4F2B1B;font:17px/1.6 sans-serif">' +
      '<p style="margin:0 0 16px;font-size:20px;font-weight:bold">' + safe(hello) + "</p>" +
      '<p style="margin:0 0 24px;white-space:pre-wrap">' + safe(String(row[4])).replace(/\n/g, "<br>") + "</p>" +
      '<p style="margin:0 0 8px;font-size:14px">' + safe(about) + "</p>" +
      '<p style="margin:0;font-size:13px;color:#7A5A48">' + safe(note) + "</p></div>"
  });
}
