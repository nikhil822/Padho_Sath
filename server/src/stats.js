// Run: npm run stats
import { connect } from "./db/connect.js";
import { retrySuccess } from "./lib/retrySuccess.js";

const { store, close } = connect(process.env.DATABASE_URL);
const attempts = await store.listAttempts();
const { readings, retried, improved, rate } = retrySuccess(attempts);
const coached = attempts.filter((a) => a.coached);
const played = coached.filter((a) => a.played);
await close();

console.log(`Clear readings: ${readings}`);
console.log(
  rate === null
    ? "Retry success: no retried words yet"
    : `Retry success: ${improved} of ${retried} words (${Math.round(rate * 100)}%)`
);
console.log(
  coached.length
    ? `Parent message played: ${played.length} of ${coached.length} (${Math.round((played.length / coached.length) * 100)}%)`
    : "Parent message played: no messages yet"
);
