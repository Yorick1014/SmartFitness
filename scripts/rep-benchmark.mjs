import { readFile, mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { chromium } from "playwright";
import { exercises } from "../src/domain/library.js";
import { supportsCamera } from "../src/domain/pose.js";
import { replayClip } from "./rep-benchmark/browser.mjs";
import { scoreReplay, summarizeReplays } from "./rep-benchmark/score.mjs";

const { values } = parseArgs({
  options: {
    manifest: { type: "string" },
    url: { type: "string", default: "http://127.0.0.1:4173/" },
    report: { type: "string" },
    label: { type: "string" },
    clip: { type: "string", multiple: true },
    headed: { type: "boolean" },
    help: { type: "boolean" },
  },
});

if (values.help) {
  console.log(
    "Usage: npm run benchmark:reps -- --manifest <file> --label <revision> [--report <file>] [--url <local app>] [--clip <id>] [--headed]",
  );
  process.exit(0);
}
if (!values.manifest || !values.label)
  throw new Error("Pass --manifest and --label. See --help.");

const appUrl = new URL(values.url);
if (
  !["http:", "https:"].includes(appUrl.protocol) ||
  !["127.0.0.1", "localhost", "[::1]"].includes(appUrl.hostname)
)
  throw new Error("Serve SmartFitness on localhost to replay local videos.");

const sha256 = (contents) =>
  createHash("sha256").update(contents).digest("hex");
const manifestFile = await readFile(values.manifest);
const manifest = JSON.parse(manifestFile);
const { clips, split, eventToleranceMs } = manifest;
if (
  manifest.schemaVersion !== 1 ||
  !Array.isArray(clips) ||
  !clips.length ||
  !["development", "holdout"].includes(split) ||
  !Number.isFinite(eventToleranceMs) ||
  eventToleranceMs < 0
)
  throw new Error("Invalid rep benchmark manifest header.");

const ids = new Set();
for (const clip of clips) {
  const {
    id,
    exercise,
    mediaPath,
    expectedCount,
    completionTimesMs,
    trackingLoss,
  } = clip;
  if (
    !id ||
    ids.has(id) ||
    !supportsCamera(exercise) ||
    typeof mediaPath !== "string" ||
    !Number.isInteger(expectedCount) ||
    expectedCount < 0 ||
    expectedCount >= 100 ||
    !Array.isArray(completionTimesMs) ||
    completionTimesMs.length !== expectedCount ||
    completionTimesMs.some(
      (timeMs, index) =>
        !Number.isFinite(timeMs) ||
        timeMs < 0 ||
        (index > 0 && timeMs <= completionTimesMs[index - 1]),
    ) ||
    !Array.isArray(trackingLoss) ||
    trackingLoss.some(
      ({ startMs, endMs }) =>
        !Number.isFinite(startMs) ||
        !Number.isFinite(endMs) ||
        startMs < 0 ||
        endMs <= startMs,
    )
  )
    throw new Error(`Invalid clip: ${id ?? "no ID"}`);
  ids.add(id);
}

const selected = values.clip
  ? clips.filter(({ id }) => values.clip.includes(id))
  : clips;
if (values.clip?.some((id) => !ids.has(id)))
  throw new Error("A specified clip ID is missing from the manifest.");
const browser = await chromium.launch({
  channel: "chrome",
  headless: !values.headed,
  args: [
    "--enable-unsafe-webgpu",
    "--autoplay-policy=no-user-gesture-required",
  ],
});

const results = [];
try {
  for (const clip of selected) {
    const exerciseName = exercises.find(({ id }) => id === clip.exercise).name;
    try {
      if (
        clip.mediaSha256 &&
        sha256(await readFile(clip.mediaPath)) !== clip.mediaSha256
      )
        throw new Error(
          `Video hash does not match the manifest: ${clip.mediaPath}`,
        );
      const replay = await replayClip(browser, {
        clip,
        appUrl: appUrl.href,
        exerciseName,
      });
      if (
        clip.completionTimesMs.at(-1) > replay.durationMs ||
        clip.trackingLoss.some(({ endMs }) => endMs > replay.durationMs)
      )
        throw new Error(
          `Labels exceed the ${replay.durationMs} ms clip duration.`,
        );
      const result = scoreReplay(clip, replay, eventToleranceMs);
      results.push(result);
      console.log(
        `${clip.id}: ${result.actualCount}/${result.expectedCount} reps, ${result.missedMs.length} missed, ${result.extraMs.length} extra${result.passed ? " (pass)" : " (fail)"}`,
      );
    } catch (error) {
      results.push({
        id: clip.id,
        exercise: clip.exercise,
        expectedCount: clip.expectedCount,
        error: error.message,
      });
      console.error(`${clip.id}: ${error.message}`);
    }
  }
} finally {
  await browser.close();
}

const summary = summarizeReplays(results);
const output = values.report ?? `output/rep-benchmark/${split}-results.json`;
await mkdir(dirname(output), { recursive: true });
await writeFile(
  output,
  `${JSON.stringify(
    {
      label: values.label,
      manifest: values.manifest,
      manifestSha256: sha256(manifestFile),
      split,
      eventToleranceMs,
      selectedClips: selected.length,
      manifestClips: clips.length,
      browser: browser.version(),
      summary,
      results,
    },
    null,
    2,
  )}\n`,
);
console.table({ ...summary.byExercise, overall: summary.overall });
console.log(`Replay report saved to ${output}`);
if (summary.overall.passed !== selected.length) process.exitCode = 1;
