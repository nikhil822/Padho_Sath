// How often a word that needed work was correct on the next try, on the same day.
// `attempts` must be in time order. Uncertain readings are skipped.
export function retrySuccess(attempts) {
  const latest = new Map();
  let retried = 0;
  let improved = 0;
  let readings = 0;

  for (const { sentenceId, day, outcomes, uncertain } of attempts) {
    if (uncertain) continue;
    readings += 1;
    const before = latest.get(sentenceId);
    if (before?.day === day) {
      before.outcomes.forEach(({ outcome }, i) => {
        const now = outcomes[i]?.outcome;
        if (!["mismatch", "missed"].includes(outcome) || !now || now === "uncertain") return;
        retried += 1;
        if (now === "correct") improved += 1;
      });
    }
    latest.set(sentenceId, { day, outcomes });
  }
  return { readings, retried, improved, rate: retried ? improved / retried : null };
}
