import { afterEach, describe, expect, it, vi } from "vitest";
import { requestSummary } from "@/lib/api";
import { formatSummaryAsText } from "@/lib/format";

afterEach(() => vi.unstubAllGlobals());

const answer = (body: string, status: number) =>
  vi.stubGlobal("fetch", vi.fn(async () => new Response(body, { status })));

describe("копирование результата", () => {
  it("пишет «не указан» вместо null", () => {
    const text = formatSummaryAsText({
      summary: "Итоги.",
      tasks: [{ description: "Дело", assignee: null, deadline: "до пятницы" }],
    });
    expect(text).toContain("1. Дело");
    expect(text).toContain("Ответственный: не указан");
    expect(text).toContain("Срок: до пятницы");
  });

  it("сообщает, что задач нет", () => {
    expect(formatSummaryAsText({ summary: "Итоги.", tasks: [] })).toContain("Задач не найдено.");
  });
});

describe("запрос из браузера", () => {
  it("показывает сообщение сервера", async () => {
    answer(JSON.stringify({ error: { message: "Перегрузка" } }), 503);
    await expect(requestSummary("x")).rejects.toThrow("Перегрузка");
  });

  it("переживает HTML-страницу ошибки от хостинга", async () => {
    answer("<html>504</html>", 504);
    await expect(requestSummary("x")).rejects.toThrow("Сервер не смог");
  });

  it("не принимает ответ неверной формы", async () => {
    answer("{}", 200);
    await expect(requestSummary("x")).rejects.toThrow("неожиданный ответ");
  });

  it("объясняет обрыв связи", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("fetch failed"))));
    await expect(requestSummary("x")).rejects.toThrow("Нет связи");
  });
});
