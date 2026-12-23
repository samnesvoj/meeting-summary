import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { SummarySchema } from "@/lib/schema";
import { MAX_OUTPUT_TOKENS, MODEL_TIMEOUT_MS, type ModelConfig } from "../config";
import { AppError, errors } from "../errors";
import { buildUserMessage, SYSTEM_PROMPT } from "../prompt";

/** Возвращает JSON-текст ответа модели OpenAI (Responses API). */
export async function askOpenAI(config: ModelConfig, transcript: string): Promise<string> {
  const client = new OpenAI({
    apiKey: config.apiKey,
    timeout: MODEL_TIMEOUT_MS,
    maxRetries: 0,
    logLevel: "off",
  });

  try {
    const response = await client.responses.create({
      model: config.model,
      max_output_tokens: MAX_OUTPUT_TOKENS,
      store: false, // не сохранять запрос и ответ в истории OpenAI
      input: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: buildUserMessage(transcript) },
      ],
      text: { format: zodTextFormat(SummarySchema, "meeting_summary") },
    });

    if (response.status === "incomplete") {
      throw response.incomplete_details?.reason === "max_output_tokens"
        ? errors.truncated()
        : errors.refused();
    }
    if (response.status !== "completed") throw errors.upstream();

    const refused = response.output.some(
      (item) => item.type === "message" && item.content.some((part) => part.type === "refusal"),
    );
    if (refused) throw errors.refused();

    return response.output_text;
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
