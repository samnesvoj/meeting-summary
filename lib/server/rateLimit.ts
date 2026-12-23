// Ограничитель расходов в памяти процесса.
// На Vercel у каждого serverless-экземпляра своя память, и она очищается при
// перезапуске. Поэтому это защита «по возможности», а жёсткий лимит трат нужно
// задать в кабинете провайдера API.

const MINUTE_MS = 60_000;

const hitsByIp = new Map<string, number[]>();
let day = "";
let dayCount = 0;

export type LimitResult =
  | { allowed: true }
  | { allowed: false; reason: "ip" | "daily"; retryAfterSeconds: number };

export function checkRateLimit(
  ip: string,
  limits: { perMinute: number; perDay: number },
  now = Date.now(),
): LimitResult {
  const today = new Date(now).toISOString().slice(0, 10);
  if (today !== day) {
    day = today;
    dayCount = 0;
  }

  if (dayCount >= limits.perDay) {
    const nextMidnight = Date.parse(`${today}T00:00:00Z`) + 24 * 60 * MINUTE_MS;
    return { allowed: false, reason: "daily", retryAfterSeconds: Math.ceil((nextMidnight - now) / 1000) };
  }

  // Оставляем только обращения за последнюю минуту.
  const recent = (hitsByIp.get(ip) ?? []).filter((time) => now - time < MINUTE_MS);
  if (recent.length >= limits.perMinute) {
    const oldest = recent[0] ?? now;
    return { allowed: false, reason: "ip", retryAfterSeconds: Math.ceil((oldest + MINUTE_MS - now) / 1000) };
  }

  // Не даём карте расти бесконечно.
  if (hitsByIp.size > 1_000) hitsByIp.clear();

  hitsByIp.set(ip, [...recent, now]);
  dayCount += 1;
  return { allowed: true };
}

/** Только для тестов. */
export function resetRateLimit(): void {
  hitsByIp.clear();
  day = "";
  dayCount = 0;
}
