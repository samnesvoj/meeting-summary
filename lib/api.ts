import { z } from "zod";
import { SummarySchema, type MeetingSummary } from "./schema";

const ErrorSchema = z.object({ error: z.object({ message: z.string() }) });

// Чуть больше серверного таймаута, чтобы успеть получить понятную ошибку сервера.
const CLIENT_TIMEOUT_MS = 55_000;

/** Запрос из браузера к нашему серверу. При неудаче бросает Error с русским текстом. */
export async function requestSummary(transcript: string): Promise<MeetingSummary> {
  let response: Response;
  let data: unknown;
  try {
    response = await fetch("/api/summarize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transcript }),
      signal: AbortSignal.timeout(CLIENT_TIMEOUT_MS),
    });
    // Хостинг может вернуть HTML-страницу ошибки вместо JSON.
    data = await response.json().catch(() => null);
  } catch {
    throw new Error("Нет связи с сервером. Проверьте интернет и повторите.");
  }

  if (!response.ok) {
    const parsed = ErrorSchema.safeParse(data);
    throw new Error(parsed.success ? parsed.data.error.message : "Сервер не смог обработать запрос.");
  }

  const parsed = SummarySchema.safeParse(data);
  if (!parsed.success) throw new Error("Сервер вернул неожиданный ответ.");
  return parsed.data;
}
