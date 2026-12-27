# Learning notes

## Milestone 1: the reading loop

### 1. What we built

The path of one reading:

1. `client/src/screens/ReadScreen.jsx` shows the sentence. On load, `api.js` calls `GET /api/health` until the server answers.
2. After the parent agrees, the child taps record. `useRecorder.js` uses the browser's `MediaRecorder` and stops by itself at 25 seconds.
3. `api.js` sends the audio and `sentenceId` to `POST /api/read` as a multipart form (a request format that can carry files).
4. `server/src/routes/read.js` checks the visitor's rate limit, file size and type, sentence ID and daily limit. The audio stays in memory.
5. `server/src/sarvam/stt.js` sends the audio to Saaras v4, which returns a transcript and the time of each word.
6. `server/src/lib/compareReading.js` lines up the heard words with the printed ones and labels each one.
7. `server/src/lib/outcomes.js` turns the labels into four outcomes: correct, possible mismatch, missed or uncertain. It drops the heard words, so they never reach the browser.
8. `WordResults.jsx` shows each word with a colour, an icon and an underline style. An uncertain reading shows no word marks, only "let's read it once more".

### 2. Why this approach

| Decision | Alternative | We gain | We give up |
|---|---|---|---|
| Always send `language_code=hi-IN` | Auto-detect | No wrong language guess on a short clip | We must know each page's language |
| Client sends only `sentenceId` | Client sends the text | The browser can't change what we compare against | The sentence is written in two files until milestone 2 |
| Fewer than half the words match = uncertain | Judge every reading | Noise or other talk is never counted as mistakes | A child who skips most of the sentence isn't shown the missed words |
| Outcomes in their own file | Change `compareReading.js` | The tested code stays untouched | One more file |
| Count daily calls in memory | Count in a database | No setup | The count resets when the server restarts |

The daily count is in memory only because there is no database yet.

### 3. When it would be wrong

- **10,000 users:** several servers would each keep their own count, so limits must move to a shared store.
- **Long passages:** Saaras takes 30 seconds per request here, so we would need its streaming or batch API.
- **A paid budget:** a server that never sleeps would remove the "waking up" wait.

### 4. Weak points

- **Speech recognition can be mistaken.** The app says "let's read again", never "wrong".
- **Saaras can return `null` word times.** This could have created a false long pause. We added a failing test, then a one-line fix.
- **Silence** is uncertain. It gives a "come closer" message, not six missed words.
- **The one-half limit is our own choice**, checked on made-up sentences. Real children's readings may show it should move.
- **Sarvam is down, or the key is bad:** the server logs only the status and code. The child sees a gentle retry message.
- **A parent who can't read** can't yet understand the consent message without help. It needs audio, which arrives with Bulbul in milestone 3.
- **Not tested yet:** a child's voice, or a real phone. The automated tests use a reply written from the docs.

### 5. Check myself

1. Why does the code, and not an LLM, decide which words were mistakes?
2. Why do we never send the expected words to Saaras as `keyterms`?
3. The server restarts at 3 pm. What happens to the daily limit, and why does it matter?

## Milestone 2: the child's own page

### 1. What we built

The path of one page:

1. `SetupScreen.jsx` saves a nickname and the parent's consent. The server refuses to add a child without consent.
2. `PagesScreen.jsx` takes the photo, and `shrinkPhoto.js` makes it smaller in the browser.
3. `POST /api/pages/photo` (`routes/pages.js`) sends it to Document AI through `sarvam/vision.js`, and gets a job ID.
4. The browser asks about that job every 2.5 seconds. This is called polling.
5. `lib/pageText.js` keeps the reading text, and drops page numbers and picture descriptions.
6. After someone checks the text, the server splits it into sentences and saves them in Neon.
7. Each reading works as in milestone 1, but the sentence comes from the database and the outcomes are saved in `attempts`.

### 2. Why this approach

| Decision | Alternative | We gain | We give up |
|---|---|---|---|
| Use `/results` | Download a ZIP | No unzip package, and we can skip pictures | We rely on Sarvam's block labels |
| One editable box for the text | Check each sentence | Few taps | A parent who can't read needs help |
| Random family ID | Login | Quick, and no passwords or phone numbers | Anyone with the ID can see the pages, and a new phone starts again |

### 3. When it would be wrong

- **Real families at scale:** they need a login, so pages survive a new phone.
- **Many photos at once:** polling from every phone adds up. Sarvam could call our server when a job is done instead.

### 4. Weak points

- **Blurry photo:** the app asks for another photo in good light.
- **Poems:** they have no full stops, so each line becomes a sentence. If a paragraph has no full stop at all, it will be split at its line breaks too.
- **Long sentences:** over 20 words, we break them at commas, because a recording stops at 25 seconds.
- **Two requests at once:** the daily limit is counted in one database statement, so they can't both take the last call.
- **Privacy:** every query for a family's data checks `family_id`. Heard words are never saved.

### 5. Check myself

1. Why does the browser poll for the text, instead of waiting for one long reply?
2. What stops one family from reading another family's pages, and how strong is that?
3. How do we work out retry success without saving what the child said?
