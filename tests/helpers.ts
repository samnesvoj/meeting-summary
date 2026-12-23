// Вспомогательные функции тестов. Настоящих обращений к API здесь нет:
// мы подменяем fetch, которым пользуются SDK.

export const SECRET_KEY = "test-secret-key-123";

export function apiRequest(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request("http://localhost/api/summarize", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

/** Ответ Anthropic Messages API с заданным текстом модели. */
export function anthropicReply(modelText: string, stopReason = "end_turn"): Response {
  return json({
    id: "msg_test",
    type: "message",
    role: "assistant",
    model: "claude-opus-5-6",
    content: [
      { type: "thinking", thinking: "", signature: "x" },
      { type: "text", text: modelText },
    ],
    stop_reason: stopReason,
    usage: { input_tokens: 1, output_tokens: 1 },
  });
}

/** Ответ OpenAI Responses API. */
export function openaiReply(content: object[], extra: object = {}): Response {
  return json({
    id: "resp_test",
    object: "response",
    status: "completed",
    output: [{ type: "message", id: "m1", role: "assistant", status: "completed", content }],
    ...extra,
  });
}

export function apiError(status: number, message = "upstream failed"): Response {
  return json({ type: "error", error: { type: "api_error", message } }, status);
}
