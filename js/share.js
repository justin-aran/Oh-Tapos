// Sends and gets what everyone shares: posts, plants in the yard, and letters by email.
// The other half is google/Code.gs, which runs in the site owner's Google account.
// How to connect the two: read google/SETUP.md.

// Paste your Web app address between the quotes. It ends with /exec
const SHARE_ADDRESS = "https://script.google.com/macros/s/AKfycbxX0egnjH9qg-gvFkB686ishS54cuV2a2oCU_Mo6NruBeFu1BMMqi9RUenrkFsV0wqPPQ/exec";

// Letters by email are paused: letters wait in the writer's own browser instead.
// To bring them back, change this to true here, and LETTERS_BY_EMAIL in google/Code.gs too.
const EMAIL_LETTERS = false;

const Share = (() => {
  const address = SHARE_ADDRESS.trim();
  const isOn = () => address !== "";
  const canEmail = () => isOn() && EMAIL_LETTERS;

  const TEST_KEY = "oh-tapos-test-posts";  // posts made before Google is connected
  const lists = new Map();                 // place: { posts, count, time }
  const FRESH = 60000;                     // how long a list is used before asking again

  // A secret number for this browser, so only you can take back your own posts
  function visitor() {
    if (!data.me) {
      data.me = randomNumber();
      saveData();
    }
    return data.me;
  }

  // Throws an Error whose message is one of the "problem_..." names in words.js.
  async function ask(options, query = "") {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 25000);
    let reply;
    try {
      const answer = await fetch(address + query, { ...options, signal: stop.signal });
      reply = await answer.json();
    } catch (error) {
      throw new Error(navigator.onLine === false ? "offline" : "failed");
    } finally {
      clearTimeout(timer);
    }
    if (!reply?.ok) throw new Error(reply?.error || "failed");
    return reply;
  }

  // Sent as plain text, because Google does not answer the question browsers ask before sending JSON.
  const send = (action, more) => ask({
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action, visitor: visitor(), ...more })
  });

  const randomNumber = () => [...crypto.getRandomValues(new Uint8Array(16))].map((n) => n.toString(16).padStart(2, "0")).join("");

  // On slow internet, something can be saved even though no answer came back. Trying the
  // same words again uses the same number, so the script does not save them twice.
  let tried = null;  // { words, once }
  async function sendOnce(action, more) {
    const words = JSON.stringify([action, more]);
    if (tried?.words !== words) tried = { words, once: randomNumber() };
    const reply = await send(action, { ...more, once: tried.once });
    tried = null;
    return reply;
  }

  const isPost = (post) => post && typeof post.id === "string" && typeof post.text === "string" && post.text !== "";
  const tidy = (post) => ({
    id: post.id, text: post.text.slice(0, 400), name: String(post.name ?? "").slice(0, 40),
    plant: PLANTS.includes(post.plant) ? post.plant : PLANTS[0], day: Dates.isDay(post.day) ? post.day : Dates.today()
  });

  // ---------- Before Google is connected: only in this browser ----------
  function testPosts() {
    try {
      return JSON.parse(localStorage.getItem(TEST_KEY)) ?? {};
    } catch (error) {
      return {};
    }
  }
  function keepTestPosts(all) {
    try {
      localStorage.setItem(TEST_KEY, JSON.stringify(all));
    } catch (error) {
      throw new Error("failed");
    }
  }
  function testList(place) {
    const mine = testPosts()[place];
    const examples = EXAMPLES[place].map(([text, name, plant], i) => ({ id: `example-${place}-${i}`, text, name, plant, day: "2026-12-01", isExample: true }));
    return [...(Array.isArray(mine) ? mine.filter(isPost).map(tidy) : []), ...examples];
  }

  // ---------- For the rest of the site ----------

  // Gives { posts, count }, the newest first.
  async function list(place, isForced = false) {
    if (!isOn()) return { posts: testList(place), count: testList(place).length };
    const kept = lists.get(place);
    if (kept && !isForced && Date.now() - kept.time < FRESH) return kept;
    const reply = await ask({}, `${address.includes("?") ? "&" : "?"}place=${place}`);
    const posts = (Array.isArray(reply.posts) ? reply.posts : []).filter(isPost).map(tidy);
    const now = { posts, count: Number(reply.count) || posts.length, time: Date.now() };
    lists.set(place, now);
    findMine(posts);
    return now;
  }

  // Posts from before their words were kept here: keep them now, while they are still in the list.
  function findMine(posts) {
    const lost = posts.filter((post) => data.mine.includes(post.id) && !data.myPosts.some((mine) => mine.id === post.id));
    if (!lost.length) return;
    data.myPosts = [...data.myPosts, ...lost].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
    saveData();
  }

  // What was loaded before, if anything, so a page need not start empty
  const known = (place) => (isOn() ? lists.get(place) ?? null : { posts: testList(place), count: testList(place).length });

  async function post(place, { text, name, plant, trap }) {
    let made;
    if (isOn()) {
      const reply = await sendOnce("post", { place, text, name, plant, trap });
      if (!isPost(reply.post)) throw new Error("failed");
      made = tidy(reply.post);
      const kept = lists.get(place);
      if (kept) lists.set(place, { ...kept, posts: [made, ...kept.posts], count: kept.count + 1 });
    } else {
      made = tidy({ id: `test-${Date.now().toString(36)}`, text, name, plant, day: Dates.today() });
      const all = testPosts();
      keepTestPosts({ ...all, [place]: [made, ...(Array.isArray(all[place]) ? all[place] : [])] });
    }
    data.mine = [...data.mine, made.id];
    data.myPosts = [...data.myPosts, made];
    saveData();
    return made;
  }

  function forget(place, id) {
    const kept = lists.get(place);
    if (kept) lists.set(place, { ...kept, posts: kept.posts.filter((one) => one.id !== id), count: Math.max(0, kept.count - 1) });
  }

  async function remove(place, id) {
    if (isOn()) await send("remove", { id });
    else {
      const all = testPosts();
      keepTestPosts({ ...all, [place]: (all[place] ?? []).filter((one) => one.id !== id) });
    }
    forget(place, id);
    data.mine = data.mine.filter((one) => one !== id);
    data.myPosts = data.myPosts.filter((one) => one.id !== id);
    saveData();
  }

  // It disappears for you at once, and for everyone after a few reports.
  async function report(place, id) {
    if (isOn()) await send("report", { id });
    data.hidden = [...data.hidden, id];
    saveData();
  }

  // "I am here." Gives { now, all, again }. When testing it only reads the numbers.
  const visit = (isFirst, isTesting) => (isTesting
    ? ask({}, `${address.includes("?") ? "&" : "?"}visitors=1`)
    : send("visit", { first: isFirst }));

  const letter = (words) => sendOnce("letter", words);

  return { isOn, canEmail, list, known, post, remove, report, letter, visit };
})();
