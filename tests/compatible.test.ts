import { afterEach, describe, expect, it, vi } from "vitest";
import { getModelConfig } from "@/lib/server/config";

describe("OpenAI-совместимый шлюз", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("читает адрес, ключ и модель из переменных", () => {
    vi.stubEnv("LLM_PROVIDER", "compatible");
    vi.stubEnv("LLM_BASE_URL", "https://example.test/v1");
    vi.stubEnv("LLM_API_KEY", "k");
    vi.stubEnv("LLM_MODEL", "deepseek/test");
    expect(getModelConfig()).toEqual({
      provider: "compatible",
      apiKey: "k",
      model: "deepseek/test",
      baseUrl: "https://example.test/v1",
    });
  });

  it("без адреса, ключа или модели сообщает об ошибке настройки", () => {
    vi.stubEnv("LLM_PROVIDER", "compatible");
    vi.stubEnv("LLM_API_KEY", "k");
    expect(() => getModelConfig()).toThrow();
  });
});
