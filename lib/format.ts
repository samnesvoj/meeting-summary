import type { MeetingSummary } from "./schema";

export const NOT_SPECIFIED = "не указан";

/** Превращает результат в обычный текст для буфера обмена. */
export function formatSummaryAsText({ summary, tasks }: MeetingSummary): string {
  const taskLines =
    tasks.length === 0
      ? "Задач не найдено."
      : tasks
          .map((task, index) =>
            [
              `${index + 1}. ${task.description}`,
              `   Ответственный: ${task.assignee ?? NOT_SPECIFIED}`,
              `   Срок: ${task.deadline ?? NOT_SPECIFIED}`,
            ].join("\n"),
          )
          .join("\n");

  return `Резюме встречи\n\n${summary}\n\nЗадачи\n${taskLines}`;
}
