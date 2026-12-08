import type { Frame, Point, Report, Sample, Rep } from "./types";
import { bestSide, framing, SIDES } from "./framing";
export const VERSION = "squat-side-v0.2.0";
export const LIMIT_SECONDS = 60;
export function angle(
  a: Point,
  b: Point,
  c: Point,
  width: number,
  height: number,
) {
  const ax = (a.x - b.x) * width,
    ay = (a.y - b.y) * height,
    cx = (c.x - b.x) * width,
    cy = (c.y - b.y) * height;
  const denominator = Math.hypot(ax, ay) * Math.hypot(cx, cy);
  return denominator < 1e-8
    ? NaN
    : (Math.acos(Math.max(-1, Math.min(1, (ax * cx + ay * cy) / denominator))) *
        180) /
        Math.PI;
}
export function inspect(frame: Frame, side: number): Sample {
  const { points: p, t, width: w, height: h } = frame;
  const reject = (reason: string): Sample => ({
    t,
    angle: null,
    reason,
    points: p,
  });
  const check = framing(frame, side);
  if (check.reason) return reject(check.reason);
  const [, hip, knee, ankle] = SIDES[side];
  const a = angle(p[hip], p[knee], p[ankle], w, h);
  if (!Number.isFinite(a)) return reject("Не удалось измерить движение");
  return { t, angle: a, reason: null, points: p };
}
export function analyze(
  frames: Frame[],
  source: Report["source"],
  duration: number,
): Report {
  // Lock the best visible side at the start; never switch limbs mid-rep.
  const usable = frames.find((f) => framing(f).ready);
  const side = usable ? bestSide(usable) : 0;
  const samples = frames.map((f) => inspect(f, side));
  const issues: Record<string, number> = {};
  samples.forEach((s) => {
    if (s.reason) issues[s.reason] = (issues[s.reason] ?? 0) + 1;
  });
  const reps: Rep[] = [];
  let start: number | null = null,
    bottom = 0,
    minAngle = 180,
    bent = false,
    lastGood = -Infinity;
  const recent: number[] = [];
  for (const sample of samples) {
    if (sample.angle === null) {
      start = null;
      bent = false;
      recent.length = 0;
      continue;
    }
    if (sample.t - lastGood > 0.45) {
      start = null;
      bent = false;
      recent.length = 0;
    }
    lastGood = sample.t;
    recent.push(sample.angle);
    if (recent.length > 3) recent.shift();
    const a = [...recent].sort((a, b) => a - b)[Math.floor(recent.length / 2)];
    if (start === null) {
      if (a >= 155) {
        start = sample.t;
        minAngle = a;
        bottom = sample.t;
      }
      continue;
    }
    if (!bent && a >= 155) {
      start = sample.t;
      minAngle = a;
      bottom = sample.t;
      continue;
    }
    if (a < minAngle) {
      minAngle = a;
      bottom = sample.t;
    }
    if (a < 125) bent = true;
    if (bent && a >= 155) {
      const length = sample.t - start;
      if (
        length >= 0.8 &&
        length <= 15 &&
        bottom - start >= 0.2 &&
        sample.t - bottom >= 0.2
      ) {
        reps.push({
          id: reps.length + 1,
          start,
          bottom,
          end: sample.t,
          minAngle,
          descent: bottom - start,
          ascent: sample.t - bottom,
        });
      }
      start = sample.t;
      bent = false;
      minAngle = a;
      bottom = sample.t;
    }
    if (sample.t - start > 15) {
      start = null;
      bent = false;
    }
  }
  const coverage = samples.length
    ? samples.filter((s) => s.angle !== null).length / samples.length
    : 0;
  const status =
    coverage < 0.6
      ? "rejected"
      : reps.length === 0 || coverage < 0.85
        ? "limited"
        : "ready";
  return {
    id: crypto.randomUUID(),
    created: new Date().toISOString(),
    source,
    duration,
    coverage,
    reps: status === "rejected" ? [] : reps,
    samples,
    issues,
    status,
    version: VERSION,
  };
}
export function observation(report: Report) {
  if (report.status === "rejected")
    return "Недостаточно видимых данных. Переставь камеру и попробуй снова.";
  if (!report.reps.length)
    return "Завершённые повторения не найдены. Начни и закончи подход стоя; проверь боковой ракурс.";
  const comparison = compareGroups(report);
  if (!comparison.available) return comparison.reason;
  const { first, last } = comparison;
  const change = (last.ascent - first.ascent) / first.ascent;
  if (change > 0.25)
    return "В конце подхода подъёмы заняли больше времени. Сравни группы повторений ниже: изменение темпа само по себе не означает ошибку.";
  if (Math.abs(last.minAngle - first.minAngle) > 12)
    return "В начале и конце отличается видимый угол колена в нижней точке. Проверь выбранные повторения и неподвижность камеры.";
  return "Выраженного различия в среднем темпе подъёма между группами не найдено. Это не оценка правильности техники.";
}

export const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b),
    n = sorted.length;
  return n
    ? (sorted[Math.floor((n - 1) / 2)] + sorted[Math.floor(n / 2)]) / 2
    : 0;
};
export function compareGroups(report: Report) {
  if (report.status !== "ready")
    return {
      available: false as const,
      reason:
        "Для общего сравнения слишком много пропусков. Можно просмотреть отдельные распознанные повторения.",
    };
  const usable = report.reps.filter((r) => {
    const samples = report.samples.filter(
      (s) => s.t >= r.start && s.t <= r.end,
    );
    return (
      samples.length >= 3 &&
      samples.every(
        (s, i) => s.angle !== null && (!i || s.t - samples[i - 1].t <= 0.45),
      )
    );
  });
  if (usable.length < 4)
    return {
      available: false as const,
      reason:
        "Для сравнения начала и конца нужны хотя бы четыре полных повторения без пропусков: по два в каждой группе.",
    };
  const size = Math.min(3, Math.floor(usable.length / 2));
  const group = (reps: Rep[]) => {
    const ascent = median(reps.map((r) => r.ascent));
    return {
      reps,
      ascent,
      descent: median(reps.map((r) => r.descent)),
      minAngle: median(reps.map((r) => r.minAngle)),
      representative: reps.reduce((a, b) =>
        Math.abs(a.ascent - ascent) <= Math.abs(b.ascent - ascent) ? a : b,
      ),
    };
  };
  return {
    available: true as const,
    first: group(usable.slice(0, size)),
    last: group(usable.slice(-size)),
  };
}
