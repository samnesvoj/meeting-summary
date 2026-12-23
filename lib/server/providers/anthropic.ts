import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { SummarySchema } from "@/lib/schema";
import { MAX_OUTPUT_TOKENS, MODEL_TIMEOUT_MS, type ModelConfig } from "../config";
import { AppError, errors } from "../errors";
import { buildUserMessage, SYSTEM_PROMPT } from "../prompt";

// Эти модели умеют повторить отклонённый запрос на запасной модели.
const SUPPORTS_FALLBACKS = /^claude-(opus-5|sonnet-5-[56])/;

/** Возвращает JSON-текст ответа Claude. */
export async function askAnthropic(config: ModelConfig, transcript: string): Promise<string> {
  const client = new Anthropic({
    apiKey: config.apiKey,
    timeout: MODEL_TIMEOUT_MS,
    maxRetries: 0, // автоповторы тратят деньги и время; повторяет сам пользователь
    logLevel: "off", // чтобы SDK не записал текст встречи в лог
  });

  try {
    const response = await client.beta.messages.create({
      model: config.model,
      max_tokens: MAX_OUTPUT_TOKENS,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: buildUserMessage(transcript) }],
      // Structured outputs: API заставляет модель отвечать по нашей JSON-схеме.
      output_config: { effort: "low", format: zodOutputFormat(SummarySchema) },
      ...(SUPPORTS_FALLBACKS.test(config.model)
        ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
        : {}),
    });

    if (response.stop_reason === "refusal") throw errors.refused();
    if (response.stop_reason === "max_tokens") throw errors.truncated();
    if (response.stop_reason !== "end_turn") throw errors.badOutput();

    // Перед текстом могут идти блоки рассуждений, поэтому берём последний текстовый.
    const text = response.content.filter((block) => block.type === "text").at(-1);
    if (!text) throw errors.badOutput();
    return text.text;
  } catch (error) {
    throw toAppError(error);
  }
}

// Порядок важен: сначала частные классы ошибок, потом общие.
function toAppError(error: unknown): unknown {
  if (error instanceof AppError) return error;
  if (error instanceof Anthropic.APIConnectionTimeoutError) return errors.timeout();
  if (error instanceof Anthropic.APIConnectionError) return errors.upstream();
  if (
    error instanceof Anthropic.AuthenticationError ||
    error instanceof Anthropic.PermissionDeniedError ||
    error instanceof Anthropic.NotFoundError
  ) {
    return errors.notConfigured(error.status);
  }
  if (error instanceof Anthropic.RateLimitError) return errors.busy(error.status);
  if (error instanceof Anthropic.APIError) {
    return error.status === 529 ? errors.busy(529) : errors.upstream(error.status);
  }
  return error;
}
