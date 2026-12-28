// Runs last, once every part of the house is ready.

// Refreshing the page starts again outside the house, whatever page was open.
if (performance.getEntriesByType("navigation")[0]?.type === "reload") history.replaceState(null, "", "#welcome");

showScene();
showWords();
petWags();
Music.refresh();
Visitors.start();

// The wooden buttons are first needed in the yard. Loaded now, they are there at once.
addEventListener("load", () => ["button", "button-down"].forEach((name) => { new Image().src = `assets/${name}.svg`; }));
