import type { Frame, Point } from "./types";

export const SIDES = [
  [11, 23, 25, 27, 29, 31],
  [12, 24, 26, 28, 30, 32],
];
export const inside = (p: Point | undefined) =>
  !!p &&
  Number.isFinite(p.x) &&
  Number.isFinite(p.y) &&
  p.x > 0.015 &&
  p.x < 0.985 &&
  p.y > 0.015 &&
  p.y < 0.985;
export const visible = (p: Point | undefined) =>
  inside(p) && (p!.visibility ?? 0) >= 0.6;
const distance = (a: Point, b: Point, f: Frame) =>
  Math.hypot((a.x - b.x) * f.width, (a.y - b.y) * f.height);
export function bestSide(frame: Frame): number {
  const score = (side: number) =>
    SIDES[side].reduce(
      (n, i) =>
        n +
        (visible(frame.points[i]) ? 2 : 0) +
        (frame.points[i]?.visibility ?? 0),
      0,
    );
  return score(1) > score(0) ? 1 : 0;
}
export type Framing = {
  ready: boolean;
  reason: string | null;
  cue: string;
  side: number;
  checks: { name: string; visible: boolean }[];
};
export function framing(frame: Frame, side = bestSide(frame)): Framing {
  const p = frame.points;
  const groups = [
    { name: "Плечо и таз", ids: SIDES[side].slice(0, 2) },
    { name: "Колено", ids: SIDES[side].slice(2, 3) },
    { name: "Голеностоп и стопа", ids: SIDES[side].slice(3) },
  ];
  const detected = frame.people === 1 && p.length >= 33;
  const checks = groups.map((g) => ({
    name: g.name,
    visible: detected && g.ids.every((i) => visible(p[i])),
  }));
  const result = (reason: string | null, cue: string): Framing => ({
    ready: !reason,
    reason,
    cue,
    side,
    checks,
  });
  if (frame.people > 1)
    return result("В кадре несколько людей", "Оставь в кадре только себя.");
  if (!detected)
    return result(
      "Тело не распознано",
      "Встань перед камерой целиком, при хорошем освещении.",
    );
  const missing = groups.find((g) => !g.ids.every((i) => visible(p[i])));
  if (missing) {
    const cropped = missing.ids.some(
      (i) => p[i] && (p[i].visibility ?? 0) >= 0.6 && !inside(p[i]),
    );
    const feet = missing === groups[2];
    return result(
      cropped
        ? feet
          ? "Стопа выходит за границу кадра"
          : "Часть тела выходит за границу кадра"
        : `Не удаётся увидеть: ${missing.name.toLowerCase()}`,
      cropped
        ? "Отойди дальше или поправь камеру, чтобы тело и стопы помещались целиком."
        : feet
          ? "Покажи стопы целиком. Проверь, что их не закрывают предметы и нижний край кадра."
          : "Проверь свет и убери то, что закрывает тело. Оставь его в кадре целиком.",
    );
  }
  const torso = distance(p[SIDES[side][0]], p[SIDES[side][1]], frame);
  if (torso < 40)
    return result(
      "Человек слишком далеко",
      "Подойди немного ближе, сохраняя стопы в кадре.",
    );
  if (
    visible(p[11]) &&
    visible(p[12]) &&
    distance(p[11], p[12], frame) / torso > 0.65
  )
    return result(
      "Нужен ракурс сбоку",
      "Повернись боком к камере, чтобы была видна нога от таза до стопы.",
    );
  return result(
    null,
    "Нужные точки видны. Камера должна оставаться неподвижной.",
  );
}

// Engineering readiness gate, not a judgement of exercise technique.
export type Gate = {
  mode: "setup" | "countdown" | "recording";
  since: number | null;
  last: number | null;
  remaining: number;
};
export const newGate = (): Gate => ({
  mode: "setup",
  since: null,
  last: null,
  remaining: 0,
});
export function advanceGate(previous: Gate, t: number, ready: boolean): Gate {
  if (previous.mode === "recording") return previous;
  if (!ready || !Number.isFinite(t))
    return { ...newGate(), last: Number.isFinite(t) ? t : null };
  if (
    previous.last === null ||
    t <= previous.last ||
    t - previous.last > 0.75 ||
    previous.since === null
  )
    return { ...newGate(), since: t, last: t };
  const elapsed = t - previous.since;
  if (elapsed >= 5)
    return { ...previous, mode: "recording", last: t, remaining: 0 };
  return {
    ...previous,
    last: t,
    mode: elapsed >= 2 ? "countdown" : "setup",
    remaining: elapsed >= 2 ? Math.ceil(5 - elapsed) : 0,
  };
}
