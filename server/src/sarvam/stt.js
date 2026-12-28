// Speech to text with Saaras v4.
// Docs: https://docs.sarvam.ai/api-reference/speech-to-text/transcribe.md
import { sarvam, SarvamError } from "./request.js";

/**
 * @param {{ audio: Buffer, mimeType: string, language?: string }} input  Without a language, Saaras detects it.
 * @returns {Promise<{ transcript: string, words: {text:string,start:number|null,end:number|null}[] }>}
 */
export async function transcribe({ audio, mimeType, language }) {
  const form = new FormData();
  const extension = mimeType.split("/")[1];
  form.append("file", new Blob([audio], { type: mimeType }), `reading.${extension}`);
  form.append("model", "saaras:v4");
  form.append("mode", "verbatim"); // keep the child's slips and repeats
  form.append("timestamp_granularity", "word");
  if (language) form.append("language_code", language);
  // Never send `keyterms`: it could push the model towards the right answer.

  const reply = await sarvam("speech-to-text", "/speech-to-text", { form });
  if (typeof reply?.transcript !== "string") throw new SarvamError("speech-to-text", 0, "unexpected_response");
  return { transcript: reply.transcript, words: reply.words ?? [] };
}
