# PadhoSath

**Your child reads. You help, even if you can't read.**

A child reads a page of their own schoolbook aloud. PadhoSath finds the words they struggled with, then tells the parent, by voice and in the parent's language, how to help.

Built for the Sarvam Year-End Hackathon 2026, in the "Read More Books" track.

## The problem

Many children practise reading at home with a parent who can't read the book themselves. Reading apps usually coach the child. PadhoSath is being built to coach the parent, using the book the child already has.

## Status

| Feature | Status |
|---|---|
| One responsive web app for phones, tablets and laptops | Built, being tested |
| See a saved example before signing up, with no name or microphone | Built, being tested on phones |
| Tap any word to hear it slowly, then normally, with no microphone needed | Works on phones |
| Storybook look for the first, reading and report screens, with our own artwork and icons, and no movement if the phone is set to reduce motion | Built, being tested on phones |
| Read a sentence aloud and see how each word went | Working |
| Hindi and English books, with the app and every message in the parent's language | Working in Hindi and English. Odia is built and being checked by a native speaker |
| Add a page by taking a photo of a schoolbook | Working |
| Hear the scanned sentences before saving them | Built, being tested on phones |
| Add a lesson of up to 5 photos at once | Working |
| Save pages and progress | Working |
| Spoken coaching for the parent | Working |
| Spoken report for the parent after each page | Working |
| Hard words come back after 1, 3 and 7 days | Working |
| Retelling the page in the child's own words | Built but hidden: it can still misjudge a retelling |

## How a reading works

1. The parent agrees to the recording. The child reads one sentence, for up to 25 seconds.
2. The server sends the audio to Sarvam's Saaras v4, which returns the words it heard and their timing.
3. Our own code lines those words up with the printed sentence and gives each word one outcome.

| Outcome | Meaning | What the app says |
|---|---|---|
| ✓ Correct | The word matched | "Lovely reading!" when every word is correct |
| ↻ Possible mismatch | It sounded different | "Let's try again" |
| ○ Missed | It wasn't heard | "Let's practise" |
| Uncertain | No speech, or fewer than half the words matched | "Let's read it once more". Never counted as a mistake |

Fixed, tested rules decide the outcome, never an AI language model. We also never tell Saaras which words to expect, because that could hide real mistakes.

## How the parent is coached

1. Fixed rules pick at most two words. A missed word is coached straight away. A possible mismatch gets another try first, because speech recognition can be mistaken.
2. Sarvam 105B suggests a simple meaning for the word. Our code checks it, and leaves it out if it is too long, in the wrong language or unkind.
3. A fixed sentence says what to do: say the word together, then read the line again.
4. Bulbul speaks it. The parent presses one big play button, and can also hear the word on its own.

To keep the wait short, the word meanings and the fixed parts of the message are prepared while the child is reading. The parts are then played one after another.

At the end of a page, a spoken report tells the parent how many sentences were read, which words were skipped or sounded different, and which got better.

The parent chooses their language once, and the book's language with each lesson. The two can differ: with an English book and a Hindi-speaking parent, the hard word is spoken in English and everything else, including its meaning, in Hindi. An Odia-speaking parent hears the help in Odia in the same way.

An unclear reading is never coached. If 105B or Bulbul fails, the parent still gets a recorded message.

## How hard words come back

1. A word is saved for review when it is missed, or sounds different twice in a row. Very common words, such as "है", are left out.
2. It comes back the next day, inside the sentence it came from. Read correctly, it comes back 3 days later, then 7 days after that, and then counts as learned.
3. If it is missed again, it starts over. An unclear reading changes nothing.

Every reading counts, so reading the page again on the day a word is due is also a review. The "Demo: skip to tomorrow" button shows the schedule without waiting, and demo results are left out of our numbers.

## How retelling works

1. After reading, the child closes the book and says what the page was about, in Hindi or English.
2. Sarvam 105B matches what the child said to sentences on the page, and must quote the child's words. Our code drops any quote the child didn't say. A second, stricter 105B check then drops anything with a wrong fact, such as another person or action.
3. The app shows what the child remembered, and gives the parent one question to ask. There is no score, and what the child said is never saved.

