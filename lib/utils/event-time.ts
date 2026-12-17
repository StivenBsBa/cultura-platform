const wallTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export function formatEventInput(value: string, timezone: string) {
  if (!value || wallTime.test(value)) return value;
  try {
    const parts = new Intl.DateTimeFormat("en", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(value));
    const pick = (type: string) => parts.find((part) => part.type === type)?.value;
    return `${pick("year")}-${pick("month")}-${pick("day")}T${pick("hour")}:${pick("minute")}`;
  } catch {
    return "";
  }
}

export function eventInputToIso(value: string, timezone: string) {
  if (!wallTime.test(value)) return value;
  const target = Date.parse(`${value}Z`);
  if (!Number.isFinite(target)) throw new Error("Fecha inválida");
  let instant = target;
  for (let attempt = 0; attempt < 3; attempt++) {
    const formatted = formatEventInput(new Date(instant).toISOString(), timezone);
    if (formatted === value) return new Date(instant).toISOString();
    const rendered = Date.parse(`${formatted}Z`);
    if (!Number.isFinite(rendered)) break;
    instant += target - rendered;
  }
  throw new Error("Fecha o zona horaria inválida");
}

export type EventWindow = { from?: Date; until?: Date; past?: boolean };
export function eventWindow(
  query: { period?: string; date?: string; startsFrom?: Date; startsTo?: Date; sort: string },
  now: Date,
): EventWindow {
  const period = query.period ?? (query.sort === "upcoming" ? "upcoming" : "all");
  const day = query.date ?? formatEventInput(now.toISOString(), "America/Bogota").slice(0, 10);
  const midnight = new Date(eventInputToIso(day + "T00:00", "America/Bogota"));
  const offset = (days: number) => new Date(midnight.getTime() + days * 86400000);
  if (query.date) return { from: midnight, until: offset(1) };
  if (query.startsFrom || query.startsTo)
    return {
      from: query.startsFrom,
      until: query.startsTo && new Date(query.startsTo.getTime() + 1),
    };
  if (period === "past") return { until: now, past: true };
  if (period === "today") return { from: midnight, until: offset(1) };
  if (period === "next_7_days") return { from: now, until: offset(7) };
  if (period === "weekend") {
    const weekday = midnight.getUTCDay();
    const saturday = weekday === 0 ? -1 : 6 - weekday;
    return { from: offset(saturday), until: offset(saturday + 2) };
  }
  return period === "all" ? {} : { from: now };
}
