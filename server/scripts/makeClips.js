// Records the app's fixed messages once, so they're free and work while the server sleeps.
// Run `npm run clips` after changing the voice or a Hindi message. Costs about 3 rupees.
import { mkdir, writeFile } from "node:fs/promises";
import { STRINGS } from "../../client/src/strings.js";
import { speak } from "../src/sarvam/tts.js";

const t = STRINGS.hi;
const folder = new URL("../../client/public/voice/", import.meta.url);

const clips = {
  consent: [t.consentIntro, t.consentVoice, t.consentPhoto, t.consentName, t.consentHow].join(" "),
  waking: t.waking,
  down: t.down,
  readingPhoto: t.readingPhoto,
  checkText: `${t.checkText} ${t.checkTextHint}`,
  unclear: t.unclear,
  noSpeech: t.noSpeech,
  retry: t.retry,
  practiseTogether: t.practiseTogether,
  reviewsDue: t.reviewsDue,
  reviewsWaiting: t.reviewsWaiting,
  reviewsDone: t.reviewsDone,
  ...Object.fromEntries(Object.entries(t.errors).map(([code, text]) => [`error-${code}`, text])),
};

await mkdir(folder, { recursive: true });
const names = Object.keys(clips);
// Five at a time, to stay well under Sarvam's rate limit.
for (let i = 0; i < names.length; i += 5) {
  await Promise.all(
    names.slice(i, i + 5).map(async (name) => writeFile(new URL(`${name}.mp3`, folder), await speak(clips[name], 0.9)))
  );
}
console.log(`Saved ${names.length} clips`);
