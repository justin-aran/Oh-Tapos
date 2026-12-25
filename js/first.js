// Dark mode from the first moment, so the page never flashes white.
// This runs before everything else.
try {
  if (JSON.parse(localStorage.getItem("tiny-year")).dark === true) document.documentElement.classList.add("dark");
} catch (error) { /* nothing saved yet */ }
