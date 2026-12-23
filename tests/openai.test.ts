import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/summarize/route";
import { resetRateLimit } from "@/lib/server/rateLimit";
import { apiError, apiRequest, openaiReply, SECRET_KEY } from "./helpers";

const fetchMock = vi.fn<typeof fetch>();
const RESULT = { summary: "Ок", tasks: [{ description: "Дело", assignee: null, deadline: null }] };
const textPart = { type: "output_text", text: JSON.stringify(RESULT), annotations: [] };

beforeEach(() => {
  resetRateLimit();
  fetchMock.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("LLM_PROVIDER", "openai");
  vi.stubEnv("OPENAI_API_KEY", SECRET_KEY);
  vi.stubEnv("OPENAI_MODEL", "");
  vi.stubEnv("OPENAI_BASE_URL", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const send = () => POST(apiRequest({ transcript: "Текст встречи" }));

describe("провайдер OpenAI", () => {
  it("возвращает результат и не просит сохранять запрос", async () => {
    fetchMock.mockResolvedValue(openaiReply([textPart]));
    const response = await send();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(RESULT);

    const sent = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(sent.model).toBe("gpt-6-luna");
    expect(sent.store).toBe(false);
    expect(sent.max_output_tokens).toBe(8000);
    expect(sent.text.format.strict).toBe(true);
  });

  it.each([
    ["отказ", () => openaiReply([{ type: "refusal", refusal: "no" }]), 422],
    [
      "обрыв по токенам",
      () =>
        openaiReply([], { status: "incomplete", incomplete_details: { reason: "max_output_tokens" } }),
      502,
    ],
    ["сбой API", () => apiError(500), 502],
    ["неверный ключ", () => apiError(401), 500],
  ])("%s", async (_name, makeResponse, status) => {
    fetchMock.mockResolvedValue(makeResponse());
    expect((await send()).status).toBe(status);
  });
});
