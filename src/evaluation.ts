export type PhaseMark = { start: number; bottom: number; end: number };
export type EvaluationCase = {
  clipId: string;
  participantId: string;
  split: "development" | "validation" | "test";
  reference: { usable: boolean; reps: PhaseMark[] };
  report: {
    version: string;
    source: string;
    duration: number;
    status: string;
    reps: PhaseMark[];
  };
};
const mean = (a: number[]) =>
  a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const ratio = (n: number, d: number) => ({
  numerator: n,
  denominator: d,
  value: d ? n / d : null,
});
const overlap = (a: PhaseMark, b: PhaseMark) =>
  Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start)) /
  (Math.max(a.end, b.end) - Math.min(a.start, b.start));

// Monotonic one-to-one matching by interval IoU, with an explicit 0.3 floor.
// Missing/extra repetitions cannot shift every subsequent phase comparison.
export function matchPhases(expected: PhaseMark[], actual: PhaseMark[]) {
  const scores = Array.from({ length: expected.length + 1 }, () =>
    Array(actual.length + 1).fill(0),
  );
  for (let i = 1; i <= expected.length; i++)
    for (let j = 1; j <= actual.length; j++) {
      const iou = overlap(expected[i - 1], actual[j - 1]);
      scores[i][j] = Math.max(
        scores[i - 1][j],
        scores[i][j - 1],
        iou >= 0.3 ? scores[i - 1][j - 1] + iou : -Infinity,
      );
    }
  const pairs: [number, number][] = [];
  let i = expected.length,
    j = actual.length;
  while (i && j) {
    const iou = overlap(expected[i - 1], actual[j - 1]);
    if (
      iou >= 0.3 &&
      Math.abs(scores[i][j] - scores[i - 1][j - 1] - iou) < 1e-8
    ) {
      pairs.push([--i, --j]);
    } else if (scores[i - 1][j] >= scores[i][j - 1]) i--;
    else j--;
  }
  return pairs.reverse();
}
export function validateCases(
  input: unknown,
): asserts input is EvaluationCase[] {
  if (!Array.isArray(input) || !input.length)
    throw new Error(
      "Нужна непустая выборка с ручной разметкой. Измерений пока нет.",
    );
  const clips = new Set<string>(),
    participants = new Map<string, string>();
  const marks = (value: unknown, duration: number) =>
    Array.isArray(value) &&
    value.every(
      (r, i) =>
        r &&
        [r.start, r.bottom, r.end].every(Number.isFinite) &&
        r.start >= 0 &&
        r.start < r.bottom &&
        r.bottom < r.end &&
        r.end <= duration &&
        (!i || value[i - 1].end <= r.start),
    );
  for (const c of input) {
    if (
      !c ||
      typeof c.clipId !== "string" ||
      !c.clipId.trim() ||
      typeof c.participantId !== "string" ||
      !c.participantId.trim() ||
      !["development", "validation", "test"].includes(c.split)
    )
      throw new Error("Нужны clipId, обезличенный participantId и split.");
    if (clips.has(c.clipId)) throw new Error(`Повторный clipId: ${c.clipId}`);
    clips.add(c.clipId);
    if (
      participants.has(c.participantId) &&
      participants.get(c.participantId) !== c.split
    )
      throw new Error(`Участник ${c.participantId} попал в разные выборки.`);
    participants.set(c.participantId, c.split);
    const r = c.report;
    if (
      !r ||
      typeof r.version !== "string" ||
      !["video", "camera"].includes(r.source) ||
      !Number.isFinite(r.duration) ||
      r.duration <= 0 ||
      !["ready", "limited", "rejected"].includes(r.status) ||
      !marks(r.reps, r.duration)
    )
      throw new Error(
        `Некорректный отчёт: ${c.clipId}. Учебное демо не является измерением.`,
      );
    if (
      !c.reference ||
      typeof c.reference.usable !== "boolean" ||
      !marks(c.reference.reps, r.duration)
    )
      throw new Error(`Некорректная ручная разметка: ${c.clipId}`);
    if (!c.reference.usable && c.reference.reps.length)
      throw new Error(
        `Непригодная запись ${c.clipId} должна иметь пустую разметку повторений.`,
      );
    if (r.status === "rejected" && r.reps.length)
      throw new Error(`Отказ ${c.clipId} не должен содержать повторения.`);
  }
  if (new Set(input.map((c) => c.report.version)).size > 1)
    throw new Error("Не смешивай разные версии алгоритма в одной оценке.");
}
export function evaluate(input: unknown) {
  validateCases(input);
  return {
    algorithmVersion: input[0].report.version,
    method:
      "Per split; interval IoU >= 0.3; phases only on matched repetitions in manually usable clips.",
    limitations:
      "No injury/technique assessment; no warning accuracy or device latency measurements. Small samples need uncertainty analysis before generalization.",
    splits: ["development", "validation", "test"].map((split) => {
      const cases = input.filter((c) => c.split === split);
      const usable = cases.filter((c) => c.reference.usable),
        unusable = cases.filter((c) => !c.reference.usable);
      const errors = {
        start: [] as number[],
        bottom: [] as number[],
        end: [] as number[],
      };
      let matched = 0,
        expected = 0,
        predicted = 0;
      const clips = usable.map((c) => {
        const pairs = matchPhases(c.reference.reps, c.report.reps);
        matched += pairs.length;
        expected += c.reference.reps.length;
        predicted += c.report.reps.length;
        for (const [a, b] of pairs)
          for (const field of ["start", "bottom", "end"] as const)
            errors[field].push(
              Math.abs(c.reference.reps[a][field] - c.report.reps[b][field]),
            );
        return {
          clipId: c.clipId,
          countError: c.report.reps.length - c.reference.reps.length,
          matched: pairs.length,
        };
      });
      return {
        split,
        clips: cases.length,
        participants: new Set(cases.map((c) => c.participantId)).size,
        countMeanAbsoluteError: {
          value: mean(clips.map((c) => Math.abs(c.countError))),
          denominator: clips.length,
        },
        exactCount: ratio(
          clips.filter((c) => c.countError === 0).length,
          clips.length,
        ),
        repetitionPrecision: ratio(matched, predicted),
        repetitionRecall: ratio(matched, expected),
        phaseMeanAbsoluteErrorSeconds: {
          start: mean(errors.start),
          bottom: mean(errors.bottom),
          end: mean(errors.end),
          matchedRepetitions: matched,
        },
        falseRejection: ratio(
          usable.filter((c) => c.report.status === "rejected").length,
          usable.length,
        ),
        falseAcceptance: ratio(
          unusable.filter((c) => c.report.status !== "rejected").length,
          unusable.length,
        ),
        perClip: clips,
      };
    }),
  };
}
