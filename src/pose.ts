import type { Point } from "./types";
export class PoseEngine {
  private worker: Worker;
  private seq = 0;
  private requests = new Map<
    number,
    {
      resolve: (value: any) => void;
      reject: (reason: Error) => void;
      timer: ReturnType<typeof setTimeout>;
    }
  >();
  constructor() {
    this.worker = new Worker(
      new URL(
        "pose-worker.js",
        new URL(import.meta.env.BASE_URL, location.href),
      ),
    );
    this.worker.onmessage = ({ data }) => {
      const request = this.requests.get(data.id);
      if (!request) return;
      clearTimeout(request.timer);
      this.requests.delete(data.id);
      data.error
        ? request.reject(new Error(data.error))
        : request.resolve(data);
    };
    this.worker.onerror = () =>
      this.fail(
        new Error(
          "Не удалось запустить модель. Проверь локальные файлы модели и поддержку WebAssembly.",
        ),
      );
  }
  private fail(error: Error) {
    for (const r of this.requests.values()) {
      clearTimeout(r.timer);
      r.reject(error);
    }
    this.requests.clear();
  }
  private request(
    message: Record<string, unknown>,
    transfer: Transferable[] = [],
  ): Promise<any> {
    return new Promise((resolve, reject) => {
      const id = ++this.seq;
      const timer = setTimeout(() => {
        this.requests.delete(id);
        reject(
          new Error(
            "Анализ не ответил вовремя. Попробуй более короткое видео.",
          ),
        );
      }, 45000);
      this.requests.set(id, { resolve, reject, timer });
      this.worker.postMessage({ ...message, id }, transfer);
    });
  }
  async init() {
    await this.request({ kind: "init" });
  }
  async detect(video: HTMLVideoElement, time: number): Promise<Point[][]> {
    const bitmap = await createImageBitmap(video);
    return (await this.request({ kind: "frame", bitmap, time }, [bitmap]))
      .poses;
  }
  close() {
    this.fail(new Error("Анализ остановлен"));
    this.worker.terminate();
  }
}
export async function seek(video: HTMLVideoElement, time: number) {
  if (Math.abs(video.currentTime - time) < 0.001 && video.readyState >= 2)
    return;
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(
        new Error("Не удалось прочитать кадр. Попробуй MP4 с кодеком H.264."),
      );
    }, 8000);
    const cleanup = () => {
      clearTimeout(timer);
      video.removeEventListener("seeked", done);
      video.removeEventListener("error", failed);
    };
    const done = () => {
      cleanup();
      resolve();
    };
    const failed = () => {
      cleanup();
      reject(new Error("Браузер не смог открыть видео."));
    };
    video.addEventListener("seeked", done, { once: true });
    video.addEventListener("error", failed, { once: true });
    video.currentTime = time;
  });
}
