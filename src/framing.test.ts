import { describe, expect, it } from "vitest";
import { advanceGate, bestSide, framing, newGate } from "./framing";
import { demoFrames } from "./demo";
import { analyze, compareGroups } from "./analysis";

describe("camera readiness", () => {
  it("requires two seconds of visibility and a separate three second countdown", () => {
    let gate = newGate();
    for (let i = 0; i <= 19; i++) gate = advanceGate(gate, i / 10, true);
    expect(gate.mode).toBe("setup");
    gate = advanceGate(gate, 2, true);
    expect(gate).toMatchObject({ mode: "countdown", remaining: 3 });
    for (let i = 21; i <= 49; i++) gate = advanceGate(gate, i / 10, true);
    expect(gate.mode).toBe("countdown");
    expect(advanceGate(gate, 5, true).mode).toBe("recording");
  });
  it("resets after occlusion, stalled inference or non-monotonic timestamps", () => {
    const gate = {
      mode: "countdown" as const,
      since: 0,
      last: 3,
      remaining: 2,
    };
    expect(advanceGate(gate, 3.1, false).since).toBeNull();
    expect(advanceGate(gate, 5, true)).toMatchObject({
      mode: "setup",
      since: 5,
    });
    expect(advanceGate(gate, 2, true)).toMatchObject({
      mode: "setup",
      since: 2,
    });
  });
  it("distinguishes cropped feet from uncertain landmarks", () => {
    const f = structuredClone(demoFrames()[0]);
    f.points[31].y = 1.1;
    expect(framing(f, 0).reason).toContain("границу кадра");
    f.points[31].visibility = 0.1;
    expect(framing(f, 0).reason).toContain("Не удаётся увидеть");
    expect(framing(f, 0).checks[2].visible).toBe(false);
  });
  it("selects a complete side and refuses empty or multiple-person frames", () => {
    const f = structuredClone(demoFrames()[0]);
    f.points[31].y = 1.2;
    expect(bestSide(f)).toBe(1);
    expect(framing(f).ready).toBe(true);
    expect(framing({ ...f, people: 0 }).checks.every((c) => !c.visible)).toBe(
      true,
    );
    expect(framing({ ...f, people: 2 }).ready).toBe(false);
  });
});

describe("grouped evidence", () => {
  it("uses disjoint groups, rejects insufficient data and partial reports", () => {
    const report = analyze(demoFrames(), "demo", 30);
    const grouped = compareGroups(report);
    expect(grouped.available).toBe(true);
    if (grouped.available) {
      expect(grouped.first.reps.map((r) => r.id)).toEqual([1, 2]);
      expect(grouped.last.reps.map((r) => r.id)).toEqual([4, 5]);
    }
    expect(
      compareGroups({ ...report, reps: report.reps.slice(0, 3) }).available,
    ).toBe(false);
    expect(compareGroups({ ...report, status: "limited" }).available).toBe(
      false,
    );
  });
  it("excludes a rep with missing samples from the aggregate", () => {
    const report = analyze(demoFrames(), "demo", 30);
    report.samples = report.samples.filter(
      (s) => s.t < report.reps[0].start + 0.2 || s.t > report.reps[0].bottom,
    );
    const grouped = compareGroups(report);
    expect(grouped.available).toBe(true);
    if (grouped.available)
      expect(grouped.first.reps.map((r) => r.id)).toEqual([2, 3]);
  });
  it("uses the median so one ascent outlier does not dominate a three-rep group", () => {
    const frames = demoFrames();
    const report = analyze(
      [...frames, ...frames.map((f) => ({ ...f, t: f.t + 31 }))],
      "demo",
      61,
    );
    report.reps[0].ascent = 10;
    const grouped = compareGroups(report);
    expect(grouped.available).toBe(true);
    if (grouped.available) expect(grouped.first.ascent).toBeCloseTo(1.6);
  });
});
