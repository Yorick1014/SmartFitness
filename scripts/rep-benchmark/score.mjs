function trackingInterruptions(tracking) {
  const losses = [];
  let start = null;
  for (const { timeMs, state } of tracking) {
    if (state === "framing" || state === "interrupted") start ??= timeMs;
    if (state === "good" && start !== null) {
      losses.push({ start, recovery: timeMs });
      start = null;
    }
  }
  if (start !== null) losses.push({ start, recovery: null });
  return losses;
}

export function scoreReplay(clip, replay, toleranceMs) {
  const { completionTimesMs: expected } = clip;
  const { actualCount, repTimesMs: actual, tracking } = replay;
  const missedMs = [];
  const extraMs = [];
  let next = 0;

  for (const time of expected) {
    while (actual[next] < time - toleranceMs) extraMs.push(actual[next++]);
    if (actual[next] <= time + toleranceMs) next++;
    else missedMs.push(time);
  }
  extraMs.push(...actual.slice(next));

  const lossFailures = [];
  const observedLosses = trackingInterruptions(tracking);
  for (const { startMs, endMs } of clip.trackingLoss) {
    const loss = observedLosses.find(
      ({ start, recovery }) =>
        start >= startMs - toleranceMs &&
        start < endMs &&
        (recovery === null || recovery > startMs),
    );
    if (!loss) lossFailures.push(`tracking loss not observed at ${startMs} ms`);
    else if (loss.recovery === null || loss.recovery < endMs - toleranceMs)
      lossFailures.push(`tracking did not recover after ${endMs} ms`);

    if (actual.some((timeMs) => timeMs >= startMs && timeMs < endMs))
      lossFailures.push(`count advanced during loss at ${startMs} ms`);
  }

  const absoluteError = Math.abs(clip.expectedCount - actualCount);
  const exact = absoluteError === 0;
  return {
    id: clip.id,
    exercise: clip.exercise,
    expectedCount: clip.expectedCount,
    actualCount,
    absoluteError,
    exact,
    passed:
      exact &&
      missedMs.length === 0 &&
      extraMs.length === 0 &&
      lossFailures.length === 0,
    missedMs,
    extraMs,
    lossFailures,
    ...replay,
  };
}

function summarize(results) {
  const measured = results.filter((result) => !result.error);
  const sum = (get) =>
    measured.reduce((total, result) => total + get(result), 0);
  return {
    clips: results.length,
    measured: measured.length,
    errors: results.length - measured.length,
    passed: sum((result) => Number(result.passed)),
    exactMatchRate: sum((result) => Number(result.exact)) / results.length,
    meanAbsoluteError: measured.length
      ? sum((result) => result.absoluteError) / measured.length
      : null,
    missed: sum((result) => result.missedMs.length),
    extra: sum((result) => result.extraMs.length),
  };
}

export function summarizeReplays(results) {
  const groups = Object.groupBy(results, (result) => result.exercise);
  return {
    overall: summarize(results),
    byExercise: Object.fromEntries(
      Object.entries(groups).map(([exercise, group]) => [
        exercise,
        summarize(group),
      ]),
    ),
  };
}
