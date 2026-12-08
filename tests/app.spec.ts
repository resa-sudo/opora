import { test, expect } from "@playwright/test";
import { readFile, mkdir } from "node:fs/promises";
test("demo, comparison, privacy, history and mobile layout", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Здесь начинается твой разбор" }),
  ).toBeVisible();
  await mkdir(".impeccable/review", { recursive: true });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: ".impeccable/review/desktop-empty.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Посмотреть учебный пример" }).click();
  await expect(
    page.getByText(
      "Учебные значения, созданные программно. Не результат анализа видео.",
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Повтор 5", exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Сохранить сводку" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Сравнить повторения" }).click();
  await expect(
    page.getByRole("table", { name: "Измерения групп повторений" }),
  ).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: ".impeccable/review/desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: ".impeccable/review/mobile.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Мои подходы" }).click();
  await expect(
    page.getByText("У каждого подхода будет своё место"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Как это работает" }).click();
  await expect(
    page.getByRole("heading", { name: "Что ещё не проверено" }),
  ).toBeVisible();
  expect(errors).toEqual([]);
  expect(
    requests.filter(
      (u) =>
        /^https?:/.test(u) && new URL(u).origin !== new URL(page.url()).origin,
    ),
  ).toEqual([]);
});
test("rejects invalid files and camera can be started and stopped", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Загрузить видео приседа").setInputFiles({
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("not a video"),
  });
  await expect(page.getByRole("alert")).toContainText("Выбери видео");
  await page.getByRole("button", { name: "Живая камера", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Настрой камеру" }),
  ).toBeVisible({ timeout: 60000 });
  await expect(
    page.getByText("Камера включена", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Завершить подход", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Выключить камеру", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Здесь начинается твой разбор" }),
  ).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});
test("real MediaPipe inference detects body landmarks in an official test image", async ({
  page,
}) => {
  const data = (await readFile(".test-assets/pose.jpg")).toString("base64");
  await page.goto("/");
  const result = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = "data:image/jpeg;base64," + data;
    await image.decode();
    const worker = new Worker("/pose-worker.js");
    let seq = 0;
    const call = (value: any, transfer: Transferable[] = []) =>
      new Promise<any>((resolve, reject) => {
        const id = ++seq;
        const timeout = setTimeout(
          () => reject(new Error("worker timeout")),
          45000,
        );
        worker.onmessage = (e) => {
          if (e.data.id === id) {
            clearTimeout(timeout);
            e.data.error ? reject(new Error(e.data.error)) : resolve(e.data);
          }
        };
        worker.onerror = (e) => reject(new Error(e.message));
        worker.postMessage({ ...value, id }, transfer);
      });
    await call({ kind: "init" });
    const bitmap = await createImageBitmap(image);
    const detected = await call({ kind: "frame", bitmap, time: 1 }, [bitmap]);
    worker.terminate();
    return {
      people: detected.poses.length,
      points: detected.poses[0]?.length,
      visible: detected.poses[0]?.filter((p: any) => p.visibility > 0.6).length,
    };
  }, data);
  expect(result.people).toBeGreaterThan(0);
  expect(result.points).toBe(33);
  expect(result.visible).toBeGreaterThan(15);
});
test("uploaded video goes through real decoding and inference; empty scene is rejected", async ({
  page,
}) => {
  await page.goto("/");
  const bytes = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 480;
    const ctx = canvas.getContext("2d")!;
    const stream = canvas.captureStream(10);
    const recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => chunks.push(e.data);
    const done = new Promise<number[]>(
      (resolve) =>
        (recorder.onstop = async () =>
          resolve(
            Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer())),
          )),
    );
    recorder.start();
    let count = 0;
    const interval = setInterval(() => {
      ctx.fillStyle = "#243c34";
      ctx.fillRect(0, 0, 640, 480);
      ctx.fillStyle = "#fff";
      ctx.fillText(String(++count), 20, 20);
    }, 100);
    await new Promise((r) => setTimeout(r, 2600));
    recorder.stop();
    clearInterval(interval);
    stream.getTracks().forEach((t) => t.stop());
    return done;
  });
  await page.getByLabel("Загрузить видео приседа").setInputFiles({
    name: "empty-scene.webm",
    mimeType: "video/webm",
    buffer: Buffer.from(bytes),
  });
  await expect(
    page.getByRole("button", { name: "Разобрать подход", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Разобрать подход", exact: true })
    .click();
  await expect(
    page.getByText("Нужна новая запись", { exact: true }),
  ).toBeVisible({ timeout: 60000 });
  await expect(
    page.getByText("Тело не распознано", { exact: false }).first(),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole("button", { name: "Ориентиры", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Сохранить сводку" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Мои подходы" }).click();
  await expect(page.locator(".history-table article")).toHaveCount(1);
  await page.getByRole("button", { name: "Очистить историю" }).click();
  await page
    .getByRole("button", { name: "Удалить сводки", exact: true })
    .click();
  await expect(page.locator(".history-table article")).toHaveCount(0);
});
