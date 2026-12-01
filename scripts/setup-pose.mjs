import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, mkdtemp, rename, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { pipeline } from "node:stream/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const modelDirectory = fileURLToPath(
  new URL("../public/models/", import.meta.url),
);
const destination = path.join(modelDirectory, "rtmo-l.onnx");
const expected =
  "090096ca90f29163cc4f67137dcc0cd4b2ee95ea0af11764fbfda88dd2ae1140";
const archiveUrl =
  "https://download.openmmlab.com/mmpose/v1/projects/rtmo/onnx_sdk/rtmo-l_16xb16-600e_body7-640x640-b37118ce_20231211.zip";

async function sha256(file) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest("hex");
}

async function extract(archive, output) {
  const unzip = spawn("unzip", ["-p", archive, "end2end.onnx"], {
    stdio: ["ignore", "pipe", "inherit"],
  });
  const done = new Promise((resolve, reject) => {
    unzip.on("error", reject);
    unzip.on("close", (code) => {
      if (code === 0) resolve();
      else
        reject(new Error("Could not extract end2end.onnx from the archive."));
    });
  });
  await Promise.all([done, pipeline(unzip.stdout, createWriteStream(output))]);
}

async function setup() {
  if ((await sha256(destination).catch(() => null)) === expected) {
    console.log("RTMO-L is ready.");
    return;
  }
  if (process.argv[2] === "--check") {
    throw new Error(
      "Run npm run setup:pose to install the verified camera model.",
    );
  }
  await mkdir(modelDirectory, { recursive: true });
  const temp = await mkdtemp(path.join(modelDirectory, ".setup-"));
  try {
    const archive = process.argv[2]
      ? path.resolve(process.argv[2])
      : path.join(temp, "rtmo-l.zip");
    if (!process.argv[2]) {
      console.log("Downloading the RTMO-L archive (about 156 MiB)...");
      const response = await fetch(archiveUrl, {
        signal: AbortSignal.timeout(180_000),
      });
      if (!response.ok)
        throw new Error(`Download failed with HTTP ${response.status}.`);
      await pipeline(response.body, createWriteStream(archive));
    }
    const output = path.join(temp, "rtmo-l.onnx");
    await extract(archive, output);
    if ((await sha256(output)) !== expected)
      throw new Error(
        "The extracted model did not match the expected SHA-256.",
      );
    await rename(output, destination);
    console.log("RTMO-L is ready.");
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

setup().catch((error) => {
  console.error(`Pose setup failed. ${error.message}`);
  process.exitCode = 1;
});
