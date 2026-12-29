// Every database query is here. Anything a family asks for by ID is checked against its family_id.
import { readFileSync } from "node:fs";

const schema = readFileSync(new URL("./schema.sql", import.meta.url), "utf8");

// A sentence counts as read once it has an attempt we could judge.
const IS_READ = "exists (select 1 from attempts a where a.sentence_id = s.id and not a.uncertain)";

const TODAY = "(now() at time zone 'Asia/Kolkata')::date";

export function createStore(db) {
  const rows = async (sql, values) => (await db.query(sql, values)).rows;
  const first = async (sql, values) => (await rows(sql, values))[0] ?? null;

  return {
    setUp: () => db.query(schema),

    // Counts one Sarvam call. Returns false once today's limit is reached.
    async takeCall(limit) {
      const row = await first(
        `insert into daily_usage as u (day, calls)
         values (${TODAY}, 1)
         on conflict (day) do update set calls = u.calls + 1 where u.calls < $1
         returning calls`,
        [limit]
      );
      return row !== null;
    },

    addChild: ({ familyId, name, parentLang }) =>
      first(
        `insert into children (family_id, name, parent_lang, consent_at)
         values ($1, $2, $3, now()) returning id, name`,
        [familyId, name, parentLang]
      ),

    getChild: (familyId, childId) =>
      first("select id, name from children where family_id = $1 and id = $2", [familyId, childId]),

    // Returns false if the child isn't in this family.
    async setParentLang(familyId, childId, parentLang) {
      const row = await first(
        "update children set parent_lang = $3 where family_id = $1 and id = $2 returning id",
        [familyId, childId, parentLang]
      );
      return row !== null;
    },

    // The page already made from this photo (or the sample), if there is one.
    async findPage(familyId, childId, sourceKey) {
      const row = await first(
        `select p.id from pages p
         join children c on c.id = p.child_id
         where c.family_id = $1 and c.id = $2 and p.source_key = $3`,
        [familyId, childId, sourceKey]
      );
      return row?.id ?? null;
    },

    // One statement, so a page is never saved without its sentences.
    // Returns null if the child isn't in this family, or already has a page with this sourceKey.
    async addPage({ familyId, childId, bookLang, title, sentences, sourceKey = null }) {
      const row = await first(
        `with page as (
           insert into pages (child_id, title, source_key, reading_lang)
           select id, $3, $5, $6 from children where family_id = $1 and id = $2
           on conflict (child_id, source_key) do nothing
           returning id
         ), lines as (
           insert into sentences (page_id, position, text)
           select page.id, line.position, line.text
           from page, unnest($4::text[]) with ordinality as line (text, position)
         )
         select id from page`,
        [familyId, childId, title, sentences, sourceKey, bookLang]
      );
      return row?.id ?? null;
    },

    listPages: (familyId, childId) =>
      rows(
        `select p.id, p.title, p.reading_lang as "bookLang", count(s.id)::int as total,
                (count(s.id) filter (where ${IS_READ}))::int as read
         from pages p
         join children c on c.id = p.child_id
         join sentences s on s.page_id = p.id
         where c.family_id = $1 and c.id = $2
         group by p.id order by p.created_at desc limit 50`,
        [familyId, childId]
      ),

    getSentences: (familyId, pageId) =>
      rows(
        `select s.id, s.text, c.name, p.reading_lang as "bookLang", c.parent_lang as "parentLang", ${IS_READ} as read
         from sentences s
         join pages p on p.id = s.page_id
         join children c on c.id = p.child_id
         where c.family_id = $1 and p.id = $2
         order by s.position`,
        [familyId, pageId]
      ),

    getSentence: (familyId, sentenceId) =>
      first(
        `select s.id, s.text, c.id as "childId", c.name, p.reading_lang as "bookLang", c.parent_lang as "parentLang",
                (select coalesce(json_object_agg(m.word, m.meaning), '{}') from word_meanings m where m.sentence_id = s.id) as meanings
         from sentences s
         join pages p on p.id = s.page_id
         join children c on c.id = p.child_id
         where c.family_id = $1 and s.id = $2`,
        [familyId, sentenceId]
      ),

    // The caller has already checked the sentence with getSentence.
    async addAttempt(sentenceId, { words, uncertain, accuracy }) {
      // Only outcomes are kept. The words themselves are already in `sentences`.
      const outcomes = words.map(({ outcome, longPause }) => ({ outcome, longPause }));
      const row = await first(
        `insert into attempts (sentence_id, outcomes, uncertain, accuracy)
         values ($1, $2, $3, $4) returning id`,
        [sentenceId, JSON.stringify(outcomes), uncertain, accuracy]
      );
      return row.id;
    },

    // Everything coaching needs: this attempt, and the last clear one for the same sentence today.
    getAttempt: (familyId, attemptId) =>
      first(
        `select a.id, a.outcomes, a.uncertain, s.id as "sentenceId", s.text, c.name, p.reading_lang as "bookLang", c.parent_lang as "parentLang",
                (select coalesce(json_object_agg(m.word, m.meaning), '{}') from word_meanings m where m.sentence_id = s.id) as meanings,
                (select b.outcomes from attempts b
                 where b.sentence_id = a.sentence_id and not b.uncertain
                   and b.created_at < a.created_at
                   and (b.created_at at time zone 'Asia/Kolkata')::date = (a.created_at at time zone 'Asia/Kolkata')::date
                 order by b.created_at desc limit 1) as before
         from attempts a
         join sentences s on s.id = a.sentence_id
         join pages p on p.id = s.page_id
         join children c on c.id = p.child_id
         where c.family_id = $1 and a.id = $2`,
        [familyId, attemptId]
      ),

    // The caller has already checked the attempt with getAttempt.
    markCoached: (attemptId) => db.query("update attempts set coached = true where id = $1", [attemptId]),

    // Keeps the first time only. Returns false if the attempt isn't in this family.
    async markPlayed(familyId, attemptId) {
      const row = await first(
        `update attempts a set message_played_at = coalesce(a.message_played_at, now())
         from sentences s
         join pages p on p.id = s.page_id
         join children c on c.id = p.child_id
         where s.id = a.sentence_id and c.family_id = $1 and a.id = $2
         returning a.id`,
        [familyId, attemptId]
      );
      return row !== null;
    },

    // Returns a Map of hash -> MP3, for the ones we have.
    getSpeech: async (hashes) =>
      new Map((await rows("select hash, audio from tts_cache where hash = any($1)", [hashes])).map((r) => [r.hash, r.audio])),
    saveSpeech: (hash, audio) =>
      db.query("insert into tts_cache (hash, audio) values ($1, $2) on conflict do nothing", [hash, audio]),

    // meanings: { word: meaning }. An empty meaning means we asked, and got nothing good.
    saveMeanings: (sentenceId, meanings) =>
      db.query(
        `insert into word_meanings (sentence_id, word, meaning)
         select $1, word, meaning from unnest($2::text[], $3::text[]) as m (word, meaning)
         on conflict (sentence_id, word) do update set meaning = excluded.meaning`,
        [sentenceId, Object.keys(meanings), Object.values(meanings)]
      ),

    // Clear readings of one page in time order, with each sentence's text.
    getPageAttempts: (familyId, pageId) =>
      rows(
        `select s.id as "sentenceId", s.text, a.outcomes
         from attempts a
         join sentences s on s.id = a.sentence_id
         join pages p on p.id = s.page_id
         join children c on c.id = p.child_id
         where c.family_id = $1 and p.id = $2 and not a.uncertain
         order by s.position, a.created_at`,
        [familyId, pageId]
      ),

    // What a new reading is compared with. The caller has checked the sentence with getSentence.
    // before: the last clear reading of this sentence today. due: its words that are due for review.
    async getReadingHistory({ childId, sentenceId, words, skip }) {
      const [last, due] = await Promise.all([
        first(
          `select outcomes from attempts
           where sentence_id = $1 and not uncertain and (created_at at time zone 'Asia/Kolkata')::date = ${TODAY}
           order by created_at desc limit 1`,
          [sentenceId]
        ),
        rows(
          `select id, word, stage from word_reviews
           where child_id = $1 and word = any($2) and not done and next_review <= ${TODAY} + $3::int`,
          [childId, words, skip]
        ),
      ]);
      return { before: last?.outcomes ?? null, due };
    },

    // results and hard: from planReviews. skip: days skipped by the demo button.
    async saveReviews({ childId, sentenceId, skip, results, hard }) {
      if (results.length) {
        await db.query(
          `with judged as (
             select * from unnest($2::uuid[], $3::int[], $4::text[], $5::int[], $6::int[], $7::boolean[])
               as j (id, old_stage, outcome, stage, days, done)
           ), moved as (
             update word_reviews r
             set stage = j.stage, next_review = ${TODAY} + $8::int + j.days, done = j.done
             from judged j where r.id = j.id and r.child_id = $1
             returning r.id
           )
           insert into review_results (review_id, stage, outcome, is_demo)
           select j.id, j.old_stage, j.outcome, $8::int > 0 from judged j join moved on moved.id = j.id`,
          [
            childId,
            results.map((r) => r.id),
            results.map((r) => r.stage),
            results.map((r) => r.outcome),
            results.map((r) => r.next.stage),
            results.map((r) => r.next.days),
            results.map((r) => r.next.done),
            skip,
          ]
        );
      }
      // A word that is hard again starts over.
      if (hard.length) {
        await db.query(
          `insert into word_reviews as r (child_id, word, sentence_id, next_review)
           select $1, word, $2, ${TODAY} + $4::int + 1 from unnest($3::text[]) as w (word)
           on conflict (child_id, word) do update
           set sentence_id = excluded.sentence_id, stage = 0, next_review = excluded.next_review, done = false`,
          [childId, sentenceId, hard, skip]
        );
      }
      return true;
    },

    // The caller has already checked the child with getChild.
    async getReviews(childId, skip) {
      const [sentences, counts] = await Promise.all([
        rows(
          `select s.id, s.text, p.reading_lang as "bookLang", json_agg(r.word order by r.created_at) as words
           from word_reviews r join sentences s on s.id = r.sentence_id join pages p on p.id = s.page_id
           where r.child_id = $1 and not r.done and r.next_review <= ${TODAY} + $2::int
           group by s.id, p.id order by min(r.next_review), min(r.created_at) limit 10`,
          [childId, skip]
        ),
        first(
          `select (count(*) filter (where not done and next_review <= ${TODAY} + $2::int))::int as due,
                  (count(*) filter (where not done and next_review > ${TODAY} + $2::int))::int as waiting,
                  (count(*) filter (where done))::int as learned
           from word_reviews where child_id = $1`,
          [childId, skip]
        ),
      ]);
      return { sentences, ...counts };
    },

    // For `npm run stats`.
    listReviewResults: () => rows(`select stage, outcome, is_demo as "isDemo" from review_results`),

    // For `npm run stats`: all families together, with no names.
    listAttempts: () =>
      rows(
        `select sentence_id as "sentenceId", outcomes, uncertain, coached,
                message_played_at is not null as played,
                (created_at at time zone 'Asia/Kolkata')::date::text as day
         from attempts order by created_at`
      ),

    // For `npm run accuracy`: the last few hours of readings, one family after another, with no names.
    listReadings: (hours) =>
      rows(
        `select a.id, p.child_id as "childId", p.reading_lang as "bookLang", s.text, a.outcomes,
                to_char(a.created_at at time zone 'Asia/Kolkata', 'HH24:MI') as time
         from attempts a join sentences s on s.id = a.sentence_id join pages p on p.id = s.page_id
         where a.created_at > now() - $1::float * interval '1 hour'
         order by min(a.created_at) over (partition by p.child_id), p.child_id, a.created_at`,
        [hours]
      ),
  };
}
