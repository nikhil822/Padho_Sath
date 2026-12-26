// Counts Sarvam calls per day (India time) so a busy day can't use up the credits.
// Kept in memory, so it resets when the server restarts.
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

export function createDailyLimit(max, getDay = today) {
  let day = getDay();
  let used = 0;
  // Returns true and counts one call, or false if today's limit is reached.
  return function takeCall() {
    if (getDay() !== day) {
      day = getDay();
      used = 0;
    }
    if (used >= max) return false;
    used += 1;
    return true;
  };
}
