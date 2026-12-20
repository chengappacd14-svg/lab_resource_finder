// Dates are stored as UTC midnight of a YYYY-MM-DD day.
const DAY = 86400000;

function parseDay(str) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(str || ''))) return null;
  const d = new Date(str);
  return isNaN(d) ? null : d;
}

function todayUTC() {
  // Uses the server's local calendar day, then pins it to UTC midnight
  return new Date(new Date().toLocaleDateString('en-CA'));
}

module.exports = { DAY, parseDay, todayUTC };
