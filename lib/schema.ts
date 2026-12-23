import { z } from "zod";

// Этот файл используют и браузер, и сервер, поэтому здесь нет секретов.

/** Максимальная длина расшифровки в символах. */
export const MAX_TRANSCRIPT_LENGTH = 20_000;

/** Что браузер присылает на сервер. */
export const RequestSchema = z.object({
  transcript: z
    .string({ error: "Передайте текст расшифровки." })
    .trim()
    .min(1, "Вставьте текст расшифровки встречи.")
    .max(
      MAX_TRANSCRIPT_LENGTH,
      `Текст слишком длинный. Максимум — ${MAX_TRANSCRIPT_LENGTH} символов.`,
    ),
});

export const TaskSchema = z.object({
  description: z.string().min(1),
  assignee: z.string().nullable(),
  deadline: z.string().nullable(),
});

/** Что должна вернуть модель и что сервер отдаёт браузеру. */
export const SummarySchema = z.object({
  summary: z.string().min(1),
  tasks: z.array(TaskSchema),
});

export type Task = z.infer<typeof TaskSchema>;
export type MeetingSummary = z.infer<typeof SummarySchema>;
