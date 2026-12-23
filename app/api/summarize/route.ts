import { RequestSchema } from "@/lib/schema";
import { getModelConfig, readLimit } from "@/lib/server/config";
import { AppError } from "@/lib/server/errors";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { readBodyWithLimit } from "@/lib/server/readBody";
import { summarize } from "@/lib/server/summarize";

export const runtime = "nodejs";
export const maxDuration = 60; // секунд; больше, чем таймаут модели (45)

// 20 000 символов даже в самом «тяжёлом» JSON-экранировании укладываются в 150 КБ.
const MAX_BODY_BYTES = 150_000;

export async function POST(request: Request): Promise<Response> {
  try {
    if (process.env.DEMO_ENABLED === "false") {
      return fail(503, "disabled", "Демонстрация временно выключена владельцем.");
    }

    // Требуем JSON: обычная HTML-форма с чужого сайта так отправить не сможет.
    if (!request.headers.get("content-type")?.startsWith("application/json")) {
      return fail(415, "bad_request", "Ожидается запрос в формате JSON.");
    }

    const body = await readBodyWithLimit(request, MAX_BODY_BYTES);
    if (body === null) return fail(413, "too_large", "Текст слишком большой.");

    let json: unknown;
    try {
      json = JSON.parse(body);
    } catch {
      return fail(400, "bad_request", "Некорректный запрос.");
    }

    const input = RequestSchema.safeParse(json);
    if (!input.success) {
      return fail(400, "bad_request", input.error.issues[0]?.message ?? "Некорректный запрос.");
    }

    // Сначала настройки, потом лимит: ошибка настройки не должна расходовать квоту.
    const config = getModelConfig();

    const limit = checkRateLimit(getClientIp(request), {
      perMinute: readLimit("RATE_LIMIT_PER_MINUTE", 5),
      perDay: readLimit("DAILY_REQUEST_LIMIT", 50),
    });
    if (!limit.allowed) {
      const message =
        limit.reason === "daily"
          ? "Дневной лимит запросов исчерпан. Попробуйте завтра."
          : `Слишком много запросов. Повторите через ${limit.retryAfterSeconds} с.`;
      return fail(429, "rate_limited", message, { "Retry-After": String(limit.retryAfterSeconds) });
    }

    const result = await summarize(config, input.data.transcript);
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    // В лог — только технические признаки: ни текста встречи, ни ключа.
    if (error instanceof AppError) {
      console.error("summarize failed", { code: error.code, upstreamStatus: error.upstreamStatus });
      return fail(error.status, error.code, error.message);
    }
    console.error("summarize failed", { name: error instanceof Error ? error.name : typeof error });
    return fail(500, "internal", "Внутренняя ошибка. Попробуйте ещё раз.");
  }
}

function fail(status: number, code: string, message: string, headers?: HeadersInit): Response {
  return Response.json({ error: { code, message } }, { status, headers });
}

// На Vercel заголовок x-forwarded-for выставляет сама платформа.
function getClientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}
