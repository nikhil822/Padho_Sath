# PadhoSath

**Your child reads. You help, even if you can't read.**

A child reads a page of their own schoolbook aloud. PadhoSath finds the words they struggled with, then tells the parent, by voice and in the parent's language, how to help.

Built for the Sarvam Year-End Hackathon 2026, in the "Read More Books" track.

## The problem

Many children practise reading at home with a parent who can't read the book themselves. Reading apps usually coach the child. PadhoSath is being built to coach the parent, using the book the child already has.

## Status

| Feature | Status |
|---|---|
| Read a Hindi sentence aloud and see how each word went | Working |
| App in Hindi or English | Working |
| Add a page by taking a photo of a schoolbook | Next |
| Spoken coaching for the parent | Planned |
| Retelling the page, and word reviews after 1, 3 and 7 days | Planned |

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

## Architecture

```
Phone browser (React)  ->  Express server  ->  Sarvam Saaras v4
  records audio              checks limits       speech to text
  shows word results   <-    compares words  <-
```

| Folder | What it holds |
|---|---|
| `client/` | React and Vite app |
| `server/src/routes/` | API routes |
| `server/src/sarvam/` | The only code that calls Sarvam |
| `server/src/lib/` | Word comparison, outcomes and daily limit |
| `server/test/` | Tests, which never call Sarvam |

## Sarvam products used

| Product | Used for | Status |
|---|---|---|
| Saaras v4 (speech to text) | Hearing what the child read, word by word | In use |
| Document AI | Reading text from a page photo | Next |
| Bulbul v4 Flash (text to speech) | Speaking to the parent | Planned |
| Sarvam 105B | Wording the coaching and checking the retelling | Planned |

## Privacy

- Nothing is recorded until the parent agrees.
- Audio is held in memory, sent to Sarvam for recognition, then dropped. We never save it.
- We don't save or log what the child said.

## Run it locally

You need Node.js 22.12 or newer and a [Sarvam API key](https://docs.sarvam.ai).

```bash
# Terminal 1: server
cd server
npm install
cp .env.example .env    # then add your SARVAM_API_KEY
npm run dev
```

```bash
# Terminal 2: client
cd client
npm install
npm run dev
```

Open http://localhost:5173. Browsers only allow the microphone on `localhost` or HTTPS, so to use a phone you need a deployed copy.

Run the tests with `npm test` in `server/`. They use no Sarvam credits.

## Accuracy

Not measured yet. We will publish results from real readings here, including false alarms.

## Limitations

- One built-in Hindi sentence for now.
- Speech recognition can be mistaken, so the app asks for another try and never says "wrong".
- A child who skips more than half a sentence is asked to read again, and isn't shown the missed words.
- The consent message is text only for now, so a parent who can't read needs someone to read it to them.
- The free server sleeps when unused, so the first visit can take about a minute.
