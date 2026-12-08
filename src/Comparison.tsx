import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import type { Report } from "./types";
import { compareGroups } from "./analysis";
import { Skeleton } from "./Stage";
import { seek } from "./pose";
const fmt = (n: number) =>
  n.toLocaleString("ru-RU", { maximumFractionDigits: 2 });

export function Comparison({
  report,
  url,
  width,
  height,
}: {
  report: Report;
  url: string;
  width: number;
  height: number;
}) {
  const grouped = compareGroups(report);
  const [left, setLeft] = useState(
    grouped.available ? grouped.first.representative.id : report.reps[0].id,
  );
  const [right, setRight] = useState(
    grouped.available ? grouped.last.representative.id : report.reps.at(-1)!.id,
  );
  const [elapsed, setElapsed] = useState(0),
    [running, setRunning] = useState(false);
  const [loading, setLoading] = useState(false),
    [error, setError] = useState("");
  const videos = useRef<(HTMLVideoElement | null)[]>([]);
  const pending = useRef(0);
  const pair = [
    report.reps.find((r) => r.id === left)!,
    report.reps.find((r) => r.id === right)!,
  ];
  const duration = Math.max(...pair.map((r) => r.end - r.start));
  const pause = () => {
    videos.current.forEach((v) => v?.pause());
    setRunning(false);
  };
  useEffect(() => {
    return () => {
      pending.current++;
      videos.current.forEach((v) => v?.pause());
    };
  }, []);
  useEffect(() => {
    if (!running) return;
    let raf = 0;
    const begun = performance.now() - elapsed * 1000;
    const tick = () => {
      const next = Math.min(duration, (performance.now() - begun) / 1000);
      setElapsed(next);
      videos.current.forEach((v, i) => {
        if (!v) return;
        const target = Math.min(pair[i].end, pair[i].start + next);
        if (next >= pair[i].end - pair[i].start) v.pause();
        if (Math.abs(v.currentTime - target) > 0.15) v.currentTime = target;
      });
      if (next >= duration) pause();
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running, left, right]);
  async function position(next: number, play = false) {
    const token = ++pending.current;
    pause();
    setLoading(true);
    setError("");
    setElapsed(next);
    try {
      if (url) {
        await Promise.all(
          videos.current.map((v, i) =>
            v
              ? seek(v, Math.min(pair[i].start + next, pair[i].end))
              : Promise.resolve(),
          ),
        );
        if (token !== pending.current) return;
        if (play)
          await Promise.all(
            videos.current.map((v, i) =>
              v && next < pair[i].end - pair[i].start
                ? v.play()
                : Promise.resolve(),
            ),
          );
      }
      if (token === pending.current) setRunning(play);
    } catch {
      if (token === pending.current) {
        pause();
        setError(
          "Не удалось воспроизвести оба фрагмента. Попробуй ещё раз или перемещай ползунок.",
        );
      }
    } finally {
      if (token === pending.current) setLoading(false);
    }
  }
  return (
    <section className="comparison-panel" aria-label="Сравнение повторений">
      <h3>Начало и конец подхода</h3>
      {grouped.available ? (
        <>
          <p className="small">
            Медианы по группам: единичное измерение меньше влияет на результат.
            Пропуски внутри повторения исключаются.
          </p>
          <table className="comparison-table">
            <caption>Измерения групп повторений</caption>
            <thead>
              <tr>
                <th scope="col">Измерение</th>
                <th scope="col">
                  Начало · № {grouped.first.reps.map((r) => r.id).join(", ")}
                </th>
                <th scope="col">
                  Конец · № {grouped.last.reps.map((r) => r.id).join(", ")}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Подъём</th>
                <td>{fmt(grouped.first.ascent)} с</td>
                <td>{fmt(grouped.last.ascent)} с</td>
              </tr>
              <tr>
                <th scope="row">Опускание</th>
                <td>{fmt(grouped.first.descent)} с</td>
                <td>{fmt(grouped.last.descent)} с</td>
              </tr>
              <tr>
                <th scope="row">Угол колена внизу</th>
                <td>{Math.round(grouped.first.minAngle)}°</td>
                <td>{Math.round(grouped.last.minAngle)}°</td>
              </tr>
            </tbody>
          </table>
          <p className="small">
            Угол измеряется на плоском изображении и зависит от ракурса. Норму
            безопасной техники он не задаёт.
          </p>
        </>
      ) : (
        <p>{grouped.reason}</p>
      )}
      <div className="comparison">
        {pair.map((rep, i) => {
          const t = Math.min(rep.start + elapsed, rep.end);
          const sample = report.samples.reduce((a, b) =>
            Math.abs(a.t - t) < Math.abs(b.t - t) ? a : b,
          );
          return (
            <div key={i}>
              <label className="compare-choice">
                {i === 0 ? "Первый фрагмент" : "Второй фрагмент"}
                <select
                  value={i === 0 ? left : right}
                  disabled={loading}
                  onChange={(e) => {
                    pending.current++;
                    pause();
                    setElapsed(0);
                    setError("");
                    const id = Number(e.target.value);
                    (i === 0 ? setLeft : setRight)(id);
                    videos.current.forEach((v, j) => {
                      if (v)
                        v.currentTime =
                          j === i
                            ? report.reps.find((r) => r.id === id)!.start
                            : pair[j].start;
                    });
                  }}
                >
                  {report.reps.map((r) => (
                    <option key={r.id} value={r.id}>
                      Повтор {r.id} · {fmt(r.end - r.start)} с
                    </option>
                  ))}
                </select>
              </label>
              <div className="compare-diagram">
                {url && (
                  <video
                    ref={(el) => {
                      videos.current[i] = el;
                    }}
                    src={url}
                    muted
                    playsInline
                    preload="auto"
                    aria-label={`Фрагмент ${i + 1}`}
                    onLoadedMetadata={(e) => {
                      e.currentTarget.currentTime = rep.start;
                    }}
                    onError={() => {
                      pending.current++;
                      pause();
                      setLoading(false);
                      setError(
                        "Видео недоступно для сравнения. Ниже остаются измерения.",
                      );
                    }}
                  />
                )}
                <Skeleton
                  points={sample.points}
                  demo={!url}
                  width={width}
                  height={height}
                />
              </div>
              <span>
                Повтор {rep.id} · подъём {fmt(rep.ascent)} с
              </span>
            </div>
          );
        })}
      </div>
      <div className="comparison-controls">
        <button
          className="button quiet"
          disabled={loading}
          onClick={() =>
            running
              ? pause()
              : void position(elapsed >= duration ? 0 : elapsed, true)
          }
        >
          {running ? <Pause size={16} /> : <Play size={16} />}
          {loading
            ? "Готовим фрагменты…"
            : running
              ? "Приостановить оба"
              : "Воспроизвести оба"}
        </button>
        <input
          type="range"
          min={0}
          max={duration}
          step=".05"
          value={elapsed}
          disabled={loading}
          aria-label="Время сравнения"
          onChange={(e) => void position(Number(e.target.value))}
        />
        <span>{fmt(elapsed)} с</span>
      </div>
      {error && <p role="alert">{error}</p>}
      <p className="small">
        {url
          ? "Оба фрагмента идут от начала повтора с исходной скоростью; короткий останавливается первым."
          : "Доступны схемы движения, без видео."}{" "}
        Это два выбранных примера, а таблица выше описывает группы.
      </p>
    </section>
  );
}
