// Поддельный сервер Anthropic ТОЛЬКО для браузерных тестов.
// Приложение работает как обычно (настоящий SDK и API route), но в тестах
// переменная ANTHROPIC_BASE_URL направляет запросы сюда, а не в интернет.
import { createServer } from "node:http";

const DEMO_RESULT = {
  summary: "Общий релиз новой версии назначен на 15 марта. От тёмной темы в этой версии отказались.",
  tasks: [
    { description: "Исправить падение экрана оплаты на старых телефонах", assignee: "Олег", deadline: "до пятницы" },
    { description: "Подготовить тексты для страницы в магазине приложений", assignee: "Света", deadline: null },
    { description: "Проверить работу приложения без интернета", assignee: null, deadline: null },
    { description: "Отправить партнёрам приглашение на закрытое тестирование", assignee: "Денис", deadline: "до 1 марта" },
  ],
};
const EMPTY_RESULT = { summary: "Участники обменялись новостями.", tasks: [] };

const failedOnce = new Set();

createServer((request, response) => {
  let body = "";
  request.on("data", (chunk) => (body += chunk));
  request.on("end", () => {
    if (request.method !== "POST") return response.end("ok");

    const { transcript } = JSON.parse(JSON.parse(body).messages[0].content);
    const reply = (status, data) => {
      response.writeHead(status, { "content-type": "application/json" });
      response.end(JSON.stringify(data));
    };

    setTimeout(() => {
      // Первый запрос с этой пометкой падает, повторный проходит.
      if (transcript.includes("СБОЙ") && !failedOnce.has(transcript)) {
        failedOnce.add(transcript);
        return reply(500, { type: "error", error: { type: "api_error", message: "boom" } });
      }
      const result = transcript.includes("без задач") ? EMPTY_RESULT : DEMO_RESULT;
      reply(200, {
        id: "msg_fake",
        type: "message",
        role: "assistant",
        model: "claude-opus-5-6",
        content: [{ type: "text", text: JSON.stringify(result) }],
        stop_reason: "end_turn",
        usage: { input_tokens: 1, output_tokens: 1 },
      });
    }, 500);
  });
}).listen(4010, "127.0.0.1");
