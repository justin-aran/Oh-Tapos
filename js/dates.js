// Everything about days. A day is saved as text, like "2027-01-15",
// in the visitor's own time zone.

const Dates = (() => {
  // For testing only: add ?today=2027-01-15 to the address to pretend it is
  // that day. This is ignored once the site is online.
  function pretendDay() {
    const isMyComputer = location.protocol === "file:" ||
      ["localhost", "127.0.0.1"].includes(location.hostname);
    const day = new URLSearchParams(location.search).get("today");
    return isMyComputer && isDay(day) ? day : null;
  }

  function toDay(date) {
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${date.getFullYear()}-${month}-${day}`;
  }

  // Noon, so that time zones and clock changes never shift the day.
  function toDate(day) {
    return new Date(`${day}T12:00:00`);
  }

  // True only for real days: "2027-02-31" is not one.
  function isDay(day) {
    return typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day) &&
      toDay(toDate(day)) === day;
  }

  function now() {
    const day = pretendDay();
    return day ? toDate(day) : new Date();
  }

  function today() {
    return toDay(now());
  }

  function daysBetween(from, to) {
    return Math.round((toDate(to) - toDate(from)) / (24 * 60 * 60 * 1000));
  }

  return { isDay, now, today, toDay, toDate, daysBetween };
})();
