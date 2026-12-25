// Runs last, once every part of the house is ready.

// Refreshing the page starts again outside the house, whatever page was open.
if (performance.getEntriesByType("navigation")[0]?.type === "reload") history.replaceState(null, "", "#welcome");

if (currentPlace().screen === "form") startForm();
showScene();
showLanguage();
petWags();
if (currentPlace().screen === "sala") faceThing();
