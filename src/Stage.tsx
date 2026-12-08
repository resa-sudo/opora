import { useEffect, useRef } from "react";
import type { Point } from "./types";
const links = [
  [11, 12],
  [11, 23],
  [12, 24],
  [23, 24],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [23, 25],
  [25, 27],
  [24, 26],
  [26, 28],
  [27, 29],
  [29, 31],
  [28, 30],
  [30, 32],
];
export function Skeleton({
  points,
  demo = false,
  width = 720,
  height = 720,
}: {
  points: Point[];
  demo?: boolean;
  width?: number;
  height?: number;
}) {
  return (
    <svg
      className={"skeleton " + (demo ? "synthetic" : "")}
      viewBox={"0 0 " + width + " " + height}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      {links.map(([a, b]) =>
        points[a] &&
        points[b] &&
        (points[a].visibility ?? 0) > 0.5 &&
        (points[b].visibility ?? 0) > 0.5 ? (
          <line
            key={a + "-" + b}
            x1={points[a].x * width}
            y1={points[a].y * height}
            x2={points[b].x * width}
            y2={points[b].y * height}
          />
        ) : null,
      )}
      {points
        .filter((_, i) =>
          [
            11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32,
          ].includes(i),
        )
        .map((p, i) =>
          (p.visibility ?? 0) > 0.5 ? (
            <circle key={i} cx={p.x * width} cy={p.y * height} r="5" />
          ) : null,
        )}
      {demo && points[0] && (
        <circle
          className="head"
          cx={points[0].x * width}
          cy={points[0].y * height}
          r="22"
        />
      )}
    </svg>
  );
}
export function CameraVideo({ stream }: { stream: MediaStream | null }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current;
    if (video) {
      video.srcObject = stream;
      void video.play().catch(() => {});
    }
    return () => {
      if (video) video.srcObject = null;
    };
  }, [stream]);
  return (
    <video
      ref={ref}
      autoPlay
      muted
      playsInline
      aria-label="Изображение с камеры"
    />
  );
}
