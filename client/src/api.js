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

// The parent's language decides the language of every message. Tried again next time if it fails.
export const saveParentLang = (childId, parentLang) =>
  request(`/children/${childId}/language`, { json: { parentLang } }).catch(() => {});

export const listPages = (childId) => request(`/pages?childId=${childId}`);
export const getReport = (pageId) => request(`/pages/${pageId}/report`, { timeout: 45_000 });
export const getPage = (pageId) => request(`/pages/${pageId}`);
// The sentences this text would be saved as. Saves nothing.
export const splitText = (text) => request("/pages/split", { json: { text } });

// One sentence read aloud: base64 MP3, or null.
export const getSpeech = async (childId, text, lang) =>
  (await request("/speech", { json: { childId, text, lang } })).audio;

// One word said slowly, then normally: [slow, normal], or null.
export const getWordSpeech = async (childId, text, lang) =>
  (await request("/speech/word", { json: { childId, text, lang } })).audio;

export const addPage = (childId, { bookLang, text, photoHash }) =>
  request("/pages", { json: { childId, bookLang, text, photoHash } });
export const addSamplePage = (childId, bookLang) => request("/pages", { json: { childId, bookLang, sample: true } });

// Asks until one photo's text is ready.
async function waitForText(jobId, deadline) {
  while (Date.now() < deadline) {
    await wait(2500);
    const job = await request(`/pages/photo/${jobId}`);
    if (job.status === "done") return job.text;
    if (job.status === "failed") break;
  }
  throw new Error("photo_unreadable");
}

// Sends the photos of one lesson and joins their text in order.
// Returns { text, photoHash }, or { pageId } if these photos were added before.
// If one photo can't be read, the error has its number (from 0) in `photo`.
export async function readPhotos(childId, bookLang, photos) {
  const form = new FormData();
  form.append("childId", childId);
  form.append("bookLang", bookLang);
  photos.forEach((photo, i) => form.append("photo", photo, `page-${i + 1}.jpg`));
  const { pageId, jobIds, photoHash } = await request("/pages/photo", { form, timeout: 180_000 });
  if (pageId) return { pageId };

  const deadline = Date.now() + PHOTO_LIMIT_MS;
  const texts = await Promise.all(
    jobIds.map((jobId, i) =>
      waitForText(jobId, deadline).catch((err) => {
        throw Object.assign(err, { photo: i });
      })
    )
  );
  return { text: texts.join("\n").trim(), photoHash };
}

// skip: days the demo button has moved ahead. 0 for real use.
export const getReviews = (childId, skip) => request(`/reviews?childId=${childId}&skip=${skip}`);

export function sendReading(sentenceId, audio, skip) {
  const form = new FormData();
  form.append("sentenceId", sentenceId);
  form.append("skip", skip);
  form.append("audio", audio, "reading");
  return request("/read", { form, timeout: 45_000 });
}

export function sendRetelling(pageId, audio) {
  const form = new FormData();
  form.append("pageId", pageId);
  form.append("audio", audio, "retelling");
  return request("/retell", { form, timeout: 45_000 });
}

export const getCoaching = (attemptId) => request("/coach", { json: { attemptId }, timeout: 45_000 });

// Gets coaching ready while the child reads. Coaching still works without it, so a failure is ignored.
export const prepareCoaching = (sentenceId) =>
  request("/coach/prepare", { json: { sentenceId }, timeout: 45_000 }).catch(() => {});

// Only for our own numbers, so a failure is ignored.
export const markPlayed = (attemptId) => request(`/attempts/${attemptId}/played`, { json: {} }).catch(() => {});
