import { test, expect, type Page } from "@playwright/test";
import { demoFrames } from "../src/demo";

// Only inference is stubbed here; camera, recording and UI use browser APIs.
// This tests orchestration, not pose-estimation accuracy.
async function poseSequence(page: Page, interrupt = false) {
  const frames = demoFrames();
  await page.route("**/pose-worker.js", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `
    const frames = ${JSON.stringify(frames.map((f) => f.points))};
    let begun;
    onmessage = ({ data: d }) => {
      if (d.kind === 'init') { postMessage({id: d.id}); return; }
      d.bitmap?.close();
      begun ??= d.time;
      const t = (d.time - begun) / 1000;
      const hidden = ${interrupt} && t > 3 && t < 5;
      const points = t < 7 ? frames[0] : frames[Math.min(300, Math.floor((t - 7) * 10))];
      postMessage({id: d.id, poses: hidden ? [] : [points]});
    }`,
    }),
  );
}

test("preparation is excluded; a completed set has a playable local recording", async ({
  page,
}) => {
  await poseSequence(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Живая камера", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Настрой камеру" }),
  ).toBeVisible();
  await expect(
    page.getByRole("status", { name: "До начала подхода: 3" }),
  ).toBeVisible({ timeout: 10000 });
  await expect(
    page.getByRole("heading", { name: "Практика с камерой" }),
  ).toBeVisible({ timeout: 10000 });
  await expect(page.locator(".live-counter")).toHaveText("1повторений", {
    timeout: 15000,
  });
  await page
    .getByRole("button", { name: "Завершить подход", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Разбор подхода", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Повтор 1", exact: false }),
  ).toBeVisible();
  const video = page.getByLabel("Видео приседа", { exact: true });
  await expect(video).toHaveAttribute("src", /^blob:/);
  await expect(page.getByLabel("Позиция в видео")).toHaveAttribute("max", /.+/);
  const duration = Number(
    await page.getByLabel("Позиция в видео").getAttribute("max"),
  );
  expect(duration).toBeLessThan(12);
  expect(duration).toBeGreaterThan(3);
});

test("lost landmarks reset the countdown and cancelling releases camera tracks", async ({
  page,
}) => {
  await poseSequence(page, true);
  await page.goto("/");
  await page.getByRole("button", { name: "Живая камера", exact: true }).click();
  await expect(
    page.getByRole("status", { name: "До начала подхода: 3" }),
  ).toBeVisible({ timeout: 10000 });
  await expect(page.locator(".setup-cue")).toContainText("Тело не распознано", {
    timeout: 6000,
  });
  await expect(page.locator(".countdown")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Завершить подход", exact: true }),
  ).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: ".impeccable/review/camera-mobile.png",
    fullPage: true,
  });
  await page.evaluate(() => {
    const video = document.querySelector(
      'video[aria-label="Изображение с камеры"]',
    ) as HTMLVideoElement;
    (window as any).__testTracks = (video.srcObject as MediaStream).getTracks();
  });
  await page.getByRole("button", { name: "Отменить настройку" }).click();
  expect(
    await page.evaluate(() =>
      (window as any).__testTracks.every(
        (t: MediaStreamTrack) => t.readyState === "ended",
      ),
    ),
  ).toBe(true);
  await expect(
    page.getByRole("heading", { name: "Здесь начинается твой разбор" }),
  ).toBeVisible();
});

test("leaving the page during setup does not create an empty report", async ({
  page,
}) => {
  await poseSequence(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Живая камера", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Настрой камеру" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Как это работает" }).click();
  await page
    .getByRole("button", { name: "Разбор движения", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Здесь начинается твой разбор" }),
  ).toBeVisible();
  await expect(page.getByLabel("Изображение с камеры")).toHaveCount(0);
});
