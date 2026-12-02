import assert from "node:assert/strict";
import { chromium } from "playwright";
import { loadRecordedCamera, startRecordedWorkout } from "./browser.mjs";

const appUrl = process.argv[2] ?? "http://127.0.0.1:4173/";
const mediaPath = "output/rep-benchmark/clips/dev-squats-02.mp4";
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--enable-unsafe-webgpu",
    "--autoplay-policy=no-user-gesture-required",
  ],
});

async function checkTransition(setup, waitForTransition) {
  const page = await browser.newPage();
  try {
    await loadRecordedCamera(page, appUrl, mediaPath);
    await setup(page);
    await startRecordedWorkout(page);
    await page.evaluate(() => window.repBenchmarkSource.play());
    await waitForTransition(page);
    const count = page.getByRole("progressbar", {
      name: "Workout repetition progress",
    });
    assert.equal(await count.getAttribute("aria-valuenow"), "1");
  } finally {
    await page.close();
  }
}

try {
  await checkTransition(
    async (page) => {
      await page
        .getByRole("button", { name: "Set up Squats", exact: true })
        .click();
      await page
        .getByRole("spinbutton", { name: "Sets", exact: true })
        .fill("2");
      await page
        .getByRole("spinbutton", { name: "Reps / set", exact: true })
        .fill("1");
      await page
        .getByRole("spinbutton", { name: "Rest · sec", exact: true })
        .fill("30");
    },
    async (page) => {
      await page
        .getByRole("heading", { name: "Rest", exact: true })
        .waitFor({ timeout: 12_000 });
      await page.getByText("SET 1 COMPLETE", { exact: true }).waitFor();
    },
  );
  console.log("A recorded squat met the set target and started rest.");

  await checkTransition(
    async (page) => {
      await page
        .getByRole("button", { name: "Build a series", exact: true })
        .click();
      await page
        .getByRole("button", { name: "+ Add exercise", exact: true })
        .click();
      await page.getByRole("button", { name: /^Squats/ }).click();
      await page.getByRole("button", { name: /^Push-ups/ }).click();
      await page
        .getByRole("spinbutton", { name: "Squats repetitions" })
        .fill("1");
      await page
        .getByRole("spinbutton", { name: "Rest · sec", exact: true })
        .fill("0");
    },
    async (page) => {
      await page
        .getByRole("heading", { name: "Push-ups", exact: true })
        .waitFor({ timeout: 12_000 });
      await page.getByText("Move 2 of 2", { exact: true }).waitFor();
    },
  );
  console.log(
    "A recorded squat met the move target and advanced the zero-rest series.",
  );
} finally {
  await browser.close();
}
