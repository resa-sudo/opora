import type { Frame, Point } from "./types";
// Synthetic geometry for exploring the UI; never presented as detected video.
export function demoFrames(): Frame[] {
  const result: Frame[] = [];
  for (let i = 0; i <= 300; i++) {
    const t = i / 10,
      cycle = Math.max(0, Math.min(4, Math.floor((t - 1) / 5.5)));
    const phase = t < 1 || t > 28.5 ? 0 : ((t - 1) % 5.5) / 5.5;
    const depth =
      phase < 0.08 || phase > 0.94
        ? 0
        : Math.pow(Math.sin(((phase - 0.08) / 0.86) * Math.PI), 2);
    const a = ((177 - depth * (cycle >= 3 ? 74 : 88)) * Math.PI) / 180;
    const knee = { x: 0.58, y: 0.68, visibility: 1 };
    const ankle = { x: 0.5, y: 0.9, visibility: 1 };
    const leg = Math.hypot(ankle.x - knee.x, ankle.y - knee.y);
    const theta = Math.atan2(ankle.y - knee.y, ankle.x - knee.x) + a;
    const hip = {
      x: knee.x + Math.cos(theta) * leg,
      y: knee.y + Math.sin(theta) * leg,
      visibility: 1,
    };
    const shoulder = {
      x: hip.x + 0.03 + depth * 0.12,
      y: hip.y - 0.24,
      visibility: 1,
    };
    const p: Point[] = Array.from({ length: 33 }, () => ({
      ...shoulder,
      visibility: 1,
    }));
    for (const off of [0, 1]) {
      const dx = off * 0.012;
      p[11 + off] = { ...shoulder, x: shoulder.x + dx };
      p[23 + off] = { ...hip, x: hip.x + dx };
      p[25 + off] = { ...knee, x: knee.x + dx };
      p[27 + off] = { ...ankle, x: ankle.x + dx };
      p[29 + off] = { x: 0.48 + dx, y: 0.91, visibility: 1 };
      p[31 + off] = { x: 0.59 + dx, y: 0.91, visibility: 1 };
      p[13 + off] = { x: shoulder.x + 0.1, y: shoulder.y + 0.1, visibility: 1 };
      p[15 + off] = {
        x: shoulder.x + 0.2,
        y: shoulder.y + 0.04,
        visibility: 1,
      };
    }
    p[0] = { x: shoulder.x + 0.02, y: shoulder.y - 0.07, visibility: 1 };
    result.push({ t, points: p, people: 1, width: 720, height: 720 });
  }
  return result;
}
