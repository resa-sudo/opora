import { describe, it, expect } from "vitest";
import { analyze, angle, inspect } from "./analysis";
import { demoFrames } from "./demo";
describe("squat temporal analysis", () => {
  it("counts five complete synthetic cycles", () => {
    const r = analyze(demoFrames(), "demo", 30);
    expect(r.reps).toHaveLength(5);
    expect(r.coverage).toBe(1);
    expect(r.reps.every((x) => x.start < x.bottom && x.bottom < x.end)).toBe(
      true,
    );
  });
  it("does not count a static pose", () => {
    const f = demoFrames()[0];
    expect(
      analyze(
        Array.from({ length: 100 }, (_, i) => ({ ...f, t: i / 10 })),
        "video",
        10,
      ).reps,
    ).toHaveLength(0);
  });
  it("rejects empty and unobservable inputs", () => {
    expect(analyze([], "video", 3).status).toBe("rejected");
    const f = demoFrames().map((x) => ({ ...x, people: 0, points: [] }));
    expect(analyze(f, "video", 30).reps).toHaveLength(0);
    expect(analyze(f, "video", 30).coverage).toBe(0);
  });
  it("does not bridge occlusion into a completed repetition", () => {
    const f = demoFrames()
      .filter((f) => f.t < 6)
      .map((f) => (f.t > 2 && f.t < 4 ? { ...f, points: [], people: 0 } : f));
    expect(analyze(f, "video", 6).reps).toHaveLength(0);
  });
  it("refuses multiple people", () => {
    const r = analyze(
      demoFrames().map((f) => ({ ...f, people: 2 })),
      "video",
      30,
    );
    expect(r.status).toBe("rejected");
    expect(r.reps).toHaveLength(0);
  });
  it("rejects a frontal shoulder projection", () => {
    const f = structuredClone(demoFrames()[0]);
    f.points[11].x = 0.2;
    f.points[12].x = 0.8;
    expect(inspect(f, 0).reason).toBe("Нужен ракурс сбоку");
  });
  it("does not count a partial descending repetition", () => {
    expect(
      analyze(
        demoFrames().filter((f) => f.t < 3.7),
        "video",
        3.7,
      ).reps,
    ).toHaveLength(0);
  });
  it("scales phase timing by timestamps, not frame indices", () => {
    const normal = analyze(demoFrames(), "video", 30);
    const slow = analyze(
      demoFrames().map((f) => ({ ...f, t: f.t * 1.5 })),
      "video",
      45,
    );
    expect(slow.reps).toHaveLength(normal.reps.length);
    expect(slow.reps[0].ascent).toBeCloseTo(normal.reps[0].ascent * 1.5, 4);
  });
  it("uses pixel aspect ratio for angles", () => {
    expect(
      angle({ x: 0.5, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 1 }, 1920, 1080),
    ).toBeCloseTo(90);
    expect(
      angle({ x: 1, y: 1 }, { x: 0, y: 0 }, { x: 1, y: 0 }, 200, 100),
    ).toBeCloseTo(26.565, 2);
  });
  it("rejects missing feet even when the knee is visible", () => {
    const f = structuredClone(demoFrames()[0]);
    f.points[31].visibility = 0;
    expect(inspect(f, 0).angle).toBeNull();
  });
});
