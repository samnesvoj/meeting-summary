import { SummarySchema, type MeetingSummary } from "@/lib/schema";
import type { ModelConfig } from "./config";
import { errors } from "./errors";
import { askAnthropic } from "./providers/anthropic";
import { askCompatible } from "./providers/compatible";
import { askOpenAI } from "./providers/openai";

export async function summarize(config: ModelConfig, transcript: string): Promise<MeetingSummary> {
  const ask =
    config.provider === "openai"
      ? askOpenAI
      : config.provider === "compatible"
        ? askCompatible
        : askAnthropic;
  return parseModelOutput(await ask(config, transcript));
}

/** Ответу модели не доверяем: проверяем, что это JSON нужной формы. */
export function parseModelOutput(raw: string): MeetingSummary {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw errors.badOutput();
  }

  const result = SummarySchema.safeParse(data);
  if (!result.success) throw errors.badOutput();

  return {
    summary: result.data.summary.trim(),
    tasks: result.data.tasks.map((task) => ({
      description: task.description.trim(),
      assignee: emptyToNull(task.assignee),
      deadline: emptyToNull(task.deadline),
    })),
  };
}

// Модель иногда пишет "" или «не указан» вместо null — приводим к одному виду.
const PLACEHOLDERS = ["", "null", "-", "—", "не указан", "не указано", "не назначен", "нет"];

function emptyToNull(value: string | null): string | null {
  const trimmed = value?.trim() ?? "";
  return PLACEHOLDERS.includes(trimmed.toLowerCase()) ? null : trimmed;
}
