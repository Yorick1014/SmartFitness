import { resolve } from "node:path";

const mediaRoute = "**/__rep_benchmark_media";

async function installRecordedCamera() {
  const response = await fetch("/__rep_benchmark_media");
  if (!response.ok)
    throw new Error(`Video request failed (${response.status})`);
  const media = await response.blob();
  const source = document.createElement("video");
  source.muted = true;
  source.playsInline = true;
  await new Promise((resolve, reject) => {
    source.addEventListener("seeked", resolve, { once: true });
    source.addEventListener(
      "loadeddata",
      () => {
        // Chrome can report loadeddata before the paused frame can be drawn.
        source.currentTime = 0;
      },
      { once: true },
    );
    source.addEventListener(
      "error",
      () => reject(new Error(source.error?.message)),
      { once: true },
    );
    source.src = URL.createObjectURL(media);
  });

  const canvas = document.createElement("canvas");
  canvas.width = source.videoWidth;
  canvas.height = source.videoHeight;
  const context = canvas.getContext("2d", { alpha: false });

  // Keep sending the first picture while the app checks framing and counts down.
  function draw() {
    context.drawImage(source, 0, 0);
    requestAnimationFrame(draw);
  }
  draw();
  Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
    configurable: true,
    value: async ({ video }) => {
      if (!video) throw new Error("The replay only provides a camera stream");
      return canvas.captureStream(30);
    },
  });
  window.repBenchmarkSource = source;
}

function monitorWorkout() {
  const source = window.repBenchmarkSource;
  const count = document.querySelector(
    '[aria-label="Workout repetition progress"]',
  );
  const stage = document.querySelector(".workout-stage");
  const result = { actualCount: 0, repTimesMs: [], tracking: [], prompts: [] };

  function readScreen() {
    const timeMs = Math.round(source.currentTime * 1000);
    const value = Number(count.getAttribute("aria-valuenow"));
    for (let rep = result.actualCount; rep < value; rep++)
      result.repTimesMs.push(timeMs);
    result.actualCount = value;

    const state = stage.querySelector(".tracking-bar")?.classList[1];
    if (state && result.tracking.at(-1)?.state !== state)
      result.tracking.push({ timeMs, state });

    const prompt = stage.querySelector(".tracking-prompt")?.textContent;
    if (prompt && result.prompts.at(-1)?.prompt !== prompt)
      result.prompts.push({ timeMs, prompt });
  }

  readScreen();
  const observer = new MutationObserver(readScreen);
  observer.observe(stage, {
    attributes: true,
    childList: true,
    characterData: true,
    subtree: true,
  });
  window.repBenchmarkReadout = () => {
    readScreen();
    observer.disconnect();
    return result;
  };
}

export async function loadRecordedCamera(page, appUrl, mediaPath) {
  const url = new URL(appUrl);
  if (!["127.0.0.1", "localhost", "[::1]"].includes(url.hostname))
    throw new Error("Serve SmartFitness on localhost to replay local videos.");
  await page.route(mediaRoute, (route) =>
    route.fulfill({ path: resolve(mediaPath) }),
  );
  await page.goto(url.href);
  await page.evaluate(installRecordedCamera);
}

export async function startRecordedWorkout(page) {
  await page.getByRole("button", { name: "Check camera", exact: true }).click();
  await page
    .getByRole("button", { name: "Enable camera", exact: true })
    .click();

  // A clip must start with usable full-body framing, just as a live workout does.
  try {
    await page
      .locator(".readiness-detection")
      .filter({
        hasText:
          /Ready to track|More than one person|Adjust your camera position|Full body needed|No body detected|Camera unavailable/,
      })
      .waitFor({ timeout: 25_000 });
    await page
      .getByRole("button", { name: "Start workout", exact: true })
      .click({ timeout: 3_000 });
  } catch {
    const status = await page
      .locator(".readiness-camera [role='status']")
      .allTextContents();
    throw new Error(`Camera never became ready. ${status.join(" ")}`);
  }
  const countdown = page.getByText("GET READY", { exact: true });
  await countdown.waitFor();
  await countdown.waitFor({ state: "hidden" });
}

export async function replayClip(browser, { clip, appUrl, exerciseName }) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    await loadRecordedCamera(page, appUrl, clip.mediaPath);
    await page
      .getByRole("button", { name: `Set up ${exerciseName}`, exact: true })
      .click();
    await page.getByRole("spinbutton", { name: "Reps / set" }).fill("100");
    await startRecordedWorkout(page);
    await page.evaluate(monitorWorkout);

    const source = await page.evaluate(async () => {
      const video = window.repBenchmarkSource;
      await video.play();
      return {
        durationMs: Math.round(video.duration * 1000),
        width: video.videoWidth,
        height: video.videoHeight,
      };
    });
    await page.waitForFunction(
      () => window.repBenchmarkSource.ended,
      undefined,
      {
        timeout: source.durationMs + 10_000,
      },
    );
    // Allow the last video frame already in the inference queue to reach the UI.
    await page.waitForTimeout(300);
    return {
      ...source,
      ...(await page.evaluate(() => window.repBenchmarkReadout())),
    };
  } finally {
    await page.close();
  }
}
