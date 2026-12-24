import OpenAI from "openai";
import { MAX_OUTPUT_TOKENS, MODEL_TIMEOUT_MS, type ModelConfig } from "../config";
import { AppError, errors } from "../errors";
import { buildUserMessage, SYSTEM_PROMPT } from "../prompt";

// Шлюзы вроде Timeweb AI принимают формат OpenAI Chat Completions, но не всегда умеют
// строгую схему. Поэтому просим «просто JSON» и описываем форму ответа словами.
// Окончательную проверку всё равно делает Zod на сервере.
const FORMAT_HINT = `

Верни ТОЛЬКО один JSON-объект без пояснений и без markdown, строго такой формы:
{"summary": string, "tasks": [{"description": string, "assignee": string | null, "deadline": string | null}]}`;

/** Возвращает JSON-текст ответа модели через любой OpenAI-совместимый адрес. */
export async function askCompatible(config: ModelConfig, transcript: string): Promise<string> {
  const client = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseUrl,
    timeout: MODEL_TIMEOUT_MS,
    maxRetries: 0,
    logLevel: "off",
  });

  try {
    const response = await client.chat.completions.create({
      model: config.model,
      max_tokens: MAX_OUTPUT_TOKENS,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT + FORMAT_HINT },
        { role: "user", content: buildUserMessage(transcript) },
      ],
    });

    const choice = response.choices[0];
    if (!choice) throw errors.upstream();
    if (choice.finish_reason === "length") throw errors.truncated();
    if (choice.finish_reason === "content_filter" || choice.message.refusal) throw errors.refused();
    return choice.message.content ?? "";
  } catch (error) {
    throw toAppError(error);
  }
}

function toAppError(error: unknown): unknown {
  if (error instanceof AppError) return error;
  if (error instanceof OpenAI.APIConnectionTimeoutError) return errors.timeout();
  if (error instanceof OpenAI.APIConnectionError) return errors.upstream();
  if (
    error instanceof OpenAI.AuthenticationError ||
    error instanceof OpenAI.PermissionDeniedError ||
    error instanceof OpenAI.NotFoundError
  ) {
    return errors.notConfigured(error.status);
  }
  if (error instanceof OpenAI.RateLimitError) return errors.busy(error.status);
  if (error instanceof OpenAI.APIError) return errors.upstream(error.status);
  return error;
}
