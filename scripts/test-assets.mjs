import { mkdir, writeFile } from "node:fs/promises";
await mkdir(".test-assets", { recursive: true });
const response = await fetch(
  "https://storage.googleapis.com/mediapipe-assets/pose.jpg",
);
if (!response.ok)
  throw new Error("Test image download failed: " + response.status);
await writeFile(
  ".test-assets/pose.jpg",
  Buffer.from(await response.arrayBuffer()),
);
console.log(
  "Official MediaPipe pose test image downloaded for inference smoke test only.",
);
