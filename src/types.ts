export type Point = { x: number; y: number; z?: number; visibility?: number };
export type Frame = {
  t: number;
  points: Point[];
  people: number;
  width: number;
  height: number;
};
export type Sample = {
  t: number;
  angle: number | null;
  reason: string | null;
  points: Point[];
};
export type Rep = {
  id: number;
  start: number;
  bottom: number;
  end: number;
  minAngle: number;
  descent: number;
  ascent: number;
};
export type Report = {
  id: string;
  created: string;
  source: "demo" | "video" | "camera";
  duration: number;
  coverage: number;
  reps: Rep[];
  samples: Sample[];
  issues: Record<string, number>;
  status: "ready" | "limited" | "rejected";
  version: string;
};
export type SavedReport = Omit<Report, "samples">;
