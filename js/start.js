// Runs last, once every part of the house is ready.
if (currentPlace().screen === "form") startForm();
showScene();
showLanguage();
petWags();
if (currentPlace().screen === "sala") faceThing();
