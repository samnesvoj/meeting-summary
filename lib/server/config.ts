import { errors } from "./errors";

// Ограничения одного обращения к модели.
export const MAX_OUTPUT_TOKENS = 8_000; // сюда входят и рассуждения модели
export const MODEL_TIMEOUT_MS = 45_000;

export type Provider = "anthropic" | "openai" | "compatible";

export interface ModelConfig {
  provider: Provider;
  apiKey: string;
  model: string;
  baseUrl?: string; // только для provider "compatible"
}

const DEFAULT_MODELS: Record<Provider, string> = {
  anthropic: "claude-haiku-5-5",
  openai: "gpt-6-luna",
  compatible: "",
};

/** Читает настройки из переменных окружения при каждом запросе. */
export function getModelConfig(): ModelConfig {
  const provider = process.env.LLM_PROVIDER || "anthropic";
  if (provider !== "anthropic" && provider !== "openai" && provider !== "compatible") {
    throw errors.notConfigured();
  }

  // Любой OpenAI-совместимый шлюз (например, Timeweb AI): адрес, ключ и модель задаются явно.
  if (provider === "compatible") {
    const { LLM_BASE_URL: baseUrl, LLM_API_KEY: key, LLM_MODEL: name } = process.env;
    if (!baseUrl || !key || !name) throw errors.notConfigured();
    return { provider, apiKey: key, model: name, baseUrl };
  }

  const apiKey =
    provider === "anthropic" ? process.env.ANTHROPIC_API_KEY : process.env.OPENAI_API_KEY;
  if (!apiKey) throw errors.notConfigured();

  const model =
    (provider === "anthropic" ? process.env.ANTHROPIC_MODEL : process.env.OPENAI_MODEL) ||
    DEFAULT_MODELS[provider];

  return { provider, apiKey, model };
}

/** Число из переменной окружения; при опечатке берём значение по умолчанию. */
export function readLimit(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isInteger(value) && value >= 0 ? value : fallback;
}
