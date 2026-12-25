// Inventions: what comes out when a mix is not one of the special recipes.
//
// Every thing in the game has word parts in assets/data/parts.json:
//   first  goes in front      "Stuck"
//   last   the main word      "Tita"
//   does   starts the joke    "Asks when you are getting married"
//   how    ends the joke      "while stuck on EDSA"
//
// An invention is made of two or three of those. Its id is their ids in order,
// like "traffic~tita". The last one is the main thing. The same mix always
// gives the same invention, for everyone, so nothing here is random.
const Inventions = (() => {
  const MOST = 3;  // more words than this would not fit on the card
  let parts = new Map(), ranks = [];

  function setParts(list) {
    parts = new Map(list.map((part) => [part.id, part]));
    ranks = list.filter((part) => !part.last).map((part) => part.id);  // Double, Mega, ...
  }

  const partsOf = (id) => id.split("~");
  const isRank = (id) => ranks.includes(id);
  const isInvention = (id) => {
    const list = partsOf(id);
    return list.length > 1 && list.length <= MOST && list.every((part) => parts.has(part)) && !isRank(list.at(-1));
  };

  // Turns words into a number that looks random but is always the same.
  function numberFrom(words) {
    let number = 2166136261;
    for (const letter of words) number = Math.imul(number ^ letter.charCodeAt(0), 16777619);
    number = Math.imul(number ^ (number >>> 15), 2246822507);
    number = Math.imul(number ^ (number >>> 13), 3266489909);
    return (number ^ (number >>> 16)) >>> 0;
  }

  // Every way to put some of these in a row
  function rows(list, size) {
    if (!size) return [[]];
    return list.flatMap((part) => rows(list.filter((other) => other !== part), size - 1).map((row) => [part, ...row]));
  }

  // Double, then Mega, and so on. After the biggest one, it starts again.
  function bigger(id, steps = 1) {
    const list = partsOf(id);
    const now = Math.max(-1, ...list.map((part) => ranks.indexOf(part)));
    return [ranks[(now + steps) % ranks.length], ...list.filter((part) => !isRank(part)).slice(1 - MOST)].join("~");
  }

  // The id of what comes out. It is never one of the two things that went in.
  function mix(a, b) {
    if (a === b) return bigger(a);
    const [one, two] = [a, b].sort();
    const inOne = partsOf(one), inTwo = partsOf(two);
    const all = [...new Set([...inOne, ...inTwo])].sort();
    const choices = rows(all, Math.min(MOST, all.length)).filter((row) =>
      !isRank(row.at(-1)) && row.some((part) => inOne.includes(part)) && row.some((part) => inTwo.includes(part)))
      .map((row) => row.join("~")).filter((id) => id !== a && id !== b);
    if (choices.length) return choices[numberFrom(`${one}+${two}`) % choices.length];
    return [1, 2, 3].map((steps) => bigger(one, steps)).find((id) => id !== a && id !== b);
  }

  function rarityOf(id) {
    const number = numberFrom(id) % 100;
    return number < 2 ? "legendary" : number < 14 ? "chaotic" : number < 42 ? "rare" : "common";
  }

  // The name, the joke and the rest of an invention
  function describe(id) {
    const list = partsOf(id).map((part) => parts.get(part));
    const main = list.pop();
    return {
      id,
      isInvention: true,
      name: [...list.map((part) => part.first), main.last].join(" "),
      line: `${main.does}, ${list.map((part) => part.how).join(", ")}.`,
      rarity: rarityOf(id)
    };
  }

  // Which pictures to stack, from back to front, on a square of 48 dots.
  // Each picture is 32 dots. A rank has no picture, so the main thing shows twice.
  function pictures(id) {
    const list = partsOf(id);
    if (list.length === 1) return [{ id, x: 8, y: 8 }];
    const main = list.at(-1);
    const places = list.length === 2 ? [[0, 0], [16, 16]] : [[0, 0], [16, 0], [8, 16]];
    return list.map((part, i) => ({ id: isRank(part) ? main : part, x: places[i][0], y: places[i][1] }));
  }

  return { setParts, partsOf, isInvention, isRank, mix, describe, pictures, nameOf: (id) => parts.get(id)?.first };
})();
