// The letter: sent by email on the day you pick, or kept in this browser.

const LETTER_OPENS = "2027-12-31";      // the day the form starts with
const OLD_LETTER_OPENS = "2027-12-01";  // for letters sealed before people could pick a day

let sentLetter = null;       // { day, email }, right after a letter was sent
let isWritingMore = false;   // writing another one, while a sealed letter waits here

// The first day a letter kept here can be opened
const letterOpens = () => data.letter?.opensOn ?? OLD_LETTER_OPENS;
const canOpenLetter = () => Boolean(data.letter) && Dates.today() >= letterOpens();

function inYears(years) {
  const date = Dates.now();
  date.setFullYear(date.getFullYear() + years);
  return Dates.toDay(date);
}
const inOneYear = () => inYears(1);
const firstDay = () => (Dates.today() < LETTER_OPENS ? LETTER_OPENS : inOneYear());

// By email if the site is connected to Google. Only one letter can wait in the browser.
function letterWay() {
  if (!Share.canEmail()) return "here";
  if (data.letter) return "email";
  return find("letter-write").elements.way.value;
}

function drawLetter() {
  const { letter, draft } = data;
  const isOpened = Boolean(letter?.openedAt) && canOpenLetter();
  const part = sentLetter ? "sent" : !letter || isWritingMore ? "write" : isOpened ? "opened" : "sealed";
  ["write", "sent", "sealed", "opened"].forEach((name) => { find(`letter-${name}`).hidden = name !== part; });
  find("letter-delete").hidden = !["sealed", "opened"].includes(part);
  find("letter-more").hidden = !(["sealed", "opened"].includes(part) && Share.canEmail());

  // Never put a sealed letter's words on the page before it is opened.
  find("letter-words").textContent = part === "opened" ? letter.text : "";

  if (part === "write") {
    const fill = (id, value) => { if (document.activeElement !== find(id) && find(id).value !== value) find(id).value = value; };
    fill("letter-text", draft?.text ?? "");
    fill("letter-to", draft?.to ?? "");
    fill("letter-day", draft?.day || firstDay());
    fill("letter-email", draft?.email ?? "");
    find("letter-day").min = Dates.today();
    find("letter-day").max = inYears(5);
    drawWay();
  } else if (part === "sent") {
    find("letter-sent-text").textContent = t("letterSentText", { email: sentLetter.email, date: showDate(Dates.toDate(sentLetter.day)) });
  } else if (part === "opened") {
    find("letter-sealed-on").textContent = t("sealedOn", { date: showDate(letter.sealedAt) });
    find("letter-dear").textContent = t("dear", { name: letter.to || t("futureSelf") });
  } else {
    const days = Dates.daysBetween(Dates.today(), letterOpens());
    find("letter-status").textContent = t(canOpenLetter() ? "letterReady" : "letterSealed");
    find("letter-date").textContent = canOpenLetter() ? "" : t("letterOpensFor", { date: showDate(Dates.toDate(letterOpens())), name: letter.to || t("futureSelf") });
    find("letter-days").textContent = days === 1 ? t("oneDayLeft") : t("manyDaysLeft", { n: days });
    find("letter-days").hidden = canOpenLetter();
    find("letter-open").hidden = !canOpenLetter();
    find("letter-backup").hidden = canOpenLetter();
  }
}

function drawWay() {
  const way = letterWay();
  const { elements } = find("letter-write");
  elements.way.value = way;
  find("way-email").disabled = !Share.canEmail();
  find("way-here").disabled = Boolean(data.letter);
  find("letter-ways").hidden = !Share.canEmail();
  find("email-part").hidden = way !== "email";
  find("letter-note").textContent = t(way === "email" ? "letterNoteEmail" : "letterNoteHere");
  find("letter-seal").textContent = t(way === "email" ? "letterSend" : "sealButton");
}
["way-email", "way-here"].forEach((id) => find(id).addEventListener("change", drawWay));

// Saves what you type, so nothing is lost if the page closes. It is erased once the letter is sent.
function saveDraft() {
  const text = find("letter-text").value;
  const day = find("letter-day").value;
  data.draft = text ? { text, to: find("letter-to").value.trim(), day: Dates.isDay(day) ? day : "", email: find("letter-email").value.trim() } : null;
  saveData();
}
["letter-text", "letter-to", "letter-day", "letter-email"].forEach((field) => find(field).addEventListener("input", () => {
  saveDraft();
  if (find(`${field}-error`)) showError(field, false);
  find("letter-problem").textContent = "";
}));

