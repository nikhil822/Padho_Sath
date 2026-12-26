// Speech to text with Saaras v4.
// Docs: https://docs.sarvam.ai/api-reference/speech-to-text/transcribe.md
const URL = "https://api.sarvam.ai/speech-to-text";
const TIMEOUT_MS = 30_000;

export class SarvamError extends Error {
  constructor(status, code) {
    super(`Sarvam speech-to-text failed: ${status} ${code}`);
    this.status = status; // HTTP status, or 0 if we got no usable reply
    this.code = code;
  }
}

/**
 * @param {{ audio: Buffer, mimeType: string, language: string }} input
 * @returns {Promise<{ transcript: string, words: {text:string,start:number|null,end:number|null}[] }>}
 */
export async function transcribe({ audio, mimeType, language }) {
  const form = new FormData();
  const extension = mimeType.split("/")[1];
  form.append("file", new Blob([audio], { type: mimeType }), `reading.${extension}`);
  form.append("model", "saaras:v4");
  form.append("mode", "verbatim"); // keep the child's slips and repeats
  form.append("timestamp_granularity", "word");
  form.append("language_code", language);
  // Never send `keyterms`: it could push the model towards the right answer.

  let res;
  let body;
  try {
    res = await fetch(URL, {
      method: "POST",
      headers: { "api-subscription-key": process.env.SARVAM_API_KEY },
      body: form,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    body = await res.json();
  } catch (err) {
    throw new SarvamError(res?.status ?? 0, err.name);
  }

  if (!res.ok) throw new SarvamError(res.status, body?.error?.code ?? "unknown");
  if (typeof body?.transcript !== "string") throw new SarvamError(0, "unexpected_response");
  return { transcript: body.transcript, words: body.words ?? [] };
}
