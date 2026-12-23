/**
 * Ошибка с понятным пользователю сообщением.
 * Всё, что не AppError, считается непредвиденным сбоем.
 */
export class AppError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
    /** HTTP-статус от провайдера модели — только для лога. */
    readonly upstreamStatus?: number,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const errors = {
  notConfigured: (upstreamStatus?: number) =>
    new AppError(
      "not_configured",
      500,
      "Сервис настроен неверно: проверьте ключ API и название модели.",
      upstreamStatus,
    ),
  timeout: () =>
    new AppError("timeout", 504, "Модель не успела ответить. Попробуйте ещё раз."),
  busy: (upstreamStatus?: number) =>
    new AppError(
      "upstream_busy",
      503,
      "Сервис модели перегружен. Подождите немного и повторите.",
      upstreamStatus,
    ),
  upstream: (upstreamStatus?: number) =>
    new AppError(
      "upstream_error",
      502,
      "Не удалось получить ответ от модели. Попробуйте ещё раз.",
      upstreamStatus,
    ),
  refused: () =>
    new AppError("refused", 422, "Модель отказалась обрабатывать этот текст."),
  truncated: () =>
    new AppError(
      "truncated",
      502,
      "Ответ модели получился слишком длинным. Сократите текст и повторите.",
    ),
  badOutput: () =>
    new AppError(
      "bad_model_output",
      502,
      "Модель вернула ответ в неожиданном формате. Попробуйте ещё раз.",
    ),
};
