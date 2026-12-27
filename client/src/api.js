const BASE = import.meta.env.VITE_API_URL ?? "";
const FAMILY_KEY = "padhosath-family";
const WAKE_LIMIT_MS = 120_000;
const PHOTO_LIMIT_MS = 120_000;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// A random ID instead of a login. Anyone who has it can see this family's pages.
function familyId() {
  let id = localStorage.getItem(FAMILY_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(FAMILY_KEY, id);
  }
  return id;
}

// Returns the reply, or throws an Error whose message is a code from the server.
async function request(path, { json, form, timeout = 30_000 } = {}) {
  let res;
  let body;
  try {
    res = await fetch(`${BASE}/api${path}`, {
      method: json || form ? "POST" : "GET",
      headers: { "x-family-id": familyId(), ...(json && { "content-type": "application/json" }) },
      body: json ? JSON.stringify(json) : form,
      signal: AbortSignal.timeout(timeout),
    });
    body = await res.json();
  } catch {
    throw new Error("network");
  }
  if (!res.ok) throw new Error(body.error);
  return body;
}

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

export const addChild = (name, parentLang) =>
  request("/children", { json: { name, parentLang, consent: true } });

export const listPages = (childId) => request(`/pages?childId=${childId}`);
export const getReport = (pageId) => request(`/pages/${pageId}/report`, { timeout: 45_000 });
export const getPage = (pageId) => request(`/pages/${pageId}`);
export const addPage = (childId, text, photoHash) => request("/pages", { json: { childId, text, photoHash } });
export const addSamplePage = (childId) => request("/pages", { json: { childId, sample: true } });

// Sends the photo, then keeps asking until its text is ready.
// Returns { text, photoHash }, or { pageId } if this photo was added before.
export async function readPhoto(childId, photo) {
  const form = new FormData();
  form.append("childId", childId);
  form.append("photo", photo, "page.jpg");
  const { pageId, jobId, photoHash } = await request("/pages/photo", { form, timeout: 90_000 });
  if (pageId) return { pageId };

  const deadline = Date.now() + PHOTO_LIMIT_MS;
  while (Date.now() < deadline) {
    await wait(2500);
    const job = await request(`/pages/photo/${jobId}`);
    if (job.status === "done") return { text: job.text, photoHash };
    if (job.status === "failed") throw new Error("photo_unreadable");
  }
  throw new Error("photo_unreadable");
}

export function sendReading(sentenceId, audio) {
  const form = new FormData();
  form.append("sentenceId", sentenceId);
  form.append("audio", audio, "reading");
  return request("/read", { form, timeout: 45_000 });
}

export const getCoaching = (attemptId) => request("/coach", { json: { attemptId }, timeout: 45_000 });

// Gets coaching ready while the child reads. Coaching still works without it, so a failure is ignored.
export const prepareCoaching = (sentenceId) =>
  request("/coach/prepare", { json: { sentenceId }, timeout: 45_000 }).catch(() => {});

// Only for our own numbers, so a failure is ignored.
export const markPlayed = (attemptId) => request(`/attempts/${attemptId}/played`, { json: {} }).catch(() => {});