// Buttons that fill in the day
function pickDay(day) {
  find("letter-day").value = day;
  showError("letter-day", false);
  saveDraft();
}
find("day-eve").addEventListener("click", () => pickDay(LETTER_OPENS));
find("day-year").addEventListener("click", () => pickDay(inOneYear()));

find("letter-write").addEventListener("submit", (event) => {
  event.preventDefault();
  const way = letterWay();
  const text = find("letter-text").value.trim();
  const to = find("letter-to").value.trim();
  const day = find("letter-day").value;
  const email = find("letter-email").value.trim();
  const wrong = [
    ["letter-text", !text],
    ["letter-email", way === "email" && !/^[^\s@,;]+@[^\s@,;]+\.[a-z]{2,}$/i.test(email)],
    ["letter-day", !Dates.isDay(day) || day <= Dates.today()]
  ];
  wrong.forEach(([field, isWrong]) => showError(field, isWrong));
  const first = wrong.find(([, isWrong]) => isWrong);
  if (first) {
    find(first[0]).focus();
    return;
  }
  const date = showDate(Dates.toDate(day));
  if (way === "email") {
    askFirst({ title: t("sendTitle"), text: t("sendWarning", { date, email }), no: t("notYet"), yes: t("sendIt"), yesIsMain: true },
      () => sendLetter({ text, to, day, email }));
    return;
  }
  askFirst({ title: t("sealTitle"), text: t("sealWarning", { date }), no: t("notYet"), yes: t("sealIt"), yesIsMain: true }, () => {
    data.letter = { text, to, opensOn: day, sealedAt: Dates.now().toISOString(), openedAt: null };
    data.draft = null;
    isWritingMore = false;
    const isSaved = saveData();
    changeLetter(isSaved ? t("justSealed") : null);
    if (isSaved) offerCopy();
  });
});

// Safari erases what a site saved when nobody opens the site for a week.
// So right after sealing, people can put the letter in a file.
const saveCopy = () => find("backup-save").click();
const offerCopy = () => askFirst({ title: t("copyTitle"), text: t("copyText"), no: t("notNow"), yes: t("backupSave"), yesIsMain: true }, saveCopy);
find("letter-backup").addEventListener("click", saveCopy);

async function sendLetter(words) {
  const button = find("letter-seal");
  button.disabled = true;
  button.textContent = t("sending");
  find("letter-problem").textContent = "";
  try {
    await Share.letter({ ...words, trap: find("letter-trap").value });
    data.draft = null;  // nothing of the letter stays in this browser
    saveData();
    sentLetter = { day: words.day, email: words.email };
    isWritingMore = false;
    if (currentPlace().screen === "letter") changeLetter(t("letterSentShort"));
    else showMessage(t("letterSentShort"));
  } catch (error) {
    find("letter-problem").textContent = problemText(error);
  }
  button.disabled = false;
  if (!sentLetter) button.textContent = t("letterSend");
}

find("letter-again").addEventListener("click", () => {
  sentLetter = null;
  isWritingMore = true;
  changeLetter(null);
});
find("letter-more").addEventListener("click", () => {
  isWritingMore = true;
  changeLetter(null);
});

find("letter-open").addEventListener("click", () => {
  if (!canOpenLetter()) return;
  data.letter.openedAt = Dates.now().toISOString();
  saveData();
  showScreen();
  window.scrollTo(0, 0);
  find("letter-words").focus({ preventScroll: true });
});

find("letter-delete").addEventListener("click", () => {
  askFirst({ title: t("deleteLetterTitle"), text: t("deleteLetterWarning"), no: t("keep"), yes: t("delete") }, () => {
    data.letter = null;
    changeLetter(saveData() ? t("letterDeleted") : null);
  });
});

// Shows the letter screen again after it changed.
function changeLetter(message) {
  showScreen();
  window.scrollTo(0, 0);
  currentHeading().focus({ preventScroll: true });
  if (message) showMessage(message);
}

// The next visit starts with the letter that waits, or an empty page.
window.addEventListener("hashchange", () => {
  if (currentPlace().screen === "letter") return;
  sentLetter = null;
  isWritingMore = false;
}, { capture: true });

Object.assign(drawScreen, { letter: drawLetter });
