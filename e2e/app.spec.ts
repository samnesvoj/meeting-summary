import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const textarea = (page: Page) => page.getByRole("textbox", { name: "Расшифровка" });
const submit = (page: Page) => page.getByRole("button", { name: "Сформировать резюме" });

/** Считаем обращения браузера к нашему API. */
function countApiCalls(page: Page) {
  const calls = { total: 0 };
  page.on("request", (request) => {
    if (request.url().endsWith("/api/summarize")) calls.total += 1;
  });
  return calls;
}

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("пустой ввод и пробелы не отправляются", async ({ page }) => {
  const calls = countApiCalls(page);
  for (const value of ["", "   \n\n  "]) {
    await textarea(page).fill(value);
    await submit(page).click();
    await expect(page.getByText("Вставьте текст расшифровки встречи.")).toBeVisible();
    await expect(textarea(page)).toBeFocused();
  }
  expect(calls.total).toBe(0);
  await expectAccessible(page);
});

test("слишком длинный текст не отправляется", async ({ page }) => {
  const calls = countApiCalls(page);
  await textarea(page).fill("а".repeat(20_001));
  await submit(page).click();
  await expect(page.getByText(/Сократите текст/)).toBeVisible();
  expect(calls.total).toBe(0);
});

test("демо: загрузка, результат, копирование", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Вставить пример" }).click();
  await submit(page).click();

  await expect(page.getByRole("button", { name: "Формируем…" })).toBeDisabled();
  await expect(page.getByText("Анализируем встречу")).toBeVisible();

  await expect(page.getByRole("heading", { name: "Задачи 4" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Резюме", exact: true })).toBeVisible();
  const tasks = page.getByRole("listitem");
  await expect(tasks.nth(1)).toContainText("Срок:не указан");
  await expect(tasks.nth(2)).toContainText("Ответственный:не указан");
  // Дата релиза есть в резюме, но не в задачах.
  await expect(page.getByRole("list")).not.toContainText("15 марта");

  await page.getByRole("button", { name: "Копировать" }).click();
  await expect(page.getByRole("button", { name: "Скопировано" })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("Ответственный: Олег");
  expect(copied).toContain("Срок: не указан");
  await expectAccessible(page);

  await textarea(page).press("End");
  await textarea(page).pressSequentially(" ещё");
  await expect(page.getByText("Текст изменён")).toBeVisible();
});

test("встреча без задач, отправка с клавиатуры", async ({ page }) => {
  await textarea(page).fill("Встреча без задач: обменялись новостями.");
  await textarea(page).press("ControlOrMeta+Enter");
  await expect(page.getByText("В этой встрече задач не найдено.")).toBeVisible();
});

test("ошибка API: текст сохраняется, повтор проходит", async ({ page }) => {
  const transcript = `СБОЙ ${Date.now()}: Анна подготовит отчёт.`;
  await textarea(page).fill(transcript);
  await submit(page).click();

  await expect(page.getByText("Не получилось сформировать резюме")).toBeVisible();
  await expect(page.getByText("Не удалось получить ответ от модели.")).toBeVisible();
  await expect(textarea(page)).toHaveValue(transcript);
  await expect(submit(page)).toBeEnabled();
  await expectAccessible(page);

  await page.getByRole("button", { name: "Повторить" }).click();
  await expect(page.getByRole("heading", { name: "Задачи 4" })).toBeVisible();
});

test("обрыв сети показывает понятное сообщение", async ({ page }) => {
  await page.route("**/api/summarize", (route) => route.abort());
  await textarea(page).fill("Текст");
  await submit(page).click();
  await expect(page.getByText("Нет связи с сервером.")).toBeVisible();
});

for (const [name, width, sideBySide] of [
  ["desktop", 1280, true],
  ["mobile", 375, false],
] as const) {
  test(`раскладка: ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.screenshot({ path: `test-results-screens/${name}-empty.png`, fullPage: true });
    await page.getByRole("button", { name: "Вставить пример" }).click();
    await submit(page).click();
    await expect(page.getByRole("heading", { name: "Задачи 4" })).toBeVisible();

    const form = (await page.locator("form").boundingBox())!;
    const result = (await page.locator("section.result").boundingBox())!;
    if (sideBySide) expect(result.x).toBeGreaterThan(form.x + form.width);
    else expect(result.y).toBeGreaterThan(form.y + form.height);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `test-results-screens/${name}-result.png`, fullPage: true });
  });
}
