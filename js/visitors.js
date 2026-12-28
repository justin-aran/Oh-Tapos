// How many people came, and how many are here right now.
// google/Code.gs does the counting. It keeps only numbers: no names, no places, no pages.

const Visitors = (() => {
  // Opening the site on your own computer is not a visit, so testing never adds to the number.
  const isTesting = /^(localhost|127\.|10\.|192\.168\.|\[|$)/.test(location.hostname);
  let timer = 0, asked = 0, wait = 60;

  function draw({ now, all }) {
    const number = (n) => Number(n).toLocaleString("en-US");
    document.querySelectorAll("[data-visitors]").forEach((box) => {
      box.hidden = false;
      box.replaceChildren(make("i"), make("b", "", t(now === 1 ? "hereNowOne" : "hereNow", { n: number(now) })),
        make("span", "", t(all === 1 ? "visitorsOne" : "visitorsAll", { n: number(all) })));
    });
  }

  // Says "still here" about once a minute, and only while the page is on the screen.
  async function ask() {
    clearTimeout(timer);
    if (document.hidden || !Share.isOn()) return;
    asked = Date.now();
    try {
      const reply = await Share.visit(!data.counted, isTesting);
      // A script from before the counter gives no numbers. Then nothing is shown.
      if (Number.isInteger(reply.now) && Number.isInteger(reply.all)) {
        draw(reply);
        if (!isTesting && !data.counted) {
          data.counted = true;
          saveData();
        }
      }
      wait = Math.min(600, Math.max(60, Number(reply.again) || 60));
    } catch (error) { /* no internet: the last numbers stay, and it asks again later */ }
    clearTimeout(timer);
    timer = setTimeout(ask, wait * 1000);
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && Date.now() - asked > wait * 1000) ask();
  });
  return { start: ask };
})();