## Architecture

```
Phone browser (React)  ->  Express server  ->  Sarvam Document AI (page photo to text)
  takes page photo           checks limits  ->  Sarvam Saaras v4 (speech to text)
  records audio              compares words ->  Sarvam 105B (word meaning)
  plays the message    <-    coaches parent ->  Sarvam Bulbul v4 Flash (speech)
  shows word results   <-    saves outcomes ->  Neon Postgres
```

| Folder | What it holds |
|---|---|
| `client/` | React and Vite app |
| `server/src/routes/` | API routes |
| `server/src/sarvam/` | The only code that calls Sarvam |
| `server/src/db/` | Tables and every database query |
| `server/src/lib/` | Word comparison, outcomes, coaching rules, the page report, the review schedule and splitting a page into sentences |
| `server/test/` | Tests, which never call Sarvam |

## Sarvam products used

| Product | Used for | Status |
|---|---|---|
| Saaras v4 (speech to text) | Hearing what the child read, word by word | In use |
| Document AI | Reading text from a page photo | In use |
| Bulbul v4 Flash (text to speech) | Speaking to the parent | In use |
| Sarvam 105B | A simple meaning for a hard word | In use |
| Sarvam 105B | Comparing the retelling with the page, and one question to ask | In use |

## Privacy

- Nothing is recorded until the parent agrees.
- Audio is held in memory, sent to Sarvam for recognition, then dropped. We never save it.
- We don't save or log what the child said. We keep the page text, the outcome for each word, and a nickname.
- Page photos are sent to Sarvam Document AI, whose docs list an 8-day retention window. We don't save the photo.
- The child's nickname is sent to Bulbul so the message can say it. It is never sent to 105B.
- There is no login. A random ID in the browser links a family to its pages, so clearing the browser loses access to them.

## Run it locally

You need Node.js 22.12 or newer, a [Sarvam API key](https://docs.sarvam.ai) and a free [Neon](https://neon.tech) Postgres database.

```bash
# Terminal 1: server
cd server
npm install
cp .env.example .env    # then add SARVAM_API_KEY and DATABASE_URL
npm run dev
```

```bash
# Terminal 2: client
cd client
npm install
npm run dev
```

Open http://localhost:5173. Browsers only allow the microphone on `localhost` or HTTPS, so to use a phone you need a deployed copy.

Run the tests with `npm test` in `server/`. They use no Sarvam credits. To include the database tests, set `TEST_DATABASE_URL` to an empty test database.

`npm run stats` shows how often a word that needed work was correct on the next try, how often parents played the message, and next-day recall: how many hard words were correct at their first review.

`npm run clips` records the app's fixed messages again. Run it after changing the voice in `server/src/sarvam/tts.js`. It costs about ₹3 for each language.

## Accuracy

Not measured yet. We will publish results from real readings here, including false alarms.

How we measure it: a person listens to each child and notes every word that was misread, before looking at the app. `npm run accuracy -- add` copies the app's marks for those readings into `server/accuracy/results.txt`, the person adds what they heard, and `npm run accuracy` compares the two. The file has no audio, no names and nothing the app heard.

## Limitations

- Books can be in Hindi or English. The parent can choose Hindi, English or Odia. Odia books are not supported yet.
- The scanned text is read aloud so a parent who can't read can check it with the child, but fixing a mistake still needs someone who can type.
- Speech recognition can be mistaken, so the app asks for another try and never says "wrong".
- Headings, repeated sentences, blanks to fill in and sentences cut off by the photo are left out. So a verse that repeats in a poem is read once, and if a photo starts in the middle of a sentence, its second half can still appear.
- A child who skips more than half a sentence is asked to read again, and isn't shown the missed words.
- A word meaning can sometimes be poor. In a check of 28 words, about 2 were.
- A review shows a word inside its sentence, so the rest of the sentence can give a hint.
- In a retelling, the app can miss something the child said, especially in very different words.
- The free server sleeps when unused, so the first visit can take about a minute.
