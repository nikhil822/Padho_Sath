const BASE = import.meta.env.VITE_API_URL ?? "";
const WAKE_LIMIT_MS = 120_000;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// The free server sleeps, and takes about a minute to wake. Keep asking until it answers.
export async function waitForServer() {
  const deadline = Date.now() + WAKE_LIMIT_MS;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(70_000) });
      if (res.ok) return true;
    } catch {
      // Not awake yet, or no internet. Try again.
    }
    await wait(3000);
  }
  return false;
}

// Returns the word results, or throws an Error whose message is a code from the server.
export async function sendReading(sentenceId, audio) {
  const form = new FormData();
  form.append("sentenceId", sentenceId);
  form.append("audio", audio, "reading");

  let res;
  let body;
  try {
    res = await fetch(`${BASE}/api/read`, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(45_000),
    });
    body = await res.json();
  } catch {
    throw new Error("network");
  }
  if (!res.ok) throw new Error(body.error);
  return body;
}
