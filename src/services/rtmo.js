import wasm from "onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url";

const size = 640;
const pixels = size * size;
const detectionThreshold = 0.5;

export async function createRtmoTracker() {
  const adapter = await navigator.gpu?.requestAdapter({
    powerPreference: "high-performance",
  });
  if (!adapter)
    throw new Error(
      "WebGPU is unavailable. Try Chrome with hardware acceleration.",
    );

  const ort = await import("onnxruntime-web/webgpu");
  // Vite's development optimizer relocates the runtime JavaScript.
  ort.env.wasm.wasmPaths = { wasm: new URL(wasm, document.baseURI).href };
  ort.env.wasm.numThreads = 1;
  ort.env.webgpu.adapter = adapter;
  const modelUrl = new URL(
    `${import.meta.env.BASE_URL}models/rtmo-l.onnx`,
    document.baseURI,
  );
  const session = await ort.InferenceSession.create(modelUrl.href, {
    executionProviders: ["webgpu", "wasm"],
  });

  const frame = document.createElement("canvas");
  frame.width = frame.height = size;
  const ctx = frame.getContext("2d", { willReadFrequently: true });
  const bgr = new Float32Array(3 * pixels);
  const input = new ort.Tensor("float32", bgr, [1, 3, size, size]);

  return {
    async estimate(image, width, height) {
      const scale = size / Math.max(width, height);
      const left = (size - width * scale) / 2;
      const top = (size - height * scale) / 2;
      ctx.fillStyle = "#727272";
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(image, left, top, width * scale, height * scale);
      const { data: rgba } = ctx.getImageData(0, 0, size, size);
      // The OpenMMLab export expects BGR channels in the original 0–255 range.
      for (let i = 0; i < pixels; i++) {
        bgr[i] = rgba[i * 4 + 2];
        bgr[i + pixels] = rgba[i * 4 + 1];
        bgr[i + pixels * 2] = rgba[i * 4];
      }
      // Sample the center of the original image, outside the letterbox padding.
      let light = 0;
      for (let row = 1; row <= 8; row++) {
        const y = Math.floor(top + (row * height * scale) / 9);
        for (let column = 1; column <= 8; column++) {
          const x = Math.floor(left + (column * width * scale) / 9);
          const i = 4 * (y * size + x);
          light +=
            0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2];
        }
      }
      light /= 64;
      const { dets, keypoints } = await session.run({ input });
      const people = Array.from(
        { length: dets.dims[1] },
        (_, index) => index,
      ).filter((index) => dets.data[index * 5 + 4] >= detectionThreshold);
      if (people.length !== 1)
        return { joints: null, multiple: people.length > 1, light };

      const count = keypoints.dims[2];
      const joints = Array.from({ length: count }, (_, index) => {
        const offset = (people[0] * count + index) * 3;
        return {
          x: (keypoints.data[offset] - left) / scale,
          y: (keypoints.data[offset + 1] - top) / scale,
          score: keypoints.data[offset + 2],
        };
      });
      return { joints, multiple: false, light };
    },
    release: () => session.release(),
  };
}
