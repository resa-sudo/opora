import { expect, it } from "vitest";
import { evaluate, matchPhases, type EvaluationCase } from "./evaluation";
const marks = (start: number) => ({ start, bottom: start + 1, end: start + 2 });
const sample = (): EvaluationCase => ({
  clipId: "clip-01",
  participantId: "p01",
  split: "test",
  reference: { usable: true, reps: [marks(1), marks(4), marks(7)] },
  report: {
    version: "test-only",
    source: "video",
    duration: 12,
    status: "ready",
    reps: [marks(1.2), marks(7.1), marks(10)],
  },
});
it("matches by interval rather than shifting phase errors after a missed repetition", () => {
  const c = sample();
  expect(matchPhases(c.reference.reps, c.report.reps)).toEqual([
    [0, 0],
    [2, 1],
  ]);
  const metrics = evaluate([c]).splits[2];
  expect(metrics.exactCount.value).toBe(1); // Equal totals do not mean correct detection.
  expect(metrics.repetitionRecall.value).toBeCloseTo(2 / 3);
  expect(metrics.repetitionPrecision.value).toBeCloseTo(2 / 3);
  expect(metrics.phaseMeanAbsoluteErrorSeconds.bottom).toBeCloseTo(0.15);
  expect(metrics.phaseMeanAbsoluteErrorSeconds.matchedRepetitions).toBe(2);
});
it("includes rejected usable clips in count error and keeps false acceptance separate", () => {
  const a = sample();
  a.report = { ...a.report, status: "rejected", reps: [] };
  const b = sample();
  b.clipId = "clip-02";
  b.reference = { usable: false, reps: [] };
  const m = evaluate([a, b]).splits[2];
  expect(m.countMeanAbsoluteError.value).toBe(3);
  expect(m.falseRejection).toEqual({ numerator: 1, denominator: 1, value: 1 });
  expect(m.falseAcceptance.value).toBe(1);
  expect(m.phaseMeanAbsoluteErrorSeconds.start).toBeNull();
});
it("rejects leakage across participants, demos, empty batches and malformed timing", () => {
  const c = sample(),
    other = { ...sample(), clipId: "clip-02", split: "development" as const };
  expect(() => evaluate([c, other])).toThrow("разные выборки");
  expect(() => evaluate([])).toThrow("Измерений пока нет");
  expect(() =>
    evaluate([{ ...c, report: { ...c.report, source: "demo" } }]),
  ).toThrow("Учебное демо");
  expect(() =>
    evaluate([
      {
        ...c,
        reference: { usable: true, reps: [{ start: 4, bottom: 3, end: 5 }] },
      },
    ]),
  ).toThrow("разметка");
});
