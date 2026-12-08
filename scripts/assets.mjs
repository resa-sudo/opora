import { mkdir, cp, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
await mkdir("public/vendor", { recursive: true });
await mkdir("public/models", { recursive: true });
await cp("node_modules/@mediapipe/tasks-vision/wasm", "public/vendor/wasm", {
  recursive: true,
});
await cp(
  "node_modules/@mediapipe/tasks-vision/vision_bundle.js",
  "public/vendor/vision_bundle.js",
);
await cp(
  "node_modules/@mediapipe/tasks-vision/LICENSE",
  "public/vendor/LICENSE",
);
await cp("node_modules/@mediapipe/tasks-vision/NOTICE", "public/vendor/NOTICE");
const url =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";
const path = "public/models/pose_landmarker_lite.task";
let data;
try {
  data = await readFile(path);
} catch {
  const response = await fetch(url);
  if (!response.ok)
    throw new Error("Model download failed: " + response.status);
  data = Buffer.from(await response.arrayBuffer());
  if (data.length < 1000000) throw new Error("Unexpected model response");
  await writeFile(path, data);
}
const sha256 = createHash("sha256").update(data).digest("hex");
const manifestPath = "scripts/model-manifest.json";
try {
  const expected = JSON.parse(await readFile(manifestPath, "utf8"));
  if (expected.sha256 !== sha256) throw new Error("Model checksum mismatch");
} catch (e) {
  if (e.code !== "ENOENT") throw e;
  await writeFile(
    manifestPath,
    JSON.stringify({ url, sha256, bytes: data.length }, null, 2) + "\n",
  );
}
console.log("Local MediaPipe assets ready; model SHA256: " + sha256);
