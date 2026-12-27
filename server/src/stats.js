// Run: npm run stats
import { connect } from "./db/connect.js";
import { retrySuccess } from "./lib/retrySuccess.js";

const { store, close } = connect(process.env.DATABASE_URL);
const { readings, retried, improved, rate } = retrySuccess(await store.listAttempts());
await close();

console.log(`Clear readings: ${readings}`);
console.log(
  rate === null
    ? "Retry success: no retried words yet"
    : `Retry success: ${improved} of ${retried} words (${Math.round(rate * 100)}%)`
);
