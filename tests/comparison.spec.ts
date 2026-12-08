import { test, expect } from "@playwright/test";
test("two real video elements seek, play together and stop at repetition boundaries", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/comparison-harness", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<!doctype html><html lang="ru"><body><div id="test">Готовим синтетический видеофайл для теста…</div><script type="module" src="/tests/fixtures/comparison.tsx"></script></body></html>',
    }),
  );
  await page.goto("/comparison-harness");
  await expect(
    page.getByRole("button", { name: "Воспроизвести оба" }),
  ).toBeVisible({ timeout: 15000 });
  await expect
    .poll(() =>
      page
        .locator("video")
        .evaluateAll((nodes) =>
          nodes.every((v) => (v as HTMLVideoElement).readyState >= 2),
        ),
    )
    .toBe(true);
  const starts = await page
    .locator("video")
    .evaluateAll((nodes) =>
      nodes.map((v) => (v as HTMLVideoElement).currentTime),
    );
  await page.getByRole("button", { name: "Воспроизвести оба" }).click();
  await expect
    .poll(
      () =>
        page
          .locator("video")
          .evaluateAll((nodes) =>
            nodes.every((v) => !(v as HTMLVideoElement).paused),
          ),
      { intervals: [20, 40] },
    )
    .toBe(true);
  await page.getByRole("button", { name: "Приостановить оба" }).click();
  const times = await page
    .locator("video")
    .evaluateAll((nodes) =>
      nodes.map((v) => ({
        time: (v as HTMLVideoElement).currentTime,
        paused: (v as HTMLVideoElement).paused,
      })),
    );
  expect(times.every((v) => v.paused)).toBe(true);
  expect(
    Math.abs(times[0].time - starts[0] - (times[1].time - starts[1])),
  ).toBeLessThan(0.16);
  await page.getByLabel("Время сравнения").fill("0");
  await page.getByRole("button", { name: "Воспроизвести оба" }).click();
  await expect(
    page.getByRole("button", { name: "Воспроизвести оба" }),
  ).toBeVisible({ timeout: 5000 });
  expect(
    await page
      .locator("video")
      .evaluateAll((nodes) =>
        nodes.every((v) => (v as HTMLVideoElement).paused),
      ),
  ).toBe(true);
  await page.getByLabel("Второй фрагмент").selectOption("5");
  await expect(page.getByLabel("Время сравнения")).toHaveValue("0");
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(errors).toEqual([]);
});
