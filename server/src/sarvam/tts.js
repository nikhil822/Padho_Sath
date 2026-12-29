// Text to speech with Bulbul v4 Flash.
// Docs: https://docs.sarvam.ai/api-reference/text-to-speech/convert.md
import { sarvam, SarvamError } from "./request.js";

// To change a voice, edit this and run `npm run clips`.
// Voices: https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/voices.md
// The same persona, Aparna, in Hindi and English. Odia has its own voices.
export const VOICES = {
  "hi-IN": { language_code: "hi-IN", speaker: "aparna_hi_customer" },
  "en-IN": { language_code: "en-IN", speaker: "aparna_en_edtech" },
  "od-IN": { language_code: "od-IN", speaker: "ipsita_or_customer" },
};

// Children's voices for the saved example on the first screen. Only used by scripts/makeClips.js.
export const CHILD_VOICES = {
  "hi-IN": { language_code: "hi-IN", speaker: "kunal_hi_kids" },
  "en-IN": { language_code: "en-IN", speaker: "nupur_en_kids" },
  "od-IN": { language_code: "en-IN", speaker: "nupur_en_kids" }, // the Odia example reads an English book
};

// pace: 1 is the voice's normal speed. Returns an MP3.
export async function speak(text, pace, lang, voice = VOICES[lang]) {
  const reply = await sarvam("text-to-speech", "/text-to-speech", {
    json: { model: "bulbul:v4-flash", ...voice, text, pace, output_audio_codec: "mp3" },
    timeout: 20_000,
  });
  if (!reply?.audios?.[0]) throw new SarvamError("text-to-speech", 0, "unexpected_response");
  return Buffer.from(reply.audios[0], "base64");
}
