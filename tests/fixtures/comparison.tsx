// Test-only harness. The image is a generated counter, never a training recording.
import React from "react";
import { createRoot } from "react-dom/client";
import { Comparison } from "../../src/Comparison";
import { analyze } from "../../src/analysis";
import { demoFrames } from "../../src/demo";
import "../../src/styles.css";

const canvas = document.createElement("canvas");
canvas.width = 480;
canvas.height = 480;
const context = canvas.getContext("2d")!;
const stream = canvas.captureStream(20);
const recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
const chunks: Blob[] = [];
recorder.ondataavailable = (e) => chunks.push(e.data);
recorder.onstop = () => {
  const report = analyze(demoFrames(), "demo", 30);
  const scale = 0.16;
  report.duration *= scale;
  report.samples.forEach((s) => (s.t *= scale));
  report.reps.forEach((r) => {
    r.start *= scale;
    r.bottom *= scale;
    r.end *= scale;
    r.ascent *= scale;
    r.descent *= scale;
  });
  createRoot(document.getElementById("test")!).render(
    <Comparison
      report={report}
      url={URL.createObjectURL(new Blob(chunks, { type: "video/webm" }))}
      width={480}
      height={480}
    />,
  );
};
recorder.start();
let n = 0;
const interval = setInterval(() => {
  context.fillStyle = "#244b43";
  context.fillRect(0, 0, 480, 480);
  context.fillStyle = "#ead271";
  context.font = "32px sans-serif";
  context.fillText("TEST VIDEO " + ++n, 30, 240);
}, 50);
setTimeout(() => {
  recorder.stop();
  clearInterval(interval);
  stream.getTracks().forEach((t) => t.stop());
}, 5100);
