import { useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Camera,
  Check,
  ChevronRight,
  Download,
  FileVideo,
  History,
  Info,
  Layers,
  LoaderCircle,
  LockKeyhole,
  Pause,
  Play,
  ScanLine,
  ShieldCheck,
  Square,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { Frame, Point, Report, SavedReport } from "./types";
import {
  analyze,
  compareGroups,
  inspect,
  LIMIT_SECONDS,
  observation,
} from "./analysis";
import {
  advanceGate,
  bestSide,
  framing,
  newGate,
  type Framing,
  type Gate,
} from "./framing";
import { Comparison } from "./Comparison";
import { SoundFeedback } from "./sound";
import { demoFrames } from "./demo";
import { PoseEngine, seek } from "./pose";
import { clearHistory, exportReport, readHistory, saveReport } from "./storage";
import { CameraVideo, Skeleton } from "./Stage";
import "./styles.css";
const emptyPoints: Point[] = [];
const format = (n: number) =>
  n.toLocaleString("ru-RU", { maximumFractionDigits: 1 });
const stamp = (n: number) =>
  Math.floor(n / 60)
    .toString()
    .padStart(2, "0") +
  ":" +
  Math.floor(n % 60)
    .toString()
    .padStart(2, "0");
type Tab = "analysis" | "history" | "guide";
type Phase = "empty" | "loading" | "ready" | "analyzing" | "live" | "report";
export default function App() {
  const [tab, setTab] = useState<Tab>("analysis"),
    [phase, setPhase] = useState<Phase>("empty");
  const [report, setReport] = useState<Report | null>(null),
    [url, setUrl] = useState(""),
    [name, setName] = useState("");
  const [dimensions, setDimensions] = useState({ width: 720, height: 720 });
  const [duration, setDuration] = useState(0),
    [time, setTime] = useState(0),
    [progress, setProgress] = useState(0);
  const [points, setPoints] = useState<Point[]>([]),
    [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [overlay, setOverlay] = useState(true);
  const [playing, setPlaying] = useState(false),
    [selected, setSelected] = useState(0),
    [compare, setCompare] = useState(false);
  const [history, setHistory] = useState<SavedReport[]>(readHistory),
    [saved, setSaved] = useState(false);
  const [liveCount, setLiveCount] = useState(0),
    [liveCue, setLiveCue] = useState(""),
    [liveReady, setLiveReady] = useState(false);
  const [gate, setGate] = useState<Gate>(newGate);
  const [cameraCheck, setCameraCheck] = useState<Framing | null>(null);
  const [sound, setSound] = useState(false);
  const audio = useRef<SoundFeedback | null>(null);
  const recordingStarted = useRef(false);
  const [drag, setDrag] = useState(false),
    [deleteConfirm, setDeleteConfirm] = useState(false);
  const input = useRef<HTMLInputElement>(null),
    player = useRef<HTMLVideoElement>(null),
    decoder = useRef<HTMLVideoElement | null>(null);
  const engine = useRef<PoseEngine | null>(null),
    job = useRef(0),
    tracks = useRef<MediaStream | null>(null),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recorder = useRef<MediaRecorder | null>(null),
    frames = useRef<Frame[]>([]),
    objectUrl = useRef(""),
    phaseRef = useRef(phase);
  const stopLiveRef = useRef<() => void>(() => {});
  phaseRef.current = phase;
  const busy = phase === "loading" || phase === "analyzing" || phase === "live";
  function replaceUrl(next: string) {
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = next;
    setUrl(next);
  }
  function release() {
    audio.current?.close();
    audio.current = null;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    engine.current?.close();
    engine.current = null;
    if (recorder.current?.state === "recording") recorder.current.stop();
    recorder.current = null;
    tracks.current?.getTracks().forEach((t) => t.stop());
    tracks.current = null;
    decoder.current?.pause();
    decoder.current = null;
  }
  function reset() {
    job.current++;
    release();
    replaceUrl("");
    setStream(null);
    setReport(null);
    frames.current = [];
    setDimensions({ width: 720, height: 720 });
    setPhase("empty");
    setPoints([]);
    setTime(0);
    setDuration(0);
    setPlaying(false);
    setError("");
    setMessage("");
    setSaved(false);
    setCompare(false);
    setSelected(0);
    setLiveReady(false);
    setGate(newGate());
    setCameraCheck(null);
    recordingStarted.current = false;
    setSound(false);
  }
  useEffect(
    () => () => {
      job.current++;
      release();
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    },
    [],
  );
  useEffect(() => {
    const hidden = () => {
      if (document.hidden && phaseRef.current === "live") stopLiveRef.current();
    };
    document.addEventListener("visibilitychange", hidden);
    return () => document.removeEventListener("visibilitychange", hidden);
  }, []);
  useEffect(() => {
    if (!playing || url || !report) return;
    const id = setInterval(
      () =>
        setTime((t) => {
          if (t >= duration) {
            setPlaying(false);
            return 0;
          }
          return t + 0.1;
        }),
      100,
    );
    return () => clearInterval(id);
  }, [playing, report?.source, duration, url]);
  useEffect(() => {
    if (!report?.samples.length || phase === "live") return;
    const nearest = report.samples.reduce((a, b) =>
      Math.abs(a.t - time) < Math.abs(b.t - time) ? a : b,
    );
    setPoints(nearest.points);
  }, [time, report, phase]);
  function jump(t: number) {
    setTime(t);
    if (player.current && url) player.current.currentTime = t;
  }
  function demo() {
    reset();
    const f = demoFrames();
    frames.current = f;
    const r = analyze(f, "demo", 30);
    setReport(r);
    setDuration(30);
    setPhase("report");
    setTime(r.reps[0]?.bottom ?? 4);
    setName("Учебный пример");
    setTab("analysis");
  }
  async function loadFile(file?: File) {
    if (!file) return;
    reset();
    setTab("analysis");
    if (
      !file.type.startsWith("video/") &&
      !/\.(mp4|webm|mov|m4v)$/i.test(file.name)
    ) {
      setError(
        "Выбери видео MP4, WebM или MOV. Другие файлы не поддерживаются.",
      );
      return;
    }
    if (file.size > 120 * 1024 * 1024) {
      setError("Файл больше 120 МБ. Обрежь видео до одного подхода.");
      return;
    }
    const token = job.current;
    setPhase("loading");
    setMessage("Читаем видео…");
    const next = URL.createObjectURL(file);
    replaceUrl(next);
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    decoder.current = video;
    try {
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
          clean();
          reject(
            new Error("Видео не открылось. Попробуй MP4 с кодеком H.264."),
          );
        }, 12000);
        const clean = () => {
          clearTimeout(timeout);
          video.onloadeddata = null;
          video.onerror = null;
        };
        video.onloadeddata = () => {
          clean();
          resolve();
        };
        video.onerror = () => {
          clean();
          reject(
            new Error(
              "Этот кодек не поддерживается браузером. Попробуй MP4 с H.264.",
            ),
          );
        };
        video.src = next;
      });
      if (token !== job.current) return;
      if (
        !Number.isFinite(video.duration) ||
        video.duration < 2 ||
        video.duration > LIMIT_SECONDS
      )
        throw new Error(
          "Нужно видео от 2 до 60 секунд. Обрежь его до одного подхода.",
        );
      setDimensions({ width: video.videoWidth, height: video.videoHeight });
      setName(file.name);
      setDuration(video.duration);
      setPhase("ready");
      setMessage("");
    } catch (e) {
      if (token === job.current) {
        setError((e as Error).message);
        setPhase("empty");
        replaceUrl("");
      }
    }
  }
  async function runAnalysis() {
    if (!decoder.current) return;
    const video = decoder.current,
      token = ++job.current;
    setError("");
    setPhase("analyzing");
    setProgress(0);
    setMessage("Загружаем модель на устройство…");
    frames.current = [];
    const model = new PoseEngine();
    engine.current = model;
    try {
      await model.init();
      if (token !== job.current) return;
      setMessage("Находим положение тела и повторения…");
      for (let t = 0; t < video.duration; t += 0.1) {
        if (token !== job.current) return;
        await seek(video, Math.min(t, video.duration - 0.01));
        const poses = await model.detect(video, t * 1000);
        if (token !== job.current) return;
        const frame = {
          t,
          points: poses[0] ?? [],
          people: poses.length,
          width: video.videoWidth,
          height: video.videoHeight,
        };
        frames.current.push(frame);
        setPoints(frame.points);
        setProgress(Math.min(1, (t + 0.1) / video.duration));
      }
      const result = analyze(frames.current, "video", video.duration);
      setReport(result);
      setPhase("report");
      jump(result.reps[0]?.bottom ?? 0);
      setSelected(0);
      setMessage("");
    } catch (e) {
      if (token === job.current) {
        setError((e as Error).message);
        setPhase("ready");
      }
    } finally {
      model.close();
      if (engine.current === model) engine.current = null;
    }
  }
  async function startCamera() {
    reset();
    setTab("analysis");
    setPhase("loading");
    setMessage("Подключаем камеру…");
    const token = job.current;
    let media: MediaStream | null = null;
    try {
      if (!navigator.mediaDevices?.getUserMedia)
        throw new Error(
          "Камера доступна через localhost или HTTPS. Можно загрузить готовое видео.",
        );
      media = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "environment",
          width: { ideal: 960 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      if (token !== job.current) {
        media.getTracks().forEach((t) => t.stop());
        return;
      }
      tracks.current = media;
      const video = document.createElement("video");
      video.srcObject = media;
      video.muted = true;
      video.playsInline = true;
      decoder.current = video;
      await video.play();
      const model = new PoseEngine();
      engine.current = model;
      setMessage("Готовим анализ движения…");
      await model.init();
      if (token !== job.current) return;
      setDimensions({ width: video.videoWidth, height: video.videoHeight });
      setStream(media);
      setPhase("live");
      setMessage("");
      setLiveCount(0);
      setLiveCue("Встань боком. Тело и стопы должны быть видны целиком.");
      setLiveReady(false);
      setName("Подход с камеры");
      setTime(0);
      setDuration(0);
      frames.current = [];
      let state = newGate();
      let recordingAt = 0;
      let recordingSide = 0;
      const connectedAt = performance.now();
      let lastRep = 0,
        lastCue = "",
        cueUntil = 0;
      phaseRef.current = "live";
      function beginRecording() {
        recordingAt = performance.now();
        recordingStarted.current = true;
        frames.current = [];
        audio.current?.signal("start");
        const chunks: Blob[] = [];
        if (typeof MediaRecorder === "undefined") return;
        try {
          const mime = [
            "video/webm;codecs=vp8",
            "video/mp4",
            "video/webm",
          ].find((t) => MediaRecorder.isTypeSupported(t));
          const rec = new MediaRecorder(
            media!,
            mime ? { mimeType: mime } : undefined,
          );
          recorder.current = rec;
          rec.ondataavailable = (e) => {
            if (e.data.size) chunks.push(e.data);
          };
          rec.onstop = () => {
            if (token === job.current && chunks.length)
              replaceUrl(
                URL.createObjectURL(new Blob(chunks, { type: rec.mimeType })),
              );
          };
          rec.onerror = () => {
            if (token === job.current)
              setMessage(
                "Видео сохранить не удалось. Измерения подхода доступны.",
              );
          };
          rec.start(500);
        } catch {
          setMessage(
            "Браузер не поддерживает запись: после подхода останутся измерения и схема.",
          );
        }
      }
      async function tick() {
        if (token !== job.current || phaseRef.current !== "live") return;
        const capturedAt = performance.now();
        try {
          const poses = await model.detect(video, capturedAt);
          if (token !== job.current || phaseRef.current !== "live") return;
          const frame: Frame = {
            t: recordingStarted.current ? (capturedAt - recordingAt) / 1000 : 0,
            points: poses[0] ?? [],
            people: poses.length,
            width: video.videoWidth,
            height: video.videoHeight,
          };
          setPoints(frame.points);
          const side = recordingStarted.current
            ? recordingSide
            : bestSide(frame);
          const check = framing(frame, side);
          const sample = inspect(frame, side);
          setCameraCheck(check);
          setLiveReady(check.ready);
          if (!recordingStarted.current) {
            const previous = state;
            const standing = sample.angle !== null && sample.angle >= 155;
            state = advanceGate(
              state,
              capturedAt / 1000,
              check.ready && standing,
            );
            setGate(state);
            setLiveCue(
              !check.ready
                ? check.cue
                : !standing
                  ? "Для старта встань прямо боком к камере."
                  : state.mode === "countdown"
                    ? "Кадр готов. Подход начнётся после отсчёта."
                    : "Постой так две секунды — проверяем устойчивость кадра.",
            );
            if (
              state.mode === "countdown" &&
              state.remaining !== previous.remaining
            )
              audio.current?.signal("countdown");
            if (state.mode === "recording") {
              recordingSide = side;
              beginRecording();
              setLiveCue("Подход начался. Двигайся в своём темпе.");
            } else if (capturedAt - connectedAt >= 120000) {
              reset();
              setMessage(
                "Камера выключена после двух минут настройки. Можно попробовать снова или загрузить видео.",
              );
              return;
            }
          } else {
            frames.current.push(frame);
            setTime(frame.t);
            setDuration(frame.t);
            const interim = analyze(frames.current, "camera", frame.t);
            setLiveCount(interim.reps.length);
            if (!check.ready) {
              setLiveCue(check.cue);
              audio.current?.signal("warning");
            } else if (interim.reps.length > lastRep) {
              lastRep = interim.reps.length;
              const rep = interim.reps.at(-1)!;
              lastCue =
                "Повторение " +
                lastRep +
                " завершено. Подъём: " +
                format(rep.ascent) +
                " с.";
              cueUntil = frame.t + 3;
              setLiveCue(lastCue);
              audio.current?.signal("rep");
            } else
              setLiveCue(
                frame.t < cueUntil
                  ? lastCue
                  : "Движение видно. Выполняй подход в своём темпе.",
              );
            if (frame.t >= LIMIT_SECONDS) {
              stopLiveRef.current();
              return;
            }
          }
          timer.current = setTimeout(() => void tick(), 80);
        } catch (e) {
          if (token === job.current && phaseRef.current === "live") {
            stopLiveRef.current();
            setError((e as Error).message);
          }
        }
      }
      media.getVideoTracks().forEach((track) =>
        track.addEventListener(
          "ended",
          () => {
            if (token === job.current && phaseRef.current === "live") {
              stopLiveRef.current();
              setMessage(
                "Камера отключилась. Подключи её снова для следующего подхода.",
              );
            }
          },
          { once: true },
        ),
      );
      void tick();
    } catch (e) {
      if (token === job.current) {
        release();
        setStream(null);
        setPhase("empty");
        setMessage("");
        setError(
          (e as DOMException).name === "NotAllowedError"
            ? "Доступ к камере не разрешён. Разреши его в браузере или загрузи видео."
            : (e as Error).message,
        );
      } else media?.getTracks().forEach((t) => t.stop());
    }
  }
  function stopLive() {
    if (phaseRef.current !== "live") return;
    if (!recordingStarted.current) {
      reset();
      return;
    }
    audio.current?.signal("finish");
    phaseRef.current = "report";
    const elapsed = frames.current.at(-1)?.t ?? 0;
    if (timer.current) clearTimeout(timer.current);
    engine.current?.close();
    engine.current = null;
    if (recorder.current?.state === "recording") recorder.current.stop();
    recorder.current = null;
    tracks.current?.getTracks().forEach((t) => t.stop());
    tracks.current = null;
    decoder.current?.pause();
    decoder.current = null;
    setStream(null);
    setDuration(elapsed);
    setReport(analyze(frames.current, "camera", elapsed));
    setPhase("report");
    setTime(0);
    setPlaying(false);
  }
  stopLiveRef.current = stopLive;
  function persist() {
    if (!report) return;
    try {
      saveReport(report);
      setHistory(readHistory());
      setSaved(true);
    } catch {
      setError(
        "Не удалось сохранить: хранилище браузера недоступно или заполнено. Можно скачать отчёт.",
      );
    }
  }
  function navigate(next: Tab) {
    if (phase === "live") stopLive();
    else if (busy) {
      job.current++;
      release();
      setPhase(url ? "ready" : "empty");
    }
    setTab(next);
  }
  const reps = report?.reps ?? [],
    active = reps[selected],
    avg = reps.length
      ? reps.reduce((s, r) => s + r.end - r.start, 0) / reps.length
      : 0;
  const groupComparison = report ? compareGroups(report) : null;
  const stagePoints = points.length ? points : emptyPoints;
  const instructions = (
    <>
      <h3>Один подход. Хороший ракурс.</h3>
      <ol className="setup-list">
        <li>Поставь телефон сбоку, примерно на высоте таза.</li>
        <li>Оставь в кадре голову, корпус и стопы.</li>
        <li>Начни и закончи стоя. Камера должна оставаться неподвижной.</li>
      </ol>
      <p className="small">Только присед без веса. Один человек в кадре.</p>
    </>
  );
  return (
    <div className={"app-shell" + (phase === "live" ? " camera-active" : "")}>
      <aside className="sidebar">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            navigate("analysis");
          }}
        >
          <span className="brand-mark">
            <Activity size={25} />
          </span>
          опора<span className="brand-dot">.</span>
        </a>
        <div className="sidebar-caption">Твоя самостоятельная практика</div>
        <nav aria-label="Основная навигация">
          <button
            className={tab === "analysis" ? "nav-active" : ""}
            onClick={() => navigate("analysis")}
          >
            <ScanLine size={20} />
            Разбор движения
          </button>
          <button
            className={tab === "history" ? "nav-active" : ""}
            onClick={() => navigate("history")}
          >
            <History size={20} />
            Мои подходы<span className="nav-count">{history.length}</span>
          </button>
          <button
            className={tab === "guide" ? "nav-active" : ""}
            onClick={() => navigate("guide")}
          >
            <Info size={20} />
            Как это работает
          </button>
        </nav>
        <div className="sidebar-bottom">
          <LockKeyhole size={21} />
          <p>
            Только ты
            <br />
            <strong>и твоя практика.</strong>
          </p>
          <span>
            Видео обрабатывается в браузере и не отправляется на сервер.
          </span>
        </div>
        <div className="prototype">Рабочий прототип · 0.2</div>
      </aside>
      <main>
        <div className="topline">
          <span>Пространство для движения</span>
          <span className="local-label">
            <span />
            Локальный анализ
          </span>
        </div>
        {tab === "analysis" && (
          <>
            <header className="page-header">
              <div>
                <h1>
                  {phase === "live" ? (
                    gate.mode === "recording" ? (
                      "Твой подход"
                    ) : (
                      "Поставь камеру сбоку"
                    )
                  ) : (
                    <>
                      Движение становится
                      <br className="desktop-break" /> понятнее.
                    </>
                  )}
                </h1>
                <p>
                  {phase === "live"
                    ? "Присед без веса. Камера остаётся неподвижной."
                    : "Посмотри на свой подход со стороны. В своём темпе."}
                </p>
              </div>
              <div className="header-actions">
                <button
                  className="button quiet"
                  onClick={() => void startCamera()}
                  disabled={busy}
                >
                  <Camera size={18} />
                  Живая камера
                </button>
                <button
                  className="button primary"
                  onClick={() => input.current?.click()}
                  disabled={busy}
                >
                  <Upload size={18} />
                  Загрузить видео
                </button>
              </div>
            </header>
            <input
              ref={input}
              className="sr-only"
              type="file"
              accept="video/mp4,video/webm,video/quicktime,video/x-m4v"
              aria-label="Загрузить видео приседа"
              onChange={(e) => {
                void loadFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            {error && (
              <div className="error-banner" role="alert">
                <Info size={20} />
                <span>{error}</span>
                <button
                  aria-label="Закрыть сообщение"
                  onClick={() => setError("")}
                >
                  <X size={18} />
                </button>
              </div>
            )}
            <div className="workspace">
              <section className="video-column" aria-label="Видео и повторения">
                <div className="section-bar">
                  <div>
                    <span className="exercise-dot" />
                    <h2>Присед без веса</h2>
                  </div>
                  <span>Ракурс сбоку</span>
                </div>
                {phase === "live" && gate.mode !== "recording" && (
                  <div className="setup-cue" role="status">
                    <strong>
                      {gate.mode === "countdown"
                        ? "Кадр готов"
                        : (cameraCheck?.reason ?? "Проверяем положение")}
                    </strong>
                    <p>{liveCue}</p>
                  </div>
                )}
                <div
                  className={"stage " + (drag ? "drag-active" : "")}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (!busy) setDrag(true);
                  }}
                  onDragLeave={() => setDrag(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDrag(false);
                    if (!busy) void loadFile(e.dataTransfer.files[0]);
                  }}
                >
                  {phase === "empty" ? (
                    <div className="upload-state">
                      <div className="capture-corners">
                        <ScanLine size={60} strokeWidth={1} />
                      </div>
                      <h3>Здесь начинается твой разбор</h3>
                      <p>
                        Перетащи видео подхода
                        <br />
                        или включи камеру.
                      </p>
                      <button
                        className="button stage-button"
                        onClick={() => input.current?.click()}
                      >
                        <Upload size={17} />
                        Выбрать видео
                      </button>
                      <span className="file-hint">
                        MP4, WebM, MOV · до 60 секунд · до 120 МБ
                      </span>
                      <button className="demo-link" onClick={demo}>
                        <Play size={15} />
                        Посмотреть учебный пример
                        <ArrowRight size={16} />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="stage-labels">
                        <span className="stage-tag">
                          {report?.source === "demo"
                            ? "Учебный пример · синтетические данные"
                            : phase === "live"
                              ? "Камера включена"
                              : name || "Подготовка"}
                        </span>
                        <span className="stage-tag">
                          {stamp(time)}
                          {duration > 0 && phase !== "live"
                            ? " / " + stamp(duration)
                            : ""}
                        </span>
                      </div>
                      {phase === "live" ? (
                        <div
                          className="media-frame"
                          style={{
                            aspectRatio:
                              stream?.getVideoTracks()[0]?.getSettings()
                                .aspectRatio ?? 4 / 3,
                          }}
                        >
                          <CameraVideo stream={stream} />
                          {overlay && (
                            <Skeleton points={stagePoints} {...dimensions} />
                          )}
                          {gate.mode !== "recording" && (
                            <div className="framing-guide" aria-hidden="true">
                              <span>Оставь тело и стопы внутри кадра</span>
                            </div>
                          )}
                          {gate.mode === "countdown" && (
                            <div
                              className="countdown"
                              role="status"
                              aria-label={`До начала подхода: ${gate.remaining}`}
                            >
                              <strong>{gate.remaining}</strong>
                            </div>
                          )}
                        </div>
                      ) : url ? (
                        <div
                          className="media-frame"
                          style={{
                            aspectRatio:
                              decoder.current?.videoWidth &&
                              decoder.current?.videoHeight
                                ? decoder.current.videoWidth /
                                  decoder.current.videoHeight
                                : undefined,
                          }}
                        >
                          <video
                            ref={player}
                            src={url}
                            muted
                            playsInline
                            onTimeUpdate={(e) =>
                              setTime(e.currentTarget.currentTime)
                            }
                            onLoadedMetadata={(e) => {
                              e.currentTarget.currentTime = time;
                            }}
                            onEnded={() => setPlaying(false)}
                            onPlay={() => setPlaying(true)}
                            onPause={() => setPlaying(false)}
                            aria-label="Видео приседа"
                          />
                          {overlay && report && (
                            <Skeleton points={stagePoints} {...dimensions} />
                          )}
                        </div>
                      ) : (
                        <div className="demo-frame">
                          <div className="floor-line" />
                          <Skeleton points={stagePoints} demo />
                          <span className="diagram-note">
                            {report?.source === "demo"
                              ? "Схема, не запись человека"
                              : "Схема распознанного движения"}
                          </span>
                        </div>
                      )}
                      {(phase === "loading" || phase === "analyzing") && (
                        <div className="processing">
                          <LoaderCircle className="spin" size={30} />
                          <h3>{message}</h3>
                          {phase === "analyzing" && (
                            <>
                              <progress max="1" value={progress} />
                              <span>{Math.round(progress * 100)}%</span>
                            </>
                          )}
                          <button className="button quiet" onClick={reset}>
                            Отменить
                          </button>
                        </div>
                      )}
                      {phase === "live" && gate.mode === "recording" && (
                        <div className="live-feedback" role="status">
                          <span
                            className={"live-dot " + (liveReady ? "good" : "")}
                          />
                          <span>{liveCue}</span>
                          <strong>
                            {liveCount}
                            <small>повт.</small>
                          </strong>
                        </div>
                      )}
                    </>
                  )}
                </div>
                <div className="player-toolbar">
                  <div className="player-left">
                    {phase === "live" ? (
                      <button className="button stop" onClick={stopLive}>
                        <Square size={16} />
                        {gate.mode === "recording"
                          ? "Завершить подход"
                          : "Выключить камеру"}
                      </button>
                    ) : phase === "ready" ? (
                      <button
                        className="button primary"
                        onClick={() => void runAnalysis()}
                      >
                        <ScanLine size={18} />
                        Разобрать подход
                      </button>
                    ) : phase === "report" ? (
                      <>
                        <button
                          className="round-button"
                          aria-label={playing ? "Пауза" : "Воспроизвести"}
                          onClick={() => {
                            if (url && player.current) {
                              playing
                                ? player.current.pause()
                                : void player.current
                                    .play()
                                    .catch(() =>
                                      setError(
                                        "Не удалось воспроизвести видео.",
                                      ),
                                    );
                            }
                            setPlaying(!playing);
                          }}
                        >
                          {playing ? <Pause size={18} /> : <Play size={18} />}
                        </button>
                        <input
                          className="time-range"
                          type="range"
                          min="0"
                          max={duration || 1}
                          step=".1"
                          value={time}
                          aria-label="Позиция в видео"
                          onChange={(e) => jump(Number(e.target.value))}
                        />
                        <span>{stamp(time)}</span>
                      </>
                    ) : (
                      <span className="small">
                        Без регистрации. Без обязательного общения.
                      </span>
                    )}
                  </div>
                  {phase === "report" && report?.source !== "demo" && (
                    <button
                      className="icon-label"
                      onClick={() => setOverlay(!overlay)}
                      aria-label="Ориентиры"
                      aria-pressed={overlay}
                    >
                      <Layers size={17} />
                      <span>Ориентиры</span>
                    </button>
                  )}
                </div>
                {phase === "report" && report && (
                  <>
                    <div className="results-heading">
                      <h2>Твой подход по повторениям</h2>
                      <span>
                        {reps.length
                          ? reps.length + " распознано"
                          : "Нет полных повторений"}
                      </span>
                    </div>
                    {reps.length > 0 ? (
                      <>
                        <div className="rep-strip" aria-label="Повторения">
                          {reps.map((r, i) => (
                            <button
                              key={r.id}
                              className={
                                "rep " + (selected === i ? "rep-selected" : "")
                              }
                              onClick={() => {
                                setSelected(i);
                                jump(r.bottom);
                              }}
                              aria-pressed={selected === i}
                            >
                              <span>Повтор {r.id}</span>
                              <div className="rep-meter">
                                <i
                                  style={{
                                    height:
                                      (100 * (r.end - r.start)) /
                                        Math.max(
                                          ...reps.map((x) => x.end - x.start),
                                        ) +
                                      "%",
                                  }}
                                />
                              </div>
                              <strong>
                                {format(r.end - r.start)} <small>с</small>
                              </strong>
                            </button>
                          ))}
                        </div>
                        <div className="rep-detail">
                          <span>Повтор {active?.id}</span>
                          <span>
                            <ArrowDown size={16} />{" "}
                            {format(active?.descent ?? 0)} с
                          </span>
                          <span>
                            <ArrowUp size={16} /> {format(active?.ascent ?? 0)}{" "}
                            с
                          </span>
                          <button
                            className="text-button"
                            onClick={() => {
                              player.current?.pause();
                              setPlaying(false);
                              setCompare(!compare);
                            }}
                            disabled={reps.length < 2}
                          >
                            {compare
                              ? "Скрыть сравнение"
                              : "Сравнить повторения"}
                            <ChevronRight size={16} />
                          </button>
                        </div>
                        {compare && (
                          <Comparison
                            key={report.id}
                            report={report}
                            url={url}
                            {...dimensions}
                          />
                        )}
                      </>
                    ) : (
                      <div className="no-results">
                        <Info size={21} />
                        <p>{observation(report)}</p>
                      </div>
                    )}
                  </>
                )}
              </section>
              <aside className="insights">
                {report && phase === "report" ? (
                  <>
                    <div className="insight-heading">
                      <h2>Разбор подхода</h2>
                      <span className={"status " + report.status}>
                        {report.status === "ready"
                          ? "Есть данные"
                          : report.status === "limited"
                            ? "Частичный разбор"
                            : "Нужна новая запись"}
                      </span>
                    </div>
                    {report.source === "demo" && (
                      <p className="demo-notice">
                        Учебные значения, созданные программно. Не результат
                        анализа видео.
                      </p>
                    )}
                    <dl className="metrics">
                      <div>
                        <dt>Завершённых повторений</dt>
                        <dd>{reps.length || "—"}</dd>
                      </div>
                      <div>
                        <dt>Среднее время повтора</dt>
                        <dd>
                          {reps.length ? format(avg) : "—"}
                          <span> с</span>
                        </dd>
                      </div>
                      <div>
                        <dt>Кадров пригодно для анализа</dt>
                        <dd>
                          {Math.round(report.coverage * 100)}
                          <span>%</span>
                        </dd>
                      </div>
                    </dl>
                    <div className="observation">
                      <ScanLine size={22} />
                      <h3>На что посмотреть</h3>
                      <p>{observation(report)}</p>
                      {reps.length >= 2 && (
                        <button
                          className="text-button"
                          onClick={() => {
                            player.current?.pause();
                            setPlaying(false);
                            setCompare(true);
                            const evidence = groupComparison?.available
                              ? groupComparison.last.representative
                              : reps.at(-1)!;
                            setSelected(
                              reps.findIndex((r) => r.id === evidence.id),
                            );
                            jump(evidence.bottom);
                          }}
                        >
                          Открыть сравнение
                          <ArrowRight size={17} />
                        </button>
                      )}
                    </div>
                    {Object.keys(report.issues).length > 0 && (
                      <div className="issues">
                        <h3>Что ограничило анализ</h3>
                        {Object.entries(report.issues)
                          .sort((a, b) => b[1] - a[1])
                          .slice(0, 2)
                          .map(([reason, n]) => (
                            <p key={reason}>
                              {reason}
                              <span>
                                {Math.round((n / report.samples.length) * 100)}%
                                кадров
                              </span>
                            </p>
                          ))}
                      </div>
                    )}
                    <p className="limit-note">
                      Это измерения движения, а не оценка безопасности. Прототип
                      не определяет боль и нагрузку на суставы.
                    </p>
                    <div className="report-actions">
                      <button
                        className="button secondary"
                        onClick={persist}
                        disabled={saved || report.source === "demo"}
                      >
                        {saved ? <Check size={17} /> : <History size={17} />}{" "}
                        {saved ? "Сохранено" : "Сохранить сводку"}
                      </button>
                      <button
                        className="icon-button"
                        aria-label="Скачать отчёт JSON"
                        onClick={() => exportReport(report)}
                      >
                        <Download size={19} />
                      </button>
                    </div>
                    <p className="small">
                      Сохраняются только числа. Видео и точки тела не попадают в
                      историю.
                    </p>
                    <button className="text-button" onClick={reset}>
                      Новый подход
                      <ArrowRight size={17} />
                    </button>
                  </>
                ) : phase === "live" ? (
                  <>
                    <h2>
                      {gate.mode === "recording"
                        ? "Практика с камерой"
                        : "Настрой камеру"}
                    </h2>
                    {gate.mode === "recording" ? (
                      <>
                        <p className="aside-lead">
                          Двигайся в своём темпе. Счётчик обновляется после
                          завершённого повторения.
                        </p>
                        <div className="live-counter">
                          {liveCount}
                          <span>повторений</span>
                        </div>
                      </>
                    ) : (
                      <>
                        <p className="aside-lead">
                          Поставь телефон сбоку и встань целиком в кадр. После
                          проверки начнётся отсчёт 3–2–1.
                        </p>
                        <ul
                          className="visibility-checks"
                          aria-label="Видимость частей тела"
                        >
                          {(
                            cameraCheck?.checks ?? [
                              { name: "Плечо и таз", visible: false },
                              { name: "Колено", visible: false },
                              { name: "Голеностоп и стопа", visible: false },
                            ]
                          ).map((item) => (
                            <li key={item.name}>
                              {item.visible ? (
                                <Check size={17} />
                              ) : (
                                <ScanLine size={17} />
                              )}
                              <span>{item.name}</span>
                              <strong>
                                {item.visible ? "Видно" : "Не видно"}
                              </strong>
                            </li>
                          ))}
                        </ul>
                        <p className="small">
                          Две секунды устойчивого кадра → три секунды отсчёта.
                          Если тело пропадёт из кадра, проверка начнётся заново.
                          Подготовка в отчёт не попадает.
                        </p>
                      </>
                    )}
                    <label className="sound-control">
                      <input
                        type="checkbox"
                        checked={sound}
                        onChange={async (e) => {
                          if (!e.target.checked) {
                            audio.current?.close();
                            audio.current = null;
                            setSound(false);
                            return;
                          }
                          const feedback = new SoundFeedback();
                          const token = job.current;
                          audio.current = feedback;
                          try {
                            await feedback.enable();
                            if (
                              token !== job.current ||
                              phaseRef.current !== "live"
                            ) {
                              feedback.close();
                              return;
                            }
                            setSound(true);
                            feedback.signal("rep");
                          } catch {
                            feedback.close();
                            setMessage(
                              "Звуковые сигналы недоступны. Подсказки остаются на экране.",
                            );
                          }
                        }}
                      />
                      Звуковые сигналы
                    </label>
                    <p className="small">
                      Высокий сигнал — повтор, два низких — проверь кадр. Звук
                      создаётся на устройстве; микрофон выключен.
                    </p>
                    {message && <p role="status">{message}</p>}
                    <div className="camera-note">
                      <ShieldCheck size={22} />
                      <p>
                        Подсказки помогают с кадром и показывают темп. Коррекции
                        техники во время движения пока нет.
                      </p>
                    </div>
                    <p className="small">
                      Подход длится до 60 секунд. При скрытии вкладки камера
                      выключается. Без начала подхода настройка завершится через
                      две минуты.
                    </p>
                    <button className="button secondary" onClick={stopLive}>
                      <Square size={16} />
                      {gate.mode === "recording"
                        ? "Завершить и посмотреть"
                        : "Отменить настройку"}
                    </button>
                  </>
                ) : (
                  <>
                    {instructions}
                    <div className="aside-divider" />
                    <h3>Что ты увидишь</h3>
                    <ul className="feature-list">
                      <li>
                        <Check size={17} />
                        Повторения и темп
                      </li>
                      <li>
                        <Check size={17} />
                        Сравнение начала и конца
                      </li>
                      <li>
                        <Check size={17} />
                        Моменты, которые камера не видит
                      </li>
                    </ul>
                    <div className="camera-note">
                      <ShieldCheck size={22} />
                      <p>
                        Приватное пространство для практики. Твоё видео остаётся
                        на устройстве.
                      </p>
                    </div>
                    <button
                      className="text-button"
                      onClick={demo}
                      disabled={busy}
                    >
                      Открыть учебный пример
                      <ArrowRight size={17} />
                    </button>
                  </>
                )}
              </aside>
            </div>
            <footer className="footnote">
              <Info size={16} />
              <span>
                Прототип анализирует только присед без веса. При боли прекрати
                упражнение; результат приложения не заменяет оценку специалиста.
              </span>
              <button onClick={() => navigate("guide")}>
                О методике
                <ArrowRight size={15} />
              </button>
            </footer>
          </>
        )}
        {tab === "history" && (
          <section className="document-page">
            <header className="page-header">
              <div>
                <h1>Мои подходы</h1>
                <p>
                  Сводки на этом устройстве. Исходные видео здесь не хранятся.
                </p>
              </div>
              {history.length > 0 && (
                <button
                  className="button quiet"
                  onClick={() => setDeleteConfirm(true)}
                >
                  <Trash2 size={17} />
                  Очистить историю
                </button>
              )}
            </header>
            {deleteConfirm && (
              <div className="delete-confirm" role="alert">
                <p>Удалить все сохранённые сводки с этого устройства?</p>
                <button
                  className="button stop"
                  onClick={() => {
                    try {
                      clearHistory();
                      setHistory([]);
                      setDeleteConfirm(false);
                      setSaved(false);
                    } catch {
                      setError("Браузер не разрешил удалить историю.");
                    }
                  }}
                >
                  Удалить сводки
                </button>
                <button
                  className="button quiet"
                  onClick={() => setDeleteConfirm(false)}
                >
                  Отмена
                </button>
              </div>
            )}
            {history.length === 0 ? (
              <div className="empty-history">
                <History size={40} strokeWidth={1.3} />
                <h2>У каждого подхода будет своё место</h2>
                <p>
                  Загрузи видео или включи камеру, а после анализа сохрани
                  сводку.
                </p>
                <button
                  className="button primary"
                  onClick={() => navigate("analysis")}
                >
                  Перейти к разбору
                  <ArrowRight size={18} />
                </button>
              </div>
            ) : (
              <div className="history-table">
                {history.map((r) => (
                  <article key={r.id}>
                    <div className="history-icon">
                      <Activity size={23} />
                    </div>
                    <div>
                      <h3>Присед без веса</h3>
                      <p>
                        {new Date(r.created).toLocaleString("ru-RU", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </p>
                    </div>
                    <div>
                      <strong>{r.reps.length}</strong>
                      <span>повторений</span>
                    </div>
                    <div>
                      <strong>{Math.round(r.coverage * 100)}%</strong>
                      <span>пригодных кадров</span>
                    </div>
                    <button
                      className="icon-button"
                      aria-label="Скачать сохранённый отчёт"
                      onClick={() => exportReport(r)}
                    >
                      <Download size={20} />
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
        {tab === "guide" && (
          <section className="document-page guide">
            <header className="page-header">
              <div>
                <h1>
                  Понимать движение.
                  <br />
                  Помнить об ограничениях.
                </h1>
                <p>Что делает Опора и как получить полезный разбор.</p>
              </div>
            </header>
            <div className="guide-grid">
              <article>
                {instructions}
                <h3>Живая камера</h3>
                <p>
                  Разреши доступ к камере и отойди так, чтобы тело было видно
                  целиком. После двух секунд устойчивого распознавания начнётся
                  отсчёт 3–2–1, затем сам подход. Подготовка не записывается.
                  Звуковые сигналы можно включить отдельно; микрофон не
                  используется. После подхода откроется полный разбор.
                </p>
                <h3>Что означает сравнение</h3>
                <p>
                  Приложение выделяет повторения по изменению видимого угла
                  колена и сравнивает медианы времени фаз в двух группах по 2–3
                  повторения. Для этого нужны минимум четыре повтора без
                  пропусков и не менее 85% пригодных кадров. Геометрия на экране
                  зависит от ракурса. Первое повторение не считается эталоном
                  правильной техники.
                </p>
                <h3>Почему бывает отказ</h3>
                <p>
                  Перекрытые стопы, несколько людей, фронтальная съёмка или
                  неуверенное распознавание ограничивают анализ. Если пригодны
                  менее 60% обработанных кадров, результат не используется для
                  счёта повторов.
                </p>
              </article>
              <article>
                <h3>Что остаётся приватным</h3>
                <p>
                  Модель и обработка работают в браузере. Видеофайл и ориентиры
                  находятся в памяти текущей сессии. «Сохранить сводку»
                  записывает только числа в хранилище браузера. Очистка данных
                  браузера удалит эту историю.
                </p>
                <h3>Что ещё не проверено</h3>
                <p>
                  Это портфолио-прототип. Пороги выделения повторений —
                  инженерные эвристики, а не нормы безопасного приседа. Нет
                  клинической или тренерской валидации. Не анализируются
                  нагрузка, боль, состояние суставов, дыхание и техника тяжёлых
                  подъёмов.
                </p>
                <h3>На что опирается подход</h3>
                <ul className="source-list">
                  <li>
                    <a
                      href="https://www.acefitness.org/resources/everyone/exercise-library/135/bodyweight-squat/"
                      target="_blank"
                      rel="noreferrer"
                    >
                      ACE · присед без веса <ArrowRight size={15} />
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://pubmed.ncbi.nlm.nih.gov/35642200/"
                      target="_blank"
                      rel="noreferrer"
                    >
                      Обзор ограничений анализа одной камерой{" "}
                      <ArrowRight size={15} />
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker"
                      target="_blank"
                      rel="noreferrer"
                    >
                      MediaPipe · определение ориентиров тела{" "}
                      <ArrowRight size={15} />
                    </a>
                  </li>
                </ul>
                <p className="small">
                  Источники объясняют подход; они не подтверждают точность этого
                  приложения.
                </p>
              </article>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
